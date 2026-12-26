-- Apply after the atomic pixel ledger and referral migrations.
-- Older clients must not mint Pixels from a self-reported registration.
REVOKE EXECUTE ON FUNCTION public.claim_registration_pixels(text,text,integer)
  FROM PUBLIC, anon, authenticated;

-- An auth.users deletion cascades into referrals. Use the original ledger
-- credit, never today's configured rate, and never overdraw a spent balance.
CREATE OR REPLACE FUNCTION public.reverse_deleted_referral()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  balance integer;
  credit integer;
  result jsonb;
BEGIN
  IF OLD.status <> 'completed'
     OR EXISTS (SELECT FROM auth.users WHERE id = OLD.referred_user_id)
     OR NOT EXISTS (SELECT FROM auth.users WHERE id = OLD.referrer_id) THEN
    RETURN OLD;
  END IF;
  UPDATE public.profiles SET referrals = greatest(0, referrals - 1)
    WHERE id = OLD.referrer_id RETURNING pixels INTO balance;
  IF NOT FOUND OR balance <= 0 THEN RETURN OLD; END IF;

  SELECT amount INTO credit FROM public.pixel_transactions
    WHERE user_id = OLD.referrer_id AND action = 'referral_bonus'
      AND idempotency_key = 'ref_' || OLD.id::text;
  IF credit > 0 THEN
    result := public.record_pixel_transaction_internal(
      OLD.referrer_id, -least(credit, balance), 'referral_reversal',
      'Referred account deleted', 'spend', 'ref_reversal_' || OLD.id::text);
    IF (result->>'success')::boolean IS NOT TRUE THEN
      RAISE EXCEPTION 'Could not reverse referral credit';
    END IF;
  END IF;
  RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.reverse_deleted_referral() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS reverse_deleted_referral ON public.referrals;
CREATE TRIGGER reverse_deleted_referral AFTER DELETE ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.reverse_deleted_referral();

CREATE OR REPLACE FUNCTION public.admin_pixel_totals()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.is_admin() IS NOT TRUE OR NOT EXISTS (
    SELECT FROM public.profiles WHERE id = auth.uid() AND NOT is_suspended AND NOT is_deactivated
  ) THEN RAISE insufficient_privilege; END IF;
  RETURN (
    SELECT jsonb_build_object(
      'users', (SELECT count(*) FROM public.profiles),
      'issued', coalesce(sum(amount) FILTER (WHERE amount > 0), 0),
      'spent', -coalesce(sum(amount) FILTER (WHERE amount < 0 AND type = 'spend' AND action <> 'referral_reversal' AND action NOT LIKE 'Admin Deduction%'), 0),
      'deducted', -coalesce(sum(amount) FILTER (WHERE amount < 0 AND (type <> 'spend' OR action = 'referral_reversal' OR action LIKE 'Admin Deduction%')), 0)
    ) FROM public.pixel_transactions
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_pixel_totals() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pixel_totals() TO authenticated;

-- A null deadline denotes rolling applications.
ALTER TABLE public.opportunities ALTER COLUMN deadline DROP NOT NULL;
CREATE OR REPLACE FUNCTION public.edit_pending_submission(p_id uuid, p_fields jsonb)
RETURNS public.submissions LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  fields public.submissions;
  saved public.submissions;
BEGIN
  fields := jsonb_populate_record(NULL::public.submissions, p_fields);
  IF coalesce(trim(fields.title),'') = '' OR coalesce(trim(fields.organizer),'') = ''
     OR coalesce(trim(fields.description),'') = '' OR length(fields.description) > 4000
     OR coalesce(fields.official_url,'') !~* '^https?://[^[:space:]]+$'
     OR fields.deadline > fields.end_date THEN
    RAISE EXCEPTION 'Invalid submission details';
  END IF;
  -- Ownership, status, review and reward fields cannot be written from p_fields.
  UPDATE public.submissions SET
    title = fields.title, organizer = fields.organizer, description = fields.description,
    category = fields.category, mode = fields.mode, location = fields.location,
    deadline = fields.deadline, start_date = fields.start_date, end_date = fields.end_date,
    prize = fields.prize, eligibility = fields.eligibility, team_size = fields.team_size,
    skills = fields.skills, image_url = fields.image_url, official_url = fields.official_url,
    additional_info = fields.additional_info
  WHERE id = p_id AND user_id = auth.uid() AND status = 'pending'
    AND EXISTS (SELECT FROM public.profiles p WHERE p.id = auth.uid()
      AND NOT p.is_suspended AND NOT p.is_deactivated)
  RETURNING * INTO saved;
  IF NOT FOUND THEN RAISE EXCEPTION 'Submission unavailable or already reviewed'; END IF;
  RETURN saved;
END $$;
REVOKE ALL ON FUNCTION public.edit_pending_submission(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.edit_pending_submission(uuid,jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
