BEGIN;

-- Older deployments may not have received the profile onboarding column yet.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Accounts that already existed before this onboarding rollout stay registered.
UPDATE public.profiles
SET onboarding_completed = TRUE
WHERE onboarding_completed IS DISTINCT FROM TRUE;

-- New auth accounts always begin incomplete; browser supplied user metadata is not trusted.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_referral_id TEXT := 'PM-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6));
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, role, pixels, rank, referral_id, onboarding_completed)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Pixel Builder'),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture'),
    'user', 0, 'Pixel Novice', v_referral_id, FALSE
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_profile_onboarding_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.onboarding_completed IS TRUE
     AND (TG_OP = 'INSERT' OR OLD.onboarding_completed IS DISTINCT FROM TRUE)
     AND auth.uid() IS NOT NULL
     AND NOT public.is_admin()
     AND current_setting('app.onboarding_completion_user', TRUE) IS DISTINCT FROM auth.uid()::TEXT THEN
    RAISE EXCEPTION 'Profile registration must be completed through the validated onboarding function.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_guard_profile_onboarding_completion ON public.profiles;
CREATE TRIGGER tr_guard_profile_onboarding_completion
BEFORE INSERT OR UPDATE OF onboarding_completed ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_onboarding_completion();

CREATE OR REPLACE FUNCTION public.complete_profile_onboarding(
  p_full_name TEXT,
  p_username TEXT,
  p_college TEXT,
  p_course TEXT,
  p_year_of_study TEXT,
  p_branch TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_full_name TEXT := BTRIM(COALESCE(p_full_name, ''));
  v_username TEXT := LOWER(BTRIM(COALESCE(p_username, '')));
  v_college TEXT := BTRIM(COALESCE(p_college, ''));
  v_course TEXT := BTRIM(COALESCE(p_course, ''));
  v_year TEXT := BTRIM(COALESCE(p_year_of_study, ''));
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required.' USING ERRCODE = '28000';
  END IF;
  IF CHAR_LENGTH(v_full_name) < 2 OR CHAR_LENGTH(v_full_name) > 50
     OR v_full_name !~ '^[A-Za-zÀ-ɏ .''-]+$' THEN
    RAISE EXCEPTION 'Enter a valid full name.' USING ERRCODE = '22023';
  END IF;
  IF v_username !~ '^[a-z0-9_]{3,20}$' THEN
    RAISE EXCEPTION 'Username must be 3 to 20 letters, numbers, or underscores.' USING ERRCODE = '22023';
  END IF;
  IF v_college = '' OR v_course = '' OR v_year = '' THEN
    RAISE EXCEPTION 'College, course, and year of study are required.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
    RAISE EXCEPTION 'Profile is not ready yet. Please retry.' USING ERRCODE = 'P0002';
  END IF;

  PERFORM set_config('app.onboarding_completion_user', v_user_id::TEXT, TRUE);
  BEGIN
    UPDATE public.profiles
    SET full_name = v_full_name,
        username = v_username,
        college = v_college,
        course = v_course,
        year_of_study = v_year,
        branch = NULLIF(BTRIM(COALESCE(p_branch, '')), ''),
        onboarding_completed = TRUE
    WHERE id = v_user_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'This username is already taken.' USING ERRCODE = '23505';
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_profile_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_profile_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

COMMIT;
