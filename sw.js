/* VisitReport — offline app shell.
   Cache only the VisitReport shell; every other path under /JK/ is left to the browser
   so this worker cannot affect the other apps in the same repository.
   Shell = network-first (a deployed update shows immediately, cache is the offline fallback). */
const CACHE = 'visitreport-shell-v2';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return Promise.all(ASSETS.map(function (a) { return c.add(a).catch(function () {}); })); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('visitreport-shell-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // AI API · webhook: network only
  const shell = url.pathname === '/JK/' || url.pathname === '/JK' ||
    url.pathname === '/JK/index.html' || url.pathname === '/' || url.pathname === '/index.html';
  const asset = /\/JK\/(manifest\.webmanifest|icon-192\.png|icon-512\.png|icon-1024\.png)$/.test(url.pathname);
  if (!shell && !asset) return;                              // other apps: no interference

  if (shell) {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          const cp = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, cp); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (r) {
          return r || caches.match('./index.html').then(function (x) { return x || caches.match('./'); });
        });
      })
    );
    return;
  }
  /* icons / manifest: cache-first, refresh in background */
  e.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        const cp = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); });
        return res;
      });
    })
  );
});
