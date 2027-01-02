// Run after npm run build. All external requests, including Supabase, are intercepted.
import { chromium } from '@playwright/test';
import { loadEnv, preview } from 'vite';
import assert from 'node:assert/strict';
const { VITE_SUPABASE_URL } = loadEnv('production', process.cwd());
const storageKey = 'sb-' + new URL(VITE_SUPABASE_URL).hostname.split('.')[0] + '-auth-token';
const categories = ['Hackathons', 'Competitions', 'Internships', 'Fellowships', 'Events', 'Workshops'];
const opps = Array.from({ length: categories.length * 2 }, (_, i) => ({
  id: '5eaaa834-0e64-4ee2-962a-3edcc76512' + String(i).padStart(2, '0'),
  category: categories[i % categories.length],
  title: i ? 'Engineering and Design Programme ' + i : 'Campus Code Sprint',
  prize: '₹1,00,000 + mentorship and incubation',
  organizer: 'Tech Club',
  description: 'A campus hackathon.',
  mode: 'online',
  deadline: new Date(Date.now() + 86400000).toISOString(),
  skills: ['Coding'],
  created_at: new Date().toISOString(),
  status: 'published',
  source: 'admin',
  apply_url: 'https://example.org',
}));
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const server = await preview({ preview: { host: '127.0.0.1', port: 5196, strictPort: true, open: false } });
const p = await b.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' });
const base = 'http://127.0.0.1:5196';
p.setDefaultTimeout(12000);
p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 140)));
const user = {
  id: opps[1].id,
  email: 'test@example.org',
  email_confirmed_at: '2025-01-01',
  created_at: '2025-01-01',
  user_metadata: {},
  app_metadata: { provider: 'email' },
};
const profile = {
  ...user,
  full_name: 'Test Student',
  username: 'student23',
  college: 'University',
  role: 'user',
  onboarding_completed: true,
  bio: 'Test',
  is_deactivated: false,
  is_suspended: false,
};
const person = {
  name: 'Anjali Thomas',
  college: 'College of Engineering',
  user_id: opps[2].id,
  skills: 'Python, React, AI/ML',
  experience: 'Intermediate',
  roles: 'Frontend developer',
  domains: 'Education',
  availability: 'Weekends',
  intro: 'I love working on accessible tools for students.',
};
const team = {
  id: opps[3].id,
  owner_id: opps[4].id,
  owner_name: 'Sam',
  name: 'Builders',
  remaining: 2,
  positions: 2,
  subject: 'Build AI',
  description: 'Learn together.',
  roles: 'Designer',
  skills: 'Figma',
  experience: 'Beginner',
  recruiting: true,
};
const actions = [],
  queries = [];
try {
  await p.addInitScript(
    ({ user, storageKey }) => {
      localStorage.setItem('pm:installed', '1');
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          access_token: 'test',
          refresh_token: 'test',
          expires_at: Math.floor(Date.now() / 1000) + 36000,
          user,
          token_type: 'bearer',
        }),
      );
    },
    { user, storageKey },
  );
  await p.route('**/*', async (r) => {
    const req = r.request(),
      u = new URL(req.url());
    if (u.origin === base) return r.continue();
    let data = [];
    if (u.pathname.endsWith('/profiles')) data = [profile];
    if (u.pathname.endsWith('/user')) data = user;
    if (u.pathname.endsWith('/opportunities')) data = u.searchParams.get('id')?.startsWith('eq.') ? [opps[0]] : opps;
    if (u.pathname.endsWith('/squad_read')) {
      const q = req.postDataJSON();
      queries.push(q);
      data = {
        people: [
          person,
          { ...person, user_id: opps[3].id, name: 'A'.repeat(55), skills: 'React, ' + 'S'.repeat(100) },
        ],
        teams: [team],
        mine: [{ ...team, owner_id: user.id }],
        stats: { title: 'Campus Code Sprint', teams: 1, interested: 2, looking: 1, mine: false },
        profile: person,
        options: [],
      }[q.p_view];
    }
    if (u.pathname.endsWith('/squad_action')) actions.push(req.postDataJSON());
    return r.fulfill({ json: data, headers: { 'content-range': '0-0/1' } });
  });
  const click = (name) => p.getByRole('button', { name, exact: true }).first().click();
  const check = async (label) => {
    const overflow = await p.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('.squad article,.squad dialog[open],.sq-hero,.sq-tabs,.pm-compact')).map(
        (el) => el.scrollWidth - el.clientWidth,
      ),
    ]);
    assert.ok(Math.max(...overflow) <= 1, label + ' ' + overflow);
  };
  // The homepage uses the same published records on phones and desktop.
  const selected = (n) => p.locator(`[aria-label="Go to slide ${n}"][aria-current="true"]`);
  for (const width of [360, 1366]) {
    await p.setViewportSize({ width, height: 880 });
    await p.goto(base);
    await selected(1).waitFor();
    assert.equal(await p.getByRole('button', { name: /play slideshow|pause slideshow/i }).count(), 0);
    await click('Next trending opportunity');
    await selected(2).waitFor();
    await click('Previous trending opportunity');
    await selected(1).waitFor();
    await p.mouse.move(0, 0);
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await selected(2).waitFor();
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await check('trending ' + width);
    const track = p.locator('.pm-categories');
    const hackathons = track.getByRole('link', { name: 'Hackathons 2 listed' });
    await hackathons.waitFor();
    assert.equal(await hackathons.getAttribute('href'), '/opportunities?cat=Hackathons');
    await click('Next categories');
    await p.waitForFunction(() => document.querySelector('.pm-categories').scrollLeft > 0);
    await click('Previous categories');
    await p.waitForFunction(() => document.querySelector('.pm-categories').scrollLeft === 0);
    const grids = await p.locator('.pm-collection-grid').evaluateAll((els) =>
      els.map((el) => [getComputedStyle(el).gridTemplateColumns.split(' ').length, el.querySelectorAll('.pm-compact').length]),
    );
    assert.deepEqual(grids, Array(3).fill([width === 360 ? 2 : 4, 4]));
    await check('home collections ' + width);
    console.log('carousel and collections ok', width);
  }

  await p.setViewportSize({ width: 360, height: 800 });
  const nav = p.locator('nav.fixed');
  assert.equal(await nav.getByText('Profile', { exact: true }).count(), 0);
  await nav.getByRole('link', { name: 'Leaderboard' }).click();
  await p.waitForURL(base + '/leaderboard');
  await click('User profile menu');
  await click('Close profile menu');
  await nav.getByRole('link', { name: 'Feed' }).click();
  await p.waitForURL(base + '/feed');
  await p.getByRole('link', { name: 'Find Teammates' }).click();
  await p.waitForURL(base + '/find-team');
  console.log('mobile navigation ok');
  await p.locator('.sq-person').first().waitFor();
  await p.waitForTimeout(1800);
  for (const width of [360, 390, 430, 768, 1366]) {
    await p.setViewportSize({ width, height: 860 });
    await p.waitForTimeout(300);

    await check('cards ' + width);
    await click('Create team');
    await p.locator('dialog[open]').waitFor();
    await check('dialog ' + width);
    await p.keyboard.press('Escape');
    await click('My profile');
    await p.locator('textarea[name=intro]').waitFor();
    await check('profile ' + width);
    await p.keyboard.press('Escape');
    console.log('layout ok', width);
  }
  await click('Skills');
  await p.getByRole('textbox', { name: 'Skills' }).fill('Python');
  await p.locator('.sq-person').first().waitFor();
  assert.equal(queries.at(-1).f.skills, 'Python');
  await click('Connect');
  await click('Create team and invite');
  await p.locator('input[name=name]').fill('New crew');
  await p.locator('input[name=project]').fill('Sample');
  for (const field of ['description', 'roles', 'experience', 'skills'])
    await p.locator('dialog [name=' + field + ']').fill('React');
  await click('Publish and invite');
  await p.getByText('Teams I created').waitFor();
  assert.equal(actions.at(-1).d.user_id, person.user_id);
  await click('Teams Recruiting');
  await click('Request to join');
  await p.waitForTimeout(400);
  assert.equal(actions.at(-1).action, 'request');
  await click('My profile');
  await p.locator('input[name=looking]').check();
  await click('Save profile');
  await p.waitForTimeout(400);
  assert.equal(actions.at(-1).action, 'profile');
  console.log('forms and filters ok');

  await p.goto(base + '/opportunities/' + opps[0].id);
  await p.getByText('Looking for teammates?').waitFor();
  await p.getByRole('link', { name: 'Find Teammates' }).click();
  await p.getByText('Campus Code Sprint', { exact: true }).first().waitFor();
  await click('Create team');
  await p.locator('dialog').getByText('Campus Code Sprint').waitFor();
  console.log('integration ok');
} finally {
  await b.close();
  server.httpServer.close();
}
