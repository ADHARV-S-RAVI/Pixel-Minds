import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from './Icons';
import { disablePush, enablePush, pushEnabled, pushPublicKey, supportsPush } from '../services/webPush';

export function DeviceAlerts() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  const [key, setKey] = useState('');
  const supported = supportsPush();

  useEffect(() => {
    let active = true;
    if (!supported) return;
    pushEnabled().then(async on => {
      if (!active) return;
      setEnabled(on);
      const publicKey = await pushPublicKey();
      if (active) setKey(publicKey);
    })
      .catch(() => { if (active) setNotice('Push alerts are currently unavailable. Your inbox still works.'); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [supported]);

  async function toggle() {
    setBusy(true);
    setNotice('');
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
      } else {
        const on = await enablePush(key);
        setEnabled(on);
        if (!on) setNotice('Notifications are off. Allow them in your browser or device settings.');
      }
    } catch {
      setNotice('Could not update push alerts. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const blocked = supported && Notification.permission === 'denied';
  return (
    <section className="pm-glass rounded-2xl p-4 sm:p-5 flex flex-wrap items-center gap-4">
      <div className="flex-1 min-w-[12rem]">
        <h2 className="flex gap-2 items-center text-sm font-bold text-slate-900 dark:text-white">
          <Bell size={17} className="text-blue-600 dark:text-sky-400" /> Device notifications
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300" role="status">
          {!supported ? <>On iPhone or iPad, <Link className="underline" to="/install">add Pixel Minds to your Home Screen</Link> and open it there. Other devices need a browser with Web Push.</>
            : blocked ? 'Notifications are blocked. Allow them in site settings, then reload.'
            : notice || (enabled ? 'On for this device. You can turn alerts off anytime.'
              : 'Get alerts even when the app is closed. Message previews may appear on your lock screen.')}
        </p>
      </div>
      {supported && (!blocked || enabled) && (
        <button type="button" disabled={busy || (!enabled && !key)} onClick={toggle} aria-pressed={enabled}
          className="rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-3 font-bold text-xs cursor-pointer">
          {busy ? 'Checking…' : enabled ? 'Turn off alerts' : 'Enable notifications'}
        </button>
      )}
    </section>
  );
}
