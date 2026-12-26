import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from './Icons';
import { disablePush, enablePush, resumePush, testPush, pushPublicKey, supportsPush } from '../services/webPush';

export function DeviceAlerts() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState('');
  const [key, setKey] = useState('');
  const supported = supportsPush();

  useEffect(() => {
    let active = true;
    if (!supported) return;
    pushPublicKey().catch(() => '').then(async publicKey => {
      // Preserve the off switch during a push server outage.
      const on = await resumePush(publicKey);
      if (!active) return;
      setKey(publicKey);
      setEnabled(on);
      if (!publicKey) setNotice('The push server is unavailable. Your inbox still works.');
    })
      .catch(() => { if (active) setNotice('Push alerts are currently unavailable. Your inbox still works.'); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [supported]);

  async function runTest() {
    setTesting(true);
    setNotice('Waiting for a test push on this device. This also sends a test to your other subscribed devices.');
    try { setNotice(await testPush()); }
    catch { setNotice('Unable to confirm the test. Check your connection and try again.'); }
    finally { setTesting(false); }
  }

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
            : notice || (enabled ? 'Registered on this device. Test push sends an alert to your subscribed devices.'
              : 'Get alerts even when the app is closed. Message previews may appear on your lock screen.')}
        </p>
      </div>
      {enabled && key && !blocked && (
        <button type="button" disabled={busy || testing} onClick={runTest}
          className="rounded-full px-4 py-3 text-xs font-bold text-blue-700 dark:text-sky-300 border border-blue-400/50 cursor-pointer">
          {testing ? 'Testing…' : 'Test push'}
        </button>
      )}
      {supported && (!blocked || enabled) && (
        <button type="button" disabled={busy || testing || (!enabled && !key)} onClick={toggle} aria-pressed={enabled}
          className="rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-3 font-bold text-xs cursor-pointer">
          {busy ? 'Checking…' : enabled ? 'Turn off alerts' : Notification.permission === 'granted' ? 'Reconnect alerts' : 'Enable notifications'}
        </button>
      )}
    </section>
  );
}
