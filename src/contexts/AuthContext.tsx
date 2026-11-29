import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import type { User as SupabaseAuthUser } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import type { User } from "../types";
import {
  getUserProfile,
  createUserProfile,
  updateUserProfile,
  generateUniqueUsername,
} from "../services/users";
import { recordReferralSignup } from "../services/referrals";
import { notifyPixelChange } from "../services/notifications";
import { getAuthRedirectUrl } from "../utils/authRedirect";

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
  loginWithGoogle: (targetRedirect?: string) => Promise<void>;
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
    },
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
    },
  ) => Promise<{ user: any; session: any }>;
  resendSignupOtp: (email: string) => Promise<void>;
  verifyRecoveryOtp: (
    email: string,
    token: string,
  ) => Promise<{ user: any; session: any }>;
  resetPasswordForEmail: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  incrementPixels: (
    delta: number,
    actionName?: string,
    reasonText?: string,
    idempotencyKey?: string,
  ) => Promise<void> | void;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  userData: null,
  user: null,
  userProfile: null,
  loading: true,
  loginWithGoogle: async (_targetRedirect?: string) => {},
  loginWithEmail: async () => {},
  signupWithEmail: async () => ({ needsEmailVerification: false }),
  verifySignupOtp: async () => ({ user: null, session: null }),
  resendSignupOtp: async () => {},
  verifyRecoveryOtp: async () => ({ user: null, session: null }),
  resetPasswordForEmail: async () => {},
  updatePassword: async () => {},
  logout: async () => {},
  refreshProfile: async () => {},
  incrementPixels: (
    _delta: number,
    _actionName?: string,
    _reasonText?: string,
    _idempotencyKey?: string,
  ) => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const currentUserRef = useRef<AuthUser | null>(null);
  const userDataRef = useRef<User | null>(null);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    userDataRef.current = userData;
  }, [userData]);

  const clearOAuthInProgressFlag = () => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.removeItem('pm_oauth_in_progress');
      localStorage.removeItem('pm_oauth_in_progress');
    } catch {
      // Ignore storage access errors
    }
  };

  // Helper to format Supabase user with backward-compatible uid
  const formatAuthUser = (sbUser: SupabaseAuthUser): AuthUser => {
    return {
      ...sbUser,
      uid: sbUser.id,
      displayName:
        sbUser.user_metadata?.full_name ||
        sbUser.user_metadata?.name ||
        (sbUser.user_metadata?.username
          ? `@${sbUser.user_metadata.username}`
          : sbUser.email
            ? sbUser.email.split("@")[0]
            : "Pixel Member"),
      photoURL:
        sbUser.user_metadata?.avatar_url || sbUser.user_metadata?.picture || "",
    };
  };

  // Helper to check if an email user has not yet verified their email OTP
  const isEmailUnconfirmed = (sbUser: SupabaseAuthUser): boolean => {
    const isEmailUser =
      !sbUser.app_metadata?.provider ||
      sbUser.app_metadata?.provider === "email";
    const isConfirmed = Boolean(
      sbUser.email_confirmed_at || (sbUser as any).confirmed_at,
    );
    return isEmailUser && !isConfirmed;
  };

  // Helper to automatically attribute referral code if available
  const handleReferralAttribution = async (
    uid: string,
    authUser?: SupabaseAuthUser,
  ) => {
    if (typeof window === "undefined") return;
    try {
      const onboardedKey = `pm_ref_onboarded_${uid}`;
      const hasOnboarded =
        localStorage.getItem(onboardedKey) === "true" ||
        (authUser as any)?.user_metadata?.referral_onboarded;
      const pendingRef =
        sessionStorage.getItem("pm_ref_code") ||
        localStorage.getItem("pm_ref_code");

      if (!hasOnboarded && pendingRef && pendingRef.trim()) {
        const res = await recordReferralSignup(pendingRef.trim(), uid);
        if (
          res.success ||
          res.message?.toLowerCase().includes("already") ||
          res.message?.toLowerCase().includes("self-referral")
        ) {
          localStorage.setItem(onboardedKey, "true");
          sessionStorage.removeItem("pm_ref_code");
          localStorage.removeItem("pm_ref_code");
        }
      }
    } catch (refErr) {
      console.warn(
        "[AuthContext] Automatic referral attribution note:",
        refErr,
      );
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
    maxAttempts = 3,
  ): Promise<User | null> => {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const profile = await getUserProfile(uid);
        if (profile) {
          // If profile exists but username is missing, assign or auto-generate fallback without modal
          if (!profile.username) {
            const desired = (
              extraDetails?.username ||
              authUser?.user_metadata?.username ||
              ""
            )
              .toLowerCase()
              .trim();
            const u =
              desired ||
              (await generateUniqueUsername(
                authUser?.email,
                profile.displayName,
              ));
            if (u) {
              await updateUserProfile(uid, { username: u }).catch(() => {});
              profile.username = u;
            }
          }
          await handleReferralAttribution(uid, authUser);
          return profile;
        }
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      } catch (e) {
        console.warn(`[fetchProfileWithRetry] Attempt ${attempt} failed:`, e);
      }
    }

    // Fallback: If DB trigger hasn't populated profile yet, attempt client-side creation
    if (authUser) {
      try {
        const desired = (
          extraDetails?.username ||
          authUser.user_metadata?.username ||
          ""
        )
          .toLowerCase()
          .trim();
        const autoUsername =
          desired ||
          (await generateUniqueUsername(
            authUser.email,
            extraDetails?.name || authUser.user_metadata?.full_name,
          ));

        const profile = await createUserProfile(uid, {
          email: authUser.email || "",
          displayName:
            extraDetails?.name ||
            authUser.user_metadata?.full_name ||
            authUser.user_metadata?.name ||
            (autoUsername
              ? `@${autoUsername}`
              : authUser.email
                ? authUser.email.split("@")[0]
                : "Pixel Member"),
          username: autoUsername || undefined,
          photoURL:
            authUser.user_metadata?.avatar_url ||
            authUser.user_metadata?.picture ||
            "",
          college: extraDetails?.college || authUser.user_metadata?.college,
          course: extraDetails?.course || authUser.user_metadata?.course,
          yearOfStudy:
            extraDetails?.yearOfStudy || authUser.user_metadata?.year_of_study,
          branch: extraDetails?.branch || authUser.user_metadata?.branch,
        });
        await handleReferralAttribution(uid, authUser);
        return profile;
      } catch (err) {
        console.error("[fetchProfileWithRetry] Fallback creation note:", err);
      }
    }
    return null;
  };

  const fetchProfile = async (uid: string, authUser?: SupabaseAuthUser) => {
    try {
      const profile = await fetchProfileWithRetry(uid, authUser);
      if (profile) {
        setUserData(profile);
      }
    } catch (err) {
      console.error("Failed to load profile:", err);
    }
  };

  useEffect(() => {
    let isMounted = true;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const pendingTimers = new Set<ReturnType<typeof setTimeout>>();

    const disarmFallbackTimer = () => {
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const armFallbackTimer = () => {
      if (fallbackTimer) return;
      fallbackTimer = setTimeout(() => {
        if (isMounted) {
          console.warn("[AuthContext] OAuth resolution safety timeout reached");
          sessionStorage.removeItem("pm_oauth_in_progress");
          localStorage.removeItem("pm_oauth_in_progress");
          setLoading(false);
        }
      }, 7000);
    };

    // Check if an OAuth exchange or callback is actively in progress
    const checkOAuthInProgress = () => {
      if (typeof window === "undefined") return false;
      try {
        const url = new URL(window.location.href);
        const hasCode = url.searchParams.has("code");
        const hasTokenInHash = url.hash.includes("access_token=");
        const storedOAuth =
          sessionStorage.getItem("pm_oauth_in_progress") === "true" ||
          localStorage.getItem("pm_oauth_in_progress") === "true";

        const hasError =
          url.searchParams.has("error") || url.hash.includes("error=");
        if (hasError && !window.location.pathname.includes("reset-password")) {
          const errorDesc =
            url.searchParams.get("error_description") ||
            url.searchParams.get("error") ||
            "Authentication failed or was cancelled.";
          console.warn("[AuthContext] OAuth error in URL:", errorDesc);
          sessionStorage.removeItem("pm_oauth_in_progress");
          localStorage.removeItem("pm_oauth_in_progress");
          url.searchParams.delete("error");
          url.searchParams.delete("error_code");
          url.searchParams.delete("error_description");
          window.history.replaceState(
            null,
            "",
            url.pathname + (url.search ? url.search : "") + url.hash,
          );
          return false;
        }

        if (hasCode || hasTokenInHash) {
          sessionStorage.setItem("pm_oauth_in_progress", "true");
          return true;
        }
        return storedOAuth;
      } catch {
        return false;
      }
    };

    const isOAuthInitially = checkOAuthInProgress();

    // 1. Listen to Supabase auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!isMounted) return;

      if (session?.user) {
        // Enforce email verification for email provider accounts
        if (isEmailUnconfirmed(session.user)) {
          console.warn(
            "[AuthContext] Unverified email user session detected. Signing out.",
          );
          await supabase.auth.signOut();
          if (isMounted) {
            setCurrentUser(null);
            setUserData(null);
            sessionStorage.removeItem("pm_oauth_in_progress");
            localStorage.removeItem("pm_oauth_in_progress");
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
        const profile = await fetchProfileWithRetry(
          session.user.id,
          session.user,
        );
        if (!isMounted) return;

        if (profile) {
          setUserData(profile);
        }
        const authUser = formatAuthUser(session.user);
        setCurrentUser(authUser);

        sessionStorage.removeItem("pm_oauth_in_progress");
        localStorage.removeItem("pm_oauth_in_progress");
        setLoading(false);
      } else {
        if (event === "SIGNED_OUT") {
          sessionStorage.removeItem("pm_oauth_in_progress");
          localStorage.removeItem("pm_oauth_in_progress");
          setCurrentUser(null);
          setUserData(null);
          if (isMounted) {
            setLoading(false);
          }
        } else if (event === "INITIAL_SESSION") {
          // If OAuth PKCE exchange is in flight, do NOT clear state or set loading false
          const oauthActive = checkOAuthInProgress();
          if (!oauthActive) {
            setCurrentUser(null);
            setUserData(null);
            if (isMounted) {
              setLoading(false);
            }
          }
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
    });

    // 2. Also check active session in storage
    const initSession = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();
        if (error) throw error;

        if (!isMounted) return;

        if (session?.user) {
          if (isEmailUnconfirmed(session.user)) {
            await supabase.auth.signOut();
            if (isMounted) {
              setCurrentUser(null);
              setUserData(null);
              sessionStorage.removeItem("pm_oauth_in_progress");
              localStorage.removeItem("pm_oauth_in_progress");
              setLoading(false);
            }
            return;
          }

          const profile = await fetchProfileWithRetry(
            session.user.id,
            session.user,
          );
          if (!isMounted) return;

          if (profile) {
            setUserData(profile);
          }
          const authUser = formatAuthUser(session.user);
          setCurrentUser(authUser);

          sessionStorage.removeItem("pm_oauth_in_progress");
          localStorage.removeItem("pm_oauth_in_progress");
          setLoading(false);
        } else {
          const oauthActive = checkOAuthInProgress();
          if (!oauthActive) {
            setCurrentUser(null);
            setUserData(null);
            if (isMounted) {
              setLoading(false);
            }
          }
        }
      } catch (err) {
        console.error("Error initializing auth session:", err);
        if (isMounted && !checkOAuthInProgress()) {
          setLoading(false);
        }
      }
    };

    initSession();

    // Safety fallback: if OAuth exchange was initiated but somehow stalled, unblock loading
    if (isOAuthInitially) {
      armFallbackTimer();
    }

    return () => {
      isMounted = false;
      disarmFallbackTimer();
      pendingTimers.forEach((t) => clearTimeout(t));
      pendingTimers.clear();
      subscription.unsubscribe();
    };
  }, []);

  const loginWithGoogle = async (targetRedirect?: string) => {
    if (targetRedirect) {
      sessionStorage.setItem("pm_auth_redirect", targetRedirect);
      localStorage.setItem("pm_auth_redirect", targetRedirect);
    }
    sessionStorage.setItem("pm_oauth_in_progress", "true");
    localStorage.setItem("pm_oauth_in_progress", "true");

    const redirectUrl = getAuthRedirectUrl('/');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectUrl,
      },
    });
    if (error) {
      sessionStorage.removeItem("pm_oauth_in_progress");
      localStorage.removeItem("pm_oauth_in_progress");
      throw error;
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: pass,
    });
    if (error) throw error;
    if (data.user) {
      // Disallow unverified email accounts from logging in
      if (isEmailUnconfirmed(data.user)) {
        await supabase.auth.signOut();
        throw new Error(
          "Please verify your email before signing in. Check your inbox for the 6-digit verification code.",
        );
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
    },
  ) => {
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://pixel-minds.tech";
    const emailRedirectTo = `${origin}/`;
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
          college: studentDetails?.college || "",
          course: studentDetails?.course || "",
          year_of_study: studentDetails?.yearOfStudy || "",
          branch: studentDetails?.branch || "",
        },
      },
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
    },
  ) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: "signup",
    });
    if (error) throw error;

    if (data.user) {
      const cleanUsername = username
        ? username.toLowerCase().trim()
        : undefined;
      const profile = await fetchProfileWithRetry(data.user.id, data.user, {
        college: studentDetails?.college,
        course: studentDetails?.course,
        yearOfStudy: studentDetails?.yearOfStudy,
        branch: studentDetails?.branch,
        name: name || data.user.user_metadata?.full_name,
        username: cleanUsername || data.user.user_metadata?.username,
      });
      if (profile) {
        setUserData(profile);
      }
      const authUser = formatAuthUser(data.user);
      setCurrentUser(authUser);
    }
    return data as { user: any; session: any };
  };

  const resendSignupOtp = async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
    });
    if (error) throw error;
  };

  const verifyRecoveryOtp = async (email: string, token: string) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type: "recovery",
    });
    if (error) throw error;
    if (data.user) {
      const authUser = formatAuthUser(data.user);
      setCurrentUser(authUser);
    }
    return data as { user: any; session: any };
  };

  const resetPasswordForEmail = async (email: string) => {
    const origin =
      typeof window !== "undefined" && window.location.origin
        ? window.location.origin
        : "https://pixel-minds.tech";
    const redirectTo = `${origin}/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) throw error;
  };

  const logout = async () => {
    clearOAuthInProgressFlag();
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('pm_auth_redirect');
      localStorage.removeItem('pm_auth_redirect');
    }
    await supabase.auth.signOut();
    setCurrentUser(null);
    setUserData(null);
  };

  const refreshProfile = async () => {
    if (currentUser?.id) {
      await fetchProfile(currentUser.id);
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
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "profiles",
          filter: `id=eq.${currentUser.id}`,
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
                  email: updatedRow.email || currentUser.email || "",
                  displayName:
                    updatedRow.full_name ||
                    (updatedRow.username
                      ? `@${updatedRow.username}`
                      : currentUser.displayName || "Pixel Member"),
                  photoURL: updatedRow.avatar_url || currentUser.photoURL || "",
                  role: updatedRow.role || "user",
                  pixels: updatedRow.pixels || 0,
                  status: updatedRow.is_suspended ? "suspended" : "active",
                  bio: updatedRow.bio || "",
                  opportunitiesShared: updatedRow.opportunities_shared || 0,
                  approvedSubmissions: updatedRow.approved_submissions || 0,
                  referrals: updatedRow.referrals || 0,
                  contributions: updatedRow.contributions || 0,
                  badges: updatedRow.badges || [],
                  referralId: updatedRow.referral_id || "",
                  college: updatedRow.college || "",
                  course: updatedRow.course || "",
                  yearOfStudy: updatedRow.year_of_study || "",
                  branch: updatedRow.branch || "",
                  createdAt: new Date(
                    updatedRow.created_at || Date.now(),
                  ).getTime(),
                };
              }

              return {
                ...prev,
                pixels:
                  typeof updatedRow.pixels === "number"
                    ? updatedRow.pixels
                    : prev.pixels,
                bio: updatedRow.bio ?? prev.bio,
                role: updatedRow.role ?? prev.role,
                displayName: updatedRow.full_name ?? prev.displayName,
                photoURL: updatedRow.avatar_url ?? prev.photoURL,
                status: updatedRow.is_suspended ? "suspended" : "active",
                opportunitiesShared:
                  updatedRow.opportunities_shared ?? prev.opportunitiesShared,
                approvedSubmissions:
                  updatedRow.approved_submissions ?? prev.approvedSubmissions,
                referrals: updatedRow.referrals ?? prev.referrals,
                contributions: updatedRow.contributions ?? prev.contributions,
                badges: updatedRow.badges ?? prev.badges,
                college: updatedRow.college ?? prev.college,
                course: updatedRow.course ?? prev.course,
                yearOfStudy: updatedRow.year_of_study ?? prev.yearOfStudy,
                branch: updatedRow.branch ?? prev.branch,
              };
            });
          }
        },
      )
      .subscribe(() => {
        // Connected to postgres_changes
      });

    return () => {
      isSubscribed = false;
      supabase.removeChannel(channel);
    };
  }, [currentUser?.id]);

  const incrementPixels = (
    delta: number,
    actionName?: string,
    reasonText?: string,
    idempotencyKey?: string,
  ) => {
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
        if (
          idempotencyKey &&
          (idempotencyKey.startsWith("feed_post_") ||
            idempotencyKey.startsWith("feed_hackathon_"))
        ) {
          const postId = idempotencyKey
            .replace("feed_post_", "")
            .replace("feed_hackathon_", "");
          await (supabase.rpc as any)("reward_community_post_creation", {
            p_post_id: postId,
          });
        }

        // Fetch source-of-truth profile balance from Supabase (never blindly override via client update)
        await refreshProfile();
      } catch (err) {
        console.warn("[incrementPixels] Sync note:", err);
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
        incrementPixels,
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
