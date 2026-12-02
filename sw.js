const CACHE_NAME = 'ledger-workstation-pwa-v3';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cachedResp = await cache.match(req, { ignoreSearch: true });

      const fetchPromise = fetch(req).then((netResp) => {
        if (netResp && netResp.status === 200) {
          cache.put(req, netResp.clone());
        }
        return netResp;
      });

      if (!cachedResp) {
        try {
          return await fetchPromise;
        } catch (_) {
          return (await cache.match('./index.html')) || Response.error();
        }
      }

      // Fast 1.2s network race: fresh when online, instant fallback in Airplane Mode or weak stall signal
      try {
        const timeoutFallback = new Promise((resolve) => {
          setTimeout(() => resolve(cachedResp), 1200);
        });
        return await Promise.race([fetchPromise, timeoutFallback]);
      } catch (_) {
        return cachedResp;
      }
    })
  );
});
