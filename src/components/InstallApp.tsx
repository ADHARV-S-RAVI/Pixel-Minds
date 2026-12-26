import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { enablePush, pushPublicKey, supportsPush } from '../services/webPush';
import { ArrowDown, CheckCircle2 } from './Icons';
import { useAuth } from '../contexts/AuthContext';
import { DeviceAlerts } from './DeviceAlerts';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Capture the single-use prompt even if the footer or install page isn't mounted yet.
let promptEvent: InstallEvent | undefined;
let installed = false;
let offeredThisVisit = false;
function rememberInstall(value: boolean) {
  try {
    if (value) localStorage.setItem('pm:installed', '1');
    else localStorage.removeItem('pm:installed');
  } catch { /* Storage is optional. */ }
}
function alreadyInstalled() {
  try { return !!localStorage.getItem('pm:installed'); } catch { return false; }
}
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const notify = () => listeners.forEach(listener => listener());
if (typeof window !== 'undefined') {
  const standalone = window.matchMedia('(display-mode: standalone)');
  installed = standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone;
  if (installed) rememberInstall(true);
  standalone.addEventListener?.('change', e => { installed = e.matches; notify(); });
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    promptEvent = e as InstallEvent;
    installed = false;
    rememberInstall(false);
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    rememberInstall(true);
    promptEvent = undefined;
    notify();
  });
}

function useInstallState() {
  return useSyncExternalStore(subscribe, () => installed ? 'installed' : promptEvent ? 'ready' : 'manual');
}

export function InstallButton({ onPage = false, onAction }: { onPage?: boolean; onAction?: () => void }) {
  const state = useInstallState();

  const style = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer';
  const label = <><ArrowDown size={16} />Install Pixel Minds</>;
  if (state === 'installed') return onPage
    ? <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-600"><CheckCircle2 size={18} /> App installed</p>
    : null;
  if (state === 'manual') return onPage
    ? <button type="button" className={style} onClick={onAction}>{label}</button>
    : <Link to="/install" onClick={onAction} className={style}>{label}</Link>;
  return <button type="button" className={style} onClick={async () => {
    const event = promptEvent;
    if (!event) return;
    onAction?.();
    promptEvent = undefined;
    notify();
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === 'accepted') {
        installed = true;
        notify();
      }
    } catch { if (!onPage) window.location.assign('/install'); }
  }}>{label}</button>;
}

export function InstallPage() {
  const state = useInstallState();
  const { user } = useAuth();
  const [showSteps, setShowSteps] = useState(false);
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const guides = [
    ['iPhone and iPad', 'Open this site in Safari. Tap Share, choose Add to Home Screen, turn on Open as Web App if shown, then tap Add.'],
    ['Android', 'Open this site in Chrome. Tap the three-dot menu, then Add to Home screen or Install app. Choose Install.'],
    ['Desktop', 'In Chrome or Edge, click the install icon in the address bar or choose Install Pixel Minds from the browser menu. On Mac, Safari also offers File → Add to Dock.']
  ];
  const current = apple ? 0 : /Android/.test(navigator.userAgent) ? 1 : 2;
  return (
    <main className="mx-auto max-w-2xl space-y-5 py-5 text-slate-900 dark:text-white">
      <div className="pm-glass rounded-3xl p-6 sm:p-8">
        <img src="/icons/icon-192x192.png" className="size-16 rounded-2xl shadow-md" alt="" />
        <h1 className="mt-5 text-3xl font-black tracking-tight">Pixel Minds on your device</h1>
        <p className="mt-2 mb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Launch from your home screen or desktop and choose whether to receive notifications. No app store needed.
        </p>
        <InstallButton onPage onAction={() => setShowSteps(true)} />
        {state === 'manual' && (showSteps
          ? <div role="status" className="mt-4 rounded-2xl bg-blue-50 text-blue-950 p-4 text-sm">
              <strong>Install on {guides[current][0]}</strong>
              <p className="mt-1">{guides[current][1]}</p>
            </div>
          : <p className="text-xs mt-2">Tap to see the installation steps for your browser.</p>)}
        {state !== 'installed' && <div className="mt-4 divide-y divide-slate-400/25">
          {guides.map(([title, steps]) => (
            <details key={title} className="py-4">
              <summary className="cursor-pointer text-sm font-bold">{title}</summary>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{steps}</p>
            </details>
          ))}
        </div>}
      </div>
      {user ? <DeviceAlerts /> : <Link to="/login" className="block text-center text-sm font-bold text-blue-700 dark:text-sky-300">Sign in to enable notifications →</Link>}
    </main>
  );
}

// A native permission dialog requires a tap. Resolve the key before offering the action.
export function PwaSuggestion({ userId }: { userId?: string }) {
  const state = useInstallState();
  const app = window.matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone;
  const [offer, setOffer] = useState<{ key?: string }>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const seen = 'pm:alerts-offer:' + userId;
  const eligible = app
    ? !!userId && supportsPush() && Notification.permission === 'default'
    : state !== 'installed' && !alreadyInstalled();

  useEffect(() => {
    if (!eligible) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (app ? localStorage.getItem(seen) : offeredThisVisit) return;
        const key = app ? await pushPublicKey() : undefined;
        if (cancelled || document.hidden || (app ? localStorage.getItem(seen) : offeredThisVisit) ||
          document.querySelector('[aria-modal="true"], dialog[open]') ||
          document.activeElement?.matches('input, textarea, select, [contenteditable]')) return;
        if (app) localStorage.setItem(seen, '1');
        else offeredThisVisit = true;
        setOffer({ key });
      } catch { /* Skip automatic offers if storage or push configuration is unavailable. */ }
    }, app ? 2500 : 4000);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [app, eligible, seen]);

  useEffect(() => {
    if (!offer || busy) return;
    const timer = window.setTimeout(() => setOffer(undefined), result ? 6000 : 20000);
    return () => clearTimeout(timer);
  }, [offer, busy, result]);

  async function enable(key: string) {
    setBusy(true);
    try {
      setResult(await enablePush(key) ? 'Notifications are on for this device.' :
        'Notifications are off. You can allow them in device settings.');
    } catch {
      setResult('Could not enable alerts. Try again from Notifications.');
    } finally {
      setBusy(false);
    }
  }

  if (!offer || (!app && state === 'installed')) return null;
  const close = () => setOffer(undefined);
  const title = app ? 'Get notifications?' : 'Add Pixel Minds to your device';
  return (
    <aside aria-label={title} className="fixed z-40 bottom-[calc(6rem+env(safe-area-inset-bottom))] lg:bottom-6 inset-x-4 sm:left-auto sm:right-6 sm:w-88 rounded-3xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-4 shadow-xl border border-slate-200 dark:border-slate-700">
      <div className="flex gap-3 items-start">
        <img src="/icons/icon-192x192.png" alt="" className="size-10 rounded-xl" />
        <div>
          <h2 className="text-sm font-bold">{title}</h2>
          <p role="status" className="text-xs leading-relaxed mt-1 text-slate-600 dark:text-slate-300">
            {result || (app ? 'Get updates even when the app is closed. Previews may appear on your lock screen.'
              : 'Open it from your home screen or desktop. You can also install later from the footer.')}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 mt-3">
        <button type="button" onClick={close} className="text-xs font-bold px-3 min-h-11 cursor-pointer">{result || busy ? 'Close' : 'Not now'}</button>
        {!result && (offer.key
          ? <button type="button" disabled={busy} onClick={() => enable(offer.key!)}
              className="min-h-11 px-4 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
              {busy ? 'Enabling…' : 'Enable notifications'}
            </button>
          : <InstallButton onAction={close} />)}
      </div>
    </aside>
  );
}
