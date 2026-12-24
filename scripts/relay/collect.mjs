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
        section: feed.category || 'general',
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
  if (isLowValueItem(title, raw.snippet || raw.description || '')) return null;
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
    section: raw.section || raw.category || null,
    category: raw.category || classifyCategory(title + ' ' + (raw.snippet || ''), lang),
    keywords: [],
    sourceFeed: raw.sourceFeed || raw.via || 'feed',
    credibility: raw.credibility || 3,
    via: raw.via || 'rss',
    relevance: raw.relevance || 0
  };
}

/* ── category classifier (v1.1) ──
 * Weighted signals: strong = 3, mid = 2, weak = 1. Title matches count fully, snippet matches 0.55.
 * Korean terms match as substrings (longest first, masked so 대법원 does not also count 법원);
 * Latin terms match on word boundaries with a small inflection suffix (chip/chips, hack/hacking).
 * Low-evidence or ambiguous items fall back to general (or the feed's own section when it is specific). */
export const CATEGORIES = ['economy', 'policy', 'tech', 'health', 'life', 'world', 'general'];
const CAT_ORDER = ['policy', 'economy', 'tech', 'health', 'life', 'world'];
const CAT_TIERS = {
  economy: {
    ko3: [
      "금리", "물가", "환율", "증시", "주가", "코스피", "코스닥", "무역수지", "수출입", "수출", "수입", "관세", "예금", "대출", "세금", "감세", "재정",
      "예산", "유가", "성장률", "소비자심리", "소비심리", "심리지수", "매출", "영업이익", "흑자", "적자", "집값", "분양가", "분양", "최저임금", "최저시급",
      "고용", "일자리", "실업률", "실업", "신용등급", "국고채", "대부업", "연체율", "가계부채", "증권", "비트코인", "가상자산", "수주", "계약액", "펀드", "배당",
      "파산", "워크아웃", "기업회생", "회생절차", "시가총액", "인플레이션", "기준금리", "한국은행", "금융위원회", "금감원", "금융감독원", "공적자금", "영구채",
      "저축은행", "수익률", "배당금", "국채", "유상증자", "공모주", "경상수지", "국가채무", "재정적자", "물가상승률", "고유가", "무역흑자", "무역적자", "수출액",
      "수입액", "금융안정", "가계신용", "주택매매", "전세자금"
    ],
    ko2: [
      "경제", "경기", "소비", "투자", "시장", "기업", "은행", "보험", "카드", "물류", "주식", "산업", "제조", "생산", "판매", "할인", "마트", "백화점",
      "편의점", "프랜차이즈", "가맹점", "상품권", "소상공인", "자영업", "창업", "실적", "계약", "납품", "주주", "공시", "거래소", "상장", "증권사", "자산운용",
      "외환", "환전", "달러", "소득", "임금", "급여", "운임", "항공화물", "투자자", "기업공개", "인수합병", "판매량", "매출액", "거래액", "수익", "이익",
      "비용", "가격", "요금", "평균임금", "고용보장", "임대료", "연봉"
    ],
    ko1: [
      "돈", "지출", "저축", "이자", "납부", "거래", "업황", "불경기", "호황", "경쟁력"
    ],
    en3: [
      "inflation", "tariff", "tariffs", "recession", "GDP", "unemployment", "borrowing", "borrows", "deficit",
      "surplus", "tax", "taxes", "taxpayer", "taxpayers", "budget", "shares", "shareholders", "bond", "bonds",
      "yields", "currency", "currencies", "mortgage", "mortgages", "revenue", "revenues", "profit", "profits",
      "earnings", "merger", "takeover", "acquisition", "bankruptcy", "insolvent", "retailer", "retailers",
      "supermarket", "exporters", "exports", "imports", "supply chain", "commodity", "commodities", "minimum wage",
      "pensions", "pension", "investors", "investor", "valuation", "dividend", "subsidy", "subsidies", "stimulus",
      "retail sales", "cost of living", "household bills", "energy bills", "interest rates", "interest rate",
      "rate hike", "rate cut", "central bank", "stock market", "jobless", "job losses", "steep losses",
      "price tag", "consumer spending", "car sales", "oil prices", "gas prices", "wholesale", "turnover"
    ],
    en2: [
      "economy", "economic", "market", "markets", "trade", "business", "businesses", "company", "companies",
      "firm", "firms", "industry", "sales", "price", "prices", "cost", "costs", "wage", "wages", "pay", "credit",
      "loan", "loans", "debt", "debts", "money", "finance", "financial", "income", "stock", "stocks", "crypto",
      "bitcoin", "energy", "bills", "bill", "store", "stores", "shops", "shop", "shoppers", "high street",
      "growth", "consumer", "consumers", "spending", "fee", "fees", "fine", "fines", "VAT", "profit", "sale",
      "bank", "banks", "banking", "fund", "funds", "funding", "investment", "shares", "deal", "deals", "factory",
      "factories", "output", "demand", "supply", "orders", "freight", "shipping", "airline", "airlines", "tourism",
      "housing market", "rent", "rents"
    ],
    en1: [
      "jobs", "work", "pay", "goods", "money", "riches"
    ],
  },
  tech: {
    ko3: [
      "인공지능", "반도체", "로봇", "클라우드", "스마트폰", "빅데이터", "딥페이크", "위성", "발사체", "누리호", "스타트업", "소프트웨어", "플랫폼", "사이버", "해킹",
      "악성코드", "랜섬웨어", "데이터센터", "휴머노이드", "자율주행", "전기차", "배터리", "디지털", "스트리밍", "이스포츠", "e스포츠", "인공위성", "양자컴퓨터",
      "양자암호", "암호화폐", "챗GPT", "챗봇", "오픈AI", "앤트로픽", "엔비디아", "테슬라", "스페이스X", "스타링크", "빅테크", "정보기술", "과기정통부",
      "과학기술정보통신부", "보안취약점", "제로데이", "피싱", "스미싱", "알고리즘", "무인기", "드론", "우주산업", "반도체법", "웨어러블", "가상현실", "증강현실",
      "메타버스", "오픈소스", "클라우드컴퓨팅", "통신망", "과학기술자", "연구개발", "특허청", "정보 유출", "개인정보 유출"
    ],
    ko2: [
      "기술", "테크", "전자", "가전", "통신", "앱", "온라인", "게임", "삼성전자", "SK하이닉스", "애플", "구글", "메타", "마이크로소프트", "소셜미디어",
      "인터넷", "웹툰", "숏폼", "크리에이터", "스마트", "자동화", "신기술", "연구개발", "로켓", "우주", "특허", "보안", "데이터", "모바일", "디바이스", "컴퓨터",
      "노트북", "태블릿", "충전", "전지", "소재", "나노", "장비", "팹", "파운드리", "생성형", "거대언어모델"
    ],
    ko1: [
      "과학", "연구", "실험", "혁신", "디자인"
    ],
    en3: [
      "AI", "artificial intelligence", "semiconductor", "semiconductors", "chip", "chips", "machine learning",
      "LLM", "ChatGPT", "OpenAI", "Anthropic", "Nvidia", "Tesla", "SpaceX", "Starlink", "Starship", "robot",
      "robots", "robotics", "software", "startup", "cyberattack", "cyberattacks", "cybersecurity", "hacker",
      "hackers", "hacking", "hacked", "ransomware", "malware", "quantum", "satellite", "smartphone", "iphone",
      "android", "GPU", "algorithm", "algorithms", "crypto", "cryptocurrency", "bitcoin", "cyber", "data breach",
      "data centre", "data center", "datacentre", "chatbot", "Cloudflare", "Microsoft", "Google", "Apple", "Meta",
      "Amazon", "Xbox", "PlayStation", "drone", "drones", "self-driving", "robotaxi", "electric vehicle", "EV",
      "EVs", "battery", "batteries", "broadband", "5G", "6G", "social media", "app", "apps", "streaming", "gadget",
      "viral", "online safety", "age verification", "breach", "breaches", "cyber attack", "cyber attacks", "leak",
      "leaked"
    ],
    en2: [
      "tech", "technology", "technologies", "digital", "platform", "platforms", "internet", "online", "computer",
      "computers", "laptop", "device", "devices", "gaming", "gamer", "gamers", "console", "video game",
      "electronic", "electronics", "engineering", "innovation", "research", "developer", "developers", "code",
      "coding", "cloud", "network", "networks", "wireless", "chipmaker", "chipmaking", "telecom", "telecoms",
      "science", "scientist", "scientists", "data", "virtual", "autonomous", "engineer", "engineers", "SNS", "HBM",
      "LLM"
    ],
    en1: [
      "lab", "labs", "test", "tests"
    ],
  },
  health: {
    ko3: [
      "병원", "의료", "의사", "간호사", "질환", "백신", "감염", "보건", "건강", "질병", "환자", "진단", "치료", "수술", "항암", "뎅기열", "메르스",
      "독감", "코로나", "우울증", "치매", "비만", "혈압", "당뇨", "응급", "심폐소생술", "금연", "영양", "식중독", "한랭질환", "저체온증", "동상", "상급종합병원",
      "보건소", "제약", "신약", "임상", "알츠하이머", "중증", "진료", "입원", "응급실", "심정지", "뇌출혈", "뇌졸중", "종양", "면역", "항체", "폐렴", "결핵",
      "에이즈", "약국", "처방", "의료진", "의료기관", "의료원", "의료계", "건강보험", "질병관리청", "식약처", "보건복지부", "복지부", "혈액", "장기기증", "장기이식",
      "수혈", "폐암", "유방암", "위암", "간암", "대장암", "전립선암", "췌장암", "신장암", "갑상선암", "혈액암", "심근경색", "고혈압", "고지혈증", "아토피",
      "천식", "관절염", "허리디스크", "정신건강", "자살", "출산", "임신", "난임", "소아과", "응급의료", "중환자", "의료공백", "전공의", "레지던트", "의대",
      "약물", "마약", "흡연", "음주", "운동부족", "면역력", "유전자", "줄기세포", "항생제", "내성", "감기", "장염", "수두", "홍역", "결막염", "충치", "탈모",
      "피부과", "성형", "안과", "치과"
    ],
    ko2: [
      "건강검진", "검진", "예방접종", "접종", "확진", "격리", "방역", "의약품", "의료기기", "제약사", "제약업계", "바이오", "신종", "변이", "유행", "감염병",
      "만성질환", "성인병", "다이어트", "수면", "스트레스", "불면증", "피로", "통증", "재활", "요양", "돌봄", "간병", "요양병원", "보험료", "건강기능식품",
      "영양제", "식단", "채식", "단백질", "비타민"
    ],
    ko1: [
      "식품", "음식", "생활습관", "위생"
    ],
    en3: [
      "health", "healthcare", "hospital", "hospitals", "NHS", "doctor", "doctors", "patient", "patients",
      "vaccine", "vaccines", "vaccination", "virus", "Ebola", "MERS", "flu", "cancer", "tumour", "tumor",
      "disease", "diseases", "dementia", "Alzheimer", "diabetes", "obesity", "mental health", "surgery", "drug",
      "drugs", "medicine", "treatment", "outbreak", "infection", "infections", "ambulance", "GP", "nurse",
      "nurses", "midwife", "midwives", "pharmacy", "pharmacies", "organ", "transplant", "stroke", "heart attack",
      "measles", "mpox", "cholera", "polio", "HIV", "autism", "ADHD", "depression", "anxiety", "therapy",
      "clinical trial", "clinical trials", "symptom", "symptoms", "diagnosis", "diagnosed", "illness", "injury",
      "injuries", "vaping", "vape", "smoking", "cocaine", "opioid", "opioids", "overdose", "fertility", "IVF",
      "pregnancy", "pregnant", "miscarriage", "kidney", "blood stocks", "blood donors", "cancer patients",
      "weight-loss", "weight loss", "social care", "care homes", "care home", "waiting lists", "waiting list"
    ],
    en2: [
      "medical", "clinic", "clinics", "wellbeing", "well-being", "diet", "nutrition", "fitness", "sleep", "stress",
      "disability", "disabled", "carer", "carers", "paramedic", "paramedics", "medicine", "pharma",
      "pharmaceutical", "biotech", "epidemic", "pandemic", "quarantine", "screening", "checkup", "check-up",
      "rehab"
    ],
    en1: [
      "food", "exercise", "healthy"
    ],
  },
  life: {
    ko3: [
      "초등학교", "중학교", "고등학교", "대학교", "대학생", "학생", "교사", "교수", "교육", "학교", "입시", "수능", "학원", "유치원", "어린이집", "출산율",
      "육아", "청소년", "청년", "어르신", "노인", "장애인", "복지", "주거", "전세", "월세", "아파트", "주택", "재건축", "재개발", "분양", "교통", "지하철",
      "버스", "고속도로", "항공", "열차", "날씨", "기상", "대설", "폭설", "한파", "강추위", "폭우", "태풍", "장마", "미세먼지", "황사", "산불", "화재",
      "사고", "추락", "충돌", "화학물질", "여행", "관광", "축제", "공연", "전시", "콘서트", "문화", "예술", "영화", "드라마", "가수", "배우", "아이돌",
      "음반", "앨범", "방송", "예능", "스포츠", "야구", "축구", "농구", "배구", "프로야구", "올림픽", "월드컵", "마라톤", "복권", "봉사", "기부", "환경",
      "기후", "재활용", "탄소", "온실가스", "에너지절약", "반려동물", "유기견", "보호소", "요리", "레시피", "음식점", "식당", "카페", "패션", "뷰티", "화장품",
      "결혼", "이혼", "가족", "세대", "1인가구", "인구", "저출생", "고령화", "다문화", "이민", "귀농", "농촌", "어촌", "지역", "축산", "원산지", "안전",
      "소방", "구조", "구급", "경찰관", "소방관", "공무원", "자원봉사"
    ],
    ko2: [
      "사회", "생활", "시민", "주민", "지자체", "광역", "기초자치단체", "교육청", "장학", "급식", "돌봄", "보육", "양육", "노후", "연금", "국민연금",
      "기초연금", "복지관", "주민센터", "행정복지센터", "도로", "철도", "공항", "항만", "공원", "숲", "하천", "도시", "도시개발", "택지", "정비사업", "재건축",
      "리모델링", "층간소음", "전세사기", "월세", "임대", "공공임대", "주택공급", "문화재", "박물관", "미술관", "도서관", "체육", "건강증진", "동호회", "취미",
      "여가", "캠핑", "등산", "낚시", "골프", "마켓", "축산물", "수산물", "농산물", "장바구니", "물가", "생필품", "생활용품", "가사", "육아휴직", "출퇴근",
      "통근", "통학", "안전교육", "재난", "재해", "특별재난지역", "수해", "피해", "복구", "이재민", "대피", "대피령", "실종", "수색", "구조대"
    ],
    ko1: [
      "사람", "시민들", "국민", "가정", "집", "동네", "마을", "거리"
    ],
    en3: [
      "school", "schools", "teacher", "teachers", "pupil", "pupils", "student", "students", "university",
      "universities", "college", "exam", "exams", "GCSE", "A-level", "A-levels", "classroom", "campus", "tuition",
      "housing", "rent", "tenant", "tenants", "homeless", "homelessness", "weather", "storm", "storms", "blizzard",
      "flood", "floods", "flooding", "tornado", "tornadoes", "heatwave", "snow", "rain", "wildfire", "wildfires",
      "hurricane", "typhoon", "travel", "tourism", "tourist", "tourists", "flight", "flights", "airport", "rail",
      "railway", "train", "trains", "bus", "buses", "traffic", "festival", "festivals", "Christmas", "concert",
      "theatre", "theater", "film", "films", "movie", "movies", "box office", "celebrity", "actor", "actress",
      "singer", "music", "album", "football", "soccer", "cricket", "rugby", "tennis", "golf", "Olympics",
      "World Cup", "Premier League", "NFL", "NBA", "MLB", "sport", "sports", "fans", "charity", "volunteer",
      "volunteers", "donation", "environment", "climate", "recycling", "emissions", "carbon", "plastic",
      "pollution", "animals", "pets", "pet", "dog", "dogs", "cat", "cats", "vet", "vets", "wildlife", "marriage",
      "divorce", "families", "family", "parents", "children", "kids", "child", "baby", "babies", "birth", "births",
      "population", "ageing", "aging", "community", "communities", "neighbourhood", "neighborhood",
      "council estate", "crime", "police?", "KTX", "KBO", "mudslide", "mudslides", "landslide", "landslides",
      "earthquake", "earthquakes", "eruption", "volcano", "tsunami", "drought"
    ],
    en2: [
      "society", "social", "culture", "cultural", "lifestyle", "living", "residents", "local", "council?", "road",
      "roads", "motorway", "accident", "accidents", "rescue", "firefighters", "fire", "ambulance?", "park",
      "parks", "museum", "library", "garden", "beach", "beaches", "food", "restaurant", "restaurants", "cafe",
      "fashion", "beauty", "travellers", "commuters", "holiday", "holidays", "festive", "party", "parties",
      "wedding", "dating", "relationship", "relationships", "parenting", "childcare", "nursery", "poverty",
      "inequality", "charities", "campaign", "campaigns", "community", "rural", "urban", "village", "town", "city",
      "suburb"
    ],
    en1: [
      "people", "public", "man", "woman", "men", "women"
    ],
  },
  policy: {
    ko3: [
      "국회", "법안", "탄핵", "헌법재판소", "헌재", "대법원", "대법", "판결", "검찰", "경찰", "구형", "벌금", "징역", "집행유예", "혐의", "기소", "재판",
      "법원", "공직선거법", "선거", "장관", "대통령", "국무회의", "국민의힘", "더불어민주당", "민주당", "여당", "야당", "당대표", "의원", "정부", "정책", "규제",
      "외교", "안보", "국방", "군사", "지방이전", "공공기관", "감사원", "특검", "소추", "표결", "본회의", "상임위", "개각", "인사청문", "공수처", "헌법",
      "소송", "무죄", "유죄", "항소", "상고", "법정", "구속", "체포", "송치", "불구속", "탄핵소추", "법조", "사법", "입법", "행정", "국정감사", "국정조사",
      "청문회", "예산안", "추경", "시행령", "개정안", "조례", "정당", "원내대표", "비상대책위", "최고위원", "지도부", "당원권", "징계", "윤석열", "이재명",
      "한동훈", "장동혁", "조희대", "김건희", "명태균", "트럼프", "시진핑", "바이든"
    ],
    ko2: [
      "대변인", "수석", "비서관", "청와대", "대통령실", "총리", "국무총리", "부총리", "처장", "청장", "위원장", "원장", "시장", "도지사", "교육감", "구청장",
      "군수", "관할", "수사", "고발", "소환", "압수수색", "영장", "법률", "법", "조항", "처벌", "과태료", "과징금", "행정처분", "허가", "승인", "인허가",
      "협약", "조약", "정상회담", "장관급", "차관", "실장", "본부장", "정치", "정국", "여론조사", "지지율", "공약", "당론", "필리버스터", "일몰법", "개혁",
      "감독", "감사", "권한", "책임", "조사", "진상조사", "국민권익위", "권익위", "인권", "사면", "복권", "특사"
    ],
    ko1: [
      "제도", "운영", "개선", "회의", "위원회", "토론", "공청회", "보고서"
    ],
    en3: [
      "prime minister", "PM", "parliament", "MP", "MPs", "election", "elections", "voters", "ballot",
      "legislation", "court", "courts", "judge", "judges", "ruling", "verdict", "trial", "sentenced", "jail",
      "prison", "police", "officers", "charged", "arrested", "prosecution", "prosecutors", "defendant", "guilty",
      "acquittal", "lawsuit", "sued", "sues", "appeal", "tribunal", "inquest", "council", "councillors",
      "councillor", "mayor", "Lords", "Commons", "Senate", "Congress", "president", "presidential", "White House",
      "Kremlin", "Downing Street", "Westminster", "Holyrood", "Stormont", "Senedd", "Reform UK", "Labour", "Tory",
      "Tories", "Conservatives", "Liberal Democrats", "SNP", "immigration", "asylum", "deportation", "deported",
      "visa", "visas", "defence", "defense", "military", "army", "navy", "RAF", "sanctions", "diplomacy",
      "diplomat", "policy", "policies", "regulation", "regulator", "regulators", "treaty", "referendum",
      "reshuffle", "cabinet", "protest", "protests", "protesters", "campaigners", "union", "unions", "strike",
      "strikes", "walkout", "denounces", "condemns", "peer", "baroness", "sir", "lord", "watchdog", "inquiry",
      "bill", "bills", "act", "amendment", "fine", "fined", "court case", "legal action", "high court",
      "supreme court", "crown court", "magistrates"
    ],
    en2: [
      "politics", "political", "politician", "politicians", "party", "parties", "leader", "leaders", "spokesman",
      "spokeswoman", "spokesperson", "official", "officials", "department", "ministry", "authority", "authorities",
      "agency", "agencies", "administration", "chancellor", "home secretary", "foreign secretary", "public sector",
      "council tax", "local council", "housing policy", "planning", "planning permission", "license", "licence",
      "ban", "banned", "banning", "rule", "rules", "law", "laws", "rights", "immigration rules", "border",
      "border force", "judicial", "legal", "justice", "lawyers", "solicitor", "barrister", "compensation", "claim",
      "claims", "clause", "statute", "petition", "referendum", "quango", "watchdog?", "inquiry?", "public inquiry",
      "review", "reform", "consultation", "taxpayers?", "government", "governments", "minister", "ministers"
    ],
    en1: [
      "state", "national", "federal", "public", "citizens", "residents?"
    ],
  },
  world: {
    ko3: [
      "국제", "글로벌", "전쟁", "휴전", "정상회담", "우크라이나", "러시아", "이스라엘", "이란", "가자지구", "가자", "하마스", "헤즈볼라", "나토", "유엔", "북한",
      "대만", "미·중", "미중", "관세전쟁", "무역전쟁", "외신", "난민", "시리아", "레바논", "베이루트", "키이우", "모스크바", "유럽연합", "백악관", "크렘린",
      "중동", "아프리카", "동남아", "남미", "중남미", "미국 의회", "미 의회", "중국 공산당", "시진핑", "푸틴", "네타냐후", "트럼프 행정부", "미 국무부", "국무부",
      "외교부", "주한미군", "한미동맹", "한미일", "한중", "한일", "한미", "정상회의", "브릭스", "유엔안보리", "안보리", "제재", "수출통제", "반도체 수출통제",
      "무역휴전", "미·중 갈등", "미중 갈등", "대만해협", "남중국해", "홍콩", "티베트", "신장"
    ],
    ko2: [
      "미국", "중국", "일본", "유럽", "러시아산", "우크라이나산", "해외", "세계", "국외", "주일", "주미", "주중", "미군", "중국군", "러시아군", "이란군",
      "이스라엘군", "대만군", "외국", "외국인", "국제사회", "국제기구", "원조", "구호", "난민촌", "이민", "국경", "영토", "분쟁", "충돌", "공습", "미사일",
      "발사", "핵", "핵무기", "비핵화", "6자회담", "재외국민", "외교관", "대사", "영사", "영사관", "대사관", "총영사", "국빈방문", "국빈", "정상", "정상회담",
      "정계", "원수", "총통", "총리", "대통령?"
    ],
    ko1: [
      "나라", "국가", "지구촌", "국제적", "세계적"
    ],
    en3: [
      "Ukraine", "Ukrainian", "Russia", "Russian", "Israel", "Israeli", "Iran", "Iranian", "Gaza", "Hamas",
      "Hezbollah", "North Korea", "Kim Jong", "NATO", "United Nations", "summit", "ceasefire", "ceasefire deal",
      "invasion", "missile", "missiles", "airstrike", "airstrikes", "refugees", "asylum seekers", "migrants",
      "Mediterranean", "UN", "Zelensky", "Zelenskiy", "Putin", "Netanyahu", "Xi Jinping", "Modi", "Gaza Strip",
      "New York?", "APEC"
    ],
    en2: [
      "China", "Chinese", "US", "U.S.", "America", "American", "Americans", "Britain", "Britain’s", "UK",
      "British", "Japan", "Japanese", "India", "Indian", "Europe", "European", "EU", "Germany", "German", "France",
      "French", "Italy", "Italian", "Spain", "Spanish", "Canada", "Canadian", "Australia", "Australian", "Brazil",
      "Brazilian", "Mexico", "Mexican", "Africa", "African", "Asia", "Asian", "Middle East", "global",
      "international", "foreign", "world", "worldwide", "abroad", "overseas", "Trump", "Biden", "Xi", "treaty",
      "sanctions", "allies", "ally", "bilateral", "multilateral", "embassy", "consulate", "ambassador", "refugee",
      "migrant", "migration", "border", "invasion", "war", "wars", "wartime", "peace", "peace talks", "truce",
      "troops", "armed", "weapons", "weapon", "nuclear", "nukes", "drone strike", "drone strikes", "attack",
      "attacks", "bombing", "explosion", "hostages", "hostage", "humanitarian", "aid", "aid convoy", "coup",
      "junta", "separatists", "rebel", "rebels", "militants", "extremists", "Turkey", "Türkiye", "Saudi", "UAE",
      "Qatar", "Egypt", "Nigeria", "Kenya", "Congo", "Sudan", "Ethiopia", "Somalia", "Peru", "Chile", "Colombia",
      "Cuba", "Haiti", "Venezuela", "Maduro", "Myanmar", "Thailand", "Philippines", "Indonesia", "Pakistan",
      "Bangladesh", "Afghanistan", "Taliban", "Kabul", "Baghdad", "Tehran", "Jerusalem", "Tel Aviv", "West Bank",
      "Red Sea", "Black Sea", "Baltic", "Arctic", "Niger", "Mali", "Burundi", "Rwanda", "Zimbabwe", "South Africa",
      "Rio", "Buenos Aires", "Mexico City", "Ottawa", "Canberra", "Seoul", "Pyongyang", "Tokyo", "New Delhi",
      "Brussels", "Berlin", "Paris", "Rome", "Madrid", "London", "Washington", "Chicago", "California?", "Texas",
      "Moscow", "Kyiv", "Beijing", "Beirut", "Syria", "Lebanon", "Taiwan", "Kremlin", "White House", "G20", "G7",
      "BRICS", "UNICEF"
    ],
    en1: [
      "nation", "nations", "country", "countries", "state", "states?"
    ],
  },
};

/* Compile signals once: Korean terms sorted longest-first; Latin terms as word-boundary regexes. */
const CAT_COMPILED = (() => {
  const out = {};
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const cat of Object.keys(CAT_TIERS)) {
    const list = [];
    const tiers = CAT_TIERS[cat];
    for (const [key, w] of [['ko3', 3], ['ko2', 2], ['ko1', 1]]) {
      for (const term of (tiers[key] || [])) list.push({ v: term.toLowerCase(), w, latin: false });
    }
    for (const [key, w] of [['en3', 3], ['en2', 2], ['en1', 1]]) {
      const terms = (tiers[key] || []).filter(t => !t.endsWith('?'));
      if (!terms.length) continue;
      const body = terms.map(t => esc(t.toLowerCase()).replace(/ /g, '\\s+')).sort((a, b) => b.length - a.length).join('|');
      list.push({ re: new RegExp('(?:^|[^a-z0-9])(?:' + body + ')(?:s|es|ed|d|ing)?(?![a-z0-9])', 'gi'), w, latin: true });
    }
    /* attach weights to latin entries */
    out[cat] = list;
  }
  return out;
})();

function scoreField(text, signals) {
  let t = String(text || '');
  let score = 0;
  const ko = signals.filter(s => !s.latin).sort((a, b) => b.v.length - a.v.length);
  for (const s of ko) {
    if (t.indexOf(s.v) >= 0) {
      score += s.w;
      t = t.split(s.v).join(' '.repeat(s.v.length));
    }
  }
  for (const s of signals.filter(x => x.latin)) {
    s.re.lastIndex = 0;
    if (s.re.test(t)) { score += s.w; s.re.lastIndex = 0; t = t.replace(s.re, m => m[0] + ' '.repeat(Math.max(0, m.length - 1))); }
  }
  return score;
}

const CAT_EXTRA_LATIN = {
  tech: 'Tech', health: 'Health', economy: 'Economy', policy: 'Policy', life: 'Life', world: 'World'
};

/* Weighted category score for a title + snippet pair. */
export function categoryScores(title, snippet, lang, hint) {
  const tl = String(title || '').toLowerCase();
  const sl = String(snippet || '').toLowerCase();
  const out = {};
  for (const cat of Object.keys(CAT_COMPILED)) {
    let s = scoreField(tl, CAT_COMPILED[cat]) + 0.55 * scoreField(sl, CAT_COMPILED[cat]);
    out[cat] = Math.round(s * 100) / 100;
  }
  return out;
}

/* Category for a title+snippet pair. `hint` is the feed's own section (optional).
 * Ambiguous or low-evidence items fall back to general (or to a specific feed section). */
export function classifyCategory(text, lang, hint) {
  const raw = String(text || '');
  /* callers pass a combined string; split at the first sentence break to approximate title/snippet */
  const m = raw.indexOf('. ');
  const title = m > 0 ? raw.slice(0, m) : raw;
  const snippet = m > 0 ? raw.slice(m + 2) : '';
  return classifyFromScores(categoryScores(title, snippet, lang, hint), hint);
}

function classifyFromScores(sc, hint) {
  const ranked = Object.keys(sc).map(cat => ({ cat, s: sc[cat] })).sort((a, b) => (b.s - a.s) || (CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat)));
  const top = ranked[0], second = ranked[1] || { cat: 'general', s: 0 };
  if (top.s < 2.6) {
    if (hint && hint !== 'general' && CAT_ORDER.indexOf(hint) >= 0 && (top.cat === hint || top.s < 1.0)) return hint;
    return 'general';
  }
  /* near-tie: prefer the feed section when it is one of the two, otherwise a safe general */
  if (top.s - second.s < 0.75 && second.s >= 2.6) {
    if (hint && (hint === top.cat || hint === second.cat)) return hint;
    if (second.s >= top.s - 0.75 && top.s < 4.5) return 'general';
  }
  return top.cat;
}

/* Classify a collected item using title, snippet and the feed's own section as a soft hint. */
export function classifyItem(item) {
  if (!item) return 'general';
  const hint = item.section || null;
  return classifyFromScores(categoryScores(item.title, item.snippet, item.lang, hint), hint);
}

/* Low-value feed entries that never make a good briefing card (tables, photo captions, people/appointment notices). */
const LOW_VALUE_RE = /^\s*(?:\[|【|<)?\s*(?:표|포토|사진|인사|알림|게시판|부고|동정|모집|사설|칼럼|만평|카툰|그래픽|인포그래픽|영상물|동영상|gallery|photos?|pictures?|video|watch|live|in pictures|in charts|[^\]]{0,8}(?:창|칼럼|기고|사설|논단|시론|포커스|스페셜|리포트|분석))\s*(?:\]|】|>|\)|\s|$)/i;
const LOW_VALUE_TAIL_RE = /\]\s*$|(?:외\s*\d+건)?\s*$/;
export function isLowValueItem(title, snippet) {
  const t = String(title || '').trim();
  const s = String(snippet || '').trim();
  if (!t) return true;
  if (LOW_VALUE_RE.test(t)) return true;
  if (/^\[.*\]\s*$/.test(t)) return true;
  if (/^(?:Tech Life|Tech Now|Global Story|Business Daily|The Briefing Room|Newsday|Newshour)$/i.test(t)) return true;
  if (!s && t.length < 22) return true; /* caption-only entry */
  if (/^(?:\[?표\]?|외국환율고시표|오늘의 날씨|날씨\]?)$/.test(t)) return true;
  return false;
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
  for (const it of items) it.category = classifyItem(it);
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
  for (const it of items) it.category = classifyItem(it);
  for (const it of items) it.relevance = relevance(keyword, it.title + ' ' + it.snippet + ' ' + it.publisher);
  items.sort((a, b) => (b.relevance - a.relevance) || (b.credibility - a.credibility) || (b.publishedTs - a.publishedTs));
  return { items, reports };
}

export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

