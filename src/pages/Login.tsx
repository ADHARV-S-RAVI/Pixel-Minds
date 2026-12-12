import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { Eye, EyeOff, Info, ArrowRight } from '@/components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { isRecentlyCreatedAccount } from '../utils/account';
import { safeRedirectUrl } from '../utils/text';
import { PixelMark } from '../components/PixelMark';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { loginWithEmail, loginWithGoogle, currentUser, userProfile, loading: authLoading } = useAuth();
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

  // Automatically redirect if user is already authenticated
  useEffect(() => {
    if (!authLoading && currentUser) {
      if (userProfile?.onboardingCompleted === false || (!userProfile && isRecentlyCreatedAccount(currentUser))) {
        sessionStorage.setItem('pm_google_signup_pending', 'true');
        localStorage.setItem('pm_google_signup_pending', 'true');
        navigate('/signup', { replace: true });
        return;
      }

      if (userProfile?.onboardingCompleted) {
        sessionStorage.removeItem('pm_google_signup_pending');
        localStorage.removeItem('pm_google_signup_pending');
      }

      const rawTarget = sessionStorage.getItem('pm_auth_redirect') || localStorage.getItem('pm_auth_redirect') || redirect;
      const target = safeRedirectUrl(rawTarget, '/');
      sessionStorage.removeItem('pm_auth_redirect');
      localStorage.removeItem('pm_auth_redirect');
      navigate(target, { replace: true });
    }
  }, [currentUser, userProfile, authLoading, navigate, redirect]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      setLoading(true);
      await loginWithEmail(email, password);
      navigate(redirect);
    } catch (err: any) {
      const msg = err.message || '';
      if (
        err.code === 'auth/invalid-credential' ||
        msg.toLowerCase().includes('invalid login credentials') ||
        msg.toLowerCase().includes('invalid email or password')
      ) {
        setError('Incorrect email or password.');
      } else if (msg.toLowerCase().includes('email not confirmed') || msg.toLowerCase().includes('verify your email')) {
        setError('Please verify your email before signing in. Check your inbox for the 6-digit verification code.');
      } else {
        setError(msg || 'Unable to sign in. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setError('');
      setLoading(true);
      const target = redirect || '/';
      sessionStorage.setItem('pm_auth_redirect', target);
      localStorage.setItem('pm_auth_redirect', target);
      // Return through the signup wizard so it can route by the authoritative profile state:
      // incomplete/new Google accounts complete registration, existing accounts continue to target.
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
              Welcome back
            </h2>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Don't have an account?{' '}
              <Link
                to={redirect !== '/' ? `/signup?redirect=${encodeURIComponent(redirect)}` : '/signup'}
                className="font-semibold text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 hover:underline transition-colors"
              >
                Sign up
              </Link>
            </p>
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

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
                Email address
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

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  state={{ email: email.trim().toLowerCase() }}
                  className="text-xs font-medium text-blue-600 dark:text-sky-400 hover:text-blue-700 dark:hover:text-sky-300 hover:underline transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full px-4 py-2.5 pr-10 pm-glass-input rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 dark:focus:border-sky-400 transition-all"
                  placeholder="••••••••"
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

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center gap-2 py-3 px-4 rounded-full text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.98] focus:outline-none disabled:opacity-50 transition-all shadow-md cursor-pointer mt-2"
            >
              {loading ? (
                <>
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-300/60 dark:border-white/10" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-3 rounded-full pm-glass-control text-slate-500 dark:text-slate-400 font-medium text-[11px]">or continue with</span>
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
        </div>
      </div>
    </div>
  );
}
