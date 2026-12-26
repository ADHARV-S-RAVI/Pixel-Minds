-- Keep application details across devices on both historical table layouts.
ALTER TABLE public.user_applications
  ADD COLUMN IF NOT EXISTS opportunity_organizer text,
  ADD COLUMN IF NOT EXISTS opportunity_category text,
  ADD COLUMN IF NOT EXISTS official_url text,
  ADD COLUMN IF NOT EXISTS mode text,
  ADD COLUMN IF NOT EXISTS deadline text;

-- Publish, link and credit in one transaction. Existing approvals are not backfilled.
CREATE OR REPLACE FUNCTION public.approve_submission(p_id uuid, p_fields jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  submission public.submissions;
  item public.opportunities;
  published_id uuid;
  reward integer;
  result jsonb;
BEGIN
  IF public.is_admin() IS NOT TRUE OR NOT EXISTS (
    SELECT FROM public.profiles WHERE id = auth.uid() AND NOT is_suspended AND NOT is_deactivated
  ) THEN RAISE insufficient_privilege; END IF;
  SELECT * INTO STRICT submission FROM public.submissions WHERE id=p_id FOR UPDATE;
  IF submission.status = 'approved' AND submission.opportunity_id IS NOT NULL THEN
    RETURN submission.opportunity_id;
  END IF;
  IF submission.status <> 'pending' THEN RAISE EXCEPTION 'Cannot approve this submission'; END IF;

  item := jsonb_populate_record(NULL::public.opportunities, p_fields);
  INSERT INTO public.opportunities (
    title, description, category, organizer, deadline, start_date, end_date, mode,
    location, prize, stipend, eligibility, team_size, skills, image_url, apply_url,
    additional_info, featured, status, source, created_by
  ) VALUES (
    item.title, item.description, item.category, item.organizer, item.deadline,
    item.start_date, item.end_date, item.mode, item.location, item.prize, item.stipend,
    item.eligibility, item.team_size, item.skills, item.image_url, item.apply_url,
    item.additional_info, coalesce(item.featured,false), 'published', 'user', submission.user_id
  ) RETURNING id INTO published_id;

  UPDATE public.submissions SET status='approved', opportunity_id=published_id,
    reviewed_by=auth.uid() WHERE id=p_id;
  SELECT approved_opportunity INTO STRICT reward FROM public.reward_config WHERE id='rewards';
  IF reward < 0 THEN RAISE EXCEPTION 'Invalid approval reward'; END IF;
  IF reward > 0 THEN
    result := public.record_pixel_transaction_internal(submission.user_id, reward,
      'opportunity_approved', 'Approved opportunity: ' || item.title, 'earn',
      'submission_approved_' || p_id::text);
    IF (result->>'success')::boolean IS NOT TRUE THEN
      RAISE EXCEPTION 'Approval reward failed: %', result->>'error';
    END IF;
  END IF;
  RETURN published_id;
END $$;
REVOKE ALL ON FUNCTION public.approve_submission(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_submission(uuid,jsonb) TO authenticated;
NOTIFY pgrst, 'reload schema';
