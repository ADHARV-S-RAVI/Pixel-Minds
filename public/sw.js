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

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch { /* use a generic alert */ }
  event.waitUntil((async () => {
    await self.registration.showNotification(data.title || 'Pixel Minds', {
      body: data.body || 'Open your inbox to see your latest update.',
      icon: '/icons/icon-192x192.png',
      tag: data.id ? 'pm-' + data.id : 'pm-update'
    });
    if (!data.id) return;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach(client => client.postMessage({ type: 'push-shown', id: data.id }));
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  // Never navigate to an arbitrary URL from a push payload.
  const inbox = new URL('/notifications', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => client.url === inbox);
    if (existing) {
      existing.postMessage({ type: 'refresh-inbox' });
      return existing.focus();
    }
    return self.clients.openWindow(inbox);
  })());
});
