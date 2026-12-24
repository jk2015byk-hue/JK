/* CarouselStudio v2 — news/info candidate normalization, dedupe, scoring, manual notes, mock data */
(function () {
  'use strict';

  var PRESS_DOMAINS = ['yonhapnews.co.kr', 'koreaherald.com', 'chosun.com', 'joongang.co.kr', 'donga.com', 'hani.co.kr',
    'khan.co.kr', 'mk.co.kr', 'hankyung.com', 'sedaily.com', 'etnews.com', 'fnnews.com', 'yna.co.kr', 'newsis.com',
    'reuters.com', 'apnews.com', 'bbc.com', 'cnn.com', 'nytimes.com', 'theguardian.com', 'bloomberg.com', 'cnbc.com',
    'wsj.com', 'nikkei.com', 'asahi.com', 'yomiuri.co.jp', 'ft.com', 'washingtonpost.com'];
  var OFFICIAL_SUFFIX = ['.go.kr', '.gov', '.gov.uk', '.gouv.fr', '.europa.eu', '.or.kr', '.ac.kr', '.edu', '.int'];
  var BAD_DOMAIN_PARTS = ['porn', 'xxx', 'xvideos', 'xnxx', 'casino', 'betting', 'sportsbet', 'adult', 'sex', 'gamble'];
  var BAD_TITLE_PARTS = ['카지노', '먹튀', '토토사이트', 'porn', 'casino', '씨발', '야동'];

  function cleanStr(v, max) {
    if (typeof v !== 'string') return '';
    return v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function validHttpsUrl(v) {
    if (typeof v !== 'string') return '';
    var s = v.trim();
    if (!s || s.length > 500) return '';
    try {
      var u = new URL(s);
      if (u.protocol !== 'https:') return '';
      if (u.username || u.password) return '';
      if (!u.hostname || u.hostname.indexOf('.') < 0) return '';
      return u.href;
    } catch (e) { return ''; }
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function classifyKind(host) {
    if (!host) return 'unknown';
    var h = host.toLowerCase();
    for (var i = 0; i < OFFICIAL_SUFFIX.length; i++) {
      if (h.slice(-OFFICIAL_SUFFIX[i].length) === OFFICIAL_SUFFIX[i]) return 'official';
    }
    for (var j = 0; j < PRESS_DOMAINS.length; j++) {
      if (h === PRESS_DOMAINS[j] || h.slice(-(PRESS_DOMAINS[j].length + 1)) === '.' + PRESS_DOMAINS[j]) return 'press';
    }
    return 'unknown';
  }

  function isForbidden(url, title) {
    var h = hostOf(url).toLowerCase();
    for (var i = 0; i < BAD_DOMAIN_PARTS.length; i++) if (h.indexOf(BAD_DOMAIN_PARTS[i]) >= 0) return true;
    var t = String(title || '').toLowerCase();
    for (var j = 0; j < BAD_TITLE_PARTS.length; j++) if (t.indexOf(BAD_TITLE_PARTS[j]) >= 0) return true;
    if (/[<>]{2,}|https?:\/\//i.test(t)) return true;
    return false;
  }

  function toDateStr(v) {
    if (!v) return null;
    if (typeof v === 'string') {
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v.trim());
      if (m) return m[1] + '-' + m[2] + '-' + m[3];
      var d = new Date(v);
      if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    }
    if (typeof v === 'number') {
      var d2 = new Date(v);
      if (!isNaN(d2.getTime())) return d2.toISOString().slice(0, 10);
    }
    return null;
  }

  function ageDays(dateStr, now) {
    if (!dateStr) return null;
    var d = new Date(dateStr + 'T00:00:00Z').getTime();
    if (isNaN(d)) return null;
    var n = now ? new Date(now).getTime() : Date.now();
    return Math.floor((n - d) / 86400000);
  }

  /* ── relevance: token overlap (Korean bigrams + words) ── */
  function tokens(text) {
    var s = String(text || '').toLowerCase();
    var out = {};
    var words = s.split(/[^0-9a-z\uac00-\ud7a3]+/).filter(Boolean);
    words.forEach(function (w) {
      if (w.length >= 2) out[w] = 1;
      else if (/[0-9]/.test(w)) out[w] = 1;
      /* Korean bigrams catch particle variations (최저임금은 → 최저/저임/임금…) */
      var han = w.replace(/[^가-힣]/g, '');
      if (han.length >= 2) for (var i = 0; i < han.length - 1; i++) out[han.slice(i, i + 2)] = 1;
      /* rough English stem */
      if (/^[a-z]{5,}$/.test(w)) out[w.slice(0, 4)] = 1;
    });
    return out;
  }

  function relevance(topic, text) {
    var tt = tokens(topic), xt = tokens(text);
    var keys = Object.keys(tt);
    if (!keys.length) return 0;
    var hit = 0;
    keys.forEach(function (k) { if (xt[k]) hit++; });
    return Math.max(0, Math.min(1, Math.round((hit / keys.length) * 100) / 100));
  }

  /* ── Phase 3: token + synonym matching for the static news feed ── */
  var KO_TAIL = /(?:에서는|에서도|으로부터|이라며|이라고|한다는|했다는|입니다|합니다|한다|했다|이다|은|는|이|가|을|를|의|에|에서|에게|께|로|으로|와|과|도|만|까지|부터|보다|처럼|라도|라고|엔|에선|이란|란|이며|이고|인|만큼|대로|조차|마저|밖에|뿐)$/;
  function stemKo(w) {
    var x = String(w || '');
    for (var i = 0; i < 2; i++) { var y = x.replace(KO_TAIL, ''); if (y.length >= 2 && y !== x) x = y; else break; }
    return x;
  }
  function tokenArr(text) {
    var s = String(text || '').toLowerCase();
    var words = s.split(/[^0-9a-z\uac00-\ud7a3]+/).filter(Boolean);
    var map = {};
    words.forEach(function (w) {
      var t = w;
      if (/[\uac00-\ud7a3]/.test(t)) t = stemKo(t);
      if (/^[a-z]{4,}$/.test(t)) t = t.slice(0, 4); /* rough English stem */
      if (t.length >= 2) map[t] = 1;
      if (/[\uac00-\ud7a3]/.test(w)) {
        var han = w.replace(/[^\uac00-\ud7a3]/g, '');
        if (han.length >= 2) for (var i = 0; i < han.length - 1; i++) map[han.slice(i, i + 2)] = 1;
      }
    });
    return Object.keys(map);
  }
  var SYNONYMS = {
    'ai': ['인공지능', 'artificial intelligence', 'llm', 'chatgpt', 'openai', '머신러닝', '테크'],
    '인공지능': ['ai', 'llm', 'chatgpt', 'openai'],
    '경제': ['economy', 'economic', 'finance', 'market', 'business', '금융', '증시', '시장'],
    'economy': ['경제', 'finance', 'business', 'market', '금융', '시장'],
    '최저임금': ['minimum wage', '임금', '급여', '알바', '아르바이트'],
    'minimum': ['최저임금', 'wage', '임금'],
    '소상공인': ['small business', '자영업', '자영업자', '상인'],
    'small': ['소상공인', '자영업', 'business'],
    '부동산': ['real estate', '아파트', '집값', '분양', 'housing', 'property'],
    '주식': ['stock', '증시', '코스피', '코스닥', 'shares'],
    '금리': ['interest rate', '한국은행', 'central bank', 'fed'],
    '기술': ['tech', 'technology', '테크'],
    'tech': ['기술', '테크', 'technology'],
    '건강': ['health', '의료', '병원', 'medical', 'healthcare'],
    'health': ['건강', '의료', 'medical', 'healthcare'],
    '정책': ['policy', '정부', 'government', '규제', '법안', '정치'],
    'policy': ['정책', '정부', 'government', '정치'],
    '글로벌': ['world', 'global', '국제', '해외', 'international'],
    'world': ['글로벌', '국제', '해외', 'global'],
    '생활': ['life', '일상', '사회', 'society', 'culture'],
    '반도체': ['semiconductor', 'chip', 'chips', '삼성', '하이닉스'],
    '환율': ['currency', 'exchange', '달러', 'dollar', 'won'],
    '물가': ['inflation', 'prices', 'cpi'],
    '세금': ['tax', 'taxes', '연말정산'],
    '지원금': ['subsidy', '보조금', 'allowance']
  };
  function queryExpansion(query) {
    var base = tokenArr(query);
    var set = {};
    base.forEach(function (t) { set[t] = 1; });
    var ql = String(query || '').toLowerCase();
    Object.keys(SYNONYMS).forEach(function (k) {
      if (ql.indexOf(k) >= 0) SYNONYMS[k].forEach(function (s) { tokenArr(s).forEach(function (t) { set[t] = 1; }); });
    });
    return Object.keys(set);
  }
  /* 0 = no match; 0.2..1 = keyword/synonym match score for a feed index/top5 item. */
  function matchScore(query, item) {
    var q = String(query || '').trim();
    if (!q) return 0;
    var base = tokenArr(q);
    if (!base.length) return 0;
    var it = item || {};
    var text = [it.title || '', it.topic || '', Array.isArray(it.keywords) ? it.keywords.join(' ') : '', it.snippet || '', it.publisher || '', it.category || ''].join(' ').toLowerCase();
    var tmap = {};
    tokenArr(text).forEach(function (t) { tmap[t] = 1; });
    var hit = function (t) { return !!(tmap[t] || (t && text.indexOf(t) >= 0)); };
    var baseHits = 0;
    base.forEach(function (t) { if (hit(t)) baseHits++; });
    if (!baseHits) return 0;
    var all = queryExpansion(q);
    var hits = 0;
    all.forEach(function (t) { if (hit(t)) hits++; });
    var score = 0.7 * (baseHits / base.length) + 0.3 * (hits / Math.min(all.length, 8));
    return Math.max(0.2, Math.min(1, Math.round(score * 100) / 100));
  }

  var idSeq = 1;
  function newId(prefix) {
    idSeq++;
    return (prefix || 'src') + '_' + Date.now().toString(36).slice(-5) + idSeq.toString(36);
  }

  function normalize(raw, origin, topic) {
    if (!raw || typeof raw !== 'object') return null;
    var title = cleanStr(String(raw.title || ''), 200);
    var url = validHttpsUrl(raw.url || '');
    var host = hostOf(url);
    var publisher = cleanStr(raw.publisher || raw.source || host, 40);
    var snippet = cleanStr(raw.snippet || raw.description || '', 300);
    if (!title && !snippet) return null;
    if (!title) title = snippet.slice(0, 120);
    if (isForbidden(url, title)) return null;
    var kind = raw.kind && ['press', 'official', 'blog', 'unknown'].indexOf(raw.kind) >= 0 ? raw.kind : classifyKind(host);
    var pub = toDateStr(raw.publishedAt || raw.pubDate || raw.date);
    var item = {
      id: newId('src'),
      title: title,
      url: url,
      publisher: publisher,
      publishedAt: pub,
      snippet: snippet,
      kind: kind,
      origin: origin || 'manual',
      relevance: relevance(topic || '', title + ' ' + snippet)
    };
    return item;
  }

  function normTitle(t) {
    return String(t || '').toLowerCase().replace(/[^0-9a-z\uac00-\ud7a3]/g, '');
  }

  function ngrams(s, n) {
    var set = {};
    if (!s) return set;
    if (s.length <= n) { set[s] = 1; return set; }
    for (var i = 0; i <= s.length - n; i++) set[s.slice(i, i + n)] = 1;
    return set;
  }
  function jaccard(a, b) {
    var ka = Object.keys(a), kb = Object.keys(b);
    if (!ka.length || !kb.length) return 0;
    var inter = 0;
    ka.forEach(function (k) { if (b[k]) inter++; });
    return inter / (ka.length + kb.length - inter);
  }
  function wordOverlap(a, b) {
    var wa = {}, wb = {}, ca = 0, cb = 0, hit = 0;
    String(a || '').toLowerCase().split(/\s+/).filter(Boolean).forEach(function (w) { wa[w] = 1; ca++; });
    String(b || '').toLowerCase().split(/\s+/).filter(Boolean).forEach(function (w) { wb[w] = 1; cb++; });
    if (!ca || !cb) return 0;
    var seen = {};
    for (var w in wa) { if (wb[w] && !seen[w]) { hit++; seen[w] = 1; } }
    return hit / Math.min(ca, cb);
  }

  function isDuplicate(a, b) {
    var ga = ngrams(normTitle(a.title), 3), gb = ngrams(normTitle(b.title), 3);
    if (jaccard(ga, gb) >= 0.75) return true;
    if (a.publishedAt && b.publishedAt && a.publishedAt === b.publishedAt && hostOf(a.url) && hostOf(a.url) === hostOf(b.url) && wordOverlap(a.title, b.title) >= 0.7) return true;
    return false;
  }

  function dedupe(list) {
    var out = [];
    (list || []).forEach(function (it) {
      if (!it) return;
      for (var i = 0; i < out.length; i++) if (isDuplicate(out[i], it)) return;
      out.push(it);
    });
    return out;
  }

  function sortByFreshness(list) {
    return list.slice().sort(function (a, b) {
      if (a.publishedAt && b.publishedAt && a.publishedAt !== b.publishedAt) return a.publishedAt < b.publishedAt ? 1 : -1;
      if (a.publishedAt && !b.publishedAt) return -1;
      if (!a.publishedAt && b.publishedAt) return 1;
      return (b.relevance || 0) - (a.relevance || 0);
    });
  }

  function markStale(list, now) {
    list.forEach(function (it) {
      var d = ageDays(it.publishedAt, now);
      it.ageDays = d;
      it.stale = d !== null && d > 30;
    });
    return list;
  }

  /* Manual notes: one candidate per non-empty line. A URL may be supplied separately or inside the line. */
  function parseManual(text, fallbackUrl, topic) {
    var out = [];
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    lines.forEach(function (line) {
      var t = cleanStr(line, 400);
      if (!t) return;
      var url = '';
      var m = /https:\/\/[^\s"'<>]+/.exec(t);
      if (m) { url = validHttpsUrl(m[0]); t = cleanStr(t.replace(m[0], ' '), 400); }
      if (!url && fallbackUrl) url = validHttpsUrl(fallbackUrl);
      var host = hostOf(url);
      var item = normalize({
        title: t.slice(0, 120),
        snippet: t.slice(0, 300),
        url: url,
        publisher: host || (url ? host : ''),
        kind: url ? classifyKind(host) : 'unknown'
      }, 'manual', topic);
      if (item) out.push(item);
    });
    return dedupe(out);
  }

  /* Virtual news data for Simulation / offline template mode — clearly labelled demo, network 0. */
  function mockCandidates(topic, lang, count) {
    var n = count || 3;
    var tp = cleanStr(topic, 120) || (lang === 'en' ? 'AI card news tips' : 'AI 카드뉴스 활용법');
    var ko = [
      { publisher: '모의 경제일보', host: 'demo-economy.example', title: tp + ' — 현장에서 확인된 세 가지 변화', snippet: '발표된 내용을 정리하면 적용 시점과 대상 범위가 핵심이다. 세부 기준은 발표문에서 확인할 수 있다.' },
      { publisher: '모의 생활뉴스', host: 'demo-living.example', title: tp + '가 일상에 미치는 영향, 숫자로 보기', snippet: '생활비와 시간 배분에 어떤 차이가 생기는지 사례를 중심으로 짚었다. 전문가들은 준비가 필요하다고 말했다.' },
      { publisher: '모의 정책브리핑', host: 'demo-policy.example', title: tp + ' 관련해 꼭 확인해야 할 체크포인트', snippet: '신청 기간과 준비 서류, 예외 조건을 확인하는 것이 중요하다. 자세한 내용은 공식 안내를 참고해야 한다.' }
    ];
    var en = [
      { publisher: 'Demo Economy Daily', host: 'demo-economy.example', title: tp + ' — three changes seen on the ground', snippet: 'The timing and who it applies to are the key points. Details are listed in the official notice.' },
      { publisher: 'Demo Living News', host: 'demo-living.example', title: tp + ' in everyday numbers', snippet: 'The report looks at how budgets and schedules shift, with examples. Experts say some preparation helps.' },
      { publisher: 'Demo Policy Brief', host: 'demo-policy.example', title: tp + ' — a short checklist before you act', snippet: 'Check deadlines, required documents and exceptions. See the official guide for details.' }
    ];
    var src = lang === 'en' ? en : ko;
    var out = [];
    for (var i = 0; i < Math.min(n, src.length); i++) {
      var r = src[i];
      out.push(normalize({
        title: r.title, snippet: r.snippet, url: 'https://' + r.host + '/demo/' + (i + 1),
        publisher: r.publisher, publishedAt: null, kind: 'press'
      }, 'mock', tp));
    }
    return dedupe(out);
  }

  window.CS_NEWS = {
    cleanStr: cleanStr,
    validHttpsUrl: validHttpsUrl,
    hostOf: hostOf,
    classifyKind: classifyKind,
    isForbidden: isForbidden,
    normalize: normalize,
    dedupe: dedupe,
    isDuplicate: isDuplicate,
    relevance: relevance,
    matchScore: matchScore,
    queryExpansion: queryExpansion,
    sortByFreshness: sortByFreshness,
    markStale: markStale,
    ageDays: ageDays,
    parseManual: parseManual,
    mockCandidates: mockCandidates,
    ngrams: ngrams,
    jaccard: jaccard
  };
})();
