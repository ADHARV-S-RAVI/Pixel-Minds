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

export async function pushEnabled() {
  if (!supportsPush() || Notification.permission !== 'granted') return false;
  const registration = await navigator.serviceWorker.getRegistration();
  const sub = await registration?.pushManager.getSubscription();
  return sub ? device('status', sub) : false;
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
  if (await Notification.requestPermission() !== 'granted') return false;
  const registration = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Worker unavailable')), 10000))
  ]);
  const manager = registration.pushManager;
  const previous = await manager.getSubscription();
  if (previous && await device('status', previous)) return true;
  if (previous) await previous.unsubscribe();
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
