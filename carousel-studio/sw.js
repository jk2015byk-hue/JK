/* CarouselStudio v3 service worker — offline app shell. No external requests are cached or made. */
var APP_VERSION = '3.1.0';
var CACHE = 'carouselstudio-shell-' + APP_VERSION;
var ASSETS = [
  './', './index.html', './styles.css', './manifest.json', './sales.json',
  './js/render.js', './js/samples.js', './js/export.js', './js/sources.js', './js/news.js', './js/relay.js',
  './js/ai.js', './js/autopilot.js', './js/simulate.js', './js/app.js', './js/v2ui.js',
  './fonts/NotoSansKR-Regular.woff2', './fonts/NotoSansKR-Medium.woff2', './fonts/NotoSansKR-Bold.woff2', './fonts/OFL.txt',
  './feed/index.json', './feed/top5.json',
  './legal/legal.css', './legal/licenses.html', './legal/terms.html', './legal/privacy.html', './legal/refund.html',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (a) { return c.add(a).catch(function () { }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('carouselstudio-shell-') === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'skipWaiting' || (e.data && e.data.type === 'SKIP_WAITING')) self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  var scope = self.registration.scope;
  if (url.href.indexOf(scope) !== 0) return;

  /* Static JSON feed (Phase 3): network-first so freshly built feeds show up right away. */
  if (url.pathname.indexOf('/feed/') >= 0 || url.pathname.slice(-6) === '/feed') {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var cp = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, cp); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (r) { return r || new Response('', { status: 404 }); });
      })
    );
    return;
  }

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var cp = res.clone();
          var key = (url.pathname === scope || url.pathname === scope + 'index.html') ? './index.html' : req;
          caches.open(CACHE).then(function (c) { c.put(key, cp.clone()); if (key === './index.html') c.put('./', cp); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (r) { return r || caches.match('./index.html').then(function (r2) { return r2 || caches.match('./'); }); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var cp = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, cp); });
        }
        return res;
      });
    })
  );
});
