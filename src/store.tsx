import { ReferralAmount } from './contexts/Rewards';
import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode, FC } from 'react';
import { Copy, Check, X, MessageCircle, Send, MoreHorizontal, Share2 } from '@/components/Icons';
import { PixelMark } from './components/PixelMark';
import { useAuth } from './contexts/AuthContext';
import { recordOpportunityApplication } from './services/applications';
import { recordOpportunityShare } from './services/opportunities';
import { toggleBookmarkRecord, getUserBookmarks } from './services/community';
import { supabase } from './lib/supabase';

const ld = <T,>(k: string, d: T): T => {
  try {
    const item = localStorage.getItem(k);
    return item ? JSON.parse(item) : d;
  } catch {
    return d;
  }
};

const sv = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // ignore
  }
};

const mkCode = () => 'PIXEL-' + Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export interface AppContextType {
  code: string;
  saved: string[];
  applied: (number | string)[];
  extra: any[];
  toggle: (k: string) => void;
  apply: (id: number | string) => void;
  trackApplication: (opp: {
    id: string | number;
    title: string;
    organizer?: string;
    category?: string;
    mode?: string;
    deadline?: string;
    officialUrl?: string;
  }) => Promise<void>;
  addPost: (p: any) => void;
  link: (path: string) => string;
  copy: (t: string) => Promise<void>;
  say: (m: string) => void;
  share: (title: string, path: string) => void;
}

const Ctx = createContext<AppContextType | null>(null);

export const useApp = () => {
  const context = useContext(Ctx);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

export const AppProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const { user, userProfile } = useAuth();

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const refParam = urlParams.get('ref') || urlParams.get('referral');
      if (refParam && refParam.trim()) {
        const clean = refParam.trim().toUpperCase();
        localStorage.setItem('pm_ref_code', clean);
        sessionStorage.setItem('pm_ref_code', clean);
      }
    } catch {
      // ignore
    }
  }, []);

  const [localCode] = useState(() => {
    let c = ld('pm_code', '');
    if (!c) {
      c = mkCode();
      sv('pm_code', c);
    }
    return c;
  });

  const code = userProfile?.referralId || localCode;

  const [saved, setSaved] = useState<string[]>(() => ld('pm_saved', []));

  // Sync saved bookmarks with user account / Supabase if available
  useEffect(() => {
    if (!user?.uid) return;

    let isSubscribed = true;
    const loadUserSaved = async () => {
      try {
        const remoteBookmarks = await getUserBookmarks(user.uid);
        if (!isSubscribed) return;

        if (remoteBookmarks && remoteBookmarks.length > 0) {
          setSaved((prev) => {
            const merged = Array.from(new Set([...prev, ...remoteBookmarks]));
            sv('pm_saved', merged);
            return merged;
          });
        }
      } catch (err) {
        console.warn('Bookmarks profile sync note:', err);
      }
    };

    loadUserSaved();

    return () => {
      isSubscribed = false;
    };
  }, [user?.uid]);

  const [applied, setApplied] = useState<(number | string)[]>(() => ld('pm_applied', []));
  const [extra, setExtra] = useState<any[]>([]);
  const [toast, setToast] = useState('');
  const [sh, setSh] = useState<{ title: string; path: string } | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [ok, setOk] = useState(false);

  // Close share modal on Escape key without triggering any share or copy
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sh) {
        setSh(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sh]);

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 2500);
  };

  const toggle = async (k: string) => {
    const isPostPrefixed = k.startsWith('p') && k.length > 1;
    const cleanId = isPostPrefixed ? k.slice(1) : k;
    const prefixedId = isPostPrefixed ? k : 'p' + k;

    const isCurrentlySaved = saved.includes(k) || saved.includes(cleanId) || (isPostPrefixed && saved.includes(prefixedId));
    let updated: string[];
    if (isCurrentlySaved) {
      updated = saved.filter((x) => x !== k && x !== cleanId && x !== prefixedId);
    } else {
      updated = Array.from(new Set([...saved, k, cleanId, prefixedId]));
    }

    setSaved(updated);
    sv('pm_saved', updated);
    say(isCurrentlySaved ? 'Removed from saved' : 'Saved to bookmarks');

    // Synchronize to user_bookmarks database table and analytics
    if (user?.uid) {
      try {
        await toggleBookmarkRecord(k, user.uid);
      } catch (err) {
        console.warn('[toggle] Remote bookmark sync notice:', err);
      }

      try {
        await supabase.from('analytics_events').insert({
          user_id: user.uid,
          event_name: isCurrentlySaved ? 'unbookmark_opportunity' : 'bookmark_opportunity',
          target_type: k.startsWith('p') ? 'post' : 'opportunity',
          target_id: k.startsWith('p') ? k.slice(1) : k,
          metadata: { timestamp: Date.now() }
        });
      } catch (err) {
        console.warn('Bookmark analytics note:', err);
      }
    }
  };

  const apply = (id: number | string) => {
    setApplied((a) => {
      const idStr = String(id);
      if (a.includes(idStr)) return a;
      const n = [...a, idStr];
      sv('pm_applied', n);
      say('Registration opened! Complete registration, then confirm in My Applications after 3 mins.');
      return n;
    });
  };

  const trackApplication = async (opp: {
    id: string | number;
    title: string;
    organizer?: string;
    category?: string;
    mode?: string;
    deadline?: string;
    officialUrl?: string;
  }) => {
    const oppIdStr = String(opp.id);
    setApplied((a) => {
      if (a.includes(oppIdStr)) return a;
      const n = [...a, oppIdStr];
      sv('pm_applied', n);
      return n;
    });

    if (user?.uid) {
      try {
        await recordOpportunityApplication(
          user.uid,
          {
            id: oppIdStr,
            title: opp.title,
            organizer: opp.organizer,
            category: opp.category,
            mode: opp.mode,
            deadline: opp.deadline,
            officialUrl: opp.officialUrl
          },
          user.email || undefined,
          userProfile?.displayName || undefined
        );
      } catch (err) {
        console.warn('Could not record application:', err);
      }
    }

    say('Registration opened! Complete registration, then confirm in My Applications after 3 mins.');
  };

  const addPost = (p: any) => {
    setExtra((e) => [p, ...e]);
  };

  const link = (path: string) => {
    try {
      const u = new URL(path, window.location.origin);
      u.searchParams.set('ref', code);
      return u.toString();
    } catch {
      return `${window.location.origin}${path}?ref=${code}`;
    }
  };

  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
    } catch {
      const a = document.createElement('textarea');
      a.value = t;
      document.body.appendChild(a);
      a.select();
      document.execCommand('copy');
      a.remove();
    }
    say('Referral link copied');
    setOk(true);
    setTimeout(() => setOk(false), 1800);
  };

  const url = sh ? link(sh.path) : '';
  const txt = sh ? `Check this out on Pixel Minds: ${sh.title}` : '';

  const other = async () => {
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({ title: sh?.title, text: txt, url });
        if (user?.uid && sh?.path.includes('/opportunities/')) {
          const oppId = sh.path.split('/opportunities/')[1]?.split('?')[0];
          if (oppId) recordOpportunityShare(user.uid, oppId);
        }
      } catch (err: any) {
        // Cancelled or aborted share should not track share count
      }
    } else {
      copy(url);
    }
  };

  const ch: [string, any, string, string][] = sh
    ? [
        ['WhatsApp', MessageCircle, '#22c55e', `https://wa.me/?text=${encodeURIComponent(txt + ' ' + url)}`],
        ['Share Link', Share2, '#0a66c2', `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`],
        ['Telegram', Send, '#0ea5e9', `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(txt)}`]
      ]
    : [];

  // Handle Escape key to close share modal without incrementing share count
  return (
    <Ctx.Provider
      value={{
        code,
        saved,
        applied,
        extra,
        toggle,
        apply,
        trackApplication,
        addPost,
        link,
        copy,
        say,
        share: (title: string, path: string) => {
          if (!user) {
            setShowAuthPrompt(true);
            return;
          }
          setSh({ title, path });
          // Note: Do not track share count on modal opening; only track when user actually performs successful copy or share
        }
      }}
    >
      {children}

      {/* Referral Share Modal */}
      {/* Refer & Earn Modal */}
      {sh && user && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/60 backdrop-blur-md sm:items-center sm:justify-center p-0 sm:p-4"
          onClick={() => setSh(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pm-in w-full overflow-hidden rounded-t-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl sm:max-w-md sm:rounded-3xl border border-slate-200/80 dark:border-white/10 text-slate-900 dark:text-slate-100"
          >
            <div className="relative p-6 border-b border-slate-200/70 dark:border-white/10 overflow-hidden">
              <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-sky-500/10 blur-2xl" />

              <button
                aria-label="Close"
                onClick={() => setSh(null)}
                className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 transition cursor-pointer"
              >
                <X size={16} />
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                <PixelMark s={6} />
                Refer &amp; Earn
              </span>
              <h3 className="font-['Outfit',sans-serif] mt-1.5 pr-8 text-xl font-bold leading-snug text-slate-900 dark:text-white">{sh.title}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Share this opportunity with your peers and earn Pixels.</p>

              <div className="relative mt-4 inline-flex items-center gap-2 rounded-full bg-sky-500/10 dark:bg-sky-400/10 border border-sky-500/20 dark:border-sky-400/20 px-3.5 py-1.5 text-sky-700 dark:text-sky-300">
                <PixelMark s={8} />
                <span className="text-sm font-extrabold">+<ReferralAmount /> Pixels</span>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">per friend who joins</span>
                {ok && <span className="pm-rise absolute -top-2 right-2 text-xs font-extrabold text-sky-500">+<ReferralAmount /></span>}
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Your unique referral link</p>
                <div className="mt-2 flex gap-2">
                  <input
                    readOnly
                    value={url}
                    onFocus={(e) => e.target.select()}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 outline-none focus:border-sky-500"
                  />
                  <button
                    onClick={() => copy(url)}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white transition cursor-pointer ${
                      ok ? 'bg-emerald-600' : 'bg-blue-600 hover:bg-blue-700 shadow-sm'
                    }`}
                  >
                    {ok ? <Check size={15} className="pm-pop text-white" /> : <Copy size={15} />}
                    {ok ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Code <b className="font-mono font-bold text-slate-900 dark:text-white">{code}</b> is embedded into this link. Pixels are credited automatically when peers register.
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200/70 dark:border-white/10">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2.5">Share via social</p>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {ch.map(([n, I, c, h]) => (
                    <a
                      key={n}
                      href={h}
                      target="_blank"
                      rel="noreferrer"
                      className="flex flex-col items-center gap-1 text-[11px] font-semibold text-[#5D574F] hover:text-[#16171D] group"
                    >
                      <span
                        style={{ backgroundColor: c }}
                        className="grid h-10 w-10 place-items-center rounded-xl text-white shadow-sm transition group-hover:scale-105"
                      >
                        <I size={18} />
                      </span>
                      {n}
                    </a>
                  ))}
                  <button
                    onClick={other}
                    className="flex flex-col items-center gap-1 text-[11px] font-semibold text-[#5D574F] hover:text-[#16171D] group cursor-pointer"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-black/5 text-[#2D2A26] border border-black/8 shadow-sm transition group-hover:scale-105">
                      <MoreHorizontal size={18} />
                    </span>
                    More
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div className="pm-pop fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-[#0B1628]/95 backdrop-blur-xl px-5 py-2.5 text-xs font-semibold text-white shadow-2xl md:bottom-6 border border-sky-500/25 flex items-center gap-2">
          <PixelMark s={6} />
          <span>{toast}</span>
        </div>
      )}
      {showAuthPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setShowAuthPrompt(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl pm-glass-card bg-white/95 dark:bg-[#0B1628]/95 backdrop-blur-2xl border border-slate-200/80 dark:border-white/10 p-6 sm:p-8 shadow-2xl text-center text-[#0e1b33] dark:text-white"
          >
            <button
              type="button"
              onClick={() => setShowAuthPrompt(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-600 dark:text-slate-300 bg-slate-100/80 dark:bg-white/10 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-white/20 transition cursor-pointer"
            >
              <X size={18} />
            </button>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/10 dark:bg-sky-400/15 text-sky-600 dark:text-sky-300 border border-sky-500/20 dark:border-sky-400/25">
              <PixelMark s={8} />
            </div>
            <h3 className="text-lg font-extrabold text-[#0e1b33] dark:text-white mb-2">Refer &amp; Earn Pixels</h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              Sign up for a Pixel Minds account to get your unique referral link and earn +<ReferralAmount /> Pixels for every friend who joins.
            </p>
            <div className="flex flex-col items-center gap-3">
              <a
                href="/signup"
                className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-full text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 dark:bg-sky-500 dark:hover:bg-sky-400 shadow-md shadow-blue-500/20 transition active:scale-[0.98]"
              >
                Sign Up
              </a>
              <button
                type="button"
                onClick={() => setShowAuthPrompt(false)}
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition cursor-pointer py-1 bg-transparent border-0"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
};
