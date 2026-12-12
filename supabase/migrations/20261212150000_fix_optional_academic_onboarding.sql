BEGIN;

-- Replace older deployed onboarding RPCs that incorrectly required academic info.
CREATE OR REPLACE FUNCTION public.complete_profile_onboarding(
  p_full_name TEXT,
  p_username TEXT,
  p_college TEXT,
  p_course TEXT,
  p_year_of_study TEXT,
  p_branch TEXT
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
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
    RAISE EXCEPTION 'Profile is not ready yet. Please retry.' USING ERRCODE = 'P0002';
  END IF;

  PERFORM set_config('app.onboarding_completion_user', v_user_id::TEXT, TRUE);
  BEGIN
    UPDATE public.profiles
    SET full_name = v_full_name,
        username = v_username,
        college = COALESCE(NULLIF(BTRIM(COALESCE(p_college, '')), ''), college),
        course = COALESCE(NULLIF(BTRIM(COALESCE(p_course, '')), ''), course),
        year_of_study = COALESCE(NULLIF(BTRIM(COALESCE(p_year_of_study, '')), ''), year_of_study),
        branch = COALESCE(NULLIF(BTRIM(COALESCE(p_branch, '')), ''), branch),
        onboarding_completed = TRUE
    WHERE id = v_user_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'This username is already taken.' USING ERRCODE = '23505';
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_profile_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_profile_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
NOTIFY pgrst, 'reload schema';

COMMIT;
