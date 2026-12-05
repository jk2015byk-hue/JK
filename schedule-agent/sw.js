/* ScheduleAI — 서비스 워커 v3
    네트워크 우선(항상 최신 index.html) + skipWaiting/clients.claim
    → 아이폰 Safari·홈화면 앱에서도 배포 직후 새 버전이 바로 반영된다.
    v3: 음성 입력(Whisper 전사)·시간대 자동 반영 배포에 맞춰 캐시 갱신 */
const CACHE = 'scheduleai-v3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* Groq API 등 외부 요청은 그대로 통과 */

  /* 문서: 네트워크 우선, 실패하면 캐시 → 없으면 오프라인 껍데기 */
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      } catch (e) {
        const hit = await caches.match(req);
        if (hit) return hit;
        const shell = await caches.match('./index.html');
        return shell || Response.error();
      }
    })());
    return;
  }

  /* 정적 자원: 네트워크 우선(최신), 실패 시 캐시 */
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (e) {
      const hit = await caches.match(req);
      if (hit) return hit;
      throw e;
    }
  })());
});
