import { ReferralAmount } from '../contexts/Rewards';
import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Info,
  Tag,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  RotateCw,
  ChevronDown
} from '@/components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { PixelMark } from '../components/PixelMark';
import { OtpInput } from '../components/OtpInput';
import { validateReferralCode, recordReferralSignup } from '../services/referrals';
import { checkUsernameAvailable, completeUserOnboarding } from '../services/users';
import { COURSE_OPTIONS, getBranchesForCourse } from '../data/academicOptions';
import { safeRedirectUrl } from '../utils/text';
import { validateFullName, validateUsername } from '../utils/moderation';
import { isRecentlyCreatedAccount } from '../utils/account';

export function Signup() {
  // Wizard navigation: step 1 (Account: Email & Password), step 2 (Profile & Academic Details), or 'otp'
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [step, setStep] = useState<'form' | 'otp'>('form');

  // Step 1: Account Essentials (Email & Password)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Step 2: Name & Username (Compulsory)
  const [name, setName] = useState('');
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    valid: boolean;
    available: boolean;
    message: string;
  } | null>(null);

  // Step 2: Academic Details (Default OPEN with toggle arrow)
  const [showAcademicSection, setShowAcademicSection] = useState(true);
  const [college, setCollege] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [customCourse, setCustomCourse] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [customBranch, setCustomBranch] = useState('');

  // Referral Code (Collapsible & optional)
  const [showReferralSection, setShowReferralSection] = useState(true);
  const [referralCode, setReferralCode] = useState('');
  const [referralStatus, setReferralStatus] = useState<{
    checked: boolean;
    valid: boolean;
    message: string;
    referrerName?: string;
  } | null>(null);
  const [verifyingCode, setVerifyingCode] = useState(false);

  // Explicit Terms & Privacy Checkbox (Unticked by default)
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Track if Google signup returned to step 2 to complete profile
  const [isGoogleSignupProfile, setIsGoogleSignupProfile] = useState(false);

  // OTP Verification state
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    signupWithEmail,
    verifySignupOtp,
    resendSignupOtp,
    loginWithGoogle,
    user,
    userProfile,
    refreshProfile,
    loading: authLoading
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const rawRedirect = searchParams.get('redirect') || (location.state as any)?.from?.pathname;
  const redirect = safeRedirectUrl(rawRedirect, '/');
  const infoMsg = searchParams.get('msg') || ((rawRedirect) ? 'Please sign up or log in to continue.' : '');

  useEffect(() => {
    const oauthError = sessionStorage.getItem('pm_oauth_error');
    if (oauthError) {
      setError(oauthError);
      sessionStorage.removeItem('pm_oauth_error');
    }
  }, []);

  // Cooldown countdown timer for resend OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  // Username validation & live availability debounce
  useEffect(() => {
    const raw = username.trim().toLowerCase();
    if (!raw) {
      setUsernameStatus(null);
      return;
    }

    const usernameCheck = validateUsername(raw);
    if (!usernameCheck.valid) {
      setUsernameStatus({
        checking: false,
        valid: false,
        available: false,
        message: usernameCheck.error || 'Invalid username.'
      });
      return;
    }

    // If username hasn't changed from current user's existing username during Google signup
    if (isGoogleSignupProfile && userProfile?.username && raw === userProfile.username.toLowerCase()) {
      setUsernameStatus({ checking: false, valid: true, available: true, message: `@${raw} is available` });
      return;
    }

    setUsernameStatus({ checking: true, valid: true, available: false, message: 'Checking availability...' });

    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailable(raw);
        setUsernameStatus({
          checking: false,
          valid: res.available,
          available: res.available,
          message: res.available ? `@${raw} is available` : (res.error || 'Username already taken.')
        });
      } catch {
        setUsernameStatus({
          checking: false,
          valid: false,
          available: false,
          message: 'Error checking username.'
        });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username, isGoogleSignupProfile, userProfile?.username]);

  // Handle Google OAuth return: detect if user signed up with Google from /signup
  useEffect(() => {
    if (authLoading || !user) return;

    // Use persisted onboarding state once userProfile is loaded so existing Google users are not re-prompted
    const hasPendingFlag =
      sessionStorage.getItem('pm_google_signup_pending') === 'true' ||
      localStorage.getItem('pm_google_signup_pending') === 'true';
    const googleSignupPending = userProfile
      ? userProfile.onboardingCompleted === false
      : hasPendingFlag && isRecentlyCreatedAccount(user);

    if (googleSignupPending) {
      // User just authenticated via Google and needs to complete Step 2 details
      setIsGoogleSignupProfile(true);
      setStep('form');
      setWizardStep(2);
      const googleName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        (userProfile?.displayName && !userProfile.displayName.startsWith('@') ? userProfile.displayName : '');
      if (!name && googleName) {
        setName(googleName);
      }
      if (!username && userProfile?.username) {
        setUsername(userProfile.username);
      }
      if (!college && userProfile?.college) {
        setCollege(userProfile.college);
      }
      if (!selectedCourse && userProfile?.course) {
        setSelectedCourse(userProfile.course);
      }
      if (!yearOfStudy && userProfile?.yearOfStudy) {
        setYearOfStudy(userProfile.yearOfStudy);
      }
      if (!selectedBranch && userProfile?.branch) {
        setSelectedBranch(userProfile.branch);
      }
      return;
    }

    if (hasPendingFlag && userProfile?.onboardingCompleted) {
      sessionStorage.removeItem('pm_google_signup_pending');
      localStorage.removeItem('pm_google_signup_pending');
    }

    // Normal authenticated redirect
    if (step === 'otp') return;
    const rawTarget = sessionStorage.getItem('pm_auth_redirect') || localStorage.getItem('pm_auth_redirect') || redirect;
    const target = safeRedirectUrl(rawTarget, '/');
    sessionStorage.removeItem('pm_auth_redirect');
    localStorage.removeItem('pm_auth_redirect');
    navigate(target, { replace: true });
  }, [user, userProfile, authLoading, navigate, redirect, step]);

  // Only auto-populate referral code if explicitly present in URL query params (?ref=... or ?referral=...)
  useEffect(() => {
    const urlRef = searchParams.get('ref') || searchParams.get('referral');
    if (urlRef && urlRef.trim()) {
      const clean = urlRef.trim().toUpperCase();
      setReferralCode(clean);
      setShowReferralSection(true);
      sessionStorage.setItem('pm_ref_code', clean);
      localStorage.setItem('pm_ref_code', clean);
      setVerifyingCode(true);
      validateReferralCode(clean)
        .then((res) => {
          setReferralStatus({
            checked: true,
            valid: res.valid,
            message: res.message,
            referrerName: res.referrerName
          });
        })
        .catch(() => {
          // Ignore auto-validation error; never block user
        })
        .finally(() => {
          setVerifyingCode(false);
        });
    }
  }, [searchParams]);

  const handleVerifyReferral = async () => {
    const codeToVerify = referralCode.trim();
    if (!codeToVerify) {
      setReferralStatus({
        checked: true,
        valid: false,
        message: 'Please enter a referral code.'
      });
      return;
    }

    try {
      setVerifyingCode(true);
      const res = await validateReferralCode(codeToVerify);
      setReferralStatus({
        checked: true,
        valid: res.valid,
        message: res.message,
        referrerName: res.referrerName
      });
      if (res.valid) {
        const clean = codeToVerify.toUpperCase();
        localStorage.setItem('pm_ref_code', clean);
        sessionStorage.setItem('pm_ref_code', clean);
      }
    } catch {
      setReferralStatus({
        checked: true,
        valid: false,
        message: 'Unable to verify code. Please try again.'
      });
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password should be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setWizardStep(2);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanName = name.trim();
    const nameCheck = validateFullName(cleanName);
    if (!nameCheck.valid) {
      setFullNameError(nameCheck.error || 'Invalid full name.');
      setError(nameCheck.error || 'Please enter a valid full name.');
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const usernameCheck = validateUsername(cleanUsername);
    if (!usernameCheck.valid) {
      setError(usernameCheck.error || 'Please choose a valid username.');
      return;
    }

    if (usernameStatus && !usernameStatus.available && !usernameStatus.checking) {
      setError(usernameStatus.message || 'Please choose an available username.');
      return;
    }

    if (!agreedToTerms) {
      setError('Please accept the Terms & Conditions and Privacy Policy to continue.');
      return;
    }

    // Only process referral code if the user actively entered a non-empty code
    const enteredRef = referralCode.trim().toUpperCase();
    if (enteredRef) {
      if (!referralStatus || !referralStatus.checked) {
        try {
          const res = await validateReferralCode(enteredRef);
          setReferralStatus({
            checked: true,
            valid: res.valid,
            message: res.message,
            referrerName: res.referrerName
          });
          if (!res.valid) {
            setError(res.message);
            return;
          }
        } catch {
          // If network check fails, continue without blocking signup
        }
      } else if (!referralStatus.valid) {
        setError(referralStatus.message || 'Please enter a valid referral code or clear the field.');
        return;
      }
      localStorage.setItem('pm_ref_code', enteredRef);
      sessionStorage.setItem('pm_ref_code', enteredRef);
    } else {
      localStorage.removeItem('pm_ref_code');
      sessionStorage.removeItem('pm_ref_code');
    }

    // Case A: Google Signup completion (user is already authenticated via Google)
    if (isGoogleSignupProfile && user) {
      try {
        setLoading(true);
        const finalCourse = selectedCourse === 'Other' ? customCourse.trim() : selectedCourse.trim();
        const finalBranch = (selectedCourse === 'Other' || selectedBranch === 'Other')
          ? customBranch.trim()
          : selectedBranch.trim();

        await completeUserOnboarding({
          displayName: cleanName,
          username: cleanUsername,
          college: college.trim(),
          course: finalCourse,
          yearOfStudy: yearOfStudy.trim(),
          branch: finalBranch
        });

        if (enteredRef) {
          try {
            await recordReferralSignup(enteredRef, user.uid);
            localStorage.setItem(`pm_ref_onboarded_${user.uid}`, 'true');
          } catch (refErr) {
            console.warn('[Signup] Google referral note:', refErr);
          }
        }

        sessionStorage.removeItem('pm_google_signup_pending');
        localStorage.removeItem('pm_google_signup_pending');
        sessionStorage.removeItem('pm_ref_code');
        localStorage.removeItem('pm_ref_code');

        await refreshProfile().catch(() => {});

        const rawTarget = sessionStorage.getItem('pm_auth_redirect') || localStorage.getItem('pm_auth_redirect') || redirect || '/';
        sessionStorage.removeItem('pm_auth_redirect');
        localStorage.removeItem('pm_auth_redirect');
        navigate(safeRedirectUrl(rawTarget, '/'), { replace: true });
        return;
      } catch (err: any) {
        setError(err?.message || 'Unable to save profile details. Please try again.');
        setLoading(false);
        return;
      }
    }

    // Case B: Standard Email Signup
    try {
      setLoading(true);
      const finalCourse = selectedCourse === 'Other' ? customCourse.trim() : selectedCourse.trim();
      const finalBranch = (selectedCourse === 'Other' || selectedBranch === 'Other')
        ? customBranch.trim()
        : selectedBranch.trim();

      await signupWithEmail(email.trim(), password, cleanName, cleanUsername, {
        college: college.trim(),
        course: finalCourse,
        yearOfStudy: yearOfStudy.trim(),
        branch: finalBranch
      });

      // Email registration requires OTP verification
      setStep('otp');
      setOtp('');
      setResendCooldown(60);
      setError('');
      setSuccessMsg(`We have sent a 6-digit verification code to ${email}. Please check your inbox and spam folder.`);
    } catch (err: any) {
      const msg = err.message || '';
      if (
        err.code === 'auth/email-already-in-use' ||
        msg.toLowerCase().includes('already registered') ||
        msg.toLowerCase().includes('user already exists')
      ) {
        setError('This email is already registered.');
        setWizardStep(1);
      } else if (
        err.code === 'auth/weak-password' ||
        msg.toLowerCase().includes('password should be at least') ||
        msg.toLowerCase().includes('password is too short')
      ) {
        setError('Password should be at least 6 characters.');
        setWizardStep(1);
      } else if (msg.includes('Please check your email to confirm')) {
        setStep('otp');
        setResendCooldown(60);
        setSuccessMsg(`We have sent a 6-digit verification code to ${email}.`);
      } else {
        setError(msg || 'Unable to sign up. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (codeToVerify?: string) => {
    const token = (codeToVerify || otp).trim();
    if (token.length !== 6) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    try {
      setVerifyingOtp(true);
      setError('');
      setSuccessMsg('');

      const finalCourse = selectedCourse === 'Other' ? customCourse.trim() : selectedCourse.trim();
      const finalBranch = (selectedCourse === 'Other' || selectedBranch === 'Other')
        ? customBranch.trim()
        : selectedBranch.trim();

      const cleanUsername = username.trim().toLowerCase();
      const verified = await verifySignupOtp(email.trim(), token, name.trim(), cleanUsername, {
        college: college.trim(),
        course: finalCourse,
        yearOfStudy: yearOfStudy.trim(),
        branch: finalBranch
      });

      const newUserId = verified?.user?.id;
      const activeReferral = referralCode.trim().toUpperCase();

      if (newUserId && activeReferral) {
        try {
          const refResult = await recordReferralSignup(activeReferral, newUserId);
          if (refResult.success) {
            localStorage.setItem(`pm_ref_onboarded_${newUserId}`, 'true');
            sessionStorage.removeItem('pm_ref_code');
            localStorage.removeItem('pm_ref_code');
          }
        } catch (refErr) {
          console.warn('[Signup] Referral record note:', refErr);
        }
      }

      const target = sessionStorage.getItem('pm_auth_redirect') || localStorage.getItem('pm_auth_redirect') || redirect || '/';
      sessionStorage.removeItem('pm_auth_redirect');
      localStorage.removeItem('pm_auth_redirect');
      navigate(safeRedirectUrl(target, '/'), { replace: true });
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('expired')) {
        setError('Verification code has expired. Please click "Resend code" below.');
      } else if (msg.toLowerCase().includes('invalid') || msg.toLowerCase().includes('token')) {
        setError('Invalid 6-digit code. Please check your email and spam folder, then try again.');
      } else {
        setError(msg || 'Failed to verify code. Please check and try again.');
      }
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || verifyingOtp) return;

    try {
      setError('');
      setSuccessMsg('');
      setResendCooldown(60);
      await resendSignupOtp(email);
      setSuccessMsg(`A new 6-digit code has been sent to ${email}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to resend code. Please try again.');
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setError('');
      setLoading(true);
      const target = redirect || '/';
      sessionStorage.setItem('pm_auth_redirect', target);
      localStorage.setItem('pm_auth_redirect', target);

      // Flag that Google login originated from Signup so return flow shows Step 2
      sessionStorage.setItem('pm_google_signup_pending', 'true');
      localStorage.setItem('pm_google_signup_pending', 'true');

      const activeRef = referralCode.trim().toUpperCase();
      if (activeRef) {
        localStorage.setItem('pm_ref_code', activeRef);
        sessionStorage.setItem('pm_ref_code', activeRef);
      } else {
        localStorage.removeItem('pm_ref_code');
        sessionStorage.removeItem('pm_ref_code');
      }
      await loginWithGoogle(target, '/signup');
      // OAuth redirects browser to Google; do not navigate client-side
    } catch {
      setError('Unable to sign in with Google. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 max-w-full">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Signature Frosted Glass Card Container */}
        <div className="rounded-3xl pm-glass-card p-6 sm:p-8 text-[#0e1b33] dark:text-white">
          {/* Brand Header Inside Box */}
          <div className="flex flex-col items-center mb-6 text-center">
            <Link to="/" className="inline-block transition-transform hover:scale-105 active:scale-95 mb-3">
              <PixelMark s={9} />
            </Link>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {step === 'otp'
                ? 'Verify your email'
                : wizardStep === 1
                ? 'Create your account'
                : 'Complete your profile'}
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {step === 'otp' ? (
                <>We sent a 6-digit code to <span className="font-semibold text-slate-700 dark:text-slate-200">{email}</span></>
              ) : (
                <>
                  Already have an account?{' '}
                  <Link
                    to={redirect !== '/' ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login'}
                    className="font-semibold text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 hover:underline transition-colors"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
          </div>

          {step === 'otp' ? (
            /* OTP Verification Screen */
            <div className="space-y-5">
              {error && (
                <div className="bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-2xl text-xs" role="alert">
                  {error}
                </div>
              )}

              {successMsg && (
                <div className="bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 px-3.5 py-2.5 rounded-2xl text-xs flex items-start gap-2" role="alert">
                  <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider text-center">
                  Enter 6-Digit Code
                </label>
                <OtpInput
                  length={6}
                  value={otp}
                  onChange={(val) => {
                    setOtp(val);
                    if (error) setError('');
                  }}
                  onComplete={(completedOtp) => handleVerifyOtp(completedOtp)}
                  disabled={verifyingOtp}
                  hasError={Boolean(error)}
                />
              </div>

              <button
                type="button"
                onClick={() => handleVerifyOtp()}
                disabled={verifyingOtp || otp.length !== 6}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] focus:outline-none disabled:opacity-50 transition-all shadow-md cursor-pointer"
              >
                {verifyingOtp ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    <span>Verifying code...</span>
                  </>
                ) : (
                  <>
                    <span>Verify & Complete Registration</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-300/60 dark:border-white/10 text-xs">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || verifyingOtp}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 disabled:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCw size={13} className={resendCooldown > 0 ? 'animate-spin' : ''} />
                  <span>
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep('form');
                    setWizardStep(1);
                    setOtp('');
                    setError('');
                    setSuccessMsg('');
                  }}
                  disabled={verifyingOtp}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={13} />
                  <span>Edit details</span>
                </button>
              </div>
            </div>
          ) : (
            /* Multi-Step Wizard */
            <div>
              {/* Step Pill Indicator & Navigation */}
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      if (wizardStep === 2 && !isGoogleSignupProfile) {
                        setError('');
                        setWizardStep(1);
                      }
                    }}
                    disabled={wizardStep === 1 || isGoogleSignupProfile || loading}
                    className={`inline-flex items-center gap-1.5 p-1 -m-1 rounded-lg transition-colors text-left ${
                      wizardStep === 2 && !isGoogleSignupProfile ? 'cursor-pointer hover:opacity-80 group' : 'cursor-default'
                    }`}
                    title={wizardStep === 2 && !isGoogleSignupProfile ? 'Click to go back to Step 1: Account' : undefined}
                  >
                    <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold ${
                      wizardStep === 1
                        ? 'bg-blue-600 text-white dark:bg-sky-500 shadow-2xs'
                        : 'bg-emerald-500 text-white shadow-2xs group-hover:scale-105 transition-transform'
                    }`}>
                      {wizardStep > 1 ? '✓' : '1'}
                    </span>
                    <span className={wizardStep === 1 ? 'text-slate-900 dark:text-white font-bold' : 'text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors'}>
                      Account
                    </span>
                  </button>
                  <span className="text-slate-300 dark:text-slate-700">/</span>
                  <div className="inline-flex items-center gap-1.5">
                    <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold ${
                      wizardStep === 2
                        ? 'bg-blue-600 text-white dark:bg-sky-500 shadow-2xs'
                        : 'pm-glass-control text-slate-600 dark:text-slate-400'
                    }`}>
                      2
                    </span>
                    <span className={wizardStep === 2 ? 'text-slate-900 dark:text-white font-bold' : 'text-slate-500 dark:text-slate-400'}>
                      Profile
                    </span>
                  </div>
                </div>

                {wizardStep === 2 && !isGoogleSignupProfile ? (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setWizardStep(1);
                    }}
                    disabled={loading}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full pm-glass-control text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={12} />
                    <span>Back</span>
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {wizardStep === 2 ? 'Step 2 of 2' : 'Step 1 of 2'}
                  </span>
                )}
              </div>

              {infoMsg && (
                <div className="mb-5 bg-blue-50/80 dark:bg-sky-950/40 border border-blue-200/80 dark:border-sky-800/60 text-blue-700 dark:text-sky-200 px-3.5 py-2.5 rounded-2xl text-xs flex items-center gap-2" role="status">
                  <Info size={15} className="text-blue-500 dark:text-sky-400 shrink-0" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {error && (
                <div className="mb-5 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-2xl text-xs" role="alert">
                  {error}
                </div>
              )}

              {successMsg && (
                <div className="mb-5 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 px-3.5 py-2.5 rounded-2xl text-xs flex items-start gap-2" role="alert">
                  {successMsg}
                </div>
              )}

              {wizardStep === 1 ? (
                /* STEP 1: Email & Password Only */
                <form className="space-y-4" onSubmit={handleNextStep}>
                  {/* Email */}
                  <div>
                    <label htmlFor="email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                      Email address <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="block w-full px-4 py-2.5 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                      placeholder="you@example.com"
                    />
                  </div>

                  {/* Passwords */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                        Password <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id="password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="block w-full px-4 py-2.5 pr-10 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                          placeholder="Min. 6 chars"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="confirmPassword" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                        Confirm <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id="confirmPassword"
                          name="confirmPassword"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="block w-full px-4 py-2.5 pr-10 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                          placeholder="Repeat"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] focus:outline-none transition-all shadow-md cursor-pointer mt-3"
                  >
                    <span>Continue</span>
                    <ArrowRight size={14} />
                  </button>

                  <div className="mt-6">
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-slate-300/60 dark:border-white/10" />
                      </div>
                      <div className="relative flex justify-center text-xs">
                        <span className="px-3 rounded-full pm-glass-control text-slate-500 dark:text-slate-400 font-medium text-[11px]">or sign up with</span>
                      </div>
                    </div>

                    <div className="mt-5">
                      <button
                        type="button"
                        onClick={handleGoogleLogin}
                        disabled={loading}
                        className="w-full flex justify-center items-center py-2.5 px-4 rounded-full pm-glass-control hover:bg-white/90 dark:hover:bg-white/10 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-50 transition-all cursor-pointer active:scale-[0.98] shadow-xs"
                      >
                        <svg className="w-4 h-4 mr-2 shrink-0" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                        </svg>
                        Google
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                /* STEP 2: Name (Compulsory), Username (Compulsory), Academic Details (Default OPEN), Referral (Dropdown), Checkbox */
                <form className="space-y-4" onSubmit={handleSubmit}>
                  {/* Full Name (Compulsory with star) */}
                  <div>
                    <label htmlFor="name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setName(val);
                        if (!val.trim()) {
                          setFullNameError(null);
                        } else {
                          const res = validateFullName(val);
                          setFullNameError(res.valid ? null : (res.error || 'Invalid full name.'));
                        }
                      }}
                      className={`block w-full px-4 py-2.5 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none transition-all ${
                        fullNameError ? '!border-rose-500 focus:!border-rose-500' : 'focus:border-blue-500 dark:focus:border-sky-400'
                      }`}
                      placeholder="Jane Doe"
                    />
                    {fullNameError && (
                      <p className="mt-1 text-[11px] font-medium text-rose-500">{fullNameError}</p>
                    )}
                  </div>

                  {/* Username (Compulsory with star) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="username" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Username <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">3-20 characters</span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3.5 top-2.5 text-slate-400 font-semibold text-xs sm:text-sm">@</span>
                      <input
                        id="username"
                        name="username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-zA-Z0-9_]/g, ''))}
                        className={`block w-full pl-8 pr-10 py-2.5 pm-glass-input ${
                          usernameStatus
                            ? usernameStatus.available
                              ? '!border-emerald-500 focus:!border-emerald-500'
                              : '!border-rose-500 focus:!border-rose-500'
                            : 'focus:border-blue-500 dark:focus:border-sky-400'
                        } rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none transition-all`}
                        placeholder="pixel_builder"
                        maxLength={20}
                      />
                      {usernameStatus?.checking && (
                        <div className="absolute right-3 top-3">
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 dark:border-slate-600 border-t-blue-500" />
                        </div>
                      )}
                      {usernameStatus && !usernameStatus.checking && (
                        <div className="absolute right-3 top-2.5">
                          {usernameStatus.available ? (
                            <CheckCircle2 size={16} className="text-emerald-500" />
                          ) : (
                            <AlertCircle size={16} className="text-rose-500" />
                          )}
                        </div>
                      )}
                    </div>
                    {usernameStatus && (
                      <p className={`mt-1 text-[11px] font-medium ${usernameStatus.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {usernameStatus.message}
                      </p>
                    )}
                  </div>

                  {/* Academic Details Section (Default OPEN with toggle arrow) */}
                  <div className="pt-2 border-t border-slate-300/60 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setShowAcademicSection(!showAcademicSection)}
                      className="w-full flex items-center justify-between py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="uppercase tracking-wider">Academic Details</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">(Optional)</span>
                      </div>
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-200 ${showAcademicSection ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {showAcademicSection && (
                      <div className="mt-2 space-y-3.5 p-3.5 rounded-2xl pm-glass-card">
                        {/* College / University */}
                        <div>
                          <label htmlFor="college" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                            College / University
                          </label>
                          <input
                            id="college"
                            name="college"
                            type="text"
                            value={college}
                            onChange={(e) => setCollege(e.target.value)}
                            className="block w-full px-4 py-2.5 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                            placeholder="e.g. Stanford University / IIT Delhi"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {/* Course */}
                          <div>
                            <label htmlFor="course" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                              Course / Degree
                            </label>
                            <select
                              id="course"
                              name="course"
                              value={selectedCourse}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSelectedCourse(val);
                                setSelectedBranch('');
                                if (val !== 'Other') setCustomCourse('');
                              }}
                              className="block w-full px-4 py-2.5 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all cursor-pointer"
                            >
                              <option value="" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Select Course</option>
                              {COURSE_OPTIONS.map((c) => (
                                <option key={c} value={c} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                                  {c}
                                </option>
                              ))}
                            </select>

                            {selectedCourse === 'Other' && (
                              <div className="mt-2">
                                <input
                                  type="text"
                                  value={customCourse}
                                  onChange={(e) => setCustomCourse(e.target.value)}
                                  placeholder="Enter course name"
                                  className="block w-full px-4 py-2 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                                />
                              </div>
                            )}
                          </div>

                          {/* Current Year */}
                          <div>
                            <label htmlFor="yearOfStudy" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                              Current Year
                            </label>
                            <select
                              id="yearOfStudy"
                              name="yearOfStudy"
                              value={yearOfStudy}
                              onChange={(e) => setYearOfStudy(e.target.value)}
                              className="block w-full px-4 py-2.5 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all cursor-pointer"
                            >
                              <option value="" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Select Year</option>
                              <option value="1st Year" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">1st Year</option>
                              <option value="2nd Year" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">2nd Year</option>
                              <option value="3rd Year" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">3rd Year</option>
                              <option value="4th Year" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">4th Year</option>
                              <option value="Postgraduate" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Postgraduate</option>
                              <option value="Graduate / Alum" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Graduate / Alum</option>
                            </select>
                          </div>
                        </div>

                        {/* Branch / Department */}
                        <div>
                          <label htmlFor="branch" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                            Branch / Specialization
                          </label>
                          {selectedCourse && selectedCourse !== 'Other' ? (
                            <>
                              <select
                                id="branch"
                                name="branch"
                                value={selectedBranch}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setSelectedBranch(val);
                                  if (val !== 'Other') setCustomBranch('');
                                }}
                                className="block w-full px-4 py-2.5 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all cursor-pointer"
                              >
                                <option value="" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">Select Branch</option>
                                {getBranchesForCourse(selectedCourse).map((b) => (
                                  <option key={b} value={b} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                                    {b}
                                  </option>
                                ))}
                              </select>

                              {selectedBranch === 'Other' && (
                                <div className="mt-2">
                                  <input
                                    type="text"
                                    value={customBranch}
                                    onChange={(e) => setCustomBranch(e.target.value)}
                                    placeholder="Enter branch / specialization"
                                    className="block w-full px-4 py-2 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none"
                                  />
                                </div>
                              )}
                            </>
                          ) : (
                            <input
                              id="branch"
                              name="branch"
                              type="text"
                              value={customBranch}
                              onChange={(e) => setCustomBranch(e.target.value)}
                              className="block w-full px-4 py-2.5 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                              placeholder="e.g. Computer Science / Design"
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Keep the optional referral dropdown directly after Academic Details. */}
                  <div data-section="referral-code" className="rounded-2xl border border-blue-200/70 bg-blue-50/60 px-3.5 py-2 dark:border-sky-400/15 dark:bg-sky-400/[0.04]">
                    <button
                      type="button"
                      onClick={() => setShowReferralSection(!showReferralSection)}
                      aria-expanded={showReferralSection}
                      className="w-full flex items-center justify-between py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-sky-400 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <Tag size={13} className="text-blue-500 dark:text-sky-400" />
                        <span>Referral code <span className="font-normal text-slate-400">(optional)</span></span>
                      </div>
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-200 ${showReferralSection ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {showReferralSection && (
                      <div className="mt-2 rounded-xl border border-blue-200/70 bg-white/60 p-3.5 space-y-2 dark:border-sky-400/15 dark:bg-slate-950/20">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Reward the friend who invited you (+<ReferralAmount /> Pixels).
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={referralCode}
                            onChange={(e) => {
                              setReferralCode(e.target.value.toUpperCase());
                              setReferralStatus(null);
                            }}
                            placeholder="Enter code"
                            className="flex-1 px-3 py-2 pm-glass-input rounded-xl text-xs font-mono uppercase text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400"
                          />
                          <button
                            type="button"
                            onClick={handleVerifyReferral}
                            disabled={verifyingCode || !referralCode.trim()}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 text-white disabled:opacity-50 transition cursor-pointer shrink-0 shadow-xs"
                          >
                            {verifyingCode ? 'Checking...' : 'Apply'}
                          </button>
                        </div>

                        {referralStatus && (
                          <div
                            className={`text-xs p-2 rounded-xl flex items-start gap-1.5 ${
                              referralStatus.valid
                                ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {referralStatus.valid ? (
                              <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <AlertCircle size={14} className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                            )}
                            <span>{referralStatus.message}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Explicit Terms & Privacy Policy Checkbox (Unticked by default) */}
                  <div className="pt-3 border-t border-slate-300/60 dark:border-white/10">
                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-blue-600 dark:text-sky-500 focus:ring-blue-500 dark:focus:ring-sky-400 cursor-pointer"
                      />
                      <span className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                        I agree to the{' '}
                        <Link to="/terms" target="_blank" className="font-semibold text-blue-600 dark:text-sky-400 hover:underline">
                          Terms & Conditions
                        </Link>{' '}
                        and acknowledge the{' '}
                        <Link to="/privacy-policy" target="_blank" className="font-semibold text-blue-600 dark:text-sky-400 hover:underline">
                          Privacy Policy
                        </Link>
                        . <span className="text-rose-500">*</span>
                      </span>
                    </label>
                  </div>

                  {/* Wizard CTAs: Complete Signup / Back */}
                  <div className="pt-2 space-y-2">
                    <button
                      type="submit"
                      disabled={loading || !agreedToTerms}
                      className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] focus:outline-none disabled:opacity-50 transition-all shadow-md cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          <span>Creating account...</span>
                        </>
                      ) : (
                        <>
                          <span>Create account</span>
                          <ArrowRight size={14} />
                        </>
                      )}
                    </button>

                    {!isGoogleSignupProfile && (
                      <div className="flex items-center justify-between text-xs pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setWizardStep(1);
                          }}
                          disabled={loading}
                          className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                        >
                          <ArrowLeft size={13} />
                          <span>Back</span>
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
