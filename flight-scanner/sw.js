/* Flight Fare Scanner service worker — v4 (2026-12-05)
   Network-first for the app shell so an update on GitHub Pages is picked up immediately
   (the previous cache-first shell could keep serving an old build on iPhone Safari).
   v4: best-fare highlight card, Top 10 list with tap-to-detail sheet. */
const VERSION = 'flightscan-v4-2026-12-05';
const CACHE = VERSION;
const ASSETS = ['./', './index.html', './manifest.json', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS).catch(() => null))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING' || (e.data && e.data.type === 'SKIP_WAITING')) self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // API/FX (Amadeus, Groq, er-api) always go to the network

  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') >= 0;
  if (isHTML) {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(res => {
          const cp = res.clone();
          caches.open(CACHE).then(c => { c.put('./index.html', cp); });
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  /* stale-while-revalidate for icons/manifest: fast, and refreshed in the background */
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
