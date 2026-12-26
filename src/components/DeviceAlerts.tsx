import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from './Icons';
import { supportsPush, testPush } from '../services/webPush';
import { useDevicePush } from '../contexts/useDevicePush';

export function DeviceAlerts() {
  const { status, change } = useDevicePush();
  const enabled = status === 'on';
  const busy = status === 'checking' || status === 'connecting';
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState('');
  const supported = supportsPush();

  async function runTest() {
    setTesting(true);
    setNotice('Waiting for a test push on this device. This also sends a test to your other subscribed devices.');
    try { setNotice(await testPush()); }
    catch { setNotice('Unable to confirm the test. Check your connection and try again.'); }
    finally { setTesting(false); }
  }

  function toggle() {
    setNotice('');
    change(enabled ? 'disable' : 'enable');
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
            : blocked ? 'Notifications are blocked. Allow them in device settings and return to this app.'
            : status === 'error' ? 'Could not connect. Check your connection and retry here.'
            : enabled ? notice || 'Notifications are on for this device, even when the app is closed.'
            : busy ? 'Connecting this device…'
              : 'Get alerts even when the app is closed. Message previews may appear on your lock screen.'}
        </p>
      </div>
      {enabled && !blocked && (
        <details className="text-xs">
          <summary className="cursor-pointer">Troubleshoot</summary>
          <p className="my-2">Send a test alert to your subscribed devices.</p>
          <button type="button" disabled={busy || testing} onClick={runTest}
            className="rounded-full px-4 py-3 text-xs font-bold text-blue-700 dark:text-sky-300 border border-blue-400/50 cursor-pointer">
            {testing ? 'Testing…' : 'Test push'}
          </button>
        </details>
      )}
      {supported && (!blocked || enabled) && (
        <button type="button" disabled={busy || testing} onClick={toggle} aria-pressed={enabled}
          className="rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-4 py-3 font-bold text-xs cursor-pointer">
          {busy ? 'Connecting…' : enabled ? 'Turn off alerts' : status === 'error' ? 'Retry' : 'Enable notifications'}
        </button>
      )}
    </section>
  );
}
