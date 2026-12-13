/* =========================================================================
   ResolveDesk — Service Worker
   - 같은 폴더(scope) 안의 요청만 다룬다. 다른 앱의 요청은 건드리지 않는다.
   - 오프라인에서도 앱이 열리도록 캐시한다. 외부 도메인 요청은 만들지 않는다.
   ========================================================================= */
var CACHE = "resolvedesk-v1";
var ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      var jobs = [];
      for (var i = 0; i < ASSETS.length; i++) {
        jobs.push(cache.add(ASSETS[i]).catch(function () { return null; }));
      }
      return Promise.all(jobs);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      var jobs = [];
      for (var i = 0; i < keys.length; i++) {
        if (keys[i] !== CACHE && keys[i].indexOf("resolvedesk-") === 0) {
          jobs.push(caches.delete(keys[i]));
        }
      }
      return Promise.all(jobs);
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") { return; }

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) { return; }
  if (url.pathname.indexOf(self.registration.scope.replace(self.location.origin, "")) !== 0 &&
      url.href.indexOf(self.registration.scope) !== 0) {
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (hit) {
          return hit || caches.match("./");
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) {
        fetch(req).then(function (res) {
          if (res && res.ok) {
            caches.open(CACHE).then(function (cache) { cache.put(req, res); });
          }
        }).catch(function () { return null; });
        return hit;
      }
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      });
    })
  );
});
