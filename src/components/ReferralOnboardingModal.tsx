import { ReferralAmount } from '../contexts/Rewards';
import React, { useState, useEffect } from 'react';
import { Tag, CheckCircle2, AlertCircle, X } from '@/components/Icons';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { validateReferralCode, recordReferralSignup } from '../services/referrals';
import { isRecentlyCreatedAccount } from '../utils/account';

export const ReferralOnboardingModal: React.FC = () => {
  const { user, userProfile, loading: authLoading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let mounted = true;

    // Do not run check while auth is initializing or if user is not signed in
    if (authLoading || !user?.uid || !userProfile?.onboardingCompleted || !isRecentlyCreatedAccount(user)) {
      return;
    }

    // Do not interrupt an active OAuth callback URL in progress
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('code') || url.hash.includes('access_token=')) {
        return;
      }
    }

    const checkOnboardingStatus = async () => {
      // 1. Fast check: user metadata or local storage
      const meta = (user as any)?.user_metadata;
      if (meta?.referral_onboarded) {
        return;
      }

      const localKey = `pm_ref_onboarded_${user.uid}`;
      if (localStorage.getItem(localKey) === 'true') {
        return;
      }

      // 2. Database check: check if user already applied a referral
      try {
        const { data: existingRef } = await supabase
          .from('referrals')
          .select('id')
          .eq('referred_user_id', user.uid)
          .maybeSingle();

        if (existingRef) {
          // User already has a referral record
          localStorage.setItem(localKey, 'true');
          await supabase.auth.updateUser({ data: { referral_onboarded: true } }).catch(() => {});
          return;
        }
      } catch (err) {
        console.warn('[ReferralOnboardingModal] Check note:', err);
      }

      // 3. User is eligible for referral onboarding popup
      if (mounted) {
        const storedCode =
          sessionStorage.getItem('pm_ref_code') ||
          localStorage.getItem('pm_ref_code') ||
          '';
        if (storedCode) {
          setReferralCode(storedCode.toUpperCase());
        }
        setIsOpen(true);
      }
    };

    checkOnboardingStatus();

    return () => {
      mounted = false;
    };
  }, [user?.uid, userProfile?.onboardingCompleted, authLoading]);

  const markOnboarded = async () => {
    if (!user?.uid) return;
    try {
      localStorage.setItem(`pm_ref_onboarded_${user.uid}`, 'true');
      sessionStorage.removeItem('pm_ref_code');
      localStorage.removeItem('pm_ref_code');
      await supabase.auth.updateUser({ data: { referral_onboarded: true } });
    } catch (err) {
      console.warn('[ReferralOnboardingModal] Mark onboarded note:', err);
    }
  };

  const handleApply = async () => {
    if (!referralCode.trim()) {
      setError('Please enter a referral code or click Skip.');
      return;
    }

    if (!user?.uid) return;

    setError('');
    setSubmitting(true);

    try {
      const cleanCode = referralCode.trim().toUpperCase();

      // Validate
      const validation = await validateReferralCode(cleanCode);
      if (!validation.valid) {
        setError(validation.message || 'Invalid referral code.');
        setSubmitting(false);
        return;
      }

      // Record referral
      const result = await recordReferralSignup(cleanCode, user.uid);
      if (!result.success) {
        setError(result.message || 'Failed to apply referral code.');
        setSubmitting(false);
        return;
      }

      setSuccess(`Referral code applied! Connected with ${validation.referrerName || 'your referrer'}.`);
      await markOnboarded();

      setTimeout(() => {
        setIsOpen(false);
      }, 1800);
    } catch (err: any) {
      setError(err?.message || 'Unable to apply code. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = async () => {
    await markOnboarded();
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <section role="dialog" aria-modal="true" aria-labelledby="referral-dialog-title" className="relative w-full max-w-[440px] overflow-hidden rounded-[28px] border border-white/15 bg-[#0c1930] text-white shadow-2xl shadow-slate-950/40">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-br from-sky-400/20 via-blue-500/10 to-transparent" />
        <div className="relative space-y-6 p-6 sm:p-8">

        {/* Header */}
          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl border border-sky-300/25 bg-sky-400/15 text-sky-300">
                <Tag size={20} />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300">A little thank you</span>
                <h3 id="referral-dialog-title" className="mt-1 text-xl font-extrabold tracking-tight text-white">Were you invited?</h3>
              </div>
            </div>
            <button type="button" onClick={handleSkip} aria-label="Close referral prompt" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 text-slate-400 transition hover:bg-white/10 hover:text-white">
              <X size={16} />
            </button>
          </div>

        {/* Description */}
        <p className="relative z-10 max-w-sm text-sm leading-6 text-slate-300">
          Add your friend’s code to connect your accounts. They’ll receive <span className="font-bold text-sky-300">+<ReferralAmount /> Pixels</span> as a thank you.
        </p>

        {/* Input Form */}
        <div className="relative z-10 space-y-3">
          <label htmlFor="referral-onboarding-code" className="block text-xs font-semibold text-slate-200">Referral code <span className="font-normal text-slate-400">(optional)</span></label>
          <div className="relative">
            <input
              id="referral-onboarding-code"
              type="text"
              value={referralCode}
              onChange={(e) => {
                setReferralCode(e.target.value.toUpperCase());
                setError('');
              }}
              disabled={submitting || Boolean(success)}
              placeholder="Enter referral code (optional)"
              className="w-full rounded-2xl border border-white/15 bg-slate-950/55 px-4 py-3.5 text-sm font-mono uppercase tracking-[0.12em] text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-500 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20 transition"
            />
          </div>

          {error && (
            <div className="text-xs p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 flex items-start gap-2">
              <AlertCircle size={15} className="text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="text-xs p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-start gap-2">
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleApply}
              disabled={submitting || Boolean(success) || !referralCode.trim()}
              className="flex-1 rounded-xl bg-sky-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-sky-950/20 transition hover:bg-sky-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Applying...' : 'Apply Code'}
            </button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={submitting || Boolean(success)}
              className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              Skip
            </button>
          </div>
        </div>

        <p className="relative z-10 text-center text-[11px] leading-5 text-slate-500">
          No code? Just skip. This prompt won’t appear again.
        </p>
        </div>
      </section>
    </div>
  );
};
