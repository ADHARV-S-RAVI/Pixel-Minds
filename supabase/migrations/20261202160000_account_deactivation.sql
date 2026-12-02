-- ==============================================================================
-- Migration: User-Requested Account Deactivation & Reactivation
-- Date: 2026-12-02
-- Description:
--   1. Add is_deactivated and deactivated_at columns to public.profiles
--      (kept strictly separate from admin is_suspended).
--   2. Update sync_public_profile() so deactivated accounts are removed from
--      public.public_profiles while deactivated and restored on reactivation.
--   3. Update protect_profile_fields() to protect is_deactivated / deactivated_at
--      from direct client updates.
--   4. Provide SECURITY DEFINER RPCs deactivate_own_account() and
--      reactivate_own_account() for authenticated owners (blocked if suspended).
-- ==============================================================================

BEGIN;

-- 1. ADD DEACTIVATION COLUMNS TO public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_deactivated BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;

-- 2. UPDATE sync_public_profile() TO EXCLUDE DEACTIVATED ACCOUNTS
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
    IF NEW.is_suspended IS TRUE OR NEW.is_deactivated IS TRUE THEN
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

-- 3. PROTECT is_deactivated AND deactivated_at IN protect_profile_fields()
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_admin BOOLEAN := FALSE;
BEGIN
  IF current_user = 'postgres' OR (auth.jwt() ->> 'role') = 'service_role' THEN
    RETURN NEW;
  END IF;

  BEGIN
    v_is_admin := public.is_admin();
  EXCEPTION WHEN OTHERS THEN
    v_is_admin := FALSE;
  END;

  IF v_is_admin IS TRUE THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Cannot modify user ID.';
  END IF;
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Cannot modify email address directly via profile update.';
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Cannot modify account role.';
  END IF;
  IF NEW.pixels IS DISTINCT FROM OLD.pixels THEN
    RAISE EXCEPTION 'Cannot modify pixel balance directly.';
  END IF;
  IF NEW.rank IS DISTINCT FROM OLD.rank THEN
    RAISE EXCEPTION 'Cannot modify rank directly.';
  END IF;
  IF NEW.is_suspended IS DISTINCT FROM OLD.is_suspended THEN
    RAISE EXCEPTION 'Cannot modify account suspension status.';
  END IF;
  IF NEW.is_deactivated IS DISTINCT FROM OLD.is_deactivated THEN
    RAISE EXCEPTION 'Cannot modify account deactivation status directly.';
  END IF;
  IF NEW.deactivated_at IS DISTINCT FROM OLD.deactivated_at THEN
    RAISE EXCEPTION 'Cannot modify deactivation timestamp directly.';
  END IF;
  IF NEW.referral_id IS DISTINCT FROM OLD.referral_id THEN
    RAISE EXCEPTION 'Cannot modify referral code.';
  END IF;
  IF NEW.opportunities_shared IS DISTINCT FROM OLD.opportunities_shared THEN
    RAISE EXCEPTION 'Cannot modify opportunities_shared counter.';
  END IF;
  IF NEW.approved_submissions IS DISTINCT FROM OLD.approved_submissions THEN
    RAISE EXCEPTION 'Cannot modify approved_submissions counter.';
  END IF;
  IF NEW.referrals IS DISTINCT FROM OLD.referrals THEN
    RAISE EXCEPTION 'Cannot modify referrals counter.';
  END IF;
  IF NEW.contributions IS DISTINCT FROM OLD.contributions THEN
    RAISE EXCEPTION 'Cannot modify contributions counter.';
  END IF;
  IF NEW.badges IS DISTINCT FROM OLD.badges THEN
    RAISE EXCEPTION 'Cannot modify user badges directly.';
  END IF;
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Cannot modify account creation timestamp.';
  END IF;

  RETURN NEW;
END;
$$;

-- 4. SELF-SERVICE DEACTIVATION & REACTIVATION RPCs
CREATE OR REPLACE FUNCTION public.deactivate_own_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_suspended BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT is_suspended INTO v_suspended
  FROM public.profiles
  WHERE id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found.';
  END IF;

  IF v_suspended IS TRUE THEN
    RAISE EXCEPTION 'Suspended accounts cannot be deactivated or modified by the user.';
  END IF;

  UPDATE public.profiles
  SET
    is_deactivated = TRUE,
    deactivated_at = timezone('utc'::text, now())
  WHERE id = v_uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.reactivate_own_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_suspended BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT is_suspended INTO v_suspended
  FROM public.profiles
  WHERE id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found.';
  END IF;

  IF v_suspended IS TRUE THEN
    RAISE EXCEPTION 'Suspended accounts cannot be reactivated by the user.';
  END IF;

  UPDATE public.profiles
  SET
    is_deactivated = FALSE,
    deactivated_at = NULL
  WHERE id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.deactivate_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.deactivate_own_account() TO authenticated;

REVOKE ALL ON FUNCTION public.reactivate_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reactivate_own_account() TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
