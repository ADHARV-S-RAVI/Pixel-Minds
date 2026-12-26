import { supabase } from '../lib/supabase';

export function supportsPush() {
  return window.isSecureContext && 'Notification' in window && 'PushManager' in window &&
    'serviceWorker' in navigator;
}

async function device(action: 'register' | 'status' | 'remove', sub: PushSubscription) {
  const keys = sub.toJSON().keys;
  const { data, error } = await supabase.rpc('my_web_push_device', {
    p_action: action, p_endpoint: sub.endpoint,
    p_p256dh: keys?.p256dh, p_auth: keys?.auth
  });
  if (error) throw error;
  return data;
}

function matchesKey(sub: PushSubscription, publicKey: string) {
  const current = sub.options?.applicationServerKey;
  if (!current) return true; // Some engines do not expose this option.
  const encoded = btoa(String.fromCharCode(...new Uint8Array(current)))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return encoded === publicKey.replace(/=+$/, '');
}

export async function resumePush(publicKey?: string) {
  if (!supportsPush() || Notification.permission !== 'granted') return false;
  const registration = await navigator.serviceWorker.getRegistration();
  const sub = await registration?.pushManager.getSubscription();
  if (!sub || (publicKey && !matchesKey(sub, publicKey))) return false;
  const keys = sub.toJSON().keys;
  if (!keys?.auth || !keys.p256dh) return false;
  const { data, error } = await supabase.rpc('resume_my_web_push', {
    p_endpoint: sub.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth
  });
  if (error?.code === 'PGRST202' || error?.code === '42883') return device('status', sub);
  if (error) throw error;
  return data;
}

// A real test traverses Supabase, the sender and the browser push service.
// Acknowledge only the matching device notification, never an inbox refresh.
export async function testPush() {
  const registration = await navigator.serviceWorker.getRegistration();
  const sub = await registration?.pushManager.getSubscription();
  if (!registration || !sub) return 'Reconnect alerts on this device, then try again.';
  const received = new Set<string>();
  let wake: (() => void) | undefined;
  let timer: number | undefined;
  const listen = (event: MessageEvent) => {
    if (event.data?.type === 'push-shown') {
      received.add(event.data.id);
      wake?.();
    }
  };
  navigator.serviceWorker.addEventListener('message', listen);
  try {
    const { data: id, error } = await supabase.rpc('test_my_web_push', { p_endpoint: sub.endpoint });
    if (error || !id) {
      if (error?.message === 'Push webhook is missing') return 'The site needs a push webhook. Ask an admin to connect Supabase to /api/web-push.';
      if (error?.message === 'Wait one minute between push tests') return error.message;
      if (error?.code === 'PGRST202') return 'The push test database update is missing. Contact an admin.';
      return 'Could not start the test. Check your connection and device registration.';
    }
    if (!received.has(id)) {
      await new Promise<void>(resolve => {
        wake = () => { if (received.has(id)) resolve(); };
        timer = window.setTimeout(resolve, 15000);
      });
    }
    const shown = received.has(id) || (await registration.getNotifications?.({ tag: 'pm-' + id }))?.length;
    return shown
      ? 'Your browser displayed the test. If no banner appeared, check device notification settings and Focus mode.'
      : 'No push confirmed yet. An admin can check the Supabase webhook and Vercel logs. Delivery may be delayed.';
  } finally {
    clearTimeout(timer);
    navigator.serviceWorker.removeEventListener('message', listen);
  }
}

export async function pushPublicKey(): Promise<string> {
  const response = await fetch('/api/web-push', { cache: 'no-store' });
  if (!response.ok) throw new Error('Push unavailable');
  const { publicKey } = await response.json();
  if (!publicKey) throw new Error('Missing application key');
  return publicKey;
}

export async function enablePush(publicKey: string) {
  // The permission request must run directly in the button's user gesture.
  if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return false;
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Worker unavailable')), 10000))
  ]);
  const manager = registration.pushManager;
  const previous = await manager.getSubscription();
  if (previous && matchesKey(previous, publicKey) && await device('status', previous)) return true;
  if (previous) {
    await device('remove', previous);
    await previous.unsubscribe();
  }
  const sub = await manager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  try {
    if (!await device('register', sub)) throw new Error('Device not registered');
    return true;
  } catch (error) {
    await sub.unsubscribe();
    throw error;
  }
}

export async function disablePush() {
  if (!supportsPush()) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const sub = await registration?.pushManager.getSubscription();
  if (sub) {
    try {
      await device('remove', sub);
    } finally {
      await sub.unsubscribe();
    }
  }
  const alerts = await registration?.getNotifications();
  alerts?.forEach(alert => alert.close());
}
