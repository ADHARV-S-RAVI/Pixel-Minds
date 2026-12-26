import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { isPushEndpoint } from '../../api/web-push';

test('push sender only accepts HTTPS browser push services', () => {
  for (const host of ['web.push.apple.com', 'fcm.googleapis.com',
    'updates.push.services.mozilla.com', 'wns2-par02p.notify.windows.com']) {
    assert.ok(isPushEndpoint('https://' + host + '/test'));
  }
  for (const url of ['http://web.push.apple.com/x', 'https://example.com/', 'not a url',
    'https://fcm.googleapis.com.example.com/test', 'https://fcm.googleapis.com:4433/test']) {
    assert.equal(isPushEndpoint(url), false);
  }
});

test('inbox dismissal and device registration are scoped to the recipient and session', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = readFileSync('supabase/schema.sql', 'utf8');
  const patch = readFileSync('supabase/migrations/20261217120000_inbox_web_push.sql', 'utf8');
  const one = async (sql: string) => (await db.query(sql)).rows[0];
  const a = '00000000-0000-4000-8000-000000000001';
  const b = '00000000-0000-4000-8000-000000000002';
  const sid = '00000000-0000-4000-8000-000000000003';
  const note = '00000000-0000-4000-8000-000000000004';
  const endpoint = 'https://web.push.apple.com/test';
  await db.exec(`
    CREATE ROLE authenticated;
    CREATE ROLE anon;
    CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${a}'), ('${b}');
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY, user_id uuid, not_after timestamptz);
    INSERT INTO auth.sessions VALUES ('${sid}','${a}',null);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${a}'::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('session_id','${sid}') $$;
    CREATE TABLE profiles(id uuid PRIMARY KEY, is_suspended boolean, is_deactivated boolean);
    INSERT INTO profiles VALUES ('${a}',false,false);
  `);
  for (const table of ['notifications','user_notifications']) {
    const start = schema.indexOf('CREATE TABLE IF NOT EXISTS public.' + table + ' (');
    assert.ok(start >= 0);
    await db.exec(schema.slice(start, schema.indexOf('\n);', start) + 3));
  }
  await db.exec(patch);
  await db.exec(patch);
  const relay = readFileSync('supabase/migrations/20261220120000_web_push_delivery.sql', 'utf8');
  await db.exec(relay);
  await db.exec(relay);
  await db.exec(`
    INSERT INTO notifications(id,title,message,type) VALUES ('${note}','Title','Update','system');
    SET ROLE authenticated;
    SELECT my_web_push_device('register','${endpoint}','${'A'.repeat(87)}','${'B'.repeat(22)}');
    RESET ROLE;
  `);
  await db.exec(`
    INSERT INTO user_notifications(id, user_id, notification_id) VALUES
      ('${a}','${a}','${note}'), ('${b}','${b}','${note}');
    INSERT INTO user_notifications(user_id, notification_id, is_read) VALUES ('${a}','${note}',true);
    SET ROLE authenticated;
  `);
  await assert.rejects(one('SELECT * FROM web_push_devices'), /permission denied/);
  await assert.rejects(one(`SELECT * FROM web_push_delivery('${a}')`), /permission denied/);
  assert.deepEqual(await one(`SELECT dismiss_my_notifications('one','${b}') AS n`), { n: 0 });
  assert.deepEqual(await one("SELECT dismiss_my_notifications('read') AS n"), { n: 1 });
  await db.exec('SET ROLE service_role');
  const delivery = `SELECT title FROM web_push_delivery('${a}')`;
  assert.deepEqual(await one(delivery), { title: 'Title' });
  assert.equal(await one(`SELECT * FROM web_push_delivery('${b}')`), undefined);
  await db.exec('RESET ROLE; UPDATE auth.sessions SET not_after = now()');
  assert.equal(await one(delivery), undefined);
  await db.exec('UPDATE auth.sessions SET not_after = NULL; SET ROLE authenticated');
  assert.deepEqual(await one("SELECT dismiss_my_notifications('all') AS n"), { n: 1 });
  await db.exec('RESET ROLE');
  assert.equal(await one(delivery), undefined);
  assert.deepEqual(await one('SELECT user_id FROM user_notifications WHERE dismissed_at IS NULL'), { user_id: b });
  await db.exec(`INSERT INTO user_notifications(user_id,notification_id) VALUES ('${a}','${note}')`);
  assert.deepEqual(await one("SELECT count(*)::int AS n FROM user_notifications WHERE dismissed_at IS NULL"), { n: 2 });
  const resume = `SELECT resume_my_web_push('${endpoint}','${'A'.repeat(87)}','${'B'.repeat(22)}') AS ok`;
  await db.exec("UPDATE web_push_devices SET session_id=gen_random_uuid(); SET ROLE authenticated");
  assert.deepEqual(await one(resume), { ok: true });
  await db.exec('RESET ROLE');
  assert.deepEqual(await one('SELECT session_id FROM web_push_devices'), { session_id: sid });
  const testPush = `SELECT test_my_web_push('${endpoint}') AS id`;
  await db.exec('SET ROLE authenticated');
  await assert.rejects(one(testPush), /Push webhook is missing/);
  await assert.rejects(one("SELECT test_my_web_push('unregistered')"), /permission denied|insufficient_privilege/);
  await db.exec(`
    RESET ROLE;
    CREATE SCHEMA vault;
    CREATE TABLE vault.decrypted_secrets(name text, decrypted_secret text);
    INSERT INTO vault.decrypted_secrets VALUES
      ('pixel_minds_push_url', 'https://example.test/api/web-push'),
      ('pixel_minds_push_secret', repeat('s', 32));
    CREATE SCHEMA net;
    CREATE TABLE net.requests(target text, payload jsonb, authorized boolean);
    CREATE FUNCTION net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int)
      RETURNS void LANGUAGE sql AS $$
        INSERT INTO net.requests VALUES(url,body,headers->>'x-push-secret' = repeat('s', 32))
      $$;
    SET ROLE authenticated;
  `);
  const test = await one(testPush) as { id: string };
  await assert.rejects(one(testPush), /Wait one minute/);
  await db.exec('RESET ROLE');
  assert.deepEqual(await one('SELECT * FROM net.requests'), {
    target: 'https://example.test/api/web-push', authorized: true,
    payload: { type: 'INSERT', schema: 'public', table: 'user_notifications', record: { id: test.id } }
  });
  assert.deepEqual(await one(`SELECT title FROM web_push_delivery('${test.id}')`), { title: 'Pixel Minds push test' });
  await db.exec(`
    CREATE SCHEMA supabase_functions;
    CREATE FUNCTION supabase_functions.http_request() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RETURN NEW; END $$;
    CREATE TRIGGER dashboard AFTER INSERT ON user_notifications
      FOR EACH ROW EXECUTE FUNCTION supabase_functions.http_request('https://example.test/api/web-push','POST');
    INSERT INTO user_notifications(user_id,notification_id) VALUES ('${a}','${note}');
  `);
  assert.deepEqual(await one('SELECT inbox_push_route() AS route'), { route: 'webhook' });
  assert.deepEqual(await one('SELECT count(*)::int AS n FROM net.requests'), { n: 1 });
  await db.exec(`SET ROLE authenticated; SELECT my_web_push_device('remove','${endpoint}'); RESET ROLE`);
  assert.deepEqual(await one(resume), { ok: false });
  assert.equal(await one('SELECT * FROM web_push_devices'), undefined);
});

test('admin manual sends support self, individual and broadcast inbox delivery', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const schema = readFileSync('supabase/schema.sql', 'utf8');
  const patch = readFileSync('supabase/migrations/20261218120000_admin_notification_delivery.sql', 'utf8');
  const admin = '00000000-0000-4000-8000-000000000001';
  const other = '00000000-0000-4000-8000-000000000002';
  await db.exec(`
    CREATE ROLE authenticated;
    CREATE ROLE anon;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${admin}'), ('${other}');
    CREATE TABLE profiles AS SELECT id FROM auth.users;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT '${admin}'::uuid $$;
    CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
  `);
  for (const table of ['notifications','user_notifications']) {
    const start = schema.indexOf('CREATE TABLE IF NOT EXISTS public.' + table + ' (');
    await db.exec(schema.slice(start, schema.indexOf('\n);', start) + 3));
  }
  await db.exec(patch);
  await db.exec('SET ROLE authenticated');
  await assert.rejects(db.query("SELECT send_notification_rpc('Test','Message')"), /Access denied/);
  await db.exec('RESET ROLE; CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT true $$');
  for (const recipient of [admin, other, null]) {
    await db.exec('SET ROLE authenticated');
    const { rows: [sent] } = await db.query<{id: string; count: number}>(`
      SELECT response->>'notification_id' AS id, (response->>'recipients_count')::int AS count
      FROM send_notification_rpc('Test','Message',p_target_user_id => $1) AS response`, [recipient]);
    await db.exec('RESET ROLE');
    const expected = recipient ? [recipient] : [admin, other];
    assert.equal(sent.count, expected.length);
    const inbox = await db.query('SELECT user_id FROM user_notifications WHERE notification_id=$1 ORDER BY user_id', [sent.id]);
    assert.deepEqual(inbox.rows, expected.map(user_id => ({user_id})));
  }
});
