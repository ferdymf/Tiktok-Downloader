// TikSave Service Worker
// Cache version timestamp is automatically injected by deploy.js during build.

const CACHE_VERSION = '__BUILD_TIMESTAMP__';
const STATIC_CACHE = 'tiksave-static-' + CACHE_VERSION;
const PAGE_CACHE = 'tiksave-page-' + CACHE_VERSION;

// Precache only lightweight core assets (large 384/512 icons load on demand)
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-96x96.png',
  './icons/icon-192x192.png',
];

const STATIC_EXT_REGEX = /\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff|woff2)$/i;

function getScopePath() {
  try {
    return new URL(self.registration.scope).pathname;
  } catch {
    return '/';
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      Promise.allSettled(
        PRECACHE_ASSETS.map((assetUrl) =>
          cache.add(assetUrl).catch((err) => {
            console.warn('[SW] Failed to precache:', assetUrl, err);
          })
        )
      )
    )
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([STATIC_CACHE, PAGE_CACHE]);

  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => !validCaches.has(name))
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (!url.protocol.startsWith('http')) return;

  // External origins: never buffer media downloads or corrupt non-JSON resources.
  // Only return JSON 503 offline fallback for explicit JSON API requests.
  if (url.origin !== self.location.origin) {
    const accept = req.headers.get('accept') || '';
    const isJsonApi =
      accept.includes('application/json') ||
      url.hostname.endsWith('tikwm.com') ||
      url.pathname.startsWith('/api/');

    if (!isJsonApi) return;

    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            JSON.stringify({ code: -1, msg: 'Tidak ada koneksi internet.' }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
            }
          )
      )
    );
    return;
  }

  const scopePath = getScopePath();
  const relPath = url.pathname.startsWith(scopePath)
    ? url.pathname.slice(scopePath.length)
    : url.pathname.replace(/^\/+/, '');

  // Manifest & JSON metadata: Network First with cache fallback
  if (relPath === 'manifest.json' || relPath.endsWith('.json')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(STATIC_CACHE).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Hashed Vite assets & static files: Cache First with dynamic caching
  const isStaticAsset =
    relPath.startsWith('assets/') ||
    relPath.startsWith('icons/') ||
    STATIC_EXT_REGEX.test(relPath);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;

        return fetch(req)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(req, clone));
            }
            return res;
          })
          .catch(() => new Response('', { status: 404 }));
      })
    );
    return;
  }

  // HTML navigation requests: Network First, fallback to cached page or app shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(PAGE_CACHE).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match('./index.html'))
        )
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
