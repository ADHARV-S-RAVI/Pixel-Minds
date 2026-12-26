import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';
import { readAdminTotals } from '../services/adminTotals';

function clientFor(handler: (url: URL) => Response) {
  return createClient<Database>('https://example.test', 'test', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async input => handler(new URL(String(input))) }
  });
}

test('uses the aggregate directly when deployed', async () => {
  const totals = { users: 22, issued: 409, spent: 20, deducted: 30 };
  const client = clientFor(url => {
    assert.equal(url.pathname, '/rest/v1/rpc/admin_pixel_totals');
    return Response.json(totals);
  });
  assert.deepEqual(await readAdminTotals(client), totals);
});

function legacyClient(failLedger = false) {
  return clientFor(url => {
    switch (url.pathname) {
      case '/rest/v1/rpc/admin_pixel_totals':
        return Response.json({ code: 'PGRST202' }, { status: 404 });
      case '/rest/v1/rpc/is_admin':
        return Response.json(true);
      case '/rest/v1/profiles':
        return new Response(null, { headers: { 'Content-Range': '*/1234' } });
      case '/rest/v1/pixel_transactions':
        if (url.searchParams.get('id') === 'gt.b') {
          if (failLedger) return Response.json({}, { status: 403 });
          return Response.json([
            { id: 'c', action: 'referral_reversal', amount: -7, type: 'spend' },
            { id: 'd', action: 'Admin Deduction (-2 Pixels)', amount: -2, type: 'spend' }
          ]);
        }
        return Response.json([
          { id: 'a', action: 'award', amount: 40, type: 'earn' },
          { id: 'b', action: 'purchase', amount: -8, type: 'spend' }
        ], { headers: { 'Content-Range': '0-1/4' } });
      default: throw new Error('Unexpected request');
    }
  });
}

test('missing aggregate uses exact user count and all ledger pages', async () => {
  assert.deepEqual(await readAdminTotals(legacyClient()), { users: 1234, issued: 40, spent: 8, deducted: 9 });
});

test('failed second page keeps user count without reporting partial amounts', async () => {
  assert.deepEqual(await readAdminTotals(legacyClient(true)), { users: 1234 });
});

test('permission denial never triggers a table fallback', async () => {
  let calls = 0;
  const client = clientFor(() => {
    calls++;
    return Response.json({ code: '42501' }, { status: 403 });
  });
  await assert.rejects(readAdminTotals(client));
  assert.equal(calls, 1);
});
