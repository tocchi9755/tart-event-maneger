
// タルト販売管理 V11.4 用 Service Worker
const CACHE_NAME = 'toge-tart-final-v11-4-diagnostic-20261129';

const APP_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(APP_FILES.map(async path => {
      try {
        const response = await fetch(path, { cache: 'no-cache' });
        if (response && response.ok) {
          await cache.put(path, response);
        }
      } catch (error) {
        console.warn('[TART SW] precache skipped:', path, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key =>
        key.startsWith('toge-tart-final-') &&
        key !== CACHE_NAME
      )
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isFirebaseConfig =
    url.pathname.endsWith('/firebase-config.js');

  const isAppShell =
    request.mode === 'navigate' ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/sw.js');

  if (isFirebaseConfig) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() =>
        new Response(
          'console.error("[TART] firebase-config.js をネットワークから取得できません。");',
          {
            status: 503,
            headers: {
              'Content-Type': 'application/javascript; charset=utf-8'
            }
          }
        )
      )
    );
    return;
  }

  if (isAppShell) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-cache' });
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;

        const fallback = await caches.match('./index.html');
        if (fallback) return fallback;

        return new Response(
          'アプリを取得できません。通信を確認して再読み込みしてください。',
          {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          }
        );
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
