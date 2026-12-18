/* ZeroVault — Service Worker (앱 셸 오프라인 캐시)
   - 같은 폴더(scope) 안의 GET 요청만 다룬다. 외부로 나가는 요청은 만들지 않는다.
   - 앱 데이터는 전부 IndexedDB에 암호화 저장되며, 네트워크로 전송하지 않는다. */
var CACHE = 'zv-shell-v4';
var ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      var jobs = [];
      for (var i = 0; i < ASSETS.length; i++) {
        jobs.push(cache.add(ASSETS[i]).catch(function () { return null; }));
      }
      return Promise.all(jobs);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      var jobs = [];
      for (var i = 0; i < keys.length; i++) {
        if (keys[i] !== CACHE && keys[i].indexOf('zv-shell-') === 0) jobs.push(caches.delete(keys[i]));
      }
      return Promise.all(jobs);
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (event) {
  if (event.data === 'skipWaiting' || (event.data && event.data.type === 'SKIP_WAITING')) self.skipWaiting();
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;
  var scope = self.registration.scope;
  if (req.url.indexOf(scope) !== 0) return;

  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') {
          return caches.match('./index.html').then(function (page) {
            if (page) return page;
            return caches.match('./').then(function (root) {
              if (root) return root;
              return new Response(
                '<!doctype html><meta charset="utf-8"><title>Offline</title>' +
                '<p style="font:20px/1.6 sans-serif;padding:24px">오프라인 상태라 앱을 불러오지 못했습니다. 연결 후 새로고침해 주세요. / You are offline.</p>',
                { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
              );
            });
          });
        }
        return new Response('', { status: 504, statusText: 'offline' });
      });
    })
  );
});
