import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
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
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const notify = () => listeners.forEach(listener => listener());
if (typeof window !== 'undefined') {
  const standalone = window.matchMedia('(display-mode: standalone)');
  installed = standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone;
  standalone.addEventListener?.('change', e => { installed = e.matches; notify(); });
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    promptEvent = e as InstallEvent;
    installed = false;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = undefined;
    notify();
  });
}

function useInstallState() {
  return useSyncExternalStore(subscribe, () => installed ? 'installed' : promptEvent ? 'ready' : 'manual');
}

export function InstallButton({ onPage = false }: { onPage?: boolean }) {
  const state = useInstallState();
  const [failed, setFailed] = useState(false);
  const style = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-xs font-bold text-white hover:bg-blue-700 transition cursor-pointer';
  const label = <><ArrowDown size={16} />Install Pixel Minds</>;
  if (state === 'installed') return onPage
    ? <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-600"><CheckCircle2 size={18} /> App installed</p>
    : null;
  if (state === 'manual') return onPage
    ? (failed ? <p role="status">Use the browser steps below to install.</p> : null)
    : <Link to="/install" className={style}>{label}</Link>;
  return <button type="button" className={style} onClick={async () => {
    const event = promptEvent;
    if (!event) return;
    promptEvent = undefined;
    notify();
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === 'accepted') {
        installed = true;
        notify();
      }
    } catch { setFailed(true); }
  }}>{label}</button>;
}

export function InstallPage() {
  const state = useInstallState();
  const { user } = useAuth();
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
        <InstallButton onPage />
        {state !== 'installed' && <div className="mt-4 divide-y divide-slate-400/25">
          {guides.map(([title, steps], i) => (
            <details key={title} open={i === current} className="py-4">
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
