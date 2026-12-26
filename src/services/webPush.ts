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

async function resumePush(sub: PushSubscription) {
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

async function pushPublicKey(): Promise<string> {
  const response = await fetch('/api/web-push', { cache: 'no-store' });
  if (!response.ok) throw new Error('Push unavailable');
  const { publicKey } = await response.json();
  if (!publicKey) throw new Error('Missing application key');
  return publicKey;
}

export function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone ||
    document.referrer.startsWith('android-app://');
}

// OS permission survives unsubscribe. Remember an explicit opt-out and never
// carry one account's consent over to another account on a shared device.
const preferenceKey = 'pm:push-owner';
let memoryPreference: string | null = null;
function preference() {
  try { return localStorage.getItem(preferenceKey) ?? memoryPreference; }
  catch { return memoryPreference; }
}
function remember(choice: string) {
  memoryPreference = choice;
  try { localStorage.setItem(preferenceKey, choice); } catch { /* Session only. */ }
}

async function workerReady() {
  let timer: number | undefined;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('Worker unavailable')), 12000);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

let revision = 0;
export async function connectPush(userId: string, explicit: boolean, signal: AbortSignal) {
  const started = revision;
  const check = () => {
    if (signal.aborted || started !== revision) throw new DOMException('Cancelled', 'AbortError');
  };
  if (!supportsPush()) return false;
  // Only the Enable tap can open a native prompt. Startup and focus never ask.
  if (Notification.permission !== 'granted') {
    if (!explicit || await Notification.requestPermission() !== 'granted') return false;
  }
  check();
  const owner = preference();
  if (!explicit && owner && owner !== userId) return false;
  if (explicit) remember(userId);
  const canEnroll = explicit || owner === userId || isInstalledApp();
  const manager = (await workerReady()).pushManager;
  let sub = await manager.getSubscription();
  check();
  if (!sub && !canEnroll) return false;
  const key = await pushPublicKey();
  const { data } = await supabase.auth.getSession();
  check();
  if (!data.session) throw new Error('Sign-in is not ready');
  if (data.session.user.id !== userId) return false;

  if (sub) {
    const bound = await resumePush(sub);
    check();
    if (bound && matchesKey(sub, key)) {
      remember(userId);
      return true;
    }
    if (!canEnroll && !bound) return false;
    // Never automatically replace a subscription that might belong to a
    // different account. The register RPC also enforces endpoint ownership.
    if (!matchesKey(sub, key) || (explicit && !bound)) {
      if (!explicit && !bound && owner !== userId) return false;
      await device('remove', sub);
      check();
      await sub.unsubscribe();
      sub = null;
    }
  }
  if (!sub) {
    check();
    const bytes = atob(key.replaceAll('-', '+').replaceAll('_', '/'));
    sub = await manager.subscribe({
      userVisibleOnly: true, applicationServerKey: Uint8Array.from(bytes, c => c.charCodeAt(0))
    });
  }
  check();
  // Keep the local subscription on transient failures so a retry can finish
  // registration without requiring a second OS permission gesture.
  if (!await device('register', sub)) throw new Error('Device not registered');
  check();
  remember(userId);
  return true;
}

export async function disablePush(reason: 'logout' | 'opt-out' = 'opt-out') {
  revision++;
  // Sign-out still removes this endpoint. Only the same account can resume
  // its previous opt-in on a later sign-in.
  if (reason === 'opt-out' || !preference()) remember('off');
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
