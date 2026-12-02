import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Mail, CheckCircle2, RotateCw, Eye, EyeOff } from '@/components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { PixelMark } from '../components/PixelMark';
import { OtpInput } from '../components/OtpInput';

export function ForgotPassword() {
  const { user, resetPasswordForEmail, verifyRecoveryOtp, updatePassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialEmail = (
    user?.email ||
    (location.state as { email?: string } | null)?.email ||
    searchParams.get('email') ||
    ''
  )
    .trim()
    .toLowerCase();

  const [step, setStep] = useState<'email' | 'otp' | 'new_password' | 'success'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Cooldown countdown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  // Step 1: Send Recovery OTP to the entered registered email (Supabase only dispatches if the account exists)
  const handleSendRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail) {
      setError('Please enter your registered email address.');
      return;
    }

    try {
      setError('');
      setMessage('');
      setLoading(true);
      await resetPasswordForEmail(targetEmail);
      setStep('otp');
      setResendCooldown(60);
      setMessage(`If an account is associated with ${targetEmail}, a 6-digit verification code has been sent.`);
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.includes('504') || msg.toLowerCase().includes('gateway timeout')) {
        setError('Server timeout dispatching recovery email. Please ensure custom SMTP in Supabase is using port 587 with STARTTLS, or try again.');
      } else if (msg.toLowerCase().includes('user not found') || msg.toLowerCase().includes('no user')) {
        setStep('otp');
        setResendCooldown(60);
        setMessage(`If an account is associated with ${targetEmail}, a 6-digit verification code has been sent.`);
      } else {
        setError(msg || 'Failed to send password recovery code. Please check your email and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify Recovery OTP
  const handleVerifyOtp = async (codeToVerify?: string) => {
    const token = (codeToVerify || otp).trim();
    if (token.length !== 6) {
      setError('Please enter the full 6-digit recovery code.');
      return;
    }
    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail) return;

    try {
      setError('');
      setMessage('');
      setLoading(true);
      await verifyRecoveryOtp(targetEmail, token);
      setStep('new_password');
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('expired')) {
        setError('Recovery code has expired. Please click "Resend code" below.');
      } else if (msg.toLowerCase().includes('invalid') || msg.toLowerCase().includes('token')) {
        setError('Invalid 6-digit code. Please check your email and try again.');
      } else {
        setError(msg || 'Failed to verify recovery code. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Resend Recovery OTP
  const handleResendOtp = async () => {
    const targetEmail = email.trim().toLowerCase();
    if (resendCooldown > 0 || loading || !targetEmail) return;

    try {
      setError('');
      setMessage('');
      setResendCooldown(60);
      await resetPasswordForEmail(targetEmail);
      setMessage(`A new 6-digit recovery code has been sent to ${targetEmail}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to resend code. Please try again.');
    }
  };

  // Step 3: Set New Password
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      await updatePassword(password);
      setStep('success');
    } catch (err: any) {
      setError(err?.message || 'Failed to update password. Your recovery session may have expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 max-w-full">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-3xl pm-glass-card p-6 sm:p-8 text-[#0e1b33] dark:text-white">
          {/* Brand Header Inside Box */}
          <div className="flex flex-col items-center mb-6 text-center">
            <Link to="/" className="inline-block transition-transform hover:scale-105 active:scale-95 mb-3">
              <PixelMark s={9} />
            </Link>

            {step === 'email' && (
              <>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Reset your password
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  Enter your registered email address and we will send a 6-digit recovery code if an account exists.
                </p>
              </>
            )}

            {step === 'otp' && (
              <>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Enter recovery code
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  We sent a 6-digit code to <span className="font-semibold text-blue-600 dark:text-sky-400">{email.trim().toLowerCase()}</span>
                </p>
              </>
            )}

            {step === 'new_password' && (
              <>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Create new password
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  Your code was verified. Please enter your new password below.
                </p>
              </>
            )}

            {step === 'success' && (
              <>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Password updated!
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  Your password has been changed successfully. You can now sign in with your new credentials.
                </p>
              </>
            )}
          </div>

          {error && (
            <div className="mb-5 bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-3.5 py-2.5 rounded-2xl text-xs" role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className="mb-5 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-3.5 py-2.5 rounded-2xl text-xs flex items-start gap-2" role="status">
              <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          {/* STEP 1: Enter Registered Email */}
          {step === 'email' && (
            <form className="space-y-4" onSubmit={handleSendRecoveryCode}>
              <div>
                <label htmlFor="email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  Registered Email
                </label>
                <div className="relative">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="block w-full px-4 py-2.5 pr-10 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                  />
                  <Mail size={16} className="absolute right-3 top-3 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] focus:outline-none disabled:opacity-50 transition-all shadow-md cursor-pointer mt-2"
              >
                {loading ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    <span>Sending code...</span>
                  </>
                ) : (
                  <>
                    <span>Send recovery code</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: Enter 6-digit OTP */}
          {step === 'otp' && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider text-center">
                  Enter 6-Digit Recovery Code
                </label>
                <OtpInput
                  length={6}
                  value={otp}
                  onChange={(val) => {
                    setOtp(val);
                    if (error) setError('');
                  }}
                  onComplete={(completedOtp) => handleVerifyOtp(completedOtp)}
                  disabled={loading}
                  hasError={Boolean(error)}
                />
              </div>

              <button
                type="button"
                onClick={() => handleVerifyOtp()}
                disabled={loading || otp.length !== 6}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] focus:outline-none disabled:opacity-50 transition-all shadow-md cursor-pointer mt-2"
              >
                {loading ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    <span>Verifying code...</span>
                  </>
                ) : (
                  <>
                    <span>Verify Code &amp; Continue</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200/70 dark:border-white/10 text-xs">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || loading}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 disabled:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCw size={13} className={resendCooldown > 0 ? 'animate-spin' : ''} />
                  <span>
                    {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend code'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Enter New Password */}
          {step === 'new_password' && (
            <form className="space-y-4" onSubmit={handleUpdatePassword}>
              <div>
                <label htmlFor="new-pass" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  New password
                </label>
                <div className="relative">
                  <input
                    id="new-pass"
                    name="new-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full px-4 py-2.5 pr-10 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                    placeholder="At least 6 characters"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm-pass" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                  Confirm new password
                </label>
                <div className="relative">
                  <input
                    id="confirm-pass"
                    name="confirm-pass"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="block w-full px-4 py-2.5 pr-10 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                    placeholder="Repeat new password"
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] focus:outline-none disabled:opacity-50 transition-all shadow-md cursor-pointer mt-2"
              >
                {loading ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    <span>Updating password...</span>
                  </>
                ) : (
                  <>
                    <span>Update Password</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 4: Success Screen */}
          {step === 'success' && (
            <div className="text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 size={24} />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                You can now log in to Pixel Minds using your new password.
              </p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] transition-all shadow-md cursor-pointer"
              >
                <span>Go to Sign In</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}

          {step !== 'success' && (
            <div className="mt-6 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 hover:underline transition-colors"
              >
                <ArrowLeft size={14} />
                <span>Back to sign in</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
