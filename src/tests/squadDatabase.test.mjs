import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('SquadUp isolation, discovery, requests, invitations and capacity', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role authenticated;
    create role anon;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid',true)::uuid $$;
    create table public.profiles(id uuid primary key,full_name text,username text,college text,avatar_url text,
      email text default 'hidden@example.org',is_suspended boolean default false,is_deactivated boolean default false);
    create table public.opportunities(id uuid primary key,title text,status text);
    insert into public.profiles(id,full_name,college)
      select md5(i::text)::uuid,'Student '||i,'Campus '||i from generate_series(1,15) i;
    insert into public.opportunities values (md5('1')::uuid,'Build','published'),(md5('2')::uuid,'Hidden','draft');
  `);
  await db.exec(readFileSync('supabase/migrations/20261228120000_squadup.sql', 'utf8'));
  const ids = (await db.query('select id from profiles')).rows.map((p) => p.id);
  const [a, b, c] = ids;
  const as = (id) => db.exec(id ? "set role authenticated; set app.uid='" + id + "'" : 'set role anon');
  const read = async (view, f = {}, page = 0) =>
    (await db.query('select public.squad_read($1,$2,$3) as r', [view, JSON.stringify(f), page])).rows[0].r;
  const action = (name, d = {}) => db.query('select public.squad_action($1,$2)', [name, JSON.stringify(d)]);
  const profile = {
    skills: 'React',
    roles: 'Designer',
    domains: 'AI',
    availability: 'Evenings',
    experience: 'Beginner',
    intro: 'Hello',
    looking: true,
  };
  await as(null);
  await assert.rejects(action('profile', profile), /permission denied/);
  await assert.rejects(read('mine'), /sign in/);
  for (const id of ids) {
    await as(id);
    await action('profile', profile);
  }
  assert.equal((await read('people', {}, 1)).length, 3);
  await as(b);
  await action('profile', { ...profile, skills: 'Python' });
  assert.equal((await read('profile')).skills, 'Python');
  const found = await read('people', {
    skills: 'python',
    college: 'Campus 2',
    experience: 'begin',
    domains: 'ai',
    roles: 'design',
    availability: 'even',
    q: 'student',
  });
  assert.equal(found.length, 1);
  assert.ok(!('email' in found[0]));
  await action('interest', { opportunity_id: a, interested: true });
  await as(a);
  const team = {
    name: 'Builders',
    description: 'Join us',
    skills: 'React',
    roles: 'Dev',
    experience: 'Any',
    positions: 1,
    opportunity_id: a,
  };
  await assert.rejects(action('create', { ...team, opportunity_id: b }), /published/);
  await action('create', team);
  const [{ id, project }] = await read('teams', { opportunity: a });
  assert.equal(project, null);
  assert.equal((await read('people', { opportunity: a })).length, 1);
  assert.deepEqual(await read('stats', { opportunity: a }), {
    title: 'Build',
    looking: 1,
    interested: 1,
    teams: 1,
    mine: false,
  });
  await action('edit', { ...team, id, name: 'Modified' });
  await action('invite', { id, user_id: c });
  await assert.rejects(action('accept', { id, user_id: c }), /recipient/);
  await as(b);
  for (const table of [
    'squad_members',
    'squad_teams',
    'squad_preferences',
    'squad_interest',
    'squad_listings',
  ])
    await assert.rejects(db.query('select * from ' + table), /permission denied/);
  for (const name of ['delete', 'close', 'remove', 'edit', 'invite'])
    await assert.rejects(action(name, { id, user_id: c }), /owner only/);
  await action('request', { id });
  await assert.rejects(action('request', { id }), /already exists/);
  await assert.rejects(action('accept', { id, user_id: b }), /recipient/);
  assert.equal((await read('mine'))[0].members, null);
  await as(c);
  assert.equal((await read('mine'))[0].kind, 'invite');
  await action('accept', { id, user_id: c });
  assert.equal((await read('teams')).length, 0);
  await as(a);
  await assert.rejects(action('accept', { id, user_id: b }), /full/);
  await action('remove', { id, user_id: c });
  await action('accept', { id, user_id: b });
  await as(b);
  assert.equal((await read('mine'))[0].members[0].status, 'accepted');
  await action('leave', { id });
  await action('request', { id });
  await as(a);
  await action('reject', { id, user_id: b });
  await as(b);
  await action('leave', { id });
  await assert.rejects(action('request', { id }), /already exists/);
  await action('profile', { ...profile, looking: false });
  assert.equal((await read('people', { opportunity: a })).length, 0);
  assert.equal((await read('stats', { opportunity: a })).looking, 0);
  await as(a);
  await assert.rejects(action('create', { ...team, user_id: b }), /no longer looking/);
  assert.equal((await read('mine')).length, 1);
  await assert.rejects(action('edit', { ...team, id, deadline: '2001-01-01' }), /future deadline/);
  await action('close', { id });
  assert.equal((await read('teams')).length, 0);
  await action('delete', { id });
  assert.deepEqual(await read('mine'), []);
  await db.exec("reset role; update profiles set is_suspended=true where id=md5('3')::uuid;");
  await as(c);
  await assert.rejects(action('profile', profile), /active account/);
  await assert.rejects(read('mine'), /sign in/);
  await db.exec(
    'reset role; grant select on public.squad_members, public.squad_preferences to authenticated',
  );
  await as(b);
  assert.deepEqual((await db.query('select * from squad_preferences')).rows, []);
});
