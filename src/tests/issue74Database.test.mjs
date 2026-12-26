// In-memory PostgreSQL. No Supabase client, URL, environment credentials or network.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

const db = new PGlite();
const sql = name => readFileSync('supabase/' + name, 'utf8');
const migration = name => sql('migrations/' + name + '.sql');
const patch = migration('20261216120000_issue74');
const one = async query => (await db.query(query)).rows[0];
const owner = '00000000-0000-4000-8000-000000000001';
const friend = '00000000-0000-4000-8000-000000000002';
const login = id => db.query("SELECT set_config('test.uid', $1, false)", [id]);

before(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS
      $$ SELECT current_setting('test.uid', true)::uuid $$;
  `);
  // Load the actual tables and prerequisite functions without unrelated Supabase extensions.
  const schema = sql('schema.sql');
  for (const table of ['profiles','opportunities','submissions','pixel_transactions','referrals','reward_config','user_applications']) {
    const start = schema.indexOf('CREATE TABLE IF NOT EXISTS public.' + table + ' (');
    assert.ok(start >= 0);
    await db.exec(schema.slice(start, schema.indexOf('\n);', start) + 3));
  }
  await db.exec('ALTER TABLE profiles ADD COLUMN is_deactivated boolean NOT NULL DEFAULT false');
  const ledger = migration('20261114_pixel_ledger_integrity');
  await db.exec(ledger.slice(0, ledger.indexOf('GRANT EXECUTE ON FUNCTION public.record_pixel_transaction_internal')));
  const claims = migration('20261121150000_phase2_referrals_applications_reports_opp_policies');
  await db.exec(claims.slice(claims.indexOf('CREATE OR REPLACE FUNCTION public.claim_referral_code'), claims.indexOf('-- 3. APPLICATION DEDUPLICATION')));
  const registration = migration('20261109_secure_registration_and_rewards');
  await db.exec(registration.slice(registration.indexOf('CREATE OR REPLACE FUNCTION public.confirm_opportunity_registration')));
  await db.exec(patch);
  await db.exec(patch);
  await db.exec(`
    INSERT INTO auth.users VALUES ('${owner}'), ('${friend}');
    INSERT INTO profiles(id,email,referral_id,role) VALUES
      ('${owner}','owner@example.test','PM-OWNER','admin'),
      ('${friend}','friend@example.test','PM-FRIEND','user');
    INSERT INTO reward_config(id,referral_signup) VALUES ('rewards', 37);
  `);
});
after(() => db.close());

test('only the owner can revise pending details, never moderation fields', async () => {
  const { id } = await one(`INSERT INTO submissions(user_id,title,description,category,organizer,official_url)
    VALUES ('${owner}','Draft','Description','Hackathons','Org','https://example.test') RETURNING id`);
  const edit = `SELECT * FROM edit_pending_submission('${id}',
    '{"title":"Edited","description":"Description","category":"Other","organizer":"Org","skills":[],
      "official_url":"https://example.test","status":"approved","admin_notes":"ignore","user_id":"${friend}"}')`;
  await login(friend);
  await assert.rejects(one(edit), /unavailable/);
  await login(owner);
  await db.exec('UPDATE profiles SET is_suspended = true');
  await assert.rejects(one(edit), /unavailable/);
  await db.exec('UPDATE profiles SET is_suspended = false');
  const row = await one(edit);
  assert.equal(row.title, 'Edited');
  assert.equal(row.status, 'pending');
  assert.equal(row.user_id, owner);
  assert.equal(row.admin_notes, null);
  assert.equal(row.deadline, null);
  await db.exec("UPDATE submissions SET status='approved'");
  await assert.rejects(one(edit), /already reviewed/);
});

test('registration confirmation works without an award or accessible claim RPC', async () => {
  await login(owner);
  await db.exec(`INSERT INTO user_applications(user_id,opportunity_id,opportunity_title,applied_at)
    VALUES ('${owner}','op','Event',1)`);
  assert.equal((await one("SELECT confirm_opportunity_registration('op') AS result")).result.success, true);
  assert.equal((await one('SELECT pixels_rewarded FROM user_applications')).pixels_rewarded, 0);
  assert.equal((await one("SELECT has_function_privilege('authenticated','claim_registration_pixels(text,text,integer)','execute') AS allowed")).allowed, false);
});

test('deletion reverses the original credit once and totals reconcile across the ledger', async () => {
  await login(friend);
  await assert.rejects(one('SELECT admin_pixel_totals()'), /insufficient_privilege|permission denied/);
  const claim = () => one("SELECT claim_referral_code('PM-OWNER') AS result");
  assert.equal((await claim()).result.pixels_rewarded, 37);
  assert.equal((await claim()).result.already_referred, true);
  await login(owner);
  const totals = async () => (await one('SELECT admin_pixel_totals() AS totals')).totals;
  assert.deepEqual(await totals(), { users: 2, issued: 37, spent: 0, deducted: 0 });
  await db.exec(`UPDATE reward_config SET referral_signup=5;
    DELETE FROM auth.users WHERE id='${friend}';`);
  assert.deepEqual(await one('SELECT pixels, referrals FROM profiles'), { pixels: 0, referrals: 0 });
  assert.deepEqual(await totals(), { users: 1, issued: 37, spent: 0, deducted: 37 });
  await db.exec(`INSERT INTO auth.users VALUES ('${friend}')`);
  await login(friend);
  assert.equal((await claim()).result.pixels_rewarded, 5);
  await db.exec(`SELECT record_pixel_transaction_internal('${owner}',-3,'purchase','Test','spend');
    DELETE FROM auth.users WHERE id='${friend}'`);
  await login(owner);
  assert.deepEqual(await totals(), { users: 1, issued: 42, spent: 3, deducted: 39 });
  assert.equal((await one('SELECT pixels FROM profiles')).pixels, 0);
});

test('admin totals include history beyond the 500-row preview', async () => {
  await login(owner);
  const before = await one("SELECT admin_pixel_totals()->>'issued' AS amount");
  await db.exec(`INSERT INTO pixel_transactions(user_id,amount,action,reason,type)
    SELECT '${owner}',1,'earn','Historical event','earn' FROM generate_series(1,501)`);
  const after = await one("SELECT admin_pixel_totals()->>'issued' AS amount");
  assert.equal(Number(after.amount) - Number(before.amount), 501);
});

test('approval publishes once and credits the configured amount to the submitter atomically', async () => {
  const approve = migration('20261219120000_submission_approval');
  await db.exec(approve);
  await db.exec(approve);
  await db.exec(`INSERT INTO auth.users VALUES ('${friend}');
    INSERT INTO profiles(id,email,referral_id) VALUES ('${friend}','other@example.test','PM-OTHER');
    UPDATE reward_config SET approved_opportunity=73;`);
  const { id } = await one(`INSERT INTO submissions(user_id,title,description,category,organizer,official_url)
    VALUES ('${friend}','Test','Desc','Events','Host','https://example.test') RETURNING id`);
  const call = `SELECT approve_submission('${id}', '{"title":"Test","description":"Desc",
    "category":"Events","organizer":"Host","mode":"online","skills":[],"apply_url":"https://example.test"}') AS published`;
  await login(friend);
  await assert.rejects(one(call), /insufficient_privilege|permission denied/);
  await login(owner);
  await db.exec('UPDATE reward_config SET approved_opportunity=-1');
  await assert.rejects(one(call), /Invalid approval reward/);
  assert.equal((await one('SELECT count(*)::int AS n FROM opportunities')).n, 0);
  await db.exec('UPDATE reward_config SET approved_opportunity=73');
  const first = await one(call);
  assert.deepEqual(await one(call), first);
  assert.deepEqual(await one(`SELECT status, opportunity_id FROM submissions WHERE id='${id}'`),
    {status:'approved', opportunity_id:first.published});
  assert.equal((await one(`SELECT pixels FROM profiles WHERE id='${friend}'`)).pixels, 73);
  assert.equal((await one("SELECT count(*)::int AS n FROM pixel_transactions WHERE action='opportunity_approved'")).n, 1);
});

test('registration returns remaining seconds until the server permits confirmation', async () => {
  await login(owner);
  await db.exec(`INSERT INTO user_applications(user_id,opportunity_id,opportunity_title,applied_at)
    VALUES ('${owner}','waiting','Event',round(extract(epoch from now())*1000)::bigint)`);
  const { result } = await one("SELECT confirm_opportunity_registration('waiting') AS result");
  assert.equal(result.success, false);
  assert.ok(result.remaining_seconds > 0 && result.remaining_seconds <= 180);
});
