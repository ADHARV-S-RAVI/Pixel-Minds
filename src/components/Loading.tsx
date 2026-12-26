import { useEffect, useState } from 'react';

export function CardSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="motion-safe:animate-pulse rounded-3xl bg-white/50 dark:bg-slate-800/70 p-5 space-y-4">
      <div className="size-11 rounded-xl bg-slate-400/25" />
      <div className="h-4 w-3/4 rounded-full bg-slate-400/30" />
      <div className="h-3 w-1/2 rounded-full bg-slate-400/25" />
      <div className="h-9 rounded-xl bg-slate-400/20" />
    </div>
  );
}

export function PixelSplash() {
  const [visible, setVisible] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 1150);
    return () => clearTimeout(timer);
  }, []);
  if (!visible) return null;
  return (
    <div aria-hidden="true" className="pm-splash">
      <div className="grid grid-cols-8 size-32 overflow-hidden rounded-[28px]">
        {Array.from({ length: 64 }, (_, i) => (
          <span key={i} style={{
            backgroundPosition: (i % 8) * 100 / 7 + '% ' + Math.floor(i / 8) * 100 / 7 + '%',
            animationDelay: (i * 37 % 64) * 7 + 'ms'
          }} />
        ))}
      </div>
    </div>
  );
}
