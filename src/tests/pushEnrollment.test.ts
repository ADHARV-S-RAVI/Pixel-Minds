import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../lib/supabase';
import { connectPush, disablePush } from '../services/webPush';

// Mock only the browser and network boundaries. No test alert or /install page
// is part of the enrollment flow.
test('the installed app registers on permission and recovers a lost binding', async t => {
  const calls: string[] = [];
  const storage = new Map<string, string>();
  const signal = new AbortController().signal;
  let standalone = false;
  let registered = false;
  let fail = false;
  let user = 'alice';
  let sub: ReturnType<typeof makeSubscription> | null = null;
  function makeSubscription(key: Uint8Array) {
    return {
      endpoint: 'https://fcm.googleapis.com/test',
      options: { applicationServerKey: key.buffer },
      toJSON: () => ({ keys: { p256dh: 'test', auth: 'test' } }),
      unsubscribe: async () => { sub = null; return true; }
    };
  }
  const pushManager = {
    getSubscription: async () => sub,
    subscribe: async (options: { userVisibleOnly: boolean; applicationServerKey: Uint8Array }) => {
      calls.push('subscribe');
      assert.equal(options.userVisibleOnly, true);
      assert.deepEqual([...options.applicationServerKey], [1, 2, 3]);
      return sub = makeSubscription(options.applicationServerKey);
    }
  };
  const worker = { pushManager, getNotifications: async () => [] };
  const notifications = {
    permission: 'default',
    requestPermission: async () => { calls.push('prompt'); return notifications.permission = 'granted'; }
  };
  const browser = {
    isSecureContext: true, Notification: notifications, PushManager: {}, setTimeout,
    matchMedia: () => ({ matches: standalone })
  };
  const globals = {
    window: browser, Notification: notifications, document: { referrer: '' },
    navigator: { serviceWorker: { ready: Promise.resolve(worker), getRegistration: async () => worker } },
    localStorage: { getItem: (key: string) => storage.get(key), setItem: (key: string, value: string) => storage.set(key, value) }
  };
  for (const [key, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, '/api/web-push');
    return Response.json({ publicKey: 'AQID' });
  });
  t.mock.method(supabase.auth, 'getSession', async () => ({ data: { session: { user: { id: user } } } }));
  t.mock.method(supabase, 'rpc', async (name: string, args: { p_action: string }) => {
    if (name === 'resume_my_web_push') return { data: registered };
    assert.equal(name, 'my_web_push_device');
    calls.push(args.p_action);
    if (fail) throw new Error('offline');
    registered = args.p_action === 'register';
    return { data: registered };
  });

  // An existing OS grant without a subscription is enough in the installed app.
  notifications.permission = 'granted';
  assert.equal(await connectPush(user, false, signal), false);
  standalone = true;
  assert.ok(await connectPush(user, false, signal));
  assert.deepEqual(calls, ['subscribe', 'register']);
  await disablePush();
  calls.length = 0;
  notifications.permission = 'default';

  // Undecided permission requires a tap. The OS prompt must run synchronously.
  assert.equal(await connectPush(user, false, signal), false);
  assert.deepEqual(calls, []);
  const enabling = connectPush(user, true, signal);
  assert.deepEqual(calls, ['prompt']);
  assert.ok(await enabling);
  assert.deepEqual(calls, ['prompt', 'subscribe', 'register']);
  assert.ok(await connectPush(user, false, signal));
  assert.equal(calls.length, 3);

  // Losing the database binding must not require asking again or another subscription.
  registered = false;
  fail = true;
  await assert.rejects(connectPush(user, false, signal), /offline/);
  fail = false;
  assert.ok(await connectPush(user, false, signal));
  assert.equal(calls.filter(c => c === 'subscribe').length, 1);

  await disablePush('logout');
  assert.equal(registered, false);
  user = 'bob';
  assert.equal(await connectPush(user, false, signal), false);
  user = 'alice';
  assert.ok(await connectPush(user, false, signal));
  await disablePush();
  assert.equal(await connectPush(user, false, signal), false);
  assert.equal(registered, false);
  assert.equal(calls.filter(c => c === 'prompt').length, 1);
});
