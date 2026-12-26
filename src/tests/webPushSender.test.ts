import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { randomBytes } from 'node:crypto';
import https from 'node:https';
import { generateVAPIDKeys } from 'web-push';
import handler from '../../api/web-push';

// Exercise the real Web Push library but replace both network transports.
// All key material is ephemeral and exists only inside this test process.
test('authenticated insert produces an encrypted push and retires expired subscriptions', async t => {
  const signing = generateVAPIDKeys();
  const device = generateVAPIDKeys();
  const secret = randomBytes(32).toString('hex');
  const id = '00000000-0000-4000-8000-000000000001';
  const old = process.env;
  process.env = { ...old, SUPABASE_URL: 'https://example.test', SUPABASE_SERVICE_ROLE_KEY: 'test',
    VAPID_PUBLIC_KEY: signing.publicKey, VAPID_PRIVATE_KEY: signing.privateKey,
    VAPID_SUBJECT: 'mailto:operator@example.test', PUSH_WEBHOOK_SECRET: secret };
  t.after(() => { process.env = old; });

  let sent = 0;
  let removed = 0;
  let status = 0;
  let summary: unknown;
  let eligible = true;
  const res = {
    setHeader() {},
    status(code: number) { status = code; return { json(value: unknown) { summary = value; } }; }
  };
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    if (init.method === 'DELETE') {
      assert.equal(new URL(input).searchParams.get('id'), 'eq.' + id);
      removed++;
      return new Response(null, { status: 204 });
    }
    assert.equal(new URL(input).pathname, '/rest/v1/rpc/web_push_delivery');
    assert.deepEqual(JSON.parse(String(init.body)), { p_delivery_id: id });
    if (!eligible) return Response.json([]);
    return Response.json([{
      device_id: id, endpoint: 'https://fcm.googleapis.com/test',
      p256dh: device.publicKey, auth_key: randomBytes(16).toString('base64url'),
      title: 'Test alert', message: 'Private message'
    }]);
  });
  t.mock.method(https, 'request', (options: https.RequestOptions, callback: (resp: EventEmitter) => void) => {
    assert.equal(options.hostname, 'fcm.googleapis.com');
    assert.equal(options.headers?.Urgency, 'high');
    const req = new EventEmitter();
    return Object.assign(req, {
      write(chunk: Buffer) {
        assert.ok(chunk.length > 0);
        assert.ok(!chunk.includes('Private message'));
        sent++;
      },
      end() {
        const resp = Object.assign(new EventEmitter(), { statusCode: sent === 1 ? 201 : 410 });
        callback(resp);
        resp.emit('end');
      }
    });
  });
  const body = { type: 'INSERT', schema: 'public', table: 'user_notifications', record: { id } };
  await handler({ method: 'POST', headers: {}, body }, res);
  assert.equal(status, 401);
  const headers = { 'x-push-secret': secret };
  await handler({ method: 'POST', headers, body: { ...body, type: 'UPDATE' } }, res);
  assert.equal(status, 400);
  assert.equal(sent, 0);
  await handler({ method: 'POST', headers, body }, res);
  assert.equal(status, 200);
  assert.equal(sent, 1);
  assert.equal(removed, 0);
  assert.deepEqual(summary, { eligible: 1, accepted: 1, expired: 0, failed: 0 });
  await handler({ method: 'POST', headers, body }, res);
  assert.equal(status, 200);
  assert.equal(removed, 1);
  assert.deepEqual(summary, { eligible: 1, accepted: 0, expired: 1, failed: 0 });
  eligible = false;
  await handler({ method: 'POST', headers, body }, res);
  assert.deepEqual(summary, { eligible: 0, accepted: 0, expired: 0, failed: 0 });
});
