// Only cache public static files. Never store pages, search results, APIs or auth redirects.
const CACHE = 'pixel-minds-static-v1';
const OFFLINE = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([OFFLINE, '/icons/icon-192x192.png', '/icons/icon-512x512.png']);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name !== CACHE && /^(pixel-minds-static-v|pwa-cache-v)/.test(name))
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') ||
      url.searchParams.has('code') || url.searchParams.has('error')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
    return;
  }
  // Vite content hashes change when a bundle changes.
  if (url.search || !/^\/assets\/[^/]+-[\w-]{8,}\.(js|css|woff2?|png|webp|svg)$/.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const existing = await cache.match(request);
    if (existing) return existing;
    const response = await fetch(request);
    if (response.status === 200 && !response.redirected &&
        !response.headers.get('Content-Type')?.includes('text/html')) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  })());
});
