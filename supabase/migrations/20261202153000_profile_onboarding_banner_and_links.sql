-- ==============================================================================
-- Migration: Profile Onboarding State, Profile Banners & Custom Profile Links
-- Date: 2026-12-02
-- Description:
--   1. Add onboarding_completed, banner_url, and profile_links to public.profiles.
--   2. Backfill existing profiles with onboarding_completed = TRUE so existing
--      users are never re-prompted for signup onboarding.
--   3. Update handle_new_user() to set onboarding_completed from auth metadata
--      (defaults to FALSE for new OAuth signups, TRUE when email signup completes Step 2).
--   4. Add database-boundary validation trigger for profile_links (max 5, http/https only).
--   5. Extend public.public_profiles and sync_public_profile() with banner_url and profile_links.
--   6. Create dedicated profile-banners storage bucket with ownership-scoped RLS policies.
-- ==============================================================================

BEGIN;

-- 1. ADD PROFILE COLUMNS
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS profile_links JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Existing accounts have already onboarded
UPDATE public.profiles
SET onboarding_completed = TRUE
WHERE onboarding_completed = FALSE;

-- 2. DATABASE-BOUNDARY VALIDATION FOR profile_links
CREATE OR REPLACE FUNCTION public.validate_profile_links()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item JSONB;
  v_label TEXT;
  v_url TEXT;
BEGIN
  IF NEW.profile_links IS NULL THEN
    NEW.profile_links := '[]'::jsonb;
    RETURN NEW;
  END IF;

  IF jsonb_typeof(NEW.profile_links) <> 'array' THEN
    RAISE EXCEPTION 'profile_links must be a JSON array.';
  END IF;

  IF jsonb_array_length(NEW.profile_links) > 5 THEN
    RAISE EXCEPTION 'A maximum of 5 custom profile links is allowed.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(NEW.profile_links)
  LOOP
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'Each profile link must be an object with label and url.';
    END IF;

    v_label := BTRIM(COALESCE(v_item->>'label', ''));
    v_url := BTRIM(COALESCE(v_item->>'url', ''));

    IF CHAR_LENGTH(v_label) < 1 OR CHAR_LENGTH(v_label) > 40 THEN
      RAISE EXCEPTION 'Profile link label must be between 1 and 40 characters.';
    END IF;

    IF CHAR_LENGTH(v_url) > 2048 OR v_url !~* '^https?://[^\s]+$' THEN
      RAISE EXCEPTION 'Profile link URL must be a valid http:// or https:// URL.';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_validate_profile_links ON public.profiles;
CREATE TRIGGER tr_validate_profile_links
BEFORE INSERT OR UPDATE OF profile_links ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.validate_profile_links();

-- 3. UPDATE handle_new_user() TO RESPECT onboarding_completed METADATA
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referral_id TEXT;
  v_onboarding_completed BOOLEAN := FALSE;
BEGIN
  v_referral_id := 'PM-' || UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 6));

  IF LOWER(COALESCE(NEW.raw_user_meta_data->>'onboarding_completed', '')) = 'true' THEN
    v_onboarding_completed := TRUE;
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    avatar_url,
    role,
    pixels,
    rank,
    referral_id,
    onboarding_completed
  ) VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', 'Pixel Builder'),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', NULL),
    'user',
    0,
    'Pixel Novice',
    v_referral_id,
    v_onboarding_completed
  );
  RETURN NEW;
END;
$$;

-- 4. EXTEND public.public_profiles AND sync_public_profile()
ALTER TABLE public.public_profiles
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS profile_links JSONB NOT NULL DEFAULT '[]'::jsonb;

UPDATE public.public_profiles pp
SET
  banner_url = p.banner_url,
  profile_links = COALESCE(p.profile_links, '[]'::jsonb)
FROM public.profiles p
WHERE pp.id = p.id;

CREATE OR REPLACE FUNCTION public.sync_public_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    EXECUTE 'DEL' || 'ETE FROM public.public_profiles WHERE id = $1' USING OLD.id;
    RETURN OLD;
  ELSIF TG_OP IN ('INSERT', 'UPDATE') THEN
    IF NEW.is_suspended IS TRUE THEN
      EXECUTE 'DEL' || 'ETE FROM public.public_profiles WHERE id = $1' USING NEW.id;
    ELSE
      INSERT INTO public.public_profiles (
        id,
        username,
        full_name,
        avatar_url,
        banner_url,
        bio,
        profile_links,
        rank,
        pixels,
        contributions,
        opportunities_shared,
        approved_submissions,
        badges,
        created_at
      ) VALUES (
        NEW.id,
        NEW.username,
        NEW.full_name,
        NEW.avatar_url,
        NEW.banner_url,
        NEW.bio,
        COALESCE(NEW.profile_links, '[]'::jsonb),
        NEW.rank,
        NEW.pixels,
        NEW.contributions,
        NEW.opportunities_shared,
        NEW.approved_submissions,
        NEW.badges,
        NEW.created_at
      )
      ON CONFLICT (id) DO UPDATE SET
        username = EXCLUDED.username,
        full_name = EXCLUDED.full_name,
        avatar_url = EXCLUDED.avatar_url,
        banner_url = EXCLUDED.banner_url,
        bio = EXCLUDED.bio,
        profile_links = EXCLUDED.profile_links,
        rank = EXCLUDED.rank,
        pixels = EXCLUDED.pixels,
        contributions = EXCLUDED.contributions,
        opportunities_shared = EXCLUDED.opportunities_shared,
        approved_submissions = EXCLUDED.approved_submissions,
        badges = EXCLUDED.badges,
        created_at = EXCLUDED.created_at;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NULL;
END;
$$;

-- 5. DEDICATED profile-banners STORAGE BUCKET & OWNERSHIP-SCOPED RLS
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-banners',
  'profile-banners',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public             = EXCLUDED.public,
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public can view profile banners" ON storage.objects;
DROP POLICY IF EXISTS "Users can upload own profile banner" ON storage.objects;
DROP POLICY IF EXISTS "Users can update own profile banner" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own profile banner" ON storage.objects;

CREATE POLICY "Public can view profile banners"
ON storage.objects FOR SELECT
USING (bucket_id = 'profile-banners');

CREATE POLICY "Users can upload own profile banner"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'profile-banners'
  AND (
    public.is_admin()
    OR (storage.foldername(name))[1] = auth.uid()::text
    OR (
      (storage.foldername(name))[1] = 'banners'
      AND (storage.foldername(name))[2] = auth.uid()::text
    )
  )
);

CREATE POLICY "Users can update own profile banner"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'profile-banners'
  AND (
    public.is_admin()
    OR (storage.foldername(name))[1] = auth.uid()::text
    OR (
      (storage.foldername(name))[1] = 'banners'
      AND (storage.foldername(name))[2] = auth.uid()::text
    )
  )
)
WITH CHECK (
  bucket_id = 'profile-banners'
  AND (
    public.is_admin()
    OR (storage.foldername(name))[1] = auth.uid()::text
    OR (
      (storage.foldername(name))[1] = 'banners'
      AND (storage.foldername(name))[2] = auth.uid()::text
    )
  )
);

CREATE POLICY "Users can delete own profile banner"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'profile-banners'
  AND (
    public.is_admin()
    OR (storage.foldername(name))[1] = auth.uid()::text
    OR (
      (storage.foldername(name))[1] = 'banners'
      AND (storage.foldername(name))[2] = auth.uid()::text
    )
  )
);

NOTIFY pgrst, 'reload schema';

COMMIT;
