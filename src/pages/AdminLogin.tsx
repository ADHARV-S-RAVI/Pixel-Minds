import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Lock, Mail, ArrowLeft, AlertCircle, Eye, EyeOff, Shield } from '@/components/Icons';
import { supabase } from '../lib/supabase';
import { getUserProfile } from '../services/users';
import { useAuth } from '../contexts/AuthContext';
import { PixelMark } from '../components/PixelMark';

export function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshProfile } = useAuth();

  const from = (location.state as any)?.from?.pathname || '/admin';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (authError) {
        const msg = authError.message || '';
        if (msg.toLowerCase().includes('email not confirmed')) {
          throw new Error('Email not confirmed. Confirm the email in Supabase Auth before signing in.');
        } else if (msg.toLowerCase().includes('invalid login credentials')) {
          throw new Error('Invalid administrator email or password.');
        } else {
          throw new Error(msg || 'Authentication failed.');
        }
      }

      if (!data.user) {
        throw new Error('No user data returned from Supabase Auth.');
      }

      const profile = await getUserProfile(data.user.id);

      if (!profile) {
        await supabase.auth.signOut();
        throw new Error('User profile record not found in database.');
      }

      if (profile.role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('Access denied. Administrator privileges required.');
      }

      if (profile.status === 'suspended') {
        await supabase.auth.signOut();
        throw new Error('This administrator account is currently suspended.');
      }

      await refreshProfile();
      navigate(from, { replace: true });
    } catch (err: any) {
      setError(err.message || 'Unable to sign in to admin portal. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-sm">
        {/* Minimalist Header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="mb-4">
            <PixelMark s={9} />
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-1.5">
            <Shield size={13} />
            <span>Restricted Access</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Admin Control Center
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Sign in with authorized administrator credentials
          </p>
        </div>

        {error && (
          <div
            className="mb-6 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 px-3.5 py-3 text-xs flex items-start gap-2.5"
            role="alert"
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-500" />
            <div className="break-words">{error}</div>
          </div>
        )}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="admin-email"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5"
            >
              Admin Email
            </label>
            <div className="relative">
              <Mail size={15} className="absolute left-0 top-3 text-slate-400 dark:text-slate-500" />
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full pl-6 pr-2 py-2.5 bg-transparent border-0 border-b border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
                placeholder="admin@pixelminds.tech"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-0 top-3 text-slate-400 dark:text-slate-500" />
              <input
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="block w-full pl-6 pr-8 py-2.5 bg-transparent border-0 border-b border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 transition-colors"
                placeholder="••••••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0 top-2.5 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center py-2.5 px-4 rounded-full text-xs font-bold text-white bg-sky-600 hover:bg-sky-500 dark:bg-sky-500 dark:hover:bg-sky-400 active:scale-[0.99] focus:outline-none disabled:opacity-50 transition-all cursor-pointer"
            >
              {loading ? 'Authenticating Admin...' : 'Enter Admin Panel'}
            </button>
          </div>
        </form>

        <div className="mt-8 pt-5 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs">
          <Link
            to="/"
            className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white inline-flex items-center gap-1.5 font-medium transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Return to Home</span>
          </Link>
          <span className="text-slate-400 dark:text-slate-500 text-[11px]">Secure Auth</span>
        </div>
      </div>
    </div>
  );
}