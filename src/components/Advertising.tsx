import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Database } from '../types/database';

const publisher = 'ca-pub-2083428554410339';
const placements = {
  home: 'Home · after Explore Categories',
  listing: 'Opportunities · after card 8',
  detail: 'Opportunity details · before recommendations',
};
type Placement = keyof typeof placements;
type Settings = Database['public']['Tables']['ad_settings']['Row'];
const keys = Object.keys(placements) as Placement[];

async function readSettings() {
  const { data, error } = await supabase.from('ad_settings').select('*').eq('id', 1).single();
  return error ? null : data;
}

export function AdSettings() {
  const [config, setConfig] = useState<Settings | null>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { void readSettings().then(setConfig); }, []);

  if (!config) return <p>{config === null ? 'Could not load ad settings. Check the database migration and connection.' : 'Loading ad settings…'}</p>;

  async function save({ enabled, home, listing, detail }: Settings) {
    setBusy(true);
    setMessage('');
    const { error } = await supabase.from('ad_settings').update({ enabled, home, listing, detail })
      .eq('id', 1).select('id').single();
    setMessage(error ? 'Could not save. Check your admin access and connection.' : 'Saved. Changes apply on the next page load.');
    setBusy(false);
  }

  return (
    <form className="pm-glass-card rounded-3xl p-5 space-y-5 max-w-xl" onSubmit={event => {
      event.preventDefault();
      void save(config);
    }}>
      <h2 className="text-xl font-bold">Google AdSense</h2>
      <p className="text-sm">Use responsive display units for {publisher}. Leave a field blank to skip that placement.</p>
      {keys.map(key => (
        <label className="block text-sm font-semibold" key={key}>
          {placements[key]}
          <input className="mt-2 w-full rounded-xl border border-slate-400 bg-transparent p-3"
            type="text" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} placeholder="10-digit slot ID"
            value={config[key]} disabled={busy} onChange={event => {
              setConfig({ ...config, [key]: event.target.value.trim() });
              setMessage('');
            }} />
        </label>
      ))}
      <p className="text-sm">Before enabling ads, turn off Auto ads for this site and publish the required consent messages in AdSense under Privacy &amp; messaging.</p>
      <label className="flex gap-3 items-center">
        <input type="checkbox" checked={config.enabled} disabled={busy} onChange={event => {
          setConfig({ ...config, enabled: event.target.checked });
          setMessage('');
        }} />
        Enable manual ads
      </label>
      <button className="rounded-full bg-blue-600 text-white font-bold px-5 py-2 disabled:opacity-50"
        disabled={busy || (config.enabled && !keys.some(key => config[key]))}>{busy ? 'Saving…' : 'Save ad settings'}</button>
      <p role="status">{message}</p>
    </form>
  );
}

let scriptReady: Promise<void> | undefined;
function loadAdSense() {
  return scriptReady ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      scriptReady = undefined;
      reject(new Error('AdSense unavailable'));
    };
    document.head.appendChild(script);
  });
}

export function Advertisement({ placement }: { placement: Placement }) {
  const [slot, setSlot] = useState('');
  useEffect(() => {
    let active = true;
    async function refresh() {
      const config = navigator.onLine ? await readSettings() : null;
      if (active) setSlot(navigator.onLine && config?.enabled ? config[placement] : '');
    }
    void refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      active = false;
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, [placement]);
  return /^[0-9]{10}$/.test(slot) ? <Unit key={slot} slot={slot} /> : null;
}

function Unit({ slot }: { slot: string }) {
  const ref = useRef<HTMLModElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const ad = ref.current;
    if (!ad || hidden) return;
    let active = true;
    const status = new MutationObserver(() => {
      if (ad.dataset.adStatus === 'unfilled') setHidden(true);
    });
    status.observe(ad, { attributes: true, attributeFilter: ['data-ad-status'] });
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !entry.boundingClientRect.width) return;
      observer.disconnect();
      void loadAdSense().then(() => {
        if (!active || !navigator.onLine || !ad.isConnected || ad.dataset.adsbygoogleStatus) return;
        const host = window as Window & { adsbygoogle?: object[] };
        (host.adsbygoogle ??= []).push({});
      }).catch(() => { if (active) setHidden(true); });
    }, { rootMargin: '300px' });
    // Wait for the splash to leave the DOM, including on slower devices.
    const splash = new MutationObserver(start);
    function start() {
      if (document.querySelector('.pm-splash')) {
        splash.observe(document.body, { childList: true, subtree: true });
      } else {
        splash.disconnect();
        observer.observe(ad!);
      }
    }
    start();
    return () => {
      active = false;
      splash.disconnect();
      observer.disconnect();
      status.disconnect();
    };
  }, [hidden]);

  if (hidden) return null;
  return (
    <aside aria-label="Advertisement" className="col-span-full my-6 min-w-0 w-full text-center">
      <div className="mb-2 text-xs text-slate-600 dark:text-slate-300">Advertisement</div>
      <ins ref={ref} className="adsbygoogle block w-full h-[100px] md:h-[90px]"
        data-ad-client={publisher} data-ad-slot={slot} />
    </aside>
  );
}
