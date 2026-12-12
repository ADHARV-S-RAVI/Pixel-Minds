BEGIN;

-- Treat every profile that exists when this rollout is applied as an already
-- registered account. Newly created profiles get FALSE from the default/trigger.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.profiles
  ALTER COLUMN onboarding_completed SET DEFAULT FALSE;

UPDATE public.profiles
SET onboarding_completed = TRUE
WHERE onboarding_completed IS DISTINCT FROM TRUE;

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

-- Refresh PostgREST after the function is created so named RPC arguments resolve immediately.
NOTIFY pgrst, 'reload schema';

COMMIT;
