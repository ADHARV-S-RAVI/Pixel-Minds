import { readFileSync } from 'node:fs';
import { renderOpportunity } from '../src/seo/renderOpportunity.mjs';
const idPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

async function published(id) {
  const {
    SUPABASE_URL,
    VITE_SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY,
    VITE_SUPABASE_ANON_KEY,
    SUPABASE_ANON_KEY,
  } = process.env;
  const key = VITE_SUPABASE_PUBLISHABLE_KEY || VITE_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;
  if (!key) throw Error('Missing public key');
  const url = new URL('/rest/v1/opportunities', SUPABASE_URL || VITE_SUPABASE_URL);
  url.search = new URLSearchParams({
    id: 'eq.' + id,
    status: 'eq.published',
    select: 'title,description,image_url,status',
    limit: '1',
  });
  const response = await fetch(url, { headers: { apikey: key }, signal: AbortSignal.timeout(3500) });
  if (!response.ok) throw Error('Lookup failed');
  const [item] = await response.json();
  return item?.status === 'published' && !item.title?.toLowerCase().includes('wow india') ? item : null;
}

export default async function opportunity(req, res) {
  const { id } = req.query;
  let row,
    failed = false;
  if (typeof id === 'string' && idPattern.test(id) && id !== '38bee408-e867-497e-a94d-ac423b317297') {
    try {
      row = await published(id);
    } catch {
      failed = true;
    }
  }
  const html = renderOpportunity(readFileSync('dist/index.html', 'utf8'), id, row);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', row ? 'public, max-age=0, s-maxage=60' : 'no-store');
  res.statusCode = row || failed ? 200 : 404;
  res.end(html);
}
