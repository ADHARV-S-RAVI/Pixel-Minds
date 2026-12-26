import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User as SupabaseAuthUser, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { User } from '../types';
import { getUserProfile, createUserProfile, updateUserProfile, generateUniqueUsername, sanitizeProfileLinks } from '../services/users';
import { recordReferralSignup } from '../services/referrals';
import { disablePush } from '../services/webPush';
import { notifyPixelChange } from '../services/notifications';
import { getAuthRedirectUrl } from '../utils/authRedirect';
import { validateFullName, validateUsername } from '../utils/moderation';
import { isRecentlyCreatedAccount } from '../utils/account';

// User interface bridging Supabase Auth User with legacy uid/id properties
export interface AuthUser extends SupabaseAuthUser {
  uid: string;
  photoURL?: string;
  displayName?: string;
}

export interface AuthContextType {
  currentUser: AuthUser | null;
  userData: User | null;
  user: AuthUser | null;
  userProfile: User | null;
  loading: boolean;
  loginWithGoogle: (targetRedirect?: string, callbackPath?: string) => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  signupWithEmail: (
    email: string,
    pass: string,
    name: string,
    username?: string,
    studentDetails?: {
      college?: string;
      course?: string;
      yearOfStudy?: string;
      branch?: string;
    }
  ) => Promise<{ needsEmailVerification: boolean; user?: any }>;
  verifySignupOtp: (
    email: string,
    token: string,
    name?: string,
    username?: string,
    studentDetails?: {
      college?: string;
      course?: string;
      yearOfStudy?: string;
      branch?: string;
    }
  ) => Promise<{ user: any; session: any }>;
  resendSignupOtp: (email: string) => Promise<void>;
  verifyRecoveryOtp: (email: string, token: string) => Promise<{ user: any; session: any }>;
  resetPasswordForEmail: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  logout: (scope?: 'local' | 'global' | 'others') => Promise<void>;
  refreshProfile: () => Promise<void>;
  incrementPixels: (delta: number, actionName?: string, reasonText?: string, idempotencyKey?: string) => Promise<void> | void;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  userData: null,
  user: null,
  userProfile: null,
  loading: true,
  loginWithGoogle: async (_targetRedirect?: string, _callbackPath?: string) => {},
  loginWithEmail: async () => {},
  signupWithEmail: async () => ({ needsEmailVerification: false }),
  verifySignupOtp: async () => ({ user: null, session: null }),
  resendSignupOtp: async () => {},
  verifyRecoveryOtp: async () => ({ user: null, session: null }),
  resetPasswordForEmail: async () => {},
  updatePassword: async () => {},
  logout: async () => {},
  refreshProfile: async () => {},
  incrementPixels: (_delta: number, _actionName?: string, _reasonText?: string, _idempotencyKey?: string) => {},
});

const OAUTH_IN_PROGRESS_KEY = 'pm_oauth_in_progress';
const OAUTH_STARTED_AT_KEY = 'pm_oauth_started_at';
const OAUTH_FLAG_MAX_AGE_MS = 2 * 60 * 1000;

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const currentUserRef = useRef<AuthUser | null>(null);
  const userDataRef = useRef<User | null>(null);
  const inFlightProfileLoadsRef = useRef<Map<string, Promise<User | null>>>(new Map());
  const oauthStartInFlightRef = useRef(false);
  const syncChainRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    userDataRef.current = userData;
  }, [userData]);

  const setOAuthInProgressFlag = () => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem('pm_oauth_in_progress', 'true');
      sessionStorage.setItem('pm_oauth_started_at', String(Date.now()));
      localStorage.removeItem('pm_oauth_in_progress');
      localStorage.removeItem('pm_oauth_started_at');
    } catch {
      // Ignore storage access errors
    }
  };

  const clearOAuthInProgressFlag = () => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.removeItem('pm_oauth_in_progress');
      sessionStorage.removeItem('pm_oauth_started_at');
      localStorage.removeItem('pm_oauth_in_progress');
      localStorage.removeItem('pm_oauth_started_at');
    } catch {
      // Ignore storage access errors
    }
  };

  // Helper to format Supabase user with backward-compatible uid
  const formatAuthUser = (sbUser: SupabaseAuthUser): AuthUser => {
    return {
      ...sbUser,
      uid: sbUser.id,
      displayName: sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || (sbUser.user_metadata?.username ? `@${sbUser.user_metadata.username}` : (sbUser.email ? sbUser.email.split('@')[0] : 'Pixel Member')),
      photoURL: sbUser.user_metadata?.avatar_url || sbUser.user_metadata?.picture || ''
    };
  };

  // Helper to check if an email user has not yet verified their email OTP
  const isEmailUnconfirmed = (sbUser: SupabaseAuthUser): boolean => {
    const isEmailUser = !sbUser.app_metadata?.provider || sbUser.app_metadata?.provider === 'email';
    const isConfirmed = Boolean(sbUser.email_confirmed_at || (sbUser as any).confirmed_at);
    return isEmailUser && !isConfirmed;
  };

  // Helper to automatically attribute referral code if available
  const handleReferralAttribution = async (uid: string, authUser?: SupabaseAuthUser) => {
    if (typeof window === 'undefined') return;
    if (!isRecentlyCreatedAccount(authUser)) return;
    try {
      const onboardedKey = `pm_ref_onboarded_${uid}`;
      const hasOnboarded = localStorage.getItem(onboardedKey) === 'true' || (authUser as any)?.user_metadata?.referral_onboarded;
      const pendingRef = sessionStorage.getItem('pm_ref_code') || localStorage.getItem('pm_ref_code');

      if (!hasOnboarded && pendingRef && pendingRef.trim()) {
        const res = await recordReferralSignup(pendingRef.trim(), uid);
        if (res.success || res.message?.toLowerCase().includes('already') || res.message?.toLowerCase().includes('self-referral')) {
          localStorage.setItem(onboardedKey, 'true');
          sessionStorage.removeItem('pm_ref_code');
          localStorage.removeItem('pm_ref_code');
        }
      }
    } catch (refErr) {
      console.warn('[AuthContext] Automatic referral attribution note:', refErr);
    }
  };

  // Fetch user profile with retry polling to allow Postgres trigger (handle_new_user) to commit on new signups.
  // Deduplicates concurrent fetches for the same user ID when no extraDetails override is provided.
  const fetchProfileWithRetry = async (
    uid: string,
    authUser?: SupabaseAuthUser,
    extraDetails?: {
      college?: string;
      course?: string;
      yearOfStudy?: string;
      branch?: string;
      name?: string;
      username?: string;
    },
    maxAttempts = 5
  ): Promise<User | null> => {
    if (!extraDetails) {
      const existingPromise = inFlightProfileLoadsRef.current.get(uid);
      if (existingPromise) {
        return existingPromise;
      }
    }

    const loadPromise = (async (): Promise<User | null> => {
      const retryDelays = [250, 400, 600, 800];
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const profile = await getUserProfile(uid);
          if (profile) {
            const profileUpdates: Partial<User> = {};
            if (profile.displayName && !validateFullName(profile.displayName).valid) {
              profile.displayName = 'Pixel Builder';
              profileUpdates.displayName = 'Pixel Builder';
            }
            if (Object.keys(profileUpdates).length > 0) {
              await updateUserProfile(uid, profileUpdates).catch(() => {});
            }
            await handleReferralAttribution(uid, authUser);
            return profile;
          }
          if (attempt < maxAttempts) {
            const delay = retryDelays[Math.min(attempt - 1, retryDelays.length - 1)];
            await new Promise((resolve) => setTimeout(resolve, delay));
          }
        } catch (e) {
          console.warn(`[fetchProfileWithRetry] Attempt ${attempt} failed:`, e);
        }
      }

      // Fallback: If DB trigger hasn't populated profile yet, attempt safe non-overwriting creation
      if (authUser && isRecentlyCreatedAccount(authUser)) {
        try {
          const rawName = extraDetails?.name || authUser.user_metadata?.full_name || authUser.user_metadata?.name || '';
          const safeName = rawName && validateFullName(rawName).valid ? rawName.trim() : 'Pixel Builder';
          const rawDesired = (extraDetails?.username || authUser.user_metadata?.username || '').toLowerCase().trim();
          const desired = rawDesired && validateUsername(rawDesired).valid ? rawDesired : '';
          const autoUsername = desired || (await generateUniqueUsername(authUser.email, safeName));

          const profile = await createUserProfile(uid, {
            email: authUser.email || '',
            displayName: safeName,
            username: autoUsername || undefined,
            photoURL: authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || '',
            college: extraDetails?.college || authUser.user_metadata?.college,
            course: extraDetails?.course || authUser.user_metadata?.course,
            yearOfStudy: extraDetails?.yearOfStudy || authUser.user_metadata?.year_of_study,
            branch: extraDetails?.branch || authUser.user_metadata?.branch,
            onboardingCompleted: false
          });
          await handleReferralAttribution(uid, authUser);
          return profile;
        } catch (err) {
          console.error('[fetchProfileWithRetry] Fallback creation note:', err);
        }
      }
      return null;
    })();

    if (!extraDetails) {
      inFlightProfileLoadsRef.current.set(uid, loadPromise);
    }

    try {
      return await loadPromise;
    } finally {
      if (!extraDetails) {
        inFlightProfileLoadsRef.current.delete(uid);
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const pendingTimers = new Set<ReturnType<typeof setTimeout>>();
    let recoverOAuthSession: (() => void) | null = null;

    // Check if an OAuth exchange or callback is actively in progress
    const checkOAuthInProgress = () => {
      if (typeof window === 'undefined') return false;
      try {
        const url = new URL(window.location.href);
        const hasCode = url.searchParams.has('code');
        const hasTokenInHash = url.hash.includes('access_token=');

        // Clean up any legacy localStorage flag from earlier builds so it cannot trap future sessions
        localStorage.removeItem(OAUTH_IN_PROGRESS_KEY);
        localStorage.removeItem(OAUTH_STARTED_AT_KEY);
        const hasStoredFlag = sessionStorage.getItem(OAUTH_IN_PROGRESS_KEY) === 'true';
        const startedAt = Number(sessionStorage.getItem(OAUTH_STARTED_AT_KEY));
        const flagAge = Date.now() - startedAt;
        const storedOAuth = hasStoredFlag && Number.isFinite(startedAt) && flagAge >= 0 && flagAge <= OAUTH_FLAG_MAX_AGE_MS;
        if (hasStoredFlag && !storedOAuth) clearOAuthInProgressFlag();

        const hasError = url.searchParams.has('error') || url.hash.includes('error=');
        if (hasError && !window.location.pathname.includes('reset-password')) {
          const errorDesc = url.searchParams.get('error_description') || url.searchParams.get('error') || 'Authentication failed or was cancelled.';
          console.warn('[AuthContext] OAuth error in URL:', errorDesc);
          try {
            sessionStorage.setItem(
              'pm_oauth_error',
              /state not found|expired/i.test(errorDesc)
                ? 'Google sign-in expired before it completed. Start Google sign-in again in this tab.'
                : errorDesc
            );
          } catch {
            // Error display is best-effort when browser storage is unavailable.
          }
          clearOAuthInProgressFlag();
          url.searchParams.delete('error');
          url.searchParams.delete('error_code');
          url.searchParams.delete('error_description');
          window.history.replaceState(null, '', url.pathname + (url.search ? url.search : '') + url.hash);
          return false;
        }

        if (hasCode || hasTokenInHash) {
          setOAuthInProgressFlag();
          return true;
        }
        return storedOAuth;
      } catch {
        return false;
      }
    };

    const armFallbackTimer = () => {
      if (fallbackTimer) return;
      fallbackTimer = setTimeout(() => {
        fallbackTimer = null;
        if (!isMounted) return;
        if (recoverOAuthSession) {
          recoverOAuthSession();
        } else {
          clearOAuthInProgressFlag();
          setLoading(false);
        }
      }, 15000);
    };

    const disarmFallbackTimer = () => {
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    if (checkOAuthInProgress()) {
      armFallbackTimer();
    }

    // Serialized session synchronization: avoids duplicate concurrent profile fetches and auth-lock deadlocks
    const syncSession = async (event: string, session: Session | null) => {
      if (!isMounted) return;

      if (session?.user) {
        // Enforce email verification for email provider accounts
        if (isEmailUnconfirmed(session.user)) {
          console.warn('[AuthContext] Unverified email user session detected. Signing out.');
          await supabase.auth.signOut().catch(() => {});
          if (isMounted) {
            setCurrentUser(null);
            setUserData(null);
            clearOAuthInProgressFlag();
            disarmFallbackTimer();
            setLoading(false);
          }
          return;
        }

        // Skip redundant profile refetches on token refresh or metadata update when already loaded
        const alreadyLoadedSameUser =
          currentUserRef.current?.id === session.user.id && userDataRef.current !== null;

        if ((event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') && alreadyLoadedSameUser) {
          const authUser = formatAuthUser(session.user);
          setCurrentUser(authUser);
          clearOAuthInProgressFlag();
          disarmFallbackTimer();
          setLoading(false);
          return;
        }

        // Establish user profile first, then set currentUser to avoid page-level race conditions
        const profile = await fetchProfileWithRetry(session.user.id, session.user);
        if (!isMounted) return;

        if (profile) {
          setUserData(profile);
        }
        const authUser = formatAuthUser(session.user);
        setCurrentUser(authUser);

        clearOAuthInProgressFlag();
        disarmFallbackTimer();
        setLoading(false);
      } else {
        if (event === 'SIGNED_OUT') {
          clearOAuthInProgressFlag();
          disarmFallbackTimer();
          setCurrentUser(null);
          setUserData(null);
          setLoading(false);
        } else {
          // If OAuth PKCE exchange is in flight, keep loading until exchange completes or safety timer fires
          const oauthActive = checkOAuthInProgress();
          if (oauthActive) {
            armFallbackTimer();
          } else {
            clearOAuthInProgressFlag();
            disarmFallbackTimer();
            setCurrentUser(null);
            setUserData(null);
            setLoading(false);
          }
        }
      }
    };

    const enqueueSessionSync = (event: string, session: Session | null) => {
      syncChainRef.current = syncChainRef.current
        .then(() => syncSession(event, session))
        .catch((err) => {
          console.error('[AuthContext] Session sync error:', err);
          if (isMounted && !checkOAuthInProgress()) {
            setLoading(false);
          }
        });
    };

    recoverOAuthSession = () => {
      void supabase.auth.getSession().then(({ data, error }) => {
        if (!isMounted) return;
        if (!error && data.session) {
          enqueueSessionSync('INITIAL_SESSION', data.session);
          return;
        }
        if (error) console.error('[AuthContext] Failed to recover OAuth session:', error.message);
        else console.warn('[AuthContext] OAuth callback ended without an active session.');
        clearOAuthInProgressFlag();
        disarmFallbackTimer();
        setCurrentUser(null);
        setUserData(null);
        setLoading(false);
      }).catch((error) => {
        if (!isMounted) return;
        console.error('[AuthContext] Failed to recover OAuth session:', error);
        clearOAuthInProgressFlag();
        disarmFallbackTimer();
        setCurrentUser(null);
        setUserData(null);
        setLoading(false);
      });
    };

    // 1. Listen to Supabase auth state changes (defer async work out of the synchronous callback)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      const timer = setTimeout(() => {
        pendingTimers.delete(timer);
        if (isMounted) {
          enqueueSessionSync(event, session);
        }
      }, 0);
      pendingTimers.add(timer);
    });

    // 2. Also check active session in storage
    const initSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (isMounted) {
          enqueueSessionSync('INITIAL_SESSION', session);
        }
      } catch (err) {
        console.error('Error initializing auth session:', err);
        if (isMounted) {
          clearOAuthInProgressFlag();
          disarmFallbackTimer();
          setLoading(false);
        }
      }
    };

    initSession();

    return () => {
      isMounted = false;
      disarmFallbackTimer();
      pendingTimers.forEach((t) => clearTimeout(t));
      pendingTimers.clear();
      subscription.unsubscribe();
    };
  }, []);

  const loginWithGoogle = async (targetRedirect?: string, callbackPath = '/') => {
    if (oauthStartInFlightRef.current) return;
    oauthStartInFlightRef.current = true;
    if (targetRedirect) {
      sessionStorage.setItem('pm_auth_redirect', targetRedirect);
      localStorage.setItem('pm_auth_redirect', targetRedirect);
    }
    setOAuthInProgressFlag();

    const redirectUrl = getAuthRedirectUrl(callbackPath);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: { prompt: 'select_account' }
        }
      });
      if (error) throw error;
      // The full-page redirect normally unloads this page; release the guard if it does not.
      window.setTimeout(() => { oauthStartInFlightRef.current = false; }, 5000);
    } catch (error) {
      oauthStartInFlightRef.current = false;
      clearOAuthInProgressFlag();
      throw error;
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: pass
    });
    if (error) throw error;
    if (data.user) {
      // Disallow unverified email accounts from logging in
      if (isEmailUnconfirmed(data.user)) {
        await supabase.auth.signOut();
        throw new Error('Please verify your email before signing in. Check your inbox for the 6-digit verification code.');
      }

      const profile = await fetchProfileWithRetry(data.user.id, data.user);
      if (profile) {
        setUserData(profile);
      }
      const authUser = formatAuthUser(data.user);
      setCurrentUser(authUser);
    }
  };

  const signupWithEmail = async (
    email: string,
    pass: string,
    name: string,
    username?: string,
    studentDetails?: {
      college?: string;
      course?: string;
      yearOfStudy?: string;
      branch?: string;
    }
  ) => {
    const emailRedirectTo = getAuthRedirectUrl('/');
    const cleanUsername = username ? username.toLowerCase().trim() : undefined;

    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password: pass,
      options: {
        emailRedirectTo,
        data: {
          full_name: name,
          name: name,
          username: cleanUsername,
          college: studentDetails?.college || '',
          course: studentDetails?.course || '',
          year_of_study: studentDetails?.yearOfStudy || '',
          branch: studentDetails?.branch || '',
          onboarding_completed: false
        }
      }
    });
    if (error) throw error;

    // Under no circumstances should newly registered email accounts be signed in before OTP verification
    if (data.session) {
      await supabase.auth.signOut();
    }
    setCurrentUser(null);
    setUserData(null);

    return { needsEmailVerification: true, user: data.user };
  };

  const verifySignupOtp = async (
    email: string,
    token: string,
    name?: string,
    username?: string,
    studentDetails?: {
      college?: string;
      course?: string;
      yearOfStudy?: string;
      branch?: string;
    }
  ) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: 'signup'
    });
    if (error) throw error;

    if (data.user) {
      const pendingProfile = await fetchProfileWithRetry(data.user.id, data.user);
      if (!pendingProfile) throw new Error('Your profile is still being prepared. Please retry verification.');
      const cleanUsername = username ? username.toLowerCase().trim() : undefined;
      const { completeUserOnboarding } = await import('../services/users');
      await completeUserOnboarding({
        displayName: name || data.user.user_metadata?.full_name || data.user.user_metadata?.name || '',
        username: cleanUsername || data.user.user_metadata?.username || '',
        college: studentDetails?.college || '',
        course: studentDetails?.course || '',
        yearOfStudy: studentDetails?.yearOfStudy || '',
        branch: studentDetails?.branch || ''
      });
      const profile = await fetchProfileWithRetry(data.user.id, data.user);
      if (!profile?.onboardingCompleted) throw new Error('Profile registration could not be confirmed. Please try again.');
      setUserData(profile);
      const authUser = formatAuthUser(data.user);
      setCurrentUser(authUser);
    }
    return data as { user: any; session: any };
  };

  const resendSignupOtp = async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase()
    });
    if (error) throw error;
  };

  const verifyRecoveryOtp = async (email: string, token: string) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: 'recovery'
    });
    if (error) throw error;
    if (data.user) {
      const authUser = formatAuthUser(data.user);
      setCurrentUser(authUser);
    }
    return data as { user: any; session: any };
  };

  const resetPasswordForEmail = async (email: string) => {
    const redirectTo = getAuthRedirectUrl('/reset-password');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });
    if (error) throw error;
  };

  const logout = async (scope: 'local' | 'global' | 'others' = 'local') => {
    clearOAuthInProgressFlag();
    if (scope !== 'others' && typeof window !== 'undefined') {
      sessionStorage.removeItem('pm_auth_redirect');
      localStorage.removeItem('pm_auth_redirect');
      sessionStorage.removeItem('pm_google_signup_pending');
      localStorage.removeItem('pm_google_signup_pending');
    }
    if (scope !== 'others') await disablePush('logout').catch(() => {});
    const { error } = await supabase.auth.signOut({ scope });
    if (error) throw error;
    if (scope !== 'others') {
      setCurrentUser(null);
      setUserData(null);
    }
  };

  const refreshProfile = async () => {
    if (currentUser?.id) {
      const freshProfile = await getUserProfile(currentUser.id);
      if (freshProfile) {
        setUserData(freshProfile);
      }
    }
  };

  // Real-time listener for profile balance and data changes from Supabase
  useEffect(() => {
    if (!currentUser?.id) return;

    let isSubscribed = true;
    const channelName = `profile-updates-${currentUser.id}-${Date.now()}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${currentUser.id}`
        },
        (payload: any) => {
          if (!isSubscribed) return;
          const updatedRow = payload?.new;
          if (updatedRow && updatedRow.id === currentUser.id) {
            setUserData((prev) => {
              if (prev && typeof updatedRow.pixels === 'number' && typeof prev.pixels === 'number') {
                const diff = updatedRow.pixels - prev.pixels;
                if (diff !== 0) {
                  notifyPixelChange({
                    userId: currentUser.id,
                    amount: diff,
                    actionName: diff > 0 ? 'Pixel Activity' : 'Pixel Deduction'
                  }).catch(() => {});
                }
              }
              if (!prev) {
                return {
                  id: updatedRow.id,
                  email: updatedRow.email || currentUser.email || '',
                  displayName: updatedRow.full_name || (updatedRow.username ? `@${updatedRow.username}` : (currentUser.displayName || 'Pixel Member')),
                  username: updatedRow.username || undefined,
                  photoURL: updatedRow.avatar_url || currentUser.photoURL || '',
                  bannerUrl: updatedRow.banner_url || '',
                  role: updatedRow.role || 'user',
                  pixels: updatedRow.pixels ?? 0,
                  status: updatedRow.is_suspended ? 'suspended' : 'active',
                  isDeactivated: Boolean(updatedRow.is_deactivated),
                  deactivatedAt: updatedRow.deactivated_at || null,
                  bio: updatedRow.bio || '',
                  profileLinks: sanitizeProfileLinks(updatedRow.profile_links),
                  onboardingCompleted: updatedRow.onboarding_completed === true,
                  opportunitiesShared: updatedRow.opportunities_shared ?? 0,
                  approvedSubmissions: updatedRow.approved_submissions ?? 0,
                  referrals: updatedRow.referrals ?? 0,
                  contributions: updatedRow.contributions ?? 0,
                  badges: updatedRow.badges || [],
                  referralId: updatedRow.referral_id || '',
                  college: updatedRow.college || '',
                  course: updatedRow.course || '',
                  yearOfStudy: updatedRow.year_of_study || '',
                  branch: updatedRow.branch || '',
                  createdAt: new Date(updatedRow.created_at || Date.now()).getTime()
                };
              }

              return {
                ...prev,
                pixels: typeof updatedRow.pixels === 'number' ? updatedRow.pixels : prev.pixels,
                bio: updatedRow.bio ?? prev.bio,
                username: updatedRow.username ?? prev.username,
                role: updatedRow.role ?? prev.role,
                displayName: updatedRow.full_name ?? prev.displayName,
                photoURL: updatedRow.avatar_url ?? prev.photoURL,
                bannerUrl: updatedRow.banner_url !== undefined ? (updatedRow.banner_url || '') : prev.bannerUrl,
                profileLinks: updatedRow.profile_links !== undefined ? sanitizeProfileLinks(updatedRow.profile_links) : prev.profileLinks,
                onboardingCompleted: updatedRow.onboarding_completed !== undefined ? updatedRow.onboarding_completed === true : prev.onboardingCompleted,
                status: updatedRow.is_suspended ? 'suspended' : 'active',
                isDeactivated: updatedRow.is_deactivated !== undefined ? Boolean(updatedRow.is_deactivated) : prev.isDeactivated,
                deactivatedAt: updatedRow.deactivated_at !== undefined ? (updatedRow.deactivated_at || null) : prev.deactivatedAt,
                opportunitiesShared: updatedRow.opportunities_shared ?? prev.opportunitiesShared,
                approvedSubmissions: updatedRow.approved_submissions ?? prev.approvedSubmissions,
                referrals: updatedRow.referrals ?? prev.referrals,
                contributions: updatedRow.contributions ?? prev.contributions,
                badges: updatedRow.badges ?? prev.badges,
                college: updatedRow.college ?? prev.college,
                course: updatedRow.course ?? prev.course,
                yearOfStudy: updatedRow.year_of_study ?? prev.yearOfStudy,
                branch: updatedRow.branch ?? prev.branch
              };
            });
          }
        }
      )
      .subscribe(() => {
        // Connected to postgres_changes
      });

    return () => {
      isSubscribed = false;
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id]);

  const incrementPixels = (delta: number, actionName?: string, reasonText?: string, idempotencyKey?: string) => {
    if (!currentUser?.id) return;

    // Trigger instant notification popup and bell notification
    if (delta !== 0) {
      notifyPixelChange({
        userId: currentUser.id,
        amount: delta,
        actionName: actionName || (delta > 0 ? 'Pixel Reward' : 'Pixel Adjustment'),
        reason: reasonText
      }).catch(() => {});
    }

    // Apply optimistic UI increment for immediate responsiveness
    setUserData((prev) => {
      if (!prev) return prev;
      const updatedPixels = Math.max(0, (prev.pixels || 0) + delta);
      return { ...prev, pixels: updatedPixels };
    });

    // Reconcile with verified database state backed by ledger
    (async () => {
      try {
        // If an explicit post reward was targeted, trigger server-verified RPC
        if (idempotencyKey && (idempotencyKey.startsWith('feed_post_') || idempotencyKey.startsWith('feed_hackathon_'))) {
          const postId = idempotencyKey.replace('feed_post_', '').replace('feed_hackathon_', '');
          await (supabase.rpc as any)('reward_community_post_creation', {
            p_post_id: postId
          });
        }

        // Fetch source-of-truth profile balance from Supabase (never blindly override via client update)
        await refreshProfile();
      } catch (err) {
        console.warn('[incrementPixels] Sync note:', err);
        // On error, reconcile UI to verified database balance
        await refreshProfile().catch(() => {});
      }
    })();
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userData,
        user: currentUser,
        userProfile: userData,
        loading,
        loginWithGoogle,
        loginWithEmail,
        signupWithEmail,
        verifySignupOtp,
        resendSignupOtp,
        verifyRecoveryOtp,
        resetPasswordForEmail,
        updatePassword,
        logout,
        refreshProfile,
        incrementPixels
      }}
    >
      {!loading ? (
        children
      ) : (
        <div className="flex h-screen items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-slate-200 border-t-sky-500"></div>
        </div>
      )}
    </AuthContext.Provider>
  );
};
