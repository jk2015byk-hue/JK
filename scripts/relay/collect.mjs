// CarouselStudio relay — public RSS/Atom collector (Phase 3)
// Node.js 20+ standard library only (global fetch). No API keys are needed here.
// Copyright-safe by design: only public RSS metadata (title, link, publisher, date, short snippet)
// is stored. Article bodies are never requested or saved.
// Security: https:// only, per-feed timeout + error isolation, no console dump of environment.

export const RELAY_VERSION = '1.0';
export const UA = 'CarouselStudioRelay/1.0 (+https://github.com/jk2015byk-hue/JK)';

// Public HTTPS RSS feeds with direct publisher links. `category` is canonical:
// economy | policy | tech | life | health | world | general
export const FEEDS = [
  { id: 'yna-all', lang: 'ko', category: 'general', publisher: '연합뉴스', url: 'https://www.yna.co.kr/rss/news.xml', credibility: 5 },
  { id: 'yna-economy', lang: 'ko', category: 'economy', publisher: '연합뉴스', url: 'https://www.yna.co.kr/rss/economy.xml', credibility: 5 },
  { id: 'yna-politics', lang: 'ko', category: 'policy', publisher: '연합뉴스', url: 'https://www.yna.co.kr/rss/politics.xml', credibility: 5 },
  { id: 'yna-society', lang: 'ko', category: 'life', publisher: '연합뉴스', url: 'https://www.yna.co.kr/rss/society.xml', credibility: 5 },
  { id: 'yna-industry', lang: 'ko', category: 'tech', publisher: '연합뉴스', url: 'https://www.yna.co.kr/rss/industry.xml', credibility: 5 },
  { id: 'yna-world', lang: 'ko', category: 'world', publisher: '연합뉴스', url: 'https://www.yna.co.kr/rss/international.xml', credibility: 5 },
  { id: 'yna-health', lang: 'ko', category: 'health', publisher: '연합뉴스', url: 'https://www.yna.co.kr/rss/health.xml', credibility: 5 },
  { id: 'mk-economy', lang: 'ko', category: 'economy', publisher: '매일경제', url: 'https://www.mk.co.kr/rss/30100041/', credibility: 5 },
  { id: 'mk-all', lang: 'ko', category: 'general', publisher: '매일경제', url: 'https://www.mk.co.kr/rss/40300001/', credibility: 5 },
  { id: 'etnews-902', lang: 'ko', category: 'tech', publisher: '전자신문', url: 'https://rss.etnews.com/Section902.xml', credibility: 4 },
  { id: 'etnews-901', lang: 'ko', category: 'tech', publisher: '전자신문', url: 'https://rss.etnews.com/Section901.xml', credibility: 4 },
  { id: 'bbc-business', lang: 'en', category: 'economy', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', credibility: 5 },
  { id: 'bbc-world', lang: 'en', category: 'world', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', credibility: 5 },
  { id: 'bbc-tech', lang: 'en', category: 'tech', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', credibility: 5 },
  { id: 'bbc-health', lang: 'en', category: 'health', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/health/rss.xml', credibility: 5 },
  { id: 'bbc-politics', lang: 'en', category: 'policy', publisher: 'BBC News', url: 'https://feeds.bbci.co.uk/news/politics/rss.xml', credibility: 5 },
  { id: 'cnbc-business', lang: 'en', category: 'economy', publisher: 'CNBC', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', credibility: 4 },
  { id: 'techcrunch', lang: 'en', category: 'tech', publisher: 'TechCrunch', url: 'https://techcrunch.com/feed/', credibility: 4 },
  { id: 'npr-news', lang: 'en', category: 'general', publisher: 'NPR', url: 'https://feeds.npr.org/1001/rss.xml', credibility: 5 },
  { id: 'npr-business', lang: 'en', category: 'economy', publisher: 'NPR', url: 'https://feeds.npr.org/1006/rss.xml', credibility: 5 }
];

// Keyword search feeds (public, no API key). Used for workflow_dispatch keyword runs.
export function googleNewsUrl(q, lang) {
  const l = lang === 'en' ? { hl: 'en-US', gl: 'US', ceid: 'US:en' } : { hl: 'ko', gl: 'KR', ceid: 'KR:ko' };
  return 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=' + l.hl + '&gl=' + l.gl + '&ceid=' + l.ceid;
}
export function bingNewsUrl(q) {
  return 'https://www.bing.com/news/search?q=' + encodeURIComponent(q) + '&format=RSS';
}

/* ── text helpers ── */
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", middot: '·', hellip: '…', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', mdash: '—', ndash: '–' };
export function decodeEntities(s) {
  return String(s || '').replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, g) => {
    if (g[0] === '#') {
      const code = g[1] === 'x' || g[1] === 'X' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10);
      if (!isNaN(code) && code > 0 && code < 0x110000) { try { return String.fromCodePoint(code); } catch (e) { return ' '; } }
      return ' ';
    }
    return Object.prototype.hasOwnProperty.call(NAMED, g) ? NAMED[g] : ' ';
  });
}
export function stripHtml(s) {
  let out = String(s || '').replace(/<[^>]*>/g, ' ');
  out = decodeEntities(out).replace(/<[^>]*>/g, ' '); /* decode then strip again so &lt;tag&gt; never survives as markup */
  return out.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function cleanText(v, max) {
  return stripHtml(v).slice(0, max || 300);
}
export function unwrapCdata(s) {
  return String(s || '').replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
}

function tag(block, name) {
  const re = new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/' + name + '>', 'i');
  const m = re.exec(block);
  return m ? unwrapCdata(m[1]).trim() : '';
}
function tagAttr(block, name, attr) {
  const re = new RegExp('<' + name + '\\s[^>]*' + attr + '\\s*=\\s*"([^"]*)"', 'i');
  const m = re.exec(block);
  return m ? decodeEntities(m[1]).trim() : '';
}

/* Minimal, dependency-free RSS 2.0 / Atom parser. Takes only metadata fields. */
export function parseFeedXml(xml, base) {
  const out = [];
  const s = String(xml || '');
  const isAtom = /<feed[\s>]/i.test(s) && !/<item[\s>]/i.test(s);
  if (isAtom) {
    const entries = s.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
    for (const e of entries) {
      const linkHref = tagAttr(e, 'link', 'href');
      const linkAlt = tag(e, 'link');
      out.push({
        title: cleanText(tag(e, 'title'), 200),
        link: linkHref || linkAlt,
        pubDate: tag(e, 'published') || tag(e, 'updated'),
        description: cleanText(tag(e, 'summary') || tag(e, 'content'), 300),
        sourceName: (base && base.publisher) || '',
        sourceUrl: (base && base.url) || ''
      });
    }
    return out;
  }
  const items = s.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  for (const it of items) {
    const rawTitle = cleanText(tag(it, 'title'), 220);
    const rawLink = decodeEntities(unwrapCdata(tag(it, 'link')).trim());
    const desc = cleanText(tag(it, 'description') || tag(it, 'content:encoded'), 300);
    const srcName = cleanText(tag(it, 'source'), 40);
    const srcUrl = tagAttr(it, 'source', 'url');
    const bingSource = cleanText(tag(it, 'News:Source'), 40).replace(/\s+on MSN$/i, '');
    out.push({
      title: rawTitle,
      link: rawLink,
      pubDate: tag(it, 'pubDate') || tag(it, 'dc:date'),
      description: desc,
      sourceName: srcName || bingSource || (base && base.publisher) || '',
      sourceUrl: srcUrl || ''
    });
  }
  return out;
}

export function validHttpsUrl(v) {
  if (typeof v !== 'string') return '';
  let s = v.trim();
  if (!s || s.length > 600) return '';
  if (s.slice(0, 7) === 'http://') s = 'https://' + s.slice(7); // upgrade only
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    if (u.username || u.password) return '';
    if (!u.hostname || u.hostname.indexOf('.') < 0) return '';
    return u.href;
  } catch (e) { return ''; }
}
export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}

const BAD_WORDS = ['카지노', '먹튀', '토토사이트', 'porn', 'casino', 'xxx', '야동', '도박사이트', '성인용품'];
export function isBlocked(title, url) {
  const t = String(title || '').toLowerCase();
  const h = hostOf(url || '').toLowerCase();
  for (const w of BAD_WORDS) { if (t.indexOf(w) >= 0 || h.indexOf(w) >= 0) return true; }
  return false;
}

/* ── tokenizing / matching (shared with summarize + tests) ── */
export const STOPWORDS = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'will', 'have', 'has', 'are', 'was', 'were', 'into', 'over', 'after', 'about', 'than', 'then', 'they', 'their', 'its', 'but', 'not', 'you', 'your', 'our', 'out', 'new', 'says', 'said', 'more', 'most', 'amid', 'how', 'why', 'what', 'who', 'when', 'where', 'which', 'can', 'could', 'may', 'might', 'would', 'should', 'be', 'been', 'being', 'of', 'to', 'in', 'on', 'at', 'by', 'as', 'is', 'it', 'or', 'an', 'a', 'up', 'off', 'per', 'news', 'live', 'update', 'updates']);
const KO_PARTICLE = /(?:에서는|에서도|에게서|으로부터|이라고는|이라며|이라고|한다는|했다는|입니다|이었어요|했습니다|합니다|한다|했다|이다|입니|했습|였습|은|는|이|가|을|를|의|에|에서|에게|께|로|으로|와|과|도|만|까지|부터|보다|처럼|라도|이라도|라고|하고|하며|하면|엔|에선|으론|이란|이며|이고|한테|만큼|대로|조차|마저|밖에|뿐|이여|아)$/;
export function koStem(w) {
  let x = String(w || '');
  for (let i = 0; i < 2; i++) {
    const y = x.replace(KO_PARTICLE, '');
    if (y.length >= 2 && y !== x) x = y; else break;
  }
  return x;
}
export function tokens(text) {
  const s = String(text || '').toLowerCase();
  const out = [];
  const seen = new Set();
  const words = s.split(/[^0-9a-z\uac00-\ud7a3]+/).filter(Boolean);
  for (const w of words) {
    let t = w;
    if (/[\uac00-\ud7a3]/.test(t)) t = koStem(t);
    if (/^[a-z]{4,}$/.test(t)) t = t.slice(0, 4); // rough English stem (economy/economics → econ)
    if (t.length < 2 || STOPWORDS.has(t)) continue;
    if (!seen.has(t)) { seen.add(t); out.push(t); }
  }
  return out;
}

export const SYNONYMS = {
  ai: ['인공지능', 'artificial', 'intelligence', 'llm', '챗gpt', 'chatgpt', 'openai', 'machine', 'learning', '머신러닝'],
  '인공지능': ['ai', 'llm', 'chatgpt', 'openai'],
  '경제': ['economy', 'economic', 'finance', 'financial', 'market', 'markets', 'business', '금융', '시장'],
  economy: ['경제', 'finance', 'business', 'market', '금융', '시장'],
  '최저임금': ['minimum', 'wage', '임금', '급여', '알바', '아르바이트'],
  minimum: ['최저임금', 'wage', '임금'],
  '소상공인': ['small', 'business', '자영업', '자영업자', '상인', 'smallbiz'],
  small: ['소상공인', '자영업', 'business'],
  '부동산': ['real', 'estate', 'estate', '아파트', '집값', '분양', 'housing', 'property'],
  '주식': ['stock', 'stocks', '증시', '코스피', '코스닥', 'share', 'shares', 'equity'],
  stock: ['주식', '증시', 'market', 'stocks'],
  '금리': ['rate', 'rates', 'interest', '한국은행', 'central', 'fed'],
  '기술': ['tech', 'technology', '테크'],
  tech: ['기술', '테크', 'technology', 'it'],
  '건강': ['health', '의료', '병원', 'medical', 'healthcare', '질환'],
  health: ['건강', '의료', 'medical', 'healthcare'],
  '정책': ['policy', '정부', 'government', '규제', '법안', 'politics', '정치'],
  policy: ['정책', '정부', 'government', '정치'],
  '글로벌': ['world', 'global', '국제', '해외', 'international'],
  world: ['글로벌', '국제', '해외', 'global', 'international'],
  '생활': ['life', 'living', '일상', '사회', 'society', 'culture'],
  '반도체': ['semiconductor', 'chip', 'chips', '삼성', '하이닉스'],
  '환율': ['currency', 'exchange', '달러', 'dollar', 'won'],
  '물가': ['inflation', 'prices', '소비자물가', 'cpi'],
  '세금': ['tax', 'taxes', '연말정산', '세제'],
  '지원금': ['subsidy', '지원', '보조금', 'allowance']
};
export function expandQuery(q) {
  const base = tokens(q);
  const out = new Set(base);
  const raw = String(q || '').toLowerCase();
  for (const k of Object.keys(SYNONYMS)) {
    if (raw.indexOf(k.toLowerCase()) >= 0 || base.indexOf(k.toLowerCase()) >= 0) {
      for (const s of SYNONYMS[k]) {
        const tt = tokens(s);
        for (const x of tt) out.add(x);
        if (/[a-z0-9]/.test(s) && s.length >= 2 && s.length <= 12) out.add(s);
      }
    }
  }
  return Array.from(out);
}

/* relevance of a text to a query, 0..1 (base token hits weigh most, synonym hits add a bonus) */
export function relevance(query, text) {
  const base = tokens(query);
  if (!base.length) return 0;
  const s = String(text || '').toLowerCase();
  const tt = new Set(tokens(text));
  const hit = (t) => tt.has(t) || s.indexOf(t) >= 0;
  const baseHits = base.filter(hit).length;
  const ex = expandQuery(query);
  let hits = 0;
  for (const k of ex) if (hit(k)) hits++;
  if (baseHits === 0 && hits === 0) return 0;
  const score = 0.7 * (baseHits / base.length) + 0.3 * (hits / Math.min(ex.length, 8));
  return Math.max(0.2, Math.min(1, Math.round(score * 100) / 100));
}

/* ── date helpers ── */
export function parseDate(v) {
  if (!v) return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  return d;
}
export function toDateStr(d) {
  if (!d) return null;
  try { return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10); } catch (e) { return null; } // KST date
}

function normTitle(t) { return String(t || '').toLowerCase().replace(/[^0-9a-z\uac00-\ud7a3]/g, ''); }
function ngrams(s, n) {
  const set = new Set();
  if (!s) return set;
  if (s.length <= n) { set.add(s); return set; }
  for (let i = 0; i <= s.length - n; i++) set.add(s.slice(i, i + n));
  return set;
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
export function titleSimilar(a, b) {
  return jaccard(ngrams(normTitle(a), 3), ngrams(normTitle(b), 3));
}

/* ── network ── */
export async function fetchText(url, opts = {}) {
  const u = validHttpsUrl(url);
  if (!u) throw new Error('https-only');
  const ctrl = new AbortController();
  const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { } }, opts.timeoutMs || 12000);
  try {
    const res = await fetch(u, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, 'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5' },
      redirect: 'follow'
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.text();
  } finally { clearTimeout(timer); }
}

export async function fetchFeed(feed, opts = {}) {
  try {
    const xml = await fetchText(feed.url, { timeoutMs: opts.timeoutMs || 12000 });
    const raw = parseFeedXml(xml, feed);
    const items = [];
    for (const r of raw.slice(0, opts.perFeed || 25)) {
      const link = validHttpsUrl(r.link);
      if (!link) continue;
      const title = cleanText(r.title, 200);
      if (title.length < 6) continue;
      const pub = parseDate(r.pubDate);
      items.push({
        title,
        url: link,
        publisher: cleanText(r.sourceName || feed.publisher || hostOf(link), 40),
        publishedAt: pub ? toDateStr(pub) : null,
        publishedTs: pub ? pub.getTime() : 0,
        snippet: cleanText(r.description, 300),
        lang: feed.lang,
        category: feed.category || 'general',
        sourceFeed: feed.id,
        credibility: feed.credibility || 3,
        via: 'rss'
      });
    }
    return { ok: true, feed: feed.id, items, count: items.length };
  } catch (e) {
    return { ok: false, feed: feed.id, items: [], count: 0, error: String(e && e.message || e).slice(0, 160) };
  }
}

export function normalizeItem(raw, opts = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const lang = raw.lang === 'en' ? 'en' : 'ko';
  const url = validHttpsUrl(raw.url || raw.link || '');
  let title = cleanText(raw.title || '', 200);
  // Google News titles end with " - Publisher"
  const srcName = cleanText(raw.publisher || '', 40);
  if (raw.via === 'google-news' && srcName && title.endsWith(' - ' + srcName)) title = title.slice(0, -(srcName.length + 3)).trim();
  if (!title || title.length < 6) return null;
  if (!url) return null;
  if (isBlocked(title, url)) return null;
  const pub = parseDate(raw.pubDate || raw.publishedAt || null);
  const ageDays = pub ? (Date.now() - pub.getTime()) / 86400000 : null;
  if (opts.maxAgeDays && ageDays !== null && ageDays > opts.maxAgeDays) return null;
  if (ageDays !== null && ageDays < -1) return null;
  if (!raw.publisher && !raw.sourceFeed && !raw.via) return null;
  return {
    title,
    url,
    publisher: cleanText(raw.publisher || raw.sourceName || hostOf(url), 40),
    publishedAt: pub ? toDateStr(pub) : null,
    publishedTs: pub ? pub.getTime() : 0,
    snippet: cleanText(raw.snippet || raw.description || '', 300),
    lang,
    category: raw.category || classifyCategory(title + ' ' + (raw.snippet || ''), lang),
    keywords: [],
    sourceFeed: raw.sourceFeed || raw.via || 'feed',
    credibility: raw.credibility || 3,
    via: raw.via || 'rss',
    relevance: raw.relevance || 0
  };
}

const CAT_WORDS = {
  economy: ['경제', '금리', '환율', '물가', '주가', '증시', '무역', '수출', '투자', '은행', '예금', '대출', '세금', '물류', '유가', 'economy', 'economic', 'inflation', 'rate', 'market', 'trade', 'tariff', 'bank', 'stock', 'dollar', 'jobs', 'wage', 'tax', 'budget'],
  tech: ['ai', '인공지능', '반도체', '테크', '기술', '로봇', '클라우드', '스마트폰', '앱', '플랫폼', '빅데이터', '딥페이크', '로켓', '우주', 'tech', 'technology', 'chip', 'semiconductor', 'software', 'startup', 'robot', 'cyber', 'openai', 'google', 'apple', 'nvidia', 'microsoft'],
  health: ['건강', '병원', '의료', '질환', '백신', '감염', '식품', '영양', '운동', '비만', '우울', '치매', 'health', 'medical', 'hospital', 'vaccine', 'disease', 'drug', 'cancer', 'mental'],
  life: ['생활', '사회', '교육', '학교', '주택', '아파트', '교통', '환경', '날씨', '여행', '문화', '복지', '출산', '육아', '청소년', 'society', 'school', 'education', 'housing', 'weather', 'travel', 'culture'],
  policy: ['정부', '정책', '국회', '법안', '규제', '대통령', '장관', '선거', '외교', '안보', '국방', '판결', '검찰', '경찰', 'policy', 'government', 'parliament', 'minister', 'election', 'law', 'court', 'defence', 'defense'],
  world: ['국제', '해외', '세계', '미국', '중국', '일본', '유럽', '전쟁', '정상회담', 'world', 'global', 'china', 'us ', 'europe', 'ukraine', 'russia', 'israel', 'gaza', 'trump', 'foreign']
};
export function classifyCategory(text, lang) {
  const t = String(text || '').toLowerCase();
  let best = 'general', score = 0;
  for (const cat of Object.keys(CAT_WORDS)) {
    let s = 0;
    for (const w of CAT_WORDS[cat]) if (t.indexOf(w) >= 0) s++;
    if (s > score) { score = s; best = cat; }
  }
  if (best === 'life' && /건강|병원|의료|health|medical/.test(t)) return 'health';
  return best;
}

export function dedupeItems(list) {
  const out = [];
  for (const it of list) {
    if (!it) continue;
    let dup = false;
    for (const o of out) {
      if (o.url === it.url) { dup = true; break; }
      if (titleSimilar(o.title, it.title) >= 0.72) { dup = true; break; }
    }
    if (!dup) out.push(it);
  }
  return out;
}

export function scoreForTop(item, now) {
  const ageH = item.publishedTs ? Math.max(0, (now - item.publishedTs) / 3600000) : 48;
  const fresh = Math.max(0, 1 - ageH / 72); // favors last 3 days
  const cred = Math.min(1, (item.credibility || 3) / 5);
  const rich = item.snippet && item.snippet.length >= 40 ? 1 : 0;
  return fresh * 0.55 + cred * 0.3 + rich * 0.15;
}

/* collect direct feeds for the given langs/categories. `filter` can narrow items (keyword etc.) */
export async function collectDirect(opts = {}) {
  const langs = opts.langs && opts.langs.length ? opts.langs : ['ko', 'en'];
  const feeds = FEEDS.filter(f => langs.indexOf(f.lang) >= 0 && (!opts.categories || !opts.categories.length || opts.categories.indexOf(f.category) >= 0));
  const reports = [];
  const raw = [];
  for (let i = 0; i < feeds.length; i++) {
    const r = await fetchFeed(feeds[i], { timeoutMs: opts.timeoutMs || 12000, perFeed: opts.perFeed || 20 });
    reports.push({ feed: r.feed, ok: r.ok, count: r.count, error: r.error || null });
    if (r.ok) raw.push(...r.items);
    if (opts.delayMs && i < feeds.length - 1) await sleep(opts.delayMs);
  }
  let items = raw.map(r => normalizeItem(r, { maxAgeDays: opts.maxAgeDays || 14 })).filter(Boolean);
  items = dedupeItems(items);
  return { items, reports };
}

/* keyword search through public Google News RSS (+ Bing News RSS backup). */
export async function collectKeyword(keyword, opts = {}) {
  const langs = opts.langs && opts.langs.length ? opts.langs : ['ko', 'en'];
  const reports = [];
  const raw = [];
  for (const lang of langs) {
    const gn = { id: 'google-news', lang, category: 'general', publisher: '', url: googleNewsUrl(keyword, lang), credibility: 4 };
    const r = await fetchFeed(gn, { timeoutMs: opts.timeoutMs || 12000, perFeed: opts.perFeed || 20 });
    reports.push({ feed: 'google-news:' + lang, ok: r.ok, count: r.count, error: r.error || null });
    for (const it of r.items) raw.push({ ...it, via: 'google-news', category: classifyCategory(it.title + ' ' + it.snippet, lang), relevance: relevance(keyword, it.title + ' ' + it.snippet) });
    if (opts.delayMs) await sleep(opts.delayMs);
    if (!r.ok || r.count === 0) {
      const bn = { id: 'bing-news', lang, category: 'general', publisher: '', url: bingNewsUrl(keyword), credibility: 3 };
      const r2 = await fetchFeed(bn, { timeoutMs: opts.timeoutMs || 12000, perFeed: opts.perFeed || 15 });
      reports.push({ feed: 'bing-news:' + lang, ok: r2.ok, count: r2.count, error: r2.error || null });
      for (const it of r2.items) {
        let link = it.url;
        try {
          const u = new URL(link);
          const enc = u.searchParams.get('url');
          if (enc && /^https:/i.test(enc)) link = enc;
        } catch (e) { }
        raw.push({ ...it, url: link, via: 'bing-news', category: classifyCategory(it.title + ' ' + it.snippet, lang), relevance: relevance(keyword, it.title + ' ' + it.snippet) });
      }
      if (opts.delayMs) await sleep(opts.delayMs);
    }
  }
  let items = raw.map(r => normalizeItem(r, { maxAgeDays: opts.maxAgeDays || 14 })).filter(Boolean);
  items = dedupeItems(items);
  for (const it of items) it.relevance = relevance(keyword, it.title + ' ' + it.snippet + ' ' + it.publisher);
  items.sort((a, b) => (b.relevance - a.relevance) || (b.credibility - a.credibility) || (b.publishedTs - a.publishedTs));
  return { items, reports };
}

export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
