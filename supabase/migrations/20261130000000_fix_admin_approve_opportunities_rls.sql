-- Fix admin inability to approve user-submitted opportunities
-- 1. Add missing INSERT policy for admins on public.opportunities
DROP POLICY IF EXISTS "Admins can insert opportunities" ON public.opportunities;
CREATE POLICY "Admins can insert opportunities"
ON public.opportunities
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- 2. Exempt admins (by auth.uid()) from the opportunity submission rate limit trigger
CREATE OR REPLACE FUNCTION public.enforce_opportunity_submission_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_admin BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id IN (NEW.created_by, auth.uid()) AND role = 'admin'
  ) INTO v_is_admin;

  IF COALESCE(v_is_admin, false) THEN
    RETURN NEW;
  END IF;

  IF public.is_current_user_suspended() THEN
    RAISE EXCEPTION 'Your account has been suspended. You cannot submit opportunities.'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.check_and_increment_rate_limit(NEW.created_by, 'opportunity_submit_minute', 1, 60) THEN
    RAISE EXCEPTION 'Please wait 60 seconds before submitting another opportunity.'
      USING ERRCODE = 'P0001';
  END IF;

  IF NOT public.check_and_increment_rate_limit(NEW.created_by, 'opportunity_submit_day', 5, 86400) THEN
    RAISE EXCEPTION 'Daily opportunity submission limit (5 per 24 hours) reached.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;
