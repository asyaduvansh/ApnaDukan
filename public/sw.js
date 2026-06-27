/*
 * public/sw.js — the Service Worker that makes ApnaDukan installable + resilient.
 *
 * Strategy (chosen to keep the catalog FRESH while still working offline):
 *   - Page navigations  → NETWORK-FIRST. Always show live data when online; fall
 *     back to a cached offline page only when the network fails. (We never cache
 *     dynamic HTML, so prices/stock are never stale.)
 *   - Static assets     → CACHE-FIRST (Next's /_next/static, icons, images). These
 *     are immutable/rarely-changing, so serving from cache is fast and safe.
 *   - Anything under /api or /admin, and non-GET requests → bypass entirely.
 *
 * Bump CACHE_VERSION to invalidate old caches on the next deploy.
 */

const CACHE_VERSION = 'apnadukan-v1';
const OFFLINE_URL = '/offline.html';

// Files that make up the minimal offline shell, pre-cached on install.
const PRECACHE = [OFFLINE_URL, '/icons/icon-192.png'];

// Install: pre-cache the offline shell, then activate immediately.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

// Activate: delete caches from older versions so we don't serve stale assets.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

// Decide whether a request is for a cacheable static asset.
function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    /\.(?:css|js|woff2?|png|jpg|jpeg|webp|svg|gif|avif)$/.test(url.pathname)
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GETs; never touch API/admin or writes.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/admin')) return;

  // Page navigations → network-first with an offline fallback.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL)),
    );
    return;
  }

  // Static assets → cache-first, filling the cache in the background.
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
  }
});
