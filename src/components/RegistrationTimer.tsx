import { useEffect, useState, type ReactNode } from 'react';

export function RegistrationTimer({ appliedAt, retryAt, children }: {
  appliedAt: number;
  retryAt?: number;
  children: ReactNode;
}) {
  const unlock = retryAt ?? appliedAt + 180000;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (now >= unlock) return;
    const update = () => setNow(Date.now());
    const timer = setTimeout(update, Math.min(unlock - now, 1000));
    window.addEventListener('focus', update);
    return () => { clearTimeout(timer); window.removeEventListener('focus', update); };
  }, [unlock, now]);
  const seconds = Math.max(0, Math.ceil((unlock - now) / 1000));
  if (!seconds) return <>{children}</>;
  return (
    <span role="timer" className="inline-flex rounded-full px-3 py-2 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-bold tabular-nums">
      Confirm in {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}
