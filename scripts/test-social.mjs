// Run after npm run build. Exercise HTTP responses without executing client JS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import handler from '../api/opportunity.mjs';

test('initial HTML for social crawlers', async (t) => {
  const fallback = readFileSync('dist/og-image.png');
  assert.equal(fallback.readUInt32BE(16), 1200);
  assert.equal(fallback.readUInt32BE(20), 630);
  const bundled = readFileSync('dist/opportunities/opp-hack-01/index.html', 'utf8');
  assert.match(bundled, /og:image" content="https:\/\/images.unsplash.com/);
  assert.match(bundled, /og:url" content="https:\/\/pixel-minds.tech\/opportunities\/opp-hack-01"/);
  const ids = ['a', 'b', 'c', 'd'].map((c) => c.repeat(8) + '-0000-0000-0000-000000000001');
  const records = [
    { title: 'Build & "Ship" $&', description: '<b>First</b> event', image_url: 'https://example.org/a.jpg' },
    {
      title: 'Design Jam',
      description: 'Second event',
      image_url: JSON.stringify(['https://example.org/b.png', 'https://example.org/spare.png']),
    },
    { title: 'Third', description: 'Third event', image_url: 'https://example.org/sign/x?token=secret' },
  ];
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/rest/v1/opportunities') {
      assert.equal(url.searchParams.get('status'), 'eq.published');
      const row = records[ids.indexOf(url.searchParams.get('id').slice(3))];
      return res.end(JSON.stringify(row ? [{ ...row, status: 'published' }] : []));
    }
    req.query = { id: url.pathname.split('/').pop() };
    if (url.pathname.startsWith('/opportunities/')) return handler(req, res);
    res.end(readFileSync('dist' + url.pathname + 'index.html'));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  process.env.SUPABASE_URL = base;
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'test';
  for (const ua of ['WhatsApp/2.24', 'facebookexternalhit/1.1']) {
    const get = async (path) => (await fetch(base + path, { headers: { 'user-agent': ua } })).text();
    assert.match(await get('/'), /og:title" content="Pixel Minds \| Discover\. Connect\. Build\./);
    assert.match(await get('/find-team/'), /og:title" content="SquadUp/);
    for (const [i, id] of ids.entries()) {
      const path = '/opportunities/' + id;
      const html = await get(path);
      assert.ok(html.includes('rel="canonical" href="https://pixel-minds.tech' + path + '"'));
      assert.ok(html.includes('og:url" content="https://pixel-minds.tech' + path + '"'));
      assert.match(html, /id="root"/);
      for (const tag of [
        'og:site_name',
        'og:locale',
        'og:image:width',
        'og:image:height',
        'og:image:alt',
        'twitter:card',
        'og:type',
      ]) {
        assert.ok(html.includes(tag + '" content="'), tag);
      }
      assert.doesNotMatch(html, /Discover\. Connect\. Build\.|token=secret|pm-seo-jsonld/);
      for (const prefix of ['og', 'twitter']) {
        for (const [key, value] of Object.entries({
          title: ['Build &amp; &quot;Ship&quot; $&amp;', 'Design Jam', 'Third', 'Opportunity details'][i],
          image:
            i < 2
              ? ['https://example.org/a.jpg', 'https://example.org/b.png'][i]
              : 'https://pixel-minds.tech/og-image.png',
          description: [
            'First event',
            'Second event',
            'Third event',
            'Explore Opportunity details and discover participation details on Pixel Minds.',
          ][i],
        }))
          assert.ok(html.includes(prefix + ':' + key + '" content="' + value + '"'), prefix + ':' + key);
      }
      if (i === 3) assert.match(html, /noindex/);
    }
  }
});
