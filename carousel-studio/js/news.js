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

  /* ───────────── article analysis (rule-based article → card news input) ───────────── */
  var ART_NUM_RE = /(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s?(?:천|백|만|억|조)\s?\d*)*\s?(?:%|％|퍼센트|원|달러|유로|엔|위안|명|개|건|곳|개국|배|포인트|bp|톤|MW|GW|km|㎞|회|차례|兆|億|万)/g;
  var ART_KO_DATE_RE = /(?:\d{4}년\s?)?\d{1,2}월\s?\d{1,2}일|\d{4}년(?:\s?\d{1,2}월)?|\d{1,2}분기|상반기|하반기|올해|내년|지난해|지난달|이번 달|다음 달|\d+\s?(?:주|개월)\s?(?:이내에?|후|전|만에|뒤|앞당겨|단축해|빨라져|늦어져)/g;
  var ART_EN_DATE_RE = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\b|\bQ[1-4]\b|\b(?:this|next|last)\s+(?:year|month|week)\b/gi;
  var ART_QUOTE_RE = /[“"「『']([^”"」』']{2,24})[”"」』']/g;
  var ART_ORG_RE = /(?:[가-힣A-Za-z]{2,10})(?:정부|시청|구청|도청|위원회|은행|공사|공단|협회|그룹|법원|검찰|경찰|대학|병원|연구원|재단|조합|기업|진흥원|센터|시|도|구|군|부|청|처|원)/g;
  var ART_ORG_STOP = { '우리도': 1, '정도': 1, '이번': 1, '지난': 1, '때문': 1, '는다': 1, '는다는': 1, '라는': 1, '일부': 1, '대부분': 1, '중심': 1, '관심': 1, '결과': 1, '원인': 1, '배경': 1, '기록': 1, '수준': 1, '전체': 1, '목표': 1, '방침': 1, '계획': 1, '내용': 1, '사업': 1, '신청': 1, '자격': 1, '기준': 1 };
  var ART_GENERIC_KO = { '기자': 1, '뉴스': 1, '속보': 1, '종합': 1, '단독': 1, '사진': 1, '영상': 1, '오늘': 1, '내일': 1, '어제': 1, '관련': 1, '대한': 1, '위해': 1, '통해': 1, '따라': 1, '지난': 1, '이번': 1, '올해': 1, '내년': 1, '가운데': 1, '밝혔다': 1, '말했다': 1, '전했다': 1, '나타났다': 1, '있었다': 1, '한다': 1, '했다': 1, '이다': 1, '된다': 1, '않다': 1, '보다': 1, '모든': 1, '에서': 1, '으로': 1, '에게': 1, '까지': 1, '부터': 1, '거듭': 1, '다시': 1, '관계자': 1, '정부': 1, '사람': 1, '경우': 1, '때문': 1, '대해': 1, '대한': 1, '있는': 1, '없는': 1, '어떤': 1, '무엇': 1, '누구': 1, '언제': 1, '어디': 1, '어떻게': 1, '매우': 1, '가장': 1, '함께': 1 };
  var ART_EN_STOP = { 'the': 1, 'and': 1, 'for': 1, 'with': 1, 'that': 1, 'this': 1, 'from': 1, 'have': 1, 'will': 1, 'would': 1, 'could': 1, 'should': 1, 'have': 1, 'has': 1, 'had': 1, 'was': 1, 'were': 1, 'are': 1, 'is': 1, 'been': 1, 'being': 1, 'its': 1, 'their': 1, 'they': 1, 'them': 1, 'than': 1, 'then': 1, 'into': 1, 'over': 1, 'under': 1, 'about': 1, 'after': 1, 'before': 1, 'between': 1, 'said': 1, 'says': 1, 'say': 1, 'also': 1, 'more': 1, 'most': 1, 'some': 1, 'such': 1, 'which': 1, 'while': 1, 'when': 1, 'where': 1, 'what': 1, 'who': 1, 'how': 1, 'why': 1, 'not': 1, 'but': 1, 'you': 1, 'your': 1, 'our': 1, 'out': 1, 'off': 1, 'per': 1, 'via': 1, 'new': 1, 'one': 1, 'two': 1, 'may': 1, 'can': 1, 'all': 1, 'any': 1, 'own': 1, 'now': 1, 'just': 1, 'like': 1, 'news': 1, 'report': 1, 'reports': 1, 'year': 1, 'years': 1, 'day': 1, 'days': 1, 'week': 1, 'month': 1, 'today': 1, 'tomorrow': 1, 'yesterday': 1 };
  var ART_PARTICLE_RE = /(?:에서는|에서도|으로부터|에게서|에게는|이라고는|이라며|이라고|한다는|했다는|입니다|이었어요|했습니다|합니다|한다고|했다고|된다고|한다|했다|된다|이다|이며|이고|이란|이라도|라고|하고|하며|하면|해서|해도|해야|에서|에게|으로|까지|부터|보다|처럼|라도|만큼|대로|조차|마저|밖에|에는|에도|에선|으로는|으로도|로는|로서|로써|에게도|까지는|부터는|들이|들은|들을|들도|들과|들에|들의|으로서|은|는|이|가|을|를|의|에|로|와|과|도|만|께|엔)$/;
  var ART_VERB_RE = /(?:하는|되는|찾는|누른|줄었다|늘었다|했습니다|합니다|한다|했다|입니다|이다|모든|위한|통한|따른|밝혔다|말했다|전했다|나타났다|있었다|없다|있다|않았다|않는다)$/;
  var ART_EN_VERBS = { 'launch': 1, 'launches': 1, 'launched': 1, 'launching': 1, 'begin': 1, 'begins': 1, 'began': 1, 'start': 1, 'starts': 1, 'started': 1, 'open': 1, 'opens': 1, 'opened': 1, 'announce': 1, 'announces': 1, 'announced': 1, 'plan': 1, 'plans': 1, 'planned': 1, 'say': 1, 'says': 1, 'said': 1, 'will': 1, 'take': 1, 'takes': 1, 'accept': 1, 'accepts': 1, 'provide': 1, 'provides': 1, 'offer': 1, 'offers': 1, 'cover': 1, 'covers': 1, 'send': 1, 'sends': 1, 'receive': 1, 'receives': 1, 'rise': 1, 'rises': 1, 'fall': 1, 'falls': 1, 'win': 1, 'wins': 1, 'cut': 1, 'cuts': 1, 'hold': 1, 'holds': 1, 'face': 1, 'faces': 1, 'seek': 1, 'seeks': 1, 'urge': 1, 'urges': 1, 'call': 1, 'calls': 1, 'make': 1, 'makes': 1, 'get': 1, 'gets': 1, 'set': 1, 'sets': 1, 'use': 1, 'uses': 1, 'need': 1, 'needs': 1, 'allow': 1, 'allows': 1, 'help': 1, 'helps': 1 };

  function artUniq(arr) {
    var seen = {}, out = [];
    (arr || []).forEach(function (x) {
      var k = String(x || '').trim();
      if (k && !seen[k]) { seen[k] = 1; out.push(k); }
    });
    return out;
  }

  function artNorm(s) { return String(s || '').toLowerCase().replace(/[^0-9a-z\uac00-\ud7a3]/g, ''); }

  /* Sentence split without regex lookbehind (Safari/iOS safe). */
  function splitSentences(text) {
    var s = String(text || '').replace(/\r\n?/g, '\n');
    var out = [];
    var buf = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '\n') {
        var t0 = buf.replace(/\s+/g, ' ').trim();
        if (t0) out.push(t0);
        buf = '';
        continue;
      }
      buf += ch;
      if (ch === '.' || ch === '!' || ch === '?' || ch === '。' || ch === '!' || ch === '?' || ch === '…') {
        var nxt = s.charAt(i + 1);
        if (nxt === '' || /\s/.test(nxt) || nxt === '"' || nxt === '”' || nxt === ')' || nxt === '\'') {
          var t1 = buf.replace(/\s+/g, ' ').trim();
          if (t1) out.push(t1);
          buf = '';
        }
      }
    }
    var rest = buf.replace(/\s+/g, ' ').trim();
    if (rest) out.push(rest);
    return out;
  }

  function artStem(w) {
    var x = String(w || '');
    for (var k = 0; k < 2; k++) {
      var y = x.replace(ART_PARTICLE_RE, '');
      if (y === x) break;
      x = y;
    }
    return x;
  }

  function detectLang(title, body) {
    var s = String(title || '') + ' ' + String(body || '');
    var ko = (s.match(/[\uac00-\ud7a3]/g) || []).length;
    var en = (s.match(/[A-Za-z]/g) || []).length;
    if (ko + en === 0) return 'ko';
    return ko / (ko + en) >= 0.2 ? 'ko' : 'en';
  }

  function categoryOf(text) {
    var t = String(text || '').toLowerCase();
    var defs = [
      ['tech', /ai|인공지능|반도체|로봇|클라우드|데이터|스마트폰|소프트웨어|테크|디지털|플랫폼|챗gpt|빅데이터|앱|it\b|기술/g],
      ['economy', /주식|증시|금리|환율|세금|연말정산|임금|물가|경제|투자|코인|비트|달러|펀드|예금|무역|수출|gdp|예산|재정|은행|대출|소득|매출|영업이익/g],
      ['health', /건강|병원|의료|백신|임상|질병|치료|감염|메르스|독감|암\b|의사|간호|환자/g],
      ['culture', /영화|음악|드라마|아이돌|축제|전시|공연|패션|예능|방송|웹툰|팝|콘서트/g],
      ['policy', /정부|서울시|국회|법안|개정|정책|지원|신청|사업|공고|모집|위원회|행정|조례|규제|허가|시행|도입|공무원|시민/g],
      ['life', /생활|요리|여행|쇼핑|반려|날씨|육아|주거|아파트|부동산|교통|지하철|버스|주민/g]
    ];
    var best = 'other', bestScore = 0;
    defs.forEach(function (d) {
      var m = t.match(d[1]);
      var sc = m ? m.length : 0;
      if (sc > bestScore) { bestScore = sc; best = d[0]; }
    });
    return bestScore > 0 ? best : 'other';
  }

  function analyzeArticle(input) {
    var title = cleanStr(input && input.title, 200);
    var rawBody = String((input && input.body) || '').replace(/\r\n?/g, '\n');
    var body = rawBody.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim().slice(0, 12000);
    if (!body) return null;
    var flat = body.replace(/\s+/g, ' ');
    var allText = (title ? title + ' ' : '') + flat;
    var lang = detectLang(title, flat);
    var sentences = splitSentences(body).filter(function (x) { return artNorm(x).length >= 6; });

    var nums = artUniq((allText.match(ART_NUM_RE) || []).map(function (x) { return x.replace(/\s+/g, ' ').trim(); })).slice(0, 6);
    var dates = artUniq((allText.match(ART_KO_DATE_RE) || []).concat(allText.match(ART_EN_DATE_RE) || []).map(function (x) { return x.replace(/\s+/g, ' ').trim(); })).slice(0, 6);

    var quoted = [];
    var qm, qre = new RegExp(ART_QUOTE_RE.source, 'g');
    while ((qm = qre.exec(allText)) && quoted.length < 4) {
      var q = qm[1].replace(/\s+/g, ' ').trim();
      var qn = artNorm(q);
      if (qn.length >= 2 && qn.length <= 8) quoted.push(q);
    }
    quoted = artUniq(quoted);

    /* organisations / subjects */
    var orgCount = {}, orgOrder = [];
    var om, ore = new RegExp(ART_ORG_RE.source, 'g');
    while ((om = ore.exec(allText))) {
      var o = om[0];
      if (o.length < 2 || o.length > 16) continue;
      if (ART_ORG_STOP[o] || ART_GENERIC_KO[o]) continue;
      if (!orgCount[o]) { orgCount[o] = 0; orgOrder.push(o); }
      orgCount[o]++;
    }
    var titleHas = function (w) { return title.toLowerCase().indexOf(w.toLowerCase()) >= 0; };
    var orgs = orgOrder.filter(function (o) { return orgCount[o] >= 2 || titleHas(o); });
    orgs.sort(function (a, b) { return (orgCount[b] - orgCount[a]) || (orgOrder.indexOf(a) - orgOrder.indexOf(b)); });
    orgs = orgs.slice(0, 4);

    /* keywords: title-weighted token frequency */
    function tokensOf(text, weight, into, order) {
      var parts = String(text || '').split(/[^0-9A-Za-z\uac00-\ud7a3]+/);
      parts.forEach(function (p0) {
        var w = p0;
        if (!w || w.length < 2) return;
        if (/^\d+$/.test(w)) return;
        if (/[\uac00-\ud7a3]/.test(w)) {
          w = artStem(w);
          if (w.length < 2) return;
          if (ART_GENERIC_KO[w] || ART_VERB_RE.test(w)) return;
          if (/^\d/.test(w) && w.length < 3) return;
        } else {
          var low = w.toLowerCase();
          if (low.length < 2 || ART_EN_STOP[low] || ART_EN_VERBS[low]) return;
          if (low.length > 20) { low = low.slice(0, 20); w = w.slice(0, 20); }
          w = p0.slice(0, 20);
        }
        var key = w.toLowerCase();
        if (!into[key]) { into[key] = { w: w, score: 0, order: order.n++ }; }
        into[key].score += weight;
        if (w.length >= 3 && w.length <= 10) into[key].score += 0.4 * weight;
      });
    }
    var kwMap = {}, ord = { n: 0 };
    tokensOf(title, 3, kwMap, ord);
    tokensOf(flat, 1, kwMap, ord);
    var kws = Object.keys(kwMap).map(function (k) { return kwMap[k]; });
    kws.sort(function (a, b) { return (b.score - a.score) || (a.order - b.order); });
    var keywords = kws.slice(0, 10).map(function (x) { return x.w; });

    var cat = categoryOf(allText);
    var titleTerms = [];
    var tMap = {}; var tOrd = { n: 0 };
    tokensOf(title, 1, tMap, tOrd);
    Object.keys(tMap).sort(function (a, b) { return (tMap[b].score - tMap[a].score) || (tMap[a].order - tMap[b].order); }).forEach(function (k) { titleTerms.push(tMap[k].w); });

    return {
      lang: lang, title: title, body: body, flat: flat, sentences: sentences,
      nums: nums, dates: dates, quoted: quoted, orgs: orgs, keywords: keywords, titleTerms: titleTerms.slice(0, 8),
      category: cat, stats: { chars: flat.length, sentences: sentences.length }
    };
  }

  /* ───────────── v2.4: article body fetch (public https URL → readable text) ───────────── */
  var READER_BASE = 'https://r.jina.ai/';
  var PRESS_NAME_BY_HOST = {
    'yna.co.kr': '연합뉴스', 'yonhapnews.co.kr': '연합뉴스', 'newsis.com': '뉴시스', 'mk.co.kr': '매일경제',
    'hankyung.com': '한국경제', 'chosun.com': '조선일보', 'joongang.co.kr': '중앙일보', 'donga.com': '동아일보',
    'hani.co.kr': '한겨레', 'khan.co.kr': '경향신문', 'sedaily.com': '서울경제', 'etnews.com': '전자신문',
    'fnnews.com': '파이낸셜뉴스', 'zdnet.co.kr': '지디넷코리아', 'bridgenews.co.kr': '브릿지경제',
    'bbc.com': 'BBC News', 'bbc.co.uk': 'BBC News', 'cnn.com': 'CNN', 'reuters.com': 'Reuters',
    'apnews.com': 'AP News', 'nytimes.com': 'The New York Times', 'theguardian.com': 'The Guardian',
    'bloomberg.com': 'Bloomberg', 'cnbc.com': 'CNBC', 'npr.org': 'NPR', 'techcrunch.com': 'TechCrunch',
    'wsj.com': 'The Wall Street Journal', 'ft.com': 'Financial Times', 'nikkei.com': 'Nikkei'
  };

  /* Only public https URLs: no javascript:, http:, credentials, localhost, single-label hosts, IP literals or odd ports. */
  function isPublicArticleUrl(v) {
    var href = validHttpsUrl(v);
    if (!href) return '';
    var u;
    try { u = new URL(href); } catch (e) { return ''; }
    var h = String(u.hostname || '').toLowerCase();
    if (!h) return '';
    if (u.port && u.port !== '443') return '';
    if (h.indexOf('[') >= 0 || /^[0-9.]+$/.test(h)) return '';
    if (h === 'localhost' || /\.(?:localhost|local|internal|home\.arpa)$/.test(h)) return '';
    if (h.indexOf('.') < 0) return '';
    if (/^(?:0|10|127)\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^172\.(?:1[6-9]|2\d|3[01])\./.test(h)) return '';
    return href;
  }

  function publisherFromUrl(url) {
    var h = hostOf(url);
    if (!h) return '';
    var keys = Object.keys(PRESS_NAME_BY_HOST);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (h === k || h.slice(-(k.length + 1)) === '.' + k) return PRESS_NAME_BY_HOST[k];
    }
    return h.slice(0, 40);
  }

  function readerCleanInline(s) {
    return String(s == null ? '' : s)
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>/g, ' ')
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/[*_`~>#|]+/g, ' ')
      .replace(/^\s*(?:[-+•·]|\d+[.)])\s+/, '')
      .replace(/\s+/g, ' ').trim();
  }

  var READER_BOILER = /^(?:광고|닫기|공유|북마크|댓글|구독|프린트|더보기|메뉴|로그인|회원가입|검색|이전|다음|목록|제보|좋아요|슬퍼요|화나요|후속요청|URL이 복사되었습니다|글자크기|북마크\s|공유하기|댓글\s?작성|이미지\s?확대|사진\s?설명|기사\s?본문|관련\s?기사|추천\s?기사|함께\s?(?:보면|읽기)\s?좋은)/;

  function readerLooksLikeProse(s) {
    if (!s || s.length < 45) return false;
    if (READER_BOILER.test(s) && s.length < 80) return false;
    if (/https?:\/\//i.test(s)) return false;
    if (/^\[[^\]]*\]\([^)]*\)$/.test(s)) return false;
    var ko = (s.match(/[\uac00-\ud7a3]/g) || []).length;
    var words = s.split(/\s+/).length;
    var sentenceEnd = /[.!?。…]\s?$/.test(s) || /[.!?。]\s/.test(s + ' ');
    return (ko >= 12 || words >= 8) && (sentenceEnd || s.length >= 90);
  }

  /* Jina Reader markdown/text → { ok, title, body, published }.
     Keeps the longest run of prose paragraphs (nav/menus/ads dropped), 12 paragraphs / 5000 chars max. */
  function extractReaderArticle(raw) {
    var s = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');
    if (!s.replace(/\s+/g, '')) return { ok: false, reason: 'EMPTY' };
    if (/^Warning:\s*Target URL returned error/im.test(s)) return { ok: false, reason: 'TARGET_ERROR' };
    var tm = s.match(/^Title:\s*(.+)$/m);
    var title = tm ? readerCleanInline(tm[1]).slice(0, 200) : '';
    var pm = s.match(/^Published Time:\s*(.+)$/m);
    var published = pm ? readerCleanInline(pm[1]).slice(0, 40) : '';
    var idx = s.indexOf('Markdown Content:');
    var content = idx >= 0 ? s.slice(idx + 17) : s;
    var rawBlocks = content.split(/\n{2,}/);
    var blocks = [];
    for (var bi = 0; bi < rawBlocks.length; bi++) {
      var b = rawBlocks[bi];
      if (!b || !b.trim()) continue;
      var firstLine = b.split('\n')[0].trim();
      if (/^#\s+/.test(firstLine) && !title) { title = readerCleanInline(firstLine.replace(/^#+\s*/, '')).slice(0, 200); }
      var hadLinks = (b.match(/\]\(/g) || []).length;
      var imgsOnly = /^\s*(?:!\[[^\]]*\]\([^)]*\)\s*)+$/.test(b);
      if (imgsOnly) continue;
      var flat = b.split('\n').map(readerCleanInline).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      if (!flat || flat.length < 25) continue;
      if (hadLinks >= 2 && flat.length < 140) continue;
      if (/^#+\s/.test(firstLine) && flat.length < 90) continue;
      if (READER_BOILER.test(flat) && flat.length < 90) continue;
      if (!readerLooksLikeProse(flat)) continue;
      blocks.push({ pos: bi, t: flat, len: flat.length });
    }
    var pick = [];
    if (blocks.length) {
      /* longest run of blocks allowing up to 2 skipped blocks between kept paragraphs */
      var bestStart = 0, bestEnd = 0, bestLen = -1;
      var st = 0, acc = blocks[0].len;
      for (var i = 1; i <= blocks.length; i++) {
        if (i < blocks.length && blocks[i].pos - blocks[i - 1].pos <= 3) { acc += blocks[i].len; continue; }
        if (acc > bestLen) { bestLen = acc; bestStart = st; bestEnd = i - 1; }
        if (i < blocks.length) { st = i; acc = blocks[i].len; }
      }
      for (var k = bestStart; k <= bestEnd; k++) pick.push(blocks[k].t);
    }
    if (!pick.length) return { ok: false, reason: 'NO_BODY' };
    var out = [], total = 0;
    for (var j = 0; j < pick.length && out.length < 12; j++) {
      var p = pick[j].slice(0, 520);
      if (out.indexOf(p) >= 0) continue;
      if (total + p.length > 5000) break;
      out.push(p); total += p.length;
    }
    var body = out.join('\n\n');
    if (!body || body.replace(/\s+/g, '').length < 120) return { ok: false, reason: 'NO_BODY' };
    if (!title) title = out[0].slice(0, 80);
    return { ok: true, title: title, body: body, published: published };
  }

  /* Direct HTML fetch (CORS-friendly sites): title + <article>/<main> paragraphs. */
  function extractHtmlArticle(html) {
    var doc = null;
    try { doc = new DOMParser().parseFromString(String(html || ''), 'text/html'); } catch (e) { doc = null; }
    if (!doc) return { ok: false, reason: 'PARSE' };
    var title = '';
    var metas = doc.querySelectorAll('meta[property="og:title"], meta[name="twitter:title"], meta[name="title"]');
    for (var i = 0; i < metas.length; i++) {
      var c = metas[i].getAttribute('content');
      if (c && c.trim()) { title = c.trim(); break; }
    }
    if (!title) { var tt = doc.querySelector('title'); if (tt) title = String(tt.textContent || '').trim(); }
    if (!title) { var h1 = doc.querySelector('h1'); if (h1) title = String(h1.textContent || '').trim(); }
    var drop = doc.querySelectorAll('script, style, noscript, nav, header, footer, aside, form, iframe, svg, figure, figcaption');
    for (var j = 0; j < drop.length; j++) { try { drop[j].parentNode.removeChild(drop[j]); } catch (e) { } }
    var scope = doc.querySelector('article') || doc.querySelector('main') || doc.body;
    if (!scope) return { ok: false, reason: 'NO_SCOPE' };
    var ps = scope.querySelectorAll('p');
    var out = [];
    for (var k = 0; k < ps.length && out.length < 14; k++) {
      var tx = String(ps[k].textContent || '').replace(/\s+/g, ' ').trim();
      if (tx.length >= 40 && out.indexOf(tx) < 0) out.push(tx.slice(0, 520));
    }
    var body = out.join('\n\n').slice(0, 5000);
    if (!body || body.replace(/\s+/g, '').length < 120) return { ok: false, reason: 'NO_BODY' };
    return { ok: true, title: readerCleanInline(title).slice(0, 200), body: body };
  }

  function fetchWithTimeout(url, opts, ms) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;
    var o = {};
    for (var k in (opts || {})) o[k] = opts[k];
    if (ctrl) {
      o.signal = ctrl.signal;
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, ms || 8000);
    }
    return fetch(url, o).then(function (res) { if (timer) clearTimeout(timer); return res; }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  /*
   * fetchArticleText(url, opts) → Promise<{ ok, via:'direct'|'reader', title, body, source, url, published }
   *   or { ok:false, reason:'INVALID'|'TIMEOUT'|'NETWORK'|'TARGET_ERROR'|'HTTP_xxx'|'NO_BODY'|'EMPTY' }
   * 1) direct fetch (works on CORS-permitting sites and same-origin CSP), 2) public HTTPS reader https://r.jina.ai/{url}
   *    (timeout 8s; one retry with 14s when the reader cold-start aborts). Only the one URL the user typed is read.
   */
  function fetchArticleText(url, opts) {
    opts = opts || {};
    var href = isPublicArticleUrl(url);
    if (!href) return Promise.resolve({ ok: false, reason: 'INVALID' });
    var source = publisherFromUrl(href);
    var timeoutMs = opts.timeoutMs || 8000;
    var retryMs = opts.retryMs || 14000;
    var directMs = opts.directTimeoutMs || 6000;
    function viaReader(attempt) {
      var readerUrl = READER_BASE + href;
      return fetchWithTimeout(readerUrl, { method: 'GET', credentials: 'omit', cache: 'no-store', headers: { 'Accept': 'text/plain' } }, attempt ? retryMs : timeoutMs).then(function (res) {
        if (!res || !res.ok) {
          if (!attempt && res && res.status === 429) return viaReader(1);
          return { ok: false, reason: 'HTTP_' + (res ? res.status : 0), url: href, source: source };
        }
        return res.text().then(function (txt) {
          var p = extractReaderArticle(txt);
          if (p && p.ok && p.body) return { ok: true, via: 'reader', title: p.title || '', body: p.body, published: p.published || '', url: href, source: source };
          return { ok: false, reason: (p && p.reason) || 'EMPTY', url: href, source: source };
        });
      }, function (e) {
        var aborted = e && (e.name === 'AbortError' || /abort/i.test(String(e.message || '')));
        if (!attempt && aborted) return viaReader(1);
        return { ok: false, reason: aborted ? 'TIMEOUT' : 'NETWORK', url: href, source: source };
      });
    }
    return fetchWithTimeout(href, { method: 'GET', credentials: 'omit', redirect: 'follow', headers: { 'Accept': 'text/html,text/plain;q=0.9' } }, directMs).then(function (res) {
      if (!res || !res.ok) throw new Error('HTTP_' + (res ? res.status : 0));
      return res.text().then(function (txt) { return { res: res, txt: txt }; });
    }).then(function (r) {
      var ct = String((r.res.headers && r.res.headers.get && r.res.headers.get('content-type')) || '').toLowerCase();
      var parsed = ct.indexOf('html') >= 0 ? extractHtmlArticle(r.txt) : { ok: true, title: '', body: String(r.txt || '').trim().slice(0, 5000) };
      if (parsed && parsed.ok && parsed.body && parsed.body.replace(/\s+/g, '').length >= 120) {
        return { ok: true, via: 'direct', title: parsed.title || '', body: parsed.body, url: href, source: source };
      }
      throw new Error('NO_BODY');
    }).catch(function () { return viaReader(0); });
  }

  window.CS_NEWS = {
    cleanStr: cleanStr,
    splitSentences: splitSentences,
    analyzeArticle: analyzeArticle,
    detectArticleLang: detectLang,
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
    jaccard: jaccard,
    isPublicArticleUrl: isPublicArticleUrl,
    publisherFromUrl: publisherFromUrl,
    extractReaderArticle: extractReaderArticle,
    extractHtmlArticle: extractHtmlArticle,
    fetchArticleText: fetchArticleText
  };
})();
