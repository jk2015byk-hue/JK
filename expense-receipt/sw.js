/* BizExpense Pro service worker — app shell cache (v8)
   v8: 엑셀(.xlsx) 자동 입력(jszip·excel.js), PIN 잠금(암호화 저장) — 원본 양식은 캐시·번들하지 않는다.
   v6: 작성대기 개별/전체 삭제, Entertainment 월별 누적 대시보드, 전체 Reset, 월마감·아카이브(IndexedDB v2).
   v5: 인쇄 요약서·영수증 시트를 17개 항목별 묶음 → 일자별로 바꾼 코드.
   v4: 코드·HTML은 네트워크 우선으로 받아 아이폰 Safari가 옛 JS를 계속 쓰지 않게 함.
   캐시는 오프라인 폴백용으로만 쓰고, 새 워커는 skipWaiting + clients.claim으로 바로 교체된다. */
const VERSION = 'bizexpense-v8';
const CACHE = VERSION;
const SHELL = [
  './',
  './index.html',
  './js/jszip.min.js',
  './js/core.js',
  './js/excel.js',
  './js/app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];
const NET_FIRST = /(^|\/)(index\.html)?$|\/js\/|\/manifest\.json$/;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'VERSION' && e.source) e.source.postMessage({ type: 'VERSION', version: VERSION });
});

/* 캐시에 넣을 때는 요청 URL이 아니라 경로 키로 넣어 해시(#groq_key=)·쿼리와 무관하게 맞춘다 */
function cachePut(req, res) {
  const cp = res.clone();
  caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* 환율·AI API는 항상 네트워크 */

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(new Request(req.url, { cache: 'reload' }))
        .then((res) => {
          if (res && res.status === 200) cachePut(req, res);
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })
          .then((hit) => hit || caches.match('./index.html') || caches.match('./')))
    );
    return;
  }

  /* 앱 코드(HTML·JS·manifest)는 네트워크 우선 — 배포하면 아이폰에서도 바로 새 코드가 뜬다 */
  if (NET_FIRST.test(url.pathname)) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') cachePut(req, res);
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') cachePut(req, res);
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
