import { useState, useEffect, lazy, Suspense } from 'react';
import { Navigate, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Layout } from './ui';
import { Landing, Opportunities, OppDetail, Feed, Profile, Leaderboard, FAQ, Support } from './pages';
import { InstallPage, PwaSuggestion } from './components/InstallApp';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminRoute } from './components/AdminRoute';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Analytics } from '@vercel/analytics/react';
import { ReferralOnboardingModal } from './components/ReferralOnboardingModal';
import { PixelClickEffect } from './components/PixelClickEffect';
import { useAuth } from './contexts/AuthContext';
import { reactivateOwnAccount } from './services/users';
import { safeRedirectUrl } from './utils/text';
import { RouteSeoSync } from './components/SeoManager';
import { isRecentlyCreatedAccount } from './utils/account';

// Route Code-Splitting for secondary & heavy pages (GSAP, Auth Forms, Settings, Admin Login)
const SquadUp = lazy(() => import('./pages/SquadUp'));
const Explore = lazy(() => import('./pages/Explore').then(m => ({ default: m.Explore })));
const Settings = lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })));
const Login = lazy(() => import('./pages/Login').then(m => ({ default: m.Login })));
const Signup = lazy(() => import('./pages/Signup').then(m => ({ default: m.Signup })));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword').then(m => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('./pages/ResetPassword').then(m => ({ default: m.ResetPassword })));
const Admin = lazy(() => import('./pages/Admin').then(m => ({ default: m.Admin })));
const AdminLogin = lazy(() => import('./pages/AdminLogin').then(m => ({ default: m.AdminLogin })));
const Applications = lazy(() => import('./pages/Applications').then(m => ({ default: m.Applications })));
const Notifications = lazy(() => import('./pages/Notifications').then(m => ({ default: m.Notifications })));
const SubmitOpportunity = lazy(() => import('./pages/SubmitOpportunity').then(m => ({ default: m.SubmitOpportunity })));
const NotFound = lazy(() => import('./pages/NotFound').then(m => ({ default: m.NotFound })));
const ErrorPage = lazy(() => import('./pages/ErrorPage').then(m => ({ default: m.ErrorPage })));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy').then(m => ({ default: m.PrivacyPolicy })));
const Terms = lazy(() => import('./pages/Terms').then(m => ({ default: m.Terms })));

function RouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center p-6" role="status" aria-label="Loading page">
      <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
    </div>
  );
}

export default function App() {
  const { user, userProfile, loading: authLoading, refreshProfile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [reactivating, setReactivating] = useState(false);
  const [reactivateError, setReactivateError] = useState('');

  useEffect(() => {
    if (authLoading || !user) return;

    // Fail closed if the authoritative profile is missing or incomplete.
    const needsOnboarding = userProfile?.onboardingCompleted === false || (!userProfile && isRecentlyCreatedAccount(user));

    if (needsOnboarding) {
      if (location.pathname !== '/signup') {
        navigate('/signup', { replace: true });
      }
      return;
    }

    if (sessionStorage.getItem('pm_google_signup_pending') === 'true' || localStorage.getItem('pm_google_signup_pending') === 'true') {
      sessionStorage.removeItem('pm_google_signup_pending');
      localStorage.removeItem('pm_google_signup_pending');
    }

    const pendingRedirect = sessionStorage.getItem('pm_auth_redirect') || localStorage.getItem('pm_auth_redirect');
    if (pendingRedirect) {
      sessionStorage.removeItem('pm_auth_redirect');
      localStorage.removeItem('pm_auth_redirect');
      // Validate redirect target to prevent open redirect vulnerabilities
      const safeTarget = safeRedirectUrl(pendingRedirect, '/');
      navigate(safeTarget, { replace: true });
    }
  }, [user, userProfile, authLoading, location.pathname, navigate]);

  if (user && userProfile?.isDeactivated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
        <div className="max-w-md w-full rounded-3xl bg-white border border-slate-200 p-7 shadow-lg text-center space-y-4">
          <h1 className="text-xl font-bold text-[#16171D]">Account Deactivated</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your Pixel Minds account is currently deactivated. Your profile is hidden from the community and normal account actions are paused, while your data and Pixels remain preserved.
          </p>
          {reactivateError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {reactivateError}
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-center">
            <button
              type="button"
              disabled={reactivating}
              onClick={async () => {
                setReactivating(true);
                setReactivateError('');
                try {
                  await reactivateOwnAccount();
                  await refreshProfile();
                } catch (err: any) {
                  setReactivateError(err?.message || 'Unable to reactivate account.');
                } finally {
                  setReactivating(false);
                }
              }}
              className="rounded-full bg-[#16171D] hover:bg-black text-[#DFB76C] px-5 py-2.5 text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              {reactivating ? 'Reactivating...' : 'Reactivate Account'}
            </button>
            <button
              type="button"
              disabled={reactivating}
              onClick={() => logout('local')}
              className="rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-5 py-2.5 text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary resetKey={location.pathname}>
      <RouteSeoSync />
      {!import.meta.env.DEV && <Analytics />}
      <ReferralOnboardingModal />
      {!authLoading && !/^\/(install|admin|login|signup|forgot-password|reset-password|notifications|settings)(\/|$)/.test(location.pathname) && <PwaSuggestion key={user?.uid} userId={user?.uid} />}
      <PixelClickEffect />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<Layout />}>
            {/* Public Routes */}
            <Route path="/install" element={<InstallPage />} />
            <Route path="/pixels" element={<Navigate replace to="/profile?tab=Pixel+History" />} />
            <Route path="/referrals" element={<Navigate replace to="/profile?tab=Referrals" />} />
            <Route path="/" element={<Landing />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/opportunities" element={<Opportunities />} />
            <Route path="/find-team" element={<SquadUp />} />
            <Route path="/opportunities/:id" element={<OppDetail />} />
            <Route
              path="/bookmarks"
              element={
                <ProtectedRoute>
                  <Opportunities />
                </ProtectedRoute>
              }
            />
            <Route
              path="/applications"
              element={
                <ProtectedRoute>
                  <Applications />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <Notifications />
                </ProtectedRoute>
              }
            />
            <Route path="/feed" element={<Feed />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/support" element={<Support />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/privacy-policy" element={<PrivacyPolicy />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<Terms />} />

            {/* User Protected Routes */}
            <Route
              path="/submit"
              element={
                <ProtectedRoute>
                  <SubmitOpportunity />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={<Profile />}
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />

            {/* Admin Protected Routes */}
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <Admin />
                </AdminRoute>
              }
            />
            <Route
              path="/console"
              element={
                <AdminRoute>
                  <Admin />
                </AdminRoute>
              }
            />
          </Route>

          {/* Dedicated 404, 500 & Global Fallback Routes outside Layout shell */}
          <Route path="/404" element={<NotFound />} />
          <Route path="/500" element={<ErrorPage />} />
          <Route path="/error" element={<ErrorPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
