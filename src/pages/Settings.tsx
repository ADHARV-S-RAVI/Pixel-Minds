import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  CheckCircle2,
  ArrowLeft,
  AlertCircle,
  RotateCw,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Globe,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  AlertTriangle
} from '@/components/Icons';
import type { UserIdentity } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { Card, Btn } from '../ui';
import { ConfirmModal } from '../components/ConfirmModal';
import { useAuth } from '../contexts/AuthContext';
import { useApp } from '../store';
import { updateUserProfile, checkUsernameAvailable, deactivateOwnAccount, MAX_PROFILE_LINKS } from '../services/users';
import type { ProfileLink } from '../types';
import { DeviceAlerts } from '../components/DeviceAlerts';
import { OtpInput } from '../components/OtpInput';
import {
  COURSE_OPTIONS,
  getBranchesForCourse
} from '../data/academicOptions';
import { validateFullName, validateUsername } from '../utils/moderation';
import { safeUrl, validateUrlSafety } from '../utils/text';

export function Settings() {
  const { userProfile, user, refreshProfile, resetPasswordForEmail, verifyRecoveryOtp, updatePassword, logout } = useAuth();
  const { say } = useApp();
  const navigate = useNavigate();

  // Profile details state
  const [nameInput, setNameInput] = useState(userProfile?.displayName || '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [usernameInput, setUsernameInput] = useState(userProfile?.username || '');
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    valid: boolean;
    available: boolean;
    message: string;
  } | null>(null);
  const [bioInput, setBioInput] = useState(userProfile?.bio || '');
  const [collegeInput, setCollegeInput] = useState(userProfile?.college || '');
  const [courseInput, setCourseInput] = useState(userProfile?.course || '');
  const [customCourseInput, setCustomCourseInput] = useState('');
  const [yearInput, setYearInput] = useState(userProfile?.yearOfStudy || '');
  const [branchInput, setBranchInput] = useState(userProfile?.branch || '');
  const [customBranchInput, setCustomBranchInput] = useState('');
  const [linksInput, setLinksInput] = useState<ProfileLink[]>(userProfile?.profileLinks || []);
  const [linksError, setLinksError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Change password state (enter new password first, then verify email code)
  const [pwdStep, setPwdStep] = useState<'form' | 'otp'>('form');
  const [pwdOtp, setPwdOtp] = useState('');
  const [pwdResendCooldown, setPwdResendCooldown] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdLoading, setPwdLoading] = useState(false);

  // Connected identities (Google link/unlink)
  const [identities, setIdentities] = useState<UserIdentity[]>([]);
  const [loadingIdentities, setLoadingIdentities] = useState(true);
  const [unlinkingGoogle, setUnlinkingGoogle] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [googleSuccess, setGoogleSuccess] = useState('');

  // Active sessions / logout
  const [sessionLoading, setSessionLoading] = useState<'local' | 'global' | null>(null);
  const [sessionError, setSessionError] = useState('');

  // Deactivate & Delete account state
  const [deactivating, setDeactivating] = useState(false);
  const [deactivateError, setDeactivateError] = useState('');

  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteConfirmChecked, setDeleteConfirmChecked] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const [confirmAction, setConfirmAction] = useState<'unlink_google' | 'logout_all' | 'deactivate' | 'delete' | 'discard_changes' | null>(null);

  // Cooldown countdown timer for password OTP resend
  useEffect(() => {
    if (pwdResendCooldown <= 0) return;
    const interval = setInterval(() => {
      setPwdResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [pwdResendCooldown]);

  // Sync inputs when userProfile updates
  useEffect(() => {
    if (userProfile) {
      setNameInput(userProfile.displayName || '');
      setUsernameInput(userProfile.username || '');
      setBioInput(userProfile.bio ?? '');
      setCollegeInput(userProfile.college || '');
      const c = userProfile.course || '';
      if (!c) {
        setCourseInput('');
        setCustomCourseInput('');
      } else if ((COURSE_OPTIONS as readonly string[]).includes(c)) {
        setCourseInput(c);
        setCustomCourseInput('');
      } else {
        setCourseInput('Other');
        setCustomCourseInput(c);
      }
      setYearInput(userProfile.yearOfStudy || '');
      const b = userProfile.branch || '';
      const availableBranches = c ? getBranchesForCourse(c) : [];
      if (!b) {
        setBranchInput('');
        setCustomBranchInput('');
      } else if (availableBranches.includes(b)) {
        setBranchInput(b);
        setCustomBranchInput('');
      } else {
        setBranchInput('Other');
        setCustomBranchInput(b);
      }
      setLinksInput(userProfile.profileLinks || []);
      setLinksError(null);
    }
  }, [userProfile]);

  // Username validation & availability debounce for settings
  useEffect(() => {
    const raw = usernameInput.trim().toLowerCase();
    if (!raw || (userProfile?.username && raw === userProfile.username.toLowerCase())) {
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

    setUsernameStatus({ checking: true, valid: true, available: false, message: 'Checking availability...' });

    const timer = setTimeout(async () => {
      try {
        const res = await checkUsernameAvailable(raw, user?.uid);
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
          message: 'Error verifying availability.'
        });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [usernameInput, userProfile?.username, user?.uid]);

  useEffect(() => {
    if (user?.uid && refreshProfile) {
      refreshProfile();
    }
  }, [user?.uid]);

  const loadIdentities = async () => {
    if (!user?.uid) return;
    setLoadingIdentities(true);
    try {
      const { data, error } = await supabase.auth.getUserIdentities();
      if (!error && data?.identities) {
        setIdentities(data.identities);
      } else if (Array.isArray(user.identities)) {
        setIdentities(user.identities);
      }
    } catch {
      if (Array.isArray(user?.identities)) {
        setIdentities(user.identities);
      }
    } finally {
      setLoadingIdentities(false);
    }
  };

  useEffect(() => {
    if (user?.uid) {
      loadIdentities();
    }
  }, [user?.uid]);

  const handleSaveAllSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;

    const cleanName = nameInput.trim();
    const nameCheck = validateFullName(cleanName);
    if (!nameCheck.valid) {
      setNameError(nameCheck.error || 'Invalid full name.');
      say(nameCheck.error || 'Please enter a valid full name.');
      return;
    }

    const cleanUsername = usernameInput.trim().toLowerCase();
    if (cleanUsername) {
      const usernameCheck = validateUsername(cleanUsername);
      if (!usernameCheck.valid) {
        say(usernameCheck.error || 'Please enter a valid username.');
        return;
      }
      if (usernameStatus && !usernameStatus.available && !usernameStatus.checking) {
        say(usernameStatus.message || 'Please choose an available username.');
        return;
      }
      if (!userProfile?.username || cleanUsername !== userProfile.username.toLowerCase()) {
        if (!usernameStatus || usernameStatus.checking) {
          const availRes = await checkUsernameAvailable(cleanUsername, user.uid);
          if (!availRes.available) {
            say(availRes.error || 'Username already taken.');
            return;
          }
        }
      }
    }

    // Validate custom profile links
    const nonEmptyLinks = linksInput.filter((l) => l.label.trim() || l.url.trim());
    if (nonEmptyLinks.length > MAX_PROFILE_LINKS) {
      const msg = `You can add at most ${MAX_PROFILE_LINKS} custom links.`;
      setLinksError(msg);
      say(msg);
      return;
    }
    const validatedLinks: ProfileLink[] = [];
    for (const item of nonEmptyLinks) {
      const label = item.label.trim();
      const rawUrl = item.url.trim();
      if (!label || label.length > 40) {
        const msg = 'Each profile link needs a label (1–40 characters).';
        setLinksError(msg);
        say(msg);
        return;
      }
      const safety = validateUrlSafety(rawUrl);
      const normalizedUrl = safeUrl(rawUrl);
      if (!safety.safe || !normalizedUrl) {
        const msg = safety.error || 'Please enter a valid http:// or https:// URL.';
        setLinksError(msg);
        say(msg);
        return;
      }
      validatedLinks.push({ label, url: normalizedUrl });
    }
    setLinksError(null);

    setSavingSettings(true);
    try {
      const finalCourse = courseInput === 'Other' ? customCourseInput.trim() : courseInput.trim();
      const finalBranch = (courseInput === 'Other' || branchInput === 'Other')
        ? customBranchInput.trim()
        : branchInput.trim();

      await updateUserProfile(user.uid, {
        displayName: cleanName,
        username: cleanUsername || undefined,
        bio: bioInput.trim(),
        profileLinks: validatedLinks,
        college: collegeInput.trim(),
        course: finalCourse,
        yearOfStudy: yearInput.trim(),
        branch: finalBranch
      });
      if (refreshProfile) await refreshProfile();
      say('Settings updated successfully');
    } catch (err: any) {
      say(err?.message || 'Failed to update settings');
    } finally {
      setSavingSettings(false);
    }
  };

  // Step 1: Validate new password & repeat password, then send 6-digit verification code to email
  const handleSubmitNewPasswordForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (!user?.email) {
      setPwdError('No email associated with this account.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwdError('Passwords do not match.');
      return;
    }

    setPwdLoading(true);
    try {
      await resetPasswordForEmail(user.email);
      setPwdStep('otp');
      setPwdResendCooldown(60);
      setPwdSuccess(`Verification code sent to ${user.email}.`);
    } catch (err: any) {
      setPwdError(err?.message || 'Failed to send verification code. Please try again.');
    } finally {
      setPwdLoading(false);
    }
  };

  // Step 2: Verify 6-digit code and apply the new password
  const handleVerifyAndSavePassword = async (codeToVerify?: string) => {
    const token = (codeToVerify || pwdOtp).trim();
    if (token.length !== 6) {
      setPwdError('Please enter the 6-digit verification code.');
      return;
    }
    if (!user?.email) return;

    setPwdLoading(true);
    setPwdError('');
    setPwdSuccess('');
    try {
      await verifyRecoveryOtp(user.email, token);
      await updatePassword(newPassword);
      setPwdSuccess('Password updated successfully.');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwdOtp('');
      setPwdStep('form');
      say('Password updated successfully');
      await loadIdentities();
    } catch (err: any) {
      const msg = err?.message || '';
      if (msg.toLowerCase().includes('expired')) {
        setPwdError('Verification code expired. Please resend a new code.');
      } else if (msg.toLowerCase().includes('invalid') || msg.toLowerCase().includes('token')) {
        setPwdError('Invalid 6-digit code. Please check your email and try again.');
      } else {
        setPwdError(msg || 'Failed to update password. Please try again.');
      }
    } finally {
      setPwdLoading(false);
    }
  };

  // Resend password change code
  const handleResendPasswordOtp = async () => {
    if (pwdResendCooldown > 0 || pwdLoading || !user?.email) return;
    setPwdLoading(true);
    setPwdError('');
    setPwdSuccess('');
    try {
      setPwdResendCooldown(60);
      await resetPasswordForEmail(user.email);
      setPwdSuccess(`A new code has been sent to ${user.email}.`);
    } catch (err: any) {
      setPwdError(err?.message || 'Failed to resend code.');
    } finally {
      setPwdLoading(false);
    }
  };

  const googleIdentity = identities.find((i) => i.provider === 'google');
  const otherIdentities = identities.filter((i) => i.provider !== 'google');
  const hasEmailPasswordIdentity = identities.some((i) => i.provider === 'email');
  const canUnlinkGoogle = Boolean(googleIdentity && otherIdentities.length > 0);

  const handleUnlinkGoogle = async () => {
    if (!googleIdentity || !canUnlinkGoogle || unlinkingGoogle) return;
    setUnlinkingGoogle(true);
    setGoogleError('');
    setGoogleSuccess('');
    try {
      const { error } = await supabase.auth.unlinkIdentity(googleIdentity);
      if (error) throw error;
      await supabase.auth.getUser().catch(() => {});
      await loadIdentities();
      if (refreshProfile) await refreshProfile();
      setGoogleSuccess('Google account unlinked.');
      say('Google account unlinked');
    } catch (err: any) {
      setGoogleError(err?.message || 'Unable to unlink Google account. Please try again.');
    } finally {
      setUnlinkingGoogle(false);
    }
  };

  const handleLogoutCurrent = async () => {
    setSessionLoading('local');
    setSessionError('');
    try {
      await logout('local');
      navigate('/login', { replace: true });
    } catch (err: any) {
      setSessionError(err?.message || 'Failed to sign out of this device.');
      setSessionLoading(null);
    }
  };

  const handleLogoutAllDevices = async () => {
    setSessionLoading('global');
    setSessionError('');
    try {
      await logout('global');
      navigate('/login', { replace: true });
    } catch (err: any) {
      setSessionError(err?.message || 'Failed to sign out from all devices.');
      setSessionLoading(null);
    }
  };

  const handleDeactivateAccount = async () => {
    if (deactivating) return;
    setDeactivating(true);
    setDeactivateError('');
    try {
      await deactivateOwnAccount();
      if (refreshProfile) await refreshProfile();
      say('Account deactivated');
    } catch (err: any) {
      setDeactivateError(err?.message || 'Unable to deactivate account.');
    } finally {
      setDeactivating(false);
    }
  };

  const expectedDeletePhrase = userProfile?.username
    ? `DELETE ${userProfile.username}`
    : 'DELETE ACCOUNT';

  const currentDeviceLabel = (() => {
    if (typeof navigator === 'undefined') return 'Current Browser';
    const ua = navigator.userAgent;
    const os = /Windows/i.test(ua)
      ? 'Windows'
      : /Mac OS X|Macintosh/i.test(ua)
      ? 'macOS'
      : /Android/i.test(ua)
      ? 'Android'
      : /iPhone|iPad|iOS/i.test(ua)
      ? 'iOS'
      : /Linux/i.test(ua)
      ? 'Linux'
      : 'Device';
    const browser = /Edg\//i.test(ua)
      ? 'Edge'
      : /Chrome\//i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
      ? 'Firefox'
      : /Safari\//i.test(ua)
      ? 'Safari'
      : 'Browser';
    return `${os} · ${browser}`;
  })();

  const handleDeleteAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid || deletingAccount) return;

    setDeleteError('');
    if (!deleteConfirmChecked) {
      setDeleteError('Please check the confirmation box first.');
      return;
    }
    if (deleteConfirmText.trim() !== expectedDeletePhrase) {
      setDeleteError(`Please type "${expectedDeletePhrase}" to confirm.`);
      return;
    }

    if (hasEmailPasswordIdentity && !deletePassword) {
      setDeleteError('Please enter your current password.');
      return;
    }

    setConfirmAction('delete');
  };

  const executeDeleteAccount = async () => {
    if (!user?.uid || deletingAccount) return;
    setDeletingAccount(true);
    setDeleteError('');
    try {
      if (hasEmailPasswordIdentity) {
        if (!user.email) {
          setDeleteError('Account email is missing.');
          setDeletingAccount(false);
          return;
        }
        const { error: reauthErr } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: deletePassword
        });
        if (reauthErr) {
          setDeleteError('Incorrect password.');
          setDeletingAccount(false);
          return;
        }
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) {
        setDeleteError('Your session has expired. Please sign in again.');
        setDeletingAccount(false);
        return;
      }

      const response = await fetch('/api/delete-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ confirmation: deleteConfirmText.trim() })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result?.success) {
        if (response.status === 404) {
          throw new Error(
            'Account deletion API (/api/delete-account) is not served by Vite dev server. Run "vercel dev" locally or test on Vercel.'
          );
        }
        throw new Error(result?.error || 'Failed to permanently delete account.');
      }

      await logout('local').catch(() => {});
      say('Your account has been permanently deleted.');
      navigate('/', { replace: true });
    } catch (err: any) {
      setDeleteError(err?.message || 'Unable to delete account. Please try again.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const savedCourse = userProfile?.course || '';
  const currentCourse = courseInput === 'Other' ? customCourseInput.trim() : courseInput.trim();
  const savedBranch = userProfile?.branch || '';
  const currentBranch = (courseInput === 'Other' || branchInput === 'Other')
    ? customBranchInput.trim()
    : branchInput.trim();
  const savedLinksJson = JSON.stringify(userProfile?.profileLinks || []);
  const currentLinksJson = JSON.stringify(linksInput.filter((l) => l.label.trim() || l.url.trim()));

  const hasUnsavedChanges = Boolean(
    userProfile &&
      (nameInput.trim() !== (userProfile.displayName || '').trim() ||
        usernameInput.trim().toLowerCase() !== (userProfile.username || '').trim().toLowerCase() ||
        bioInput.trim() !== (userProfile.bio || '').trim() ||
        collegeInput.trim() !== (userProfile.college || '').trim() ||
        currentCourse !== savedCourse.trim() ||
        yearInput.trim() !== (userProfile.yearOfStudy || '').trim() ||
        currentBranch !== savedBranch.trim() ||
        currentLinksJson !== savedLinksJson)
  );

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const inputCls =
    'w-full rounded-xl border border-black/10 dark:border-slate-700 bg-white/80 dark:bg-slate-900/75 px-3.5 py-2.5 text-xs text-[#16171D] dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-[#C5A059] dark:focus:border-sky-400 transition';
  const cardCls =
    'p-6 pm-glass-card bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-white/90 dark:border-slate-800 shadow-sm text-[#0e1b33] dark:text-slate-100';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={() => {
            if (hasUnsavedChanges) {
              setConfirmAction('discard_changes');
            } else {
              navigate(-1);
            }
          }}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
        >
          <ArrowLeft size={16} />
          Back
        </button>
      </div>

      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-[#16171D] dark:text-white font-['Outfit',sans-serif] sm:text-3xl">
          Account Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage your profile, password, connected accounts, and sessions.
        </p>
      </div>

      <div className="space-y-6">
        <DeviceAlerts />
        {/* Profile & Academic Information */}
        <Card className={cardCls}>
          <h2 className="text-sm font-bold text-[#16171D] dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <GraduationCap size={16} className="text-[#C5A059]" />
            Profile &amp; Academic Information
          </h2>

          <form onSubmit={handleSaveAllSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">Full Name</label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNameInput(val);
                    if (!val.trim()) {
                      setNameError(null);
                    } else {
                      const res = validateFullName(val);
                      setNameError(res.valid ? null : (res.error || 'Invalid full name.'));
                    }
                  }}
                  className={`${inputCls} ${nameError ? '!border-rose-500' : ''}`}
                  placeholder="Your Name"
                />
                {nameError && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">{nameError}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200">Username</label>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">Letters, numbers, _</span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold text-xs">@</span>
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value.toLowerCase().replace(/[^a-zA-Z0-9_]/g, ''))}
                    className={`${inputCls} pl-7 pr-8 ${
                      usernameStatus
                        ? usernameStatus.available
                          ? '!border-emerald-500'
                          : '!border-rose-500'
                        : ''
                    }`}
                    placeholder="username"
                    maxLength={20}
                  />
                  {usernameStatus?.checking && (
                    <div className="absolute right-2.5 top-3">
                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-slate-400/30 border-t-[#C5A059]" />
                    </div>
                  )}
                  {usernameStatus && !usernameStatus.checking && (
                    <div className="absolute right-2.5 top-2.5">
                      {usernameStatus.available ? (
                        <CheckCircle2 size={14} className="text-emerald-500" />
                      ) : (
                        <AlertCircle size={14} className="text-rose-500" />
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">College / University</label>
                <input
                  type="text"
                  value={collegeInput}
                  onChange={(e) => setCollegeInput(e.target.value)}
                  className={inputCls}
                  placeholder="e.g. Stanford / IIT Delhi"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">Account Email</label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full rounded-xl border border-black/10 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs text-slate-500 dark:text-slate-400 cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">Bio</label>
              <textarea
                rows={2}
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                className={inputCls}
                placeholder="A short description about yourself..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">Course / Degree</label>
                <select
                  value={courseInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCourseInput(val);
                    setBranchInput('');
                    if (val !== 'Other') {
                      setCustomCourseInput('');
                    }
                  }}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">Select Course</option>
                  {COURSE_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {courseInput === 'Other' && (
                  <div className="mt-2">
                    <input
                      type="text"
                      value={customCourseInput}
                      onChange={(e) => setCustomCourseInput(e.target.value)}
                      placeholder="Enter your course name"
                      className={inputCls}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">Year of Study</label>
                <select
                  value={yearInput}
                  onChange={(e) => setYearInput(e.target.value)}
                  className={`${inputCls} cursor-pointer`}
                >
                  <option value="">Select Year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                  <option value="Postgraduate">Postgraduate</option>
                  <option value="Graduate / Alum">Graduate / Alum</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">Branch / Department</label>
                {courseInput && courseInput !== 'Other' ? (
                  <>
                    <select
                      value={branchInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBranchInput(val);
                        if (val !== 'Other') {
                          setCustomBranchInput('');
                        }
                      }}
                      className={`${inputCls} cursor-pointer`}
                    >
                      <option value="">Select Branch</option>
                      {getBranchesForCourse(courseInput).map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>

                    {branchInput === 'Other' && (
                      <div className="mt-2">
                        <input
                          type="text"
                          value={customBranchInput}
                          onChange={(e) => setCustomBranchInput(e.target.value)}
                          placeholder="Enter your branch"
                          className={inputCls}
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <input
                    type="text"
                    value={customBranchInput}
                    onChange={(e) => setCustomBranchInput(e.target.value)}
                    className={inputCls}
                    placeholder={courseInput === 'Other' ? 'Enter your branch' : 'Select course first'}
                  />
                )}
              </div>
            </div>

            {/* Custom Profile Links */}
            <div className="pt-3 border-t border-black/6 dark:border-white/10">
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#2D2A26] dark:text-slate-200">
                  <Globe size={13} className="text-[#C5A059]" />
                  Profile Links
                  <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">(Max {MAX_PROFILE_LINKS})</span>
                </label>
                {linksInput.length < MAX_PROFILE_LINKS && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinksError(null);
                      setLinksInput((prev) => [...prev, { label: '', url: '' }]);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] dark:bg-white/10 hover:bg-black/[0.08] dark:hover:bg-white/15 px-3 py-1 text-[11px] font-bold text-[#16171D] dark:text-white transition cursor-pointer"
                  >
                    <Plus size={12} />
                    Add Link
                  </button>
                )}
              </div>

              {linksInput.length > 0 && (
                <div className="space-y-2">
                  {linksInput.map((link, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <input
                        type="text"
                        value={link.label}
                        maxLength={40}
                        onChange={(e) => {
                          setLinksError(null);
                          const val = e.target.value;
                          setLinksInput((prev) => prev.map((item, i) => (i === idx ? { ...item, label: val } : item)));
                        }}
                        placeholder="Label (e.g. GitHub)"
                        className={`${inputCls} sm:w-40`}
                      />
                      <input
                        type="url"
                        value={link.url}
                        onChange={(e) => {
                          setLinksError(null);
                          const val = e.target.value;
                          setLinksInput((prev) => prev.map((item, i) => (i === idx ? { ...item, url: val } : item)));
                        }}
                        placeholder="https://github.com/username"
                        className={`${inputCls} flex-1`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setLinksError(null);
                          setLinksInput((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        aria-label="Remove link"
                        className="inline-flex items-center justify-center rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 px-2.5 py-2 text-xs transition cursor-pointer shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {linksError && (
                <p className="mt-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">{linksError}</p>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Btn type="submit" disabled={savingSettings} className="!text-xs !rounded-full !px-5">
                {savingSettings ? 'Saving...' : 'Save Profile Changes'}
              </Btn>
            </div>
          </form>
        </Card>

        {/* Change Password */}
        <Card className={cardCls}>
          <h2 className="text-sm font-bold text-[#16171D] dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <Lock size={16} className="text-[#C5A059]" />
            Password
          </h2>

          {pwdError && (
            <div className="mb-4 bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2" role="alert">
              <AlertCircle size={15} className="shrink-0" />
              <span>{pwdError}</span>
            </div>
          )}

          {pwdSuccess && (
            <div className="mb-4 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2" role="status">
              <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{pwdSuccess}</span>
            </div>
          )}

          {pwdStep === 'form' && (
            <form onSubmit={handleSubmitNewPasswordForm} className="space-y-4 max-w-md">
              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (pwdError) setPwdError('');
                    }}
                    className={`${inputCls} pr-10`}
                    placeholder="Min. 6 characters"
                    autoComplete="new-password"
                    disabled={pwdLoading}
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2D2A26] dark:text-slate-200 mb-1">Repeat Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmNewPassword}
                    onChange={(e) => {
                      setConfirmNewPassword(e.target.value);
                      if (pwdError) setPwdError('');
                    }}
                    className={`${inputCls} pr-10`}
                    placeholder="Repeat new password"
                    autoComplete="new-password"
                    disabled={pwdLoading}
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPassword ? 'Hide repeat password' : 'Show repeat password'}
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {confirmNewPassword && newPassword !== confirmNewPassword && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">Passwords do not match.</p>
                )}
              </div>

              <Btn
                type="submit"
                disabled={pwdLoading || !user?.email || newPassword.length < 6 || newPassword !== confirmNewPassword}
                className="!text-xs !rounded-full !px-5"
              >
                {pwdLoading ? 'Sending code...' : 'Update Password'}
              </Btn>
            </form>
          )}

          {pwdStep === 'otp' && (
            <div className="space-y-4 max-w-md">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Enter the 6-digit code sent to <span className="font-bold text-[#16171D] dark:text-white">{user?.email}</span> to save your new password.
              </p>

              <div className="py-1">
                <OtpInput
                  length={6}
                  value={pwdOtp}
                  onChange={(val) => {
                    setPwdOtp(val);
                    if (pwdError) setPwdError('');
                  }}
                  onComplete={(code) => handleVerifyAndSavePassword(code)}
                  disabled={pwdLoading}
                  hasError={Boolean(pwdError)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Btn
                  type="button"
                  onClick={() => handleVerifyAndSavePassword()}
                  disabled={pwdLoading || pwdOtp.length !== 6}
                  className="!text-xs !rounded-full !px-5"
                >
                  {pwdLoading ? 'Updating...' : 'Confirm & Save Password'}
                </Btn>

                <button
                  type="button"
                  onClick={handleResendPasswordOtp}
                  disabled={pwdResendCooldown > 0 || pwdLoading}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-700 disabled:text-slate-400 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCw size={13} className={pwdResendCooldown > 0 ? 'animate-spin' : ''} />
                  <span>{pwdResendCooldown > 0 ? `Resend in ${pwdResendCooldown}s` : 'Resend'}</span>
                </button>

                <button
                  type="button"
                  disabled={pwdLoading}
                  onClick={() => {
                    setPwdStep('form');
                    setPwdOtp('');
                    setPwdError('');
                    setPwdSuccess('');
                  }}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 ml-auto transition cursor-pointer disabled:opacity-50"
                >
                  Back
                </button>
              </div>
            </div>
          )}
        </Card>

        {/* Connected Sign-In Methods */}
        <Card className={cardCls}>
          <h2 className="text-sm font-bold text-[#16171D] dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#C5A059]" />
            Connected Accounts
          </h2>

          {googleError && (
            <div className="mb-4 bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2" role="alert">
              <AlertCircle size={15} className="shrink-0" />
              <span>{googleError}</span>
            </div>
          )}

          {googleSuccess && (
            <div className="mb-4 bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2" role="status">
              <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{googleSuccess}</span>
            </div>
          )}

          <div className="rounded-2xl border border-black/8 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#16171D] dark:text-white">Google</span>
                {loadingIdentities ? (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                    Checking...
                  </span>
                ) : googleIdentity ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                    Linked
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                    Not Linked
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {googleIdentity
                  ? ((googleIdentity.identity_data as any)?.email || user?.email || 'Connected')
                  : 'No Google account linked.'}
              </p>
              {googleIdentity && !canUnlinkGoogle && !loadingIdentities && (
                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1.5 font-medium">
                  Set a password above before unlinking Google.
                </p>
              )}
            </div>

            {googleIdentity && !loadingIdentities && (
              <Btn
                type="button"
                v="outline"
                disabled={!canUnlinkGoogle || unlinkingGoogle}
                onClick={() => {
                  setGoogleError('');
                  setGoogleSuccess('');
                  setConfirmAction('unlink_google');
                }}
                className="!text-xs !rounded-full !px-4 shrink-0"
              >
                {unlinkingGoogle ? 'Unlinking...' : 'Unlink Google'}
              </Btn>
            )}
          </div>
        </Card>

        {/* Sessions */}
        <Card className={cardCls}>
          <h2 className="text-sm font-bold text-[#16171D] dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <LogOut size={16} className="text-[#C5A059]" />
            Sessions
          </h2>

          {sessionError && (
            <div className="mb-4 bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 px-4 py-2.5 rounded-xl text-xs flex items-center gap-2" role="alert">
              <AlertCircle size={15} className="shrink-0" />
              <span>{sessionError}</span>
            </div>
          )}

          <div className="rounded-2xl border border-black/8 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.03] p-4 mb-4 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-[#16171D] dark:text-white">{currentDeviceLabel}</p>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                Active Now
              </span>
            </div>
            <p className="text-slate-600 dark:text-slate-300">
              {user?.email}
              {user?.app_metadata?.provider ? ` (${user.app_metadata.provider})` : ''}
            </p>
            {user?.last_sign_in_at && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Signed in: {new Date(user.last_sign_in_at).toLocaleString()}
              </p>
            )}
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Other devices cannot be listed individually, but Log Out All Devices revokes all active sessions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Btn
              type="button"
              v="outline"
              disabled={sessionLoading !== null}
              onClick={handleLogoutCurrent}
              className="!text-xs !rounded-full !px-4"
            >
              {sessionLoading === 'local' ? 'Signing out...' : 'Log Out This Device'}
            </Btn>

            <button
              type="button"
              disabled={sessionLoading !== null}
              onClick={() => setConfirmAction('logout_all')}
              className="rounded-full border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-60"
            >
              {sessionLoading === 'global' ? 'Revoking...' : 'Log Out All Devices'}
            </button>
          </div>
        </Card>

        {/* Account Management: Deactivate & Delete */}
        <Card className={`${cardCls} !border-rose-200/70 dark:!border-rose-900/50`}>
          <h2 className="text-sm font-bold text-[#16171D] dark:text-white uppercase tracking-wider mb-4 flex items-center gap-2">
            <ShieldAlert size={16} className="text-rose-600 dark:text-rose-400" />
            Account Management
          </h2>

          <div className="space-y-4">
            {/* Deactivate Account */}
            <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-[#16171D] dark:text-white">Deactivate Account</h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                    Hides your profile and pauses access until you sign back in. Your data is kept safe.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deactivating}
                  onClick={() => {
                    setDeactivateError('');
                    setConfirmAction('deactivate');
                  }}
                  className="shrink-0 rounded-full border border-amber-400/80 dark:border-amber-700 bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-900 dark:text-amber-300 px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-60"
                >
                  {deactivating ? 'Deactivating...' : 'Deactivate'}
                </button>
              </div>

              {deactivateError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{deactivateError}</p>
              )}
            </div>

            {/* Delete Account */}
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/25 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold text-rose-900 dark:text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle size={14} className="text-rose-600 dark:text-rose-400" />
                    Delete Account Permanently
                  </h3>
                  <p className="text-[11px] text-rose-800/90 dark:text-rose-300/80 mt-0.5">
                    Permanently removes your account, profile, and uploaded files. This cannot be undone.
                  </p>
                </div>
                {!showDeletePanel && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setShowDeletePanel(true);
                    }}
                    className="shrink-0 rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-bold transition cursor-pointer"
                  >
                    Delete Account
                  </button>
                )}
              </div>

              {showDeletePanel && (
                <form onSubmit={handleDeleteAccount} className="pt-3 border-t border-rose-200 dark:border-rose-900/60 space-y-3 max-w-md">
                  {deleteError && (
                    <div className="bg-rose-100/80 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 px-3 py-2 rounded-xl text-xs" role="alert">
                      {deleteError}
                    </div>
                  )}

                  {hasEmailPasswordIdentity && (
                    <div>
                      <label className="block text-xs font-bold text-rose-950 dark:text-rose-200 mb-1">
                        Current Password
                      </label>
                      <input
                        type="password"
                        required
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        placeholder="Enter your current password"
                        autoComplete="current-password"
                        disabled={deletingAccount}
                        className="w-full rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs text-[#16171D] dark:text-white outline-none focus:border-rose-500"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-rose-950 dark:text-rose-200 mb-1">
                      Type <span className="font-mono bg-rose-100 dark:bg-rose-900/60 px-1.5 py-0.5 rounded">{expectedDeletePhrase}</span> to confirm
                    </label>
                    <input
                      type="text"
                      required
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder={expectedDeletePhrase}
                      disabled={deletingAccount}
                      className="w-full rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs text-[#16171D] dark:text-white outline-none focus:border-rose-500"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-rose-950 dark:text-rose-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={deleteConfirmChecked}
                      onChange={(e) => setDeleteConfirmChecked(e.target.checked)}
                      disabled={deletingAccount}
                      className="mt-0.5 h-4 w-4 rounded border-rose-300 dark:border-rose-700 accent-rose-600 cursor-pointer"
                    />
                    <span>I understand this will permanently delete my account and cannot be undone.</span>
                  </label>

                  <div className="flex items-center gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={deletingAccount || !deleteConfirmChecked || deleteConfirmText.trim() !== expectedDeletePhrase}
                      className="rounded-full bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      {deletingAccount ? 'Deleting...' : 'Permanently Delete'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={() => {
                        setShowDeletePanel(false);
                        setDeleteConfirmText('');
                        setDeleteConfirmChecked(false);
                        setDeletePassword('');
                        setDeleteError('');
                      }}
                      className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-1 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </Card>
      </div>

      <ConfirmModal
        isOpen={confirmAction !== null}
        title={
          confirmAction === 'unlink_google'
            ? 'Unlink Google Account?'
            : confirmAction === 'logout_all'
            ? 'Log Out All Devices?'
            : confirmAction === 'deactivate'
            ? 'Deactivate Account?'
            : confirmAction === 'discard_changes'
            ? 'Unsaved Changes'
            : 'Permanently Delete Account?'
        }
        message={
          confirmAction === 'unlink_google'
            ? 'You will need to sign in with your email and password after unlinking Google.'
            : confirmAction === 'logout_all'
            ? 'This will sign you out of this device and end all active sessions on other devices.'
            : confirmAction === 'deactivate'
            ? 'Your profile will be hidden and normal access paused until you sign back in to reactivate. Your data and Pixels remain safe.'
            : confirmAction === 'discard_changes'
            ? 'You have unsaved profile changes. Discard them and leave, or stay to save your changes?'
            : 'This action is permanent and cannot be undone. Your account, profile, and uploaded files will be deleted.'
        }
        confirmLabel={
          confirmAction === 'unlink_google'
            ? 'Unlink'
            : confirmAction === 'logout_all'
            ? 'Log Out All'
            : confirmAction === 'deactivate'
            ? 'Deactivate'
            : confirmAction === 'discard_changes'
            ? 'Discard Changes'
            : 'Delete Forever'
        }
        cancelLabel={confirmAction === 'discard_changes' ? 'Stay & Save' : 'Cancel'}
        variant={confirmAction === 'deactivate' || confirmAction === 'discard_changes' ? 'warning' : 'danger'}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === 'unlink_google') handleUnlinkGoogle();
          else if (confirmAction === 'logout_all') handleLogoutAllDevices();
          else if (confirmAction === 'deactivate') handleDeactivateAccount();
          else if (confirmAction === 'delete') executeDeleteAccount();
          else if (confirmAction === 'discard_changes') navigate(-1);
        }}
      />
    </div>
  );
}

