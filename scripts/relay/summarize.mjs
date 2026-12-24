// CarouselStudio relay — copyright-safe rework (Phase 3)
// Turns public RSS metadata (title + short snippet) into: 3-line fact summary + reworked slide outline.
// Rules enforced here:
//  • Only the RSS title and short snippet are given to the model. Article bodies are never fetched.
//  • Output must be new sentences: checkOriginality blocks 12+ char runs (KO) / 8+ word runs (EN),
//    near-identical titles and overly close n-gram overlap.
//  • When no API key is configured (or the call fails), a deterministic rule-based rework is used.
//  • API keys are read from environment by the caller and are never printed, stored or echoed.

import { tokens, expandQuery, classifyCategory, koStem, STOPWORDS } from './collect.mjs';

export const PROMPT_VERSION = 'cs-relay-1.1';

export const DEFAULT_MODELS = {
  gemini: 'gemini-2.5-flash',
  groq: 'llama-3.1-8b-instant',
  openrouter: 'google/gemma-4-31b-it:free'
};

const KEY_PATTERNS = [
  /gsk_[A-Za-z0-9_-]{16,}/g,
  /AIza[0-9A-Za-z_-]{20,}/g,
  /sk-or-v1-[0-9a-fA-F]{16,}/g,
  /github_pat_[A-Za-z0-9_]{20,}/g,
  /Bearer\s+[A-Za-z0-9._-]{16,}/g
];
export function redactKeys(text, keys) {
  let s = String(text == null ? '' : text);
  for (const re of KEY_PATTERNS) s = s.replace(re, '[key]');
  for (const k of (keys || [])) {
    if (k && typeof k === 'string' && k.length >= 8) s = s.split(k).join('[key]');
  }
  return s;
}

/* ───────────── originality guard (same rules as the app's js/ai.js) ───────────── */
export function normText(s) { return String(s || '').toLowerCase().replace(/[^0-9a-z\uac00-\ud7a3]/g, ''); }
export function wordList(s) { return String(s || '').toLowerCase().match(/[a-z0-9]+/g) || []; }

export function hasCharRun(gen, src, len) {
  if (!gen || !src || gen.length < len || src.length < len) return false;
  for (let i = 0; i <= gen.length - len; i++) if (src.indexOf(gen.slice(i, i + len)) >= 0) return gen.slice(i, i + len);
  return false;
}
export function hasWordRun(genWords, srcWords, len) {
  if (genWords.length < len || srcWords.length < len) return false;
  const set = new Set();
  for (let i = 0; i <= srcWords.length - len; i++) set.add(srcWords.slice(i, i + len).join(' '));
  for (let j = 0; j <= genWords.length - len; j++) {
    const key = genWords.slice(j, j + len).join(' ');
    if (set.has(key)) return key;
  }
  return false;
}
export function shingles(s, n) {
  const set = new Set();
  if (!s) return set;
  if (s.length <= n) { set.add(s); return set; }
  for (let i = 0; i <= s.length - n; i++) set.add(s.slice(i, i + n));
  return set;
}
export function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}
export function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = [], cur = [];
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let k = 1; k <= n; k++) {
      cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1));
    }
    const tmp = prev; prev = cur; cur = tmp;
  }
  return prev[n];
}

/* texts: array of generated strings (slide headlines/bodies/bullets, excluding citation slide). */
export function checkOriginality(title, texts, sources) {
  const flags = [];
  const src = (sources || []).map(f => ({
    title: String(f.title || ''),
    text: String(f.title || '') + ' ' + String(f.snippet || f.description || '')
  }));
  const srcNorms = src.map(s => ({ title: normText(s.title), titleWords: wordList(s.title), text: normText(s.text), textWords: wordList(s.text) }));
  let verbatim = null;
  for (let t = 0; t < (texts || []).length && !verbatim; t++) {
    const txt = String(texts[t] || '');
    const g = normText(txt), gw = wordList(txt);
    for (const s of srcNorms) {
      const run = hasCharRun(g, s.text, 12);
      if (run) { verbatim = { type: 'VERBATIM', where: 'text ' + (t + 1), match: run }; break; }
      const wrun = hasWordRun(gw, s.textWords, 8);
      if (wrun) { verbatim = { type: 'VERBATIM', where: 'text ' + (t + 1), match: wrun }; break; }
    }
  }
  if (verbatim) flags.push(verbatim);

  const pt = normText(title);
  if (pt.length >= 6) {
    for (const s of srcNorms) {
      if (!s.title || s.title.length < 6) continue;
      const d = levenshtein(pt, s.title) / Math.max(pt.length, s.title.length);
      if (d <= 0.15) { flags.push({ type: 'TITLE_COPY', detail: 'title similarity ' + d.toFixed(2) }); break; }
    }
  }
  const genAll = (texts || []).map(x => normText(x)).join('');
  const srcAll = srcNorms.map(s => s.text).join('');
  const gj = jaccard(shingles(genAll, 5), shingles(srcAll, 5));
  if (gj >= 0.35) flags.push({ type: 'TOO_CLOSE', detail: '5-gram Jaccard ' + gj.toFixed(2) });
  return { checked: true, verdict: flags.length ? 'warn' : 'pass', flags, jaccard: Math.round(gj * 100) / 100 };
}

/* ───────────── fact extraction (numbers · dates · names · keywords) ───────────── */
const NUM_RE = /(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s?(?:천|백|만|억|조)\s?\d*)*\s?(?:%|％|퍼센트|원|달러|유로|엔|위안|명|개|건|곳|개국|배|포인트|bp|톤|MW|GW|km|㎞|회|차례|兆|億|万|억|조|천|만)/g;
const KO_DATE_RE = /\d{1,2}월\s?\d{1,2}일|\d{4}년(?:\s?\d{1,2}월)?|\d{1,2}분기|상반기|하반기|올해|내년|지난달|이번 달|다음 달/g;
const EN_DATE_RE = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\b|\bQ[1-4]\b|\b(?:this|next|last)\s+(?:year|month|week)\b/gi;
const QUOTE_RE = /[“"「『']([^”"」』']{2,24})[”"」』']/g;
const KO_ORG_RE = /(?:[가-힣A-Za-z]{2,10})(?:정부|부|청|위원회|은행|공사|공단|협회|그룹|법원|검찰|경찰|대학|병원|연구원|재단|조합|기업)/g;
const EN_ORG_RE = /\b[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+){0,2}\b/g;

const GENERIC_KO = new Set(['기자', '뉴스', '속보', '종합', '단독', '사진', '영상', '오늘', '내일', '어제', '관련', '대한', '위해', '통해', '따라', '지난', '이번', '올해', '내년', '가운데', '밝혔다', '말했다', '전했다', '나타났다', '있었다', '한다', '했다', '이다', '된다', '않다', '보다', '모든', '에서', '으로', '에게', '까지', '부터', '거듭', '다시']);
const GENERIC_EN = new Set(['The', 'This', 'That', 'After', 'Before', 'From', 'With', 'What', 'Why', 'How', 'New', 'Says', 'Said', 'News', 'Live', 'Update', 'Updates', 'Report', 'Reports', 'Today', 'Will', 'Could', 'Would', 'Should', 'Its', 'It', 'As', 'At', 'In', 'On', 'For', 'And', 'But', 'By', 'Of', 'To', 'A', 'An', 'Is', 'Are', 'Was', 'Were']);
const EN_SKIP_KW = new Set(['kill', 'kills', 'killed', 'agree', 'agrees', 'agreed', 'extend', 'extends', 'offer', 'offers', 'take', 'takes', 'taking', 'give', 'gives', 'given', 'struggle', 'eat', 'having', 'did', 'make', 'makes', 'say', 'says', 'said', 'vow', 'vows', 'return', 'returns', 'reopen', 'comes', 'come', 'amid', 'back', 'set', 'get', 'gets', 'see', 'sees', 'know', 'across', 'behind', 'about', 'over', 'under', 'into', 'here', 'there', 'their']);
const KO_SKIP_KW = /(?:하는|되는|찾는|누른|줄었다|늘었다|했다|한다|입니다|이다|모든|위한|통한|따른)$/;

function uniq(arr) { return Array.from(new Set(arr)); }

function withGwa(word) {
  const w = String(word || '');
  if (!w) return w + '와';
  const c = w.charCodeAt(w.length - 1);
  if (c >= 0xAC00 && c <= 0xD7A3) return w + (((c - 0xAC00) % 28) === 0 ? '와' : '과');
  return w;
}
function aboutKo(word) {
  const w = String(word || '');
  return /[\uac00-\ud7a3]$/.test(w) ? withGwa(w) + ' 관련해 ' : w + ' 관련 ';
}

export function extractFacts(title, snippet) {
  const text = String(title || '') + '. ' + String(snippet || '');
  const nums = uniq((text.match(NUM_RE) || []).map(s => s.replace(/\s+/g, ' ').trim())).slice(0, 6);
  const dates = uniq((text.match(KO_DATE_RE) || []).concat(text.match(EN_DATE_RE) || []).map(s => s.replace(/\s+/g, ' ').trim())).slice(0, 5);
  /* Only short quoted terms from the snippet are reused (never a phrase from the title or a 12+ char run). */
  const quoted = [];
  let m;
  QUOTE_RE.lastIndex = 0;
  while ((m = QUOTE_RE.exec(String(snippet || ''))) && quoted.length < 3) {
    const q = m[1].trim();
    const qn = normText(q);
    if (qn.length >= 2 && qn.length <= 8 && normText(text).indexOf(qn) >= 0) quoted.push(q);
  }
  const orgs = uniq(((text.match(KO_ORG_RE) || []).concat(text.match(EN_ORG_RE) || []))
    .map(s => s.replace(/\s+/g, ' ').trim())
    .filter(s => {
      if (s.length < 3 || s.length > 20) return false;
      if (GENERIC_EN.has(s)) return false;
      if (normText(s).length > 10) return false;
      if (/^[A-Za-z]/.test(s)) {
        const i = text.indexOf(s);
        const before = text.slice(0, i).trimEnd();
        if (s.indexOf(' ') < 0 && (i === 0 || before.endsWith('.'))) return false; // skip sentence-initial capitals
      }
      return true;
    })).slice(0, 5);
  const kws = keywordsOf(title, snippet);
  return { nums, dates, quoted, orgs, keywords: kws };
}

export function keywordsOf(title, snippet) {
  const t = String(title || '');
  const s = String(snippet || '').toLowerCase();
  const seen = new Set();
  const cands = [];
  const parts = t.split(/[^0-9A-Za-z\uac00-\ud7a3]+/).filter(Boolean);
  parts.forEach((w0, i) => {
    let w = w0;
    if (/^\d/.test(w)) return; // figures are handled separately by extractFacts
    if (/[\uac00-\ud7a3]/.test(w)) {
      if (GENERIC_KO.has(w)) return;
      w = koStem(w);
      if (w.length < 2 || GENERIC_KO.has(w) || KO_SKIP_KW.test(w)) return;
    } else {
      if (w.length < 2 || GENERIC_EN.has(w) || STOPWORDS.has(w.toLowerCase()) || EN_SKIP_KW.has(w.toLowerCase())) return;
      if (w.length > 20) w = w.slice(0, 20);
    }
    const key = w.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    let score = 1;
    if (s.indexOf(key) >= 0) score += 3;
    if (/^[A-Z]/.test(w0) && i > 0) score += 1.5;
    if (w.length >= 3 && w.length <= 12) score += 1;
    score -= i * 0.08;
    cands.push({ w, score });
  });
  cands.sort((a, b) => b.score - a.score);
  const out = cands.slice(0, 6).map(x => x.w);
  if (!out.length) out.push('뉴스');
  return out;
}

export const CAT_LABEL = {
  ko: { economy: '경제', policy: '정책', tech: 'AI·테크', life: '생활', health: '건강', world: '글로벌', general: '뉴스' },
  en: { economy: 'Economy', policy: 'Policy', tech: 'AI & Tech', life: 'Life', health: 'Health', world: 'World', general: 'News' }
};

export function disclosureText(lang) {
  return lang === 'en'
    ? 'AI rework notice: rewritten in new words from public RSS titles and short summaries. No article text was copied. Verify facts in the original source before posting.'
    : 'AI 재구성 안내: 공개 RSS의 제목과 짧은 요약만 참고해 핵심 사실을 새로운 문장으로 다시 썼습니다. 원문을 복제하지 않았어요. 게시 전 원문에서 사실을 확인하세요.';
}

/* ───────────── deterministic rule-based rework (no key / fallback) ───────────── */
function cap1(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
function clip(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function hasBatchim(w) { const c = String(w || '').charCodeAt(String(w || '').length - 1); return c >= 0xAC00 && c <= 0xD7A3 && ((c - 0xAC00) % 28) !== 0; }
/* Korean particle helper: a = after a consonant (받침), b = after a vowel */
function josa(word, a, b) {
  const w = String(word || '');
  if (!w) return w;
  const c = w.charCodeAt(w.length - 1);
  if (c >= 0xAC00 && c <= 0xD7A3) return w + (hasBatchim(w) ? a : b);
  return w + b;
}
/* longest run of identical normalized characters shared by two texts */
export function longestCommonRun(a, b) {
  const x = String(a || ''), y = String(b || '');
  let best = 0;
  const dp = new Array(y.length + 1).fill(0);
  for (let i = 1; i <= x.length; i++) {
    let prev = 0;
    for (let j = 1; j <= y.length; j++) {
      const tmp = dp[j];
      dp[j] = x.charAt(i - 1) === y.charAt(j - 1) ? prev + 1 : 0;
      if (dp[j] > best) best = dp[j];
      prev = tmp;
    }
  }
  return best;
}

/* ── headline building blocks ── */
const KO_HANJA = { '與': '여당', '野': '야당', '日': '일본', '美': '미국', '中': '중국', '英': '영국', '佛': '프랑스', '獨': '독일', '露': '러시아', '北': '북한' };
const KO_HEAD_GENERIC = new Set(['추진', '발표', '검토', '진행', '확인', '논의', '결정', '합의', '개최', '실시', '마련', '시행', '도입', '확대', '강화', '축소', '개선', '상승', '하락', '증가', '감소', '돌파', '기록', '달성', '선정', '지정', '공개', '인정', '승인', '반대', '지지', '우려', '기대', '전망', '예상', '분석', '주장', '요구', '촉구', '비판', '반발', '논란', '갈등', '대응', '방안', '대책', '계획', '관련', '소식', '속보', '종합', '단독', '영상', '사진', '포토', '표', '기자', '특파원', '뉴스', '오늘', '어제', '내일', '올해', '내년', '작년', '지난', '이번', '최근', '이날', '당시', '현재', '앞서', '이후', '이전', '대한', '위한', '통한', '따른', '통해', '위해', '따라', '대해', '향해', '가운데', '때문', '바탕', '대비', '비해', '이상', '이하', '초과', '미만', '가량', '등', '및', '또', '또는', '그리고', '하지만', '그러나', '한편', '다만', '결국', '이미', '아직', '다시', '함께', '모두', '가장', '매우', '너무', '더욱', '점점', '거듭', '다소', '잠시', '곧', '막', '못', '안', '잘', '더', '덜', '수', '것', '바', '중', '내', '후', '전', '적', '간', '쪽', '번', '차', '호', '씨', '님', '등등', '외', '대학생들', '시민들', '국민들', '사람들', '학생들', '직원들', '근로자들', '주민들', '소비자들', '네티즌', '누리꾼', '이용자들', '관계자', '당국', '정부측', '측', '양측', '우리', '이들', '그들', '해당', '각각', '하나', '목표', '수요부족', '투쟁', '경우', '당일', '전날', '이튿날', '차기', '향후', '추후', '일대', '일원', '무슨', '어떤', '어디', '누구', '무엇', '언제', '왜', '어떻게', '있는', '없는', '있어', '없어', '한다', '했다', '된다', '됐다', '이다', '아니다', '여당', '야당', '위함', '때문에', '데', '듯', '듯이', '만큼', '처럼', '보다', '까지', '부터', '에서', '에게', '으로', '하고', '하며', '하면', '해서', '해도', '해야', '지만', '면서', '아서', '어서', '려고', '도록', '거나', '는데', '던지', '밀린', '오른', '내린', '늘어난', '줄어든', '커진', '작아진', '바뀐', '만든', '나선', '빠진', '넘친', '채운', '이룬', '세운', '지은', '담긴', '비롯된', '관련된', '이어진', '돌파한', '기록한', '발표한', '예정된', '알려진', '드러난', '확인된', '밝혀진', '지적된', '우려되는', '기대되는', '예상되는', '이뤄진', '치러진', '열린', '열리는', '예정인', '필요한', '중요한', '새로운', '다양한', '커다란', '높은', '낮은', '많은', '적은', '큰', '작은', '좋은', '나쁜', '어려운', '쉬운', '빠른', '느린', '강한', '약한', '심한', '높아진', '낮아진', '최저', '최고', '최대', '최소', '역대', '사실상', '현실적', '전체', '일부', '대부분', '각각의', '첫', '첫번째', '세번째', '네번째']);
const KO_HEAD_PLACES = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주', '미국', '중국', '일본', '러시아', '우크라이나', '유럽', '독일', '프랑스', '영국', '인도', '대만', '베트남', '태국', '필리핀', '인도네시아', '호주', '캐나다', '멕시코', '브라질', '터키', '이란', '이스라엘', '사우디', '이집트', '케냐', '페루', '아르헨티나', '북한', '세계', '해외', '국내', '아시아', '아프리카', '중동', '남미', '북미', '수도권', '지방', '전국', '한국', '우리나라', '국회', '정부', '청와대', '여의도']);
const KO_HEAD_VERB_END = /(?:한다|했다|된다|됐다|이다|아니다|합니다|했습니다|입니다|였습니다|이었다|였던|한다는|했다는|하는|되는|하며|하면|해서|해도|해야|지만|면서|아서|어서|려고|도록|거나|는데|던지|기로|했고|하고|했으며|했지만|하여|되어|였고|이고|이며|인데|한데|는데도|하던|되던|이던|했던|았던|었던|였던|겠던|다던|었고|았다|었다|한다면|하면은|준다|본다|온다|간다|난다|안다|생긴다|보인다|드러났다|나타났다|밝혔다|전했다|말했다)$/;
const KO_HEAD_ROLE = /(?:대통령|시장|군수|구청장|도지사|교육감|장관|총리|의원|회장|부회장|대표|사장|총장|위원장|원장|감독|코치|교수|변호사|판사|기자|특파원|작가|배우|가수|총재|본부장|실장|대변인|수석|대사|총영사|총통|주석|수상|CEO|대표이사|최고경영자|전무|상무|이사)$/;

function preprocessKoTitle(title) {
  let s = String(title || '');
  s = s.replace(/(^|[\s("'“‘\[])([與野日美中英佛獨露北])·([與野日美中英佛獨露北])(?=[\s)\]"'”’.,…]|$)/g, (m, p, a, b) => p + (KO_HANJA[a] || a) + ' ' + (KO_HANJA[b] || b) + ' ');
  s = s.replace(/(^|[\s("'“‘\[])([與野日美中英佛獨露北])(?=[가-힣A-Za-z])/g, (m, p, h) => p + (KO_HANJA[h] || h) + ' ');
  return s;
}

function headBase(tok) {
  let x = String(tok || '').replace(/^["'“”‘’(\[]+|[)"'“”‘’\],.:;!?]+$/g, '');
  x = x.replace(/\(\d+\)$/, '');
  if (!x) return '';
  if (/[가-힣]/.test(x)) {
    const z = x.replace(/(?:에서는|에서도|으로부터|에게서|에게는|이라고는|이라며|이라고|한다는|했다는|입니다|이었어요|했습니다|합니다|한다|했다|이다|이며|이고|이란|이라도|라고|하고|하며|하면|해서|해도|해야|에서|에게|으로|까지|부터|보다|처럼|라도|만큼|대로|조차|마저|밖에|에는|에도|에선|이에는|으로는|으로도|로는|로서|로써|에게도|까지는|부터는|들이|들은|들을|들도|들과|들에|에서|으로|서|은|는|이|가|을|를|의|에|로|와|과|도|만|께|엔)$/, '');
    if (z.length >= 2 && z !== x) return z;
    return x;
  }
  return x;
}

function koHeadTokens(title) {
  const t = preprocessKoTitle(title)
    .replace(/^(\s*\[[^\]]{1,15}\]\s*)+/, '')
    .replace(/\((?:종합|속보|\d보|상보|긴급|확인|영문)\)\s*$/g, '')
    .trim();
  const raw = t.split(/\s+/).filter(Boolean);
  const out = [];
  raw.forEach((w0, i) => {
    const cleaned = w0.replace(/^["'“”‘’(\[·]+|["'“”‘’)\],.:;!?]+$/g, '');
    if (!cleaned) return;
    const parts = cleaned.split(/[·…]+/).filter(Boolean);
    parts.forEach((part, k) => {
      const base = headBase(part);
      if (!base) return;
      out.push({
        raw: part, base, i: i * 10 + k,
        latin: /^[A-Za-z][A-Za-z0-9.+-]*$/.test(base),
        num: /\d/.test(base),
        hangul: /[가-힣]/.test(base)
      });
    });
  });
  return out;
}

function koHeadlineCandidates(item, catLabel) {
  const srcNorm = normText(String(item.title || '') + ' ' + String(item.snippet || ''));
  const snippetLower = String(item.snippet || '').toLowerCase();
  const snippetFlat = snippetLower.replace(/\s+/g, '');
  const toks = koHeadTokens(item.title);
  const cands = [];
  for (let k = 0; k < toks.length; k++) {
    const tk = toks[k];
    const b = tk.base;
    if (b.length < 2 || b.length > 12) continue;
    if (KO_HEAD_GENERIC.has(b)) continue;
    if (KO_HEAD_PLACES.has(b)) continue;
    if (!tk.latin && !tk.num && KO_HEAD_VERB_END.test(b)) continue;
    if (/^[A-Za-z]$/.test(b)) continue;
    const nxt = toks[k + 1] ? toks[k + 1].base : '';
    if (nxt && KO_HEAD_ROLE.test(nxt) && b.length <= 4 && !KO_HEAD_ROLE.test(b)) continue; /* person name before a title */
    const low = b.toLowerCase();
    const lowFlat = low.replace(/\s+/g, '');
    const snipHit = snippetLower.includes(low) || (lowFlat.length >= 2 && snippetFlat.includes(lowFlat)) || (b.length >= 4 && !tk.num && (snippetLower.includes(low.slice(0, 3)) || snippetFlat.includes(lowFlat.slice(0, 2))));
    let s = 0;
    if (tk.num) { s += snipHit ? 2.0 : 1.0; }
    else {
      if (snipHit) s += 3.0;
      if (tk.latin) s += (b.length <= 6 ? 1.1 : 0.4);
      else if (b.length <= 3) s += 1.0; else if (b.length <= 5) s += 1.5; else if (b.length <= 8) s += 1.0;
      if (/[A-Z]{2,}/.test(b)) s += 1.0;
    }
    if (k === 0) s += 0.2;
    cands.push({ ...tk, s });
  }
  if (!cands.length) return null;
  cands.sort((a, b) => (b.s - a.s) || (a.i - b.i));
  const picked = [];
  for (const c of cands) {
    if (picked.length >= 4) break;
    if (picked.length >= 3 && c.s < 0.95) break;
    if (picked.some(p => p.base === c.base || p.base.includes(c.base) || c.base.includes(p.base))) continue;
    picked.push(c);
  }
  if (picked.length < 2) {
    for (const c of cands) {
      if (picked.length >= 3) break;
      if (picked.indexOf(c) >= 0) continue;
      if (picked.some(p => p.base === c.base || p.base.includes(c.base) || c.base.includes(p.base))) continue;
      picked.push(c);
    }
  }
  let sel = picked.slice().sort((a, b) => a.i - b.i);
  /* drop the weakest token while the phrase shares a 12+ char run with the source */
  const phraseOf = arr => arr.map(x => x.base).join(' ');
  while (sel.length > 1) {
    const p = phraseOf(sel);
    const run = longestCommonRun(normText(p), srcNorm);
    if (run < 12) break;
    /* drop the lowest-scoring token; among equally low tokens, drop the one that shortens the shared run the most */
    let minS = Infinity;
    for (const x of sel) if (x.s < minS) minS = x.s;
    let best = -1, bestRun = run;
    for (let i = 0; i < sel.length; i++) {
      if (sel[i].s > minS + 1e-9) continue;
      const rest = sel.slice(0, i).concat(sel.slice(i + 1));
      const r2 = longestCommonRun(normText(phraseOf(rest)), srcNorm);
      if (best < 0 || r2 < bestRun) { bestRun = r2; best = i; }
    }
    sel.splice(best, 1);
  }
  const phrase = phraseOf(sel);
  const withTag = t => '[' + catLabel + '] ' + t;
  const top2 = sel.slice().sort((a, b) => b.s - a.s).slice(0, 2).sort((a, b) => a.i - b.i).map(x => x.base).join(' ');
  const out = [withTag(phrase)];
  if (top2 && top2 !== phrase) out.push(withTag(top2));
  if (sel.length >= 2) { const p2 = sel.slice(0, 2).map(x => x.base).join(' '); if (p2 !== phrase) out.push(withTag(p2)); }
  return { title: out[0], alts: Array.from(new Set(out)).filter(Boolean), topic: phrase, tokens: sel.map(x => x.base) };
}

/* ── English headline: light compression + thesaurus rewrite ── */
const EN_HEAD_SYN = {
  agree: 'seal', agrees: 'seals', agreed: 'sealed',
  extend: 'prolong', extends: 'prolongs', extended: 'prolonged',
  restriction: 'curb', restrictions: 'curbs', restrict: 'curb', restricts: 'curbs', restricted: 'curbed',
  criticise: 'slam', criticises: 'slams', criticised: 'slammed', criticize: 'slam', criticizes: 'slams', criticized: 'slammed',
  kill: 'leave', kills: 'leaves', killed: 'left',
  say: 'signal', says: 'signals', said: 'noted',
  found: 'uncovered', find: 'uncover', finds: 'uncovers',
  declare: 'pronounce', declares: 'pronounces', declared: 'pronounced',
  investigate: 'probe', investigates: 'probes', investigated: 'probed',
  warn: 'caution', warns: 'cautions', warned: 'cautioned',
  plan: 'eye', plans: 'eyes', planned: 'eyed',
  ban: 'bar', bans: 'bars', banned: 'barred',
  sue: 'take to court', sues: 'takes to court', sued: 'took to court',
  approve: 'clear', approves: 'clears', approved: 'cleared',
  reject: 'rebuff', rejects: 'rebuffs', rejected: 'rebuffed',
  launch: 'unveil', launches: 'unveils', launched: 'unveiled',
  rise: 'climb', rises: 'climbs', rose: 'climbed',
  fall: 'slip', falls: 'slips', fell: 'slipped',
  cut: 'trim', cuts: 'trims',
  boost: 'lift', boosts: 'lifts', boosted: 'lifted',
  win: 'claim', wins: 'claims', won: 'claimed',
  vow: 'pledge', vows: 'pledges', vowed: 'pledged',
  quit: 'step down', quits: 'steps down',
  face: 'confront', faces: 'confronts', faced: 'confronted',
  confirm: 'verify', confirms: 'verifies', confirmed: 'verified',
  deny: 'reject', denies: 'rejects', denied: 'rejected',
  sell: 'offload', sells: 'offloads', sold: 'offloaded',
  buy: 'acquire', buys: 'acquires', buying: 'acquiring', bought: 'acquired',
  hold: 'stage', holds: 'stages', held: 'staged',
  seize: 'impound', seizes: 'impounds', seized: 'impounded',
  arrest: 'detain', arrests: 'detains', arrested: 'detained',
  rescue: 'save', rescues: 'saves', rescued: 'saved',
  sign: 'ink', signs: 'inks', signed: 'inked',
  pass: 'clear', passes: 'clears', passed: 'cleared',
  back: 'endorse', backs: 'endorses', backed: 'endorsed',
  claim: 'assert', claims: 'asserts', claimed: 'asserted',
  get: 'win', gets: 'wins', got: 'won', given: 'handed', give: 'hand', gives: 'hands', gave: 'handed',
  beat: 'outpace', beats: 'outpaces', beating: 'outpacing',
  take: 'seize', takes: 'seizes', took: 'seized',
  tell: 'brief', tells: 'briefs', told: 'briefed',
  seek: 'pursue', seeks: 'pursues', sought: 'pursued',
  urge: 'press', urges: 'presses', urged: 'pressed',
  expect: 'anticipate', expects: 'anticipates', expected: 'anticipated',
  allow: 'permit', allows: 'permits', allowed: 'permitted',
  need: 'require', needs: 'requires', needed: 'required',
  keep: 'retain', keeps: 'retains', kept: 'retained',
  show: 'reveal', shows: 'reveals', showed: 'revealed',
  call: 'dub', calls: 'dubs', called: 'dubbed',
  strike: 'attack', strikes: 'attacks', struck: 'attacked',
  settlement: 'payout', settlements: 'payouts',
  divorce: 'split',
  truce: 'pause', truces: 'pauses',
  ceasefire: 'truce',
  children: 'kids', child: 'kid',
  doctor: 'physician', doctors: 'physicians',
  healthcare: 'medical',
  giants: 'titans', giant: 'titan',
  government: 'ministers',
  police: 'officers',
  workers: 'staff', worker: 'staffer',
  company: 'firm', companies: 'firms',
  stocks: 'shares', stock: 'shares', shares: 'stock',
  costs: 'bills', cost: 'bill', prices: 'rates', price: 'rate',
  weather: 'storms', severe: 'fierce',
  holiday: 'festive', travel: 'journeys',
  hacker: 'intruder', hackers: 'intruders',
  attack: 'assault', attacks: 'assaults',
  dies: 'passes away', died: 'passed away', death: 'passing',
  country: 'nation', countries: 'nations',
  safety: 'security',
  losses: 'slides', loss: 'slide', steep: 'sharp',
  more: 'extra', most: 'top',
  information: 'details', info: 'details',
  vet: 'veterinary', vets: 'veterinary',
  owners: 'proprietors', owner: 'proprietor',
  people: 'citizens', person: 'individual',
  woman: 'woman', women: 'women',
  men: 'men', man: 'man',
  year: 'twelve months', years: 'years',
  first: 'first', time: 'point',
  week: 'week', day: 'day',
  war: 'conflict', peace: 'settlement',
  deal: 'pact', agreement: 'pact', talks: 'negotiations',
  election: 'vote', elections: 'votes', vote: 'ballot',
  bill: 'draft law', bills: 'draft laws',
  law: 'statute', laws: 'statutes',
  tax: 'levy', taxes: 'levies',
  budget: 'spending plan',
  borrowing: 'debt', borrows: 'debt', deficit: 'shortfall',
  growth: 'expansion',
  market: 'bourse', markets: 'bourses',
  inflation: 'rising prices',
  bank: 'lender', banks: 'lenders',
  oil: 'crude', energy: 'power',
  climate: 'warming', snow: 'snowfall', rain: 'downpours',
  flood: 'flooding', floods: 'flooding',
  flights: 'air services', flight: 'air service',
  families: 'households', family: 'household',
  baby: 'infant', babies: 'infants',
  students: 'pupils', student: 'pupil',
  teachers: 'educators', teacher: 'educator',
  hospital: 'clinic', hospitals: 'clinics',
  patients: 'sufferers', patient: 'sufferer',
  health: 'wellbeing',
  drug: 'medicine', drugs: 'medicines',
  vaccine: 'jab', vaccines: 'jabs',
  virus: 'pathogen',
  outbreak: 'spike',
  deaths: 'fatalities',
  film: 'movie', films: 'movies',
  actor: 'performer', actress: 'performer',
  singer: 'vocalist', music: 'songs', album: 'record',
  game: 'title', games: 'titles',
  firm: 'company', firms: 'companies',
  boss: 'chief', chief: 'head',
  billionaire: 'tycoon',
  valuation: 'worth',
  gains: 'rises', gain: 'rise',
  falls: 'drops', rose: 'jumped',
  jumped: 'leapt', surge: 'spike',
  warning: 'alert',
  probe: 'inquiry', inquiry: 'probe',
  review: 'audit', report: 'review', reports: 'reviews',
  official: 'officer', officials: 'authorities',
  spokesman: 'spokesperson', spokeswoman: 'spokesperson',
  video: 'clip', videos: 'clips',
  photo: 'image', photos: 'images',
  study: 'paper', studies: 'papers',
  data: 'figures', numbers: 'figures',
  jobs: 'posts', job: 'post',
  wages: 'salaries',
  workers2: 'staff',
  police2: 'officers',
  remembers: 'honours', remember: 'honour', remembered: 'honoured',
  extraordinary: 'remarkable',
  extensive: 'widespread', unauthorized: 'unapproved', unauthorised: 'unapproved',
  defends: 'backs', defend: 'back', defended: 'backed',
  investigates: 'examines', investigating: 'probing',
  shared: 'posted', share: 'post',
  warns2: 'flags',
  sweeps: 'lashes', sweep: 'lash', swept: 'lashed'
};
const EN_HEAD_PHRASES = [
  [/\bwhat to know about\b/i, ''],
  [/\bwhat we know about\b/i, ''],
  [/\bhere'?s what to do (?:first|next)\b/i, ''],
  [/\btaking on\b/i, 'tackling'],
  [/\bgot back into\b/i, 'returns to'],
  [/\btoo cheap to ignore\b/i, 'cheap'],
  [/\bto save\b/i, 'to protect'],
  [/\bbeing sold at\b/i, 'valued at'],
  [/\bnot being investigated\b/i, 'not probed'],
  [/\bsays it found\b/i, 'reports'],
  [/\bagree to\b/i, 'seal a deal to'],
  [/\bwill be\b/i, 'becomes'],
  [/\bis set to\b/i, 'to'],
  [/\bexpected to\b/i, 'to'],
  [/\bmore information\b/i, 'extra details'],
  [/\bparent company\b/i, 'owner'],
  [/\bpay package\b/i, 'pay terms'],
  [/\bgift guide\b/i, 'present guide'],
  [/\baffiliate link\b/i, 'referral link'],
  [/\bof the century\b/i, 'of a lifetime'],
  [/\bfree of\b/i, 'clear of'],
  [/\buse by\b/i, 'use in'],
  [/\bby (\d+|two|three|four|five|six|seven|eight|nine|ten|several) (days|weeks|months|years)\b/i, 'for $1 $2'],
  [/\b(kill|kills|killed) at least (\d+)\b/i, 'leave at least $2 dead'],
  [/\bsweeps across\b/i, 'hit'],
  [/\$\s?(\d+(?:\.\d+)?)\s+billion\b/i, '$$$1bn'],
  [/\$\s?(\d+(?:\.\d+)?)\s+million\b/i, '$$$1m'],
  [/\bdeclares itself free of\b/i, 'now clear of'],
  [/\bdeclares itself\b/i, 'now']
];
const EN_SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'over', 'per', 'the', 'to', 'up', 'via', 'vs', 'with']);

function enTitleCase(s) {
  const words = String(s || '').split(/\s+/).filter(Boolean);
  return words.map((w, i) => {
    const low = w.toLowerCase();
    const core = low.replace(/[^a-z0-9']/g, '');
    if (i > 0 && EN_SMALL.has(core)) return low;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}
function enReplaceWord(word) {
  const low = word.toLowerCase();
  const rep = EN_HEAD_SYN[low];
  if (!rep) return '';
  if (rep === low) return '';
  return /^[A-Z]/.test(word) ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep;
}
export function enApplySyn(text) {
  return String(text || '').split(/(\s+)/).map(tok => {
    if (tok.trim().toLowerCase() === 'and') return ',';
    const m = /^([^A-Za-z0-9]*)([A-Za-z][A-Za-z-]*(?:'[A-Za-z][A-Za-z-]*)?)([^A-Za-z0-9]*)$/.exec(tok);
    if (!m) return tok;
    const [, pre, word, post] = m;
    const rep = enReplaceWord(word);
    return rep ? pre + rep + post : tok;
  }).join('').replace(/\s+,/g, ',').replace(/,\s*,/g, ',');
}
export function enApplyPhrases(s) {
  let out = String(s || '');
  for (const [re, rep] of EN_HEAD_PHRASES) out = out.replace(re, rep);
  return out.replace(/\s+/g, ' ').trim();
}
export function enCleanTitle(title) {
  let s = String(title || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  s = s.replace(/^["']|["']$/g, '').trim();
  s = s.replace(/^(?:Why|How|Inside|Is|Are|Can|Could|Should|Will|Would|Do|Does|Did)\s+/i, '');
  s = s.replace(/^The\s+/i, '');
  return s.trim();
}
/* Cut a trailing context clause ("... as ceasefire approaches", "... after X", "... on Y") keeping the main clause intact. */
export function enCompress(s) {
  let out = String(s || '').trim();
  out = out.replace(/,\s*(?:who|which|whose)\b[^,]*,\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const cutAt = (re) => { const m = re.exec(out); if (m && m.index > 0) { const head = out.slice(0, m.index).trim().replace(/[,;:]$/, ''); if (head.split(/\s+/).length >= 4) out = head; return true; } return false; };
  cutAt(/,?\s+(?:as|after|amid|following|while|when|before|despite|behind|because)\s+/i);
  return out.replace(/[,;:]$/, '').trim();
}
/* Rewrite the candidate until it no longer shares a 12-char run with the source:
 * first try thesaurus replacements, then drop words that sit inside the shared run. */
export function enBreakRuns(cand, srcNorm) {
  let cur = cand;
  /* A. thesaurus replacements */
  for (let iter = 0; iter < 12; iter++) {
    const L = longestCommonRun(normText(cur), srcNorm);
    if (L < 12) return cur;
    const words = cur.split(/\s+/);
    let best = null, bestL = L;
    for (let i = 0; i < words.length; i++) {
      const m = /^([^A-Za-z0-9]*)([A-Za-z][A-Za-z-]*(?:'[A-Za-z][A-Za-z-]*)?)([^A-Za-z0-9]*)$/.exec(words[i]);
      if (!m) continue;
      const rep = enReplaceWord(m[2]);
      if (!rep) continue;
      const trial = words.slice(); trial[i] = m[1] + rep + m[3];
      const tv = trial.join(' ');
      const Lv = longestCommonRun(normText(tv), srcNorm);
      if (Lv < bestL) { bestL = Lv; best = tv; }
    }
    if (!best) break;
    cur = best;
  }
  if (longestCommonRun(normText(cur), srcNorm) < 12) return cur;
  /* B. drop a leading possessive modifier ("Altimeter's Gerstner …" → "Gerstner …") */
  cur = cur.replace(/^[A-Z][A-Za-z0-9.&'-]*'s\s+(?=[A-Z])/, '');
  if (longestCommonRun(normText(cur), srcNorm) < 12) return cur;
  /* C. shorten a multi-word proper name to its last word ("Golden State Warriors" → "Warriors") */
  {
    const words = cur.split(/\s+/);
    let best = null, bestL = longestCommonRun(normText(cur), srcNorm);
    for (let i = 0; i < words.length; i++) {
      if (!/^[A-Z]/.test(words[i])) continue;
      let j = i;
      while (j + 1 < words.length && /^[A-Z]/.test(words[j + 1])) j++;
      if (j === i) continue;
      const trial = words.slice(0, i).concat([words[j]]).concat(words.slice(j + 1));
      const tv = trial.join(' ');
      const Lv = longestCommonRun(normText(tv), srcNorm);
      if (Lv < bestL) { bestL = Lv; best = tv; }
    }
    if (best) cur = best;
  }
  if (longestCommonRun(normText(cur), srcNorm) < 12) return cur;
  /* D. trim words from the end until the run breaks (keeps at least 3 words) */
  {
    const words = cur.split(/\s+/);
    for (let n = words.length - 1; n >= 3; n--) {
      const tv = words.slice(0, n).join(' ');
      if (longestCommonRun(normText(tv), srcNorm) < 12) return tv;
    }
  }
  return cur;
}
/* "..., X says" → "X: ..." (moves the attribution to the front, breaking verbatim runs) */
export function enReorderAttribution(s) {
  const m = /^(.+?),\s*([^,]{2,30}?)\s+(?:says|signals|reports|warns|claims|confirms|denies|notes|tells BBC|noted|signalled)$/i.exec(s);
  if (!m) return s;
  return m[2].trim() + ': ' + m[1].trim();
}
export function enKeywordFallback(title) {
  const words = String(title || '').replace(/[‘’“”"']/g, '').split(/[^A-Za-z0-9$%.-]+/).filter(Boolean);
  const stop = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'at', 'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'will', 'would', 'could', 'should', 'has', 'have', 'had', 'that', 'this', 'its', 'it', 'but', 'not', 'after', 'before', 'over', 'under', 'into', 'amid', 'about', 'than', 'then', 'they', 'their', 'his', 'her', 'our', 'your', 'new', 'says', 'said', 'say', 'who', 'what', 'why', 'how', 'when', 'where', 'which', 'more', 'most']);
  const content = words.filter(w => w.length >= 3 && !stop.has(w.toLowerCase()));
  const top = content.slice(0, 2).map(w => enTitleCase(w)).join(' ');
  const rest = content.slice(2, 4).map(w => enTitleCase(w)).join(' ');
  return rest ? top + ': ' + rest : top;
}
export function enHeadlineCandidates(item) {
  const raw = enCleanTitle(item.title);
  if (!raw) return null;
  const srcNorm = normText(String(item.title || '') + ' ' + String(item.snippet || ''));
  const comp = enCompress(enApplyPhrases(raw));
  const syn = enApplySyn(comp);
  let safe = enBreakRuns(enReorderAttribution(syn), srcNorm);
  /* drop dangling trailing function words left by trimming */
  for (let i = 0; i < 4; i++) {
    const next = safe.replace(/[\s,]+(?:at|in|on|of|to|by|for|with|from|as|and|or|roughly|about|around|over|under|the|a|an)$/i, '').trim();
    if (next === safe || next.split(/\s+/).length < 3) break;
    safe = next;
  }
  safe = enTitleCase(safe);
  const out = [safe];
  /* trim trailing words one by one if still unsafe (title-copy / long run) */
  const w = safe.split(/\s+/);
  if (w.length > 4) out.push(w.slice(0, -1).join(' '));
  if (w.length > 3) out.push(w.slice(0, -2).join(' '));
  const kw = enKeywordFallback(raw);
  if (kw) out.push(kw);
  const withTag = '[Brief] ' + safe;
  out.push(withTag);
  const kwTopic = kw ? enApplySyn(kw) : '';
  return { title: out[0], alts: Array.from(new Set(out)).filter(Boolean), topic: (kwTopic || safe) };
}

export function headlineOf(item, category) {
  const lang = item.lang === 'en' ? 'en' : 'ko';
  const cat = category || item.category || 'general';
  const catLabel = (CAT_LABEL[lang] && CAT_LABEL[lang][cat]) || CAT_LABEL[lang].general;
  const res = lang === 'en' ? enHeadlineCandidates(item) : koHeadlineCandidates(item, catLabel);
  if (!res) {
    return {
      title: lang === 'en' ? catLabel + ' briefing' : '[' + catLabel + '] ' + '오늘의 소식',
      alts: lang === 'en' ? [catLabel + ' briefing'] : ['[' + catLabel + '] ' + '오늘의 소식'],
      topic: lang === 'en' ? catLabel + ' news' : '오늘의 소식',
      tokens: []
    };
  }
  return res;
}

export function ruleSummary(item) {
  const lang = item.lang === 'en' ? 'en' : 'ko';
  const en = lang === 'en';
  const category = item.category || classifyCategory(item.title + ' ' + item.snippet, lang);
  const catLabel = (CAT_LABEL[lang] && CAT_LABEL[lang][category]) || CAT_LABEL[lang].general;
  const f = extractFacts(item.title, item.snippet);
  const hl = headlineOf(item, category);
  const topic = hl.topic || (en ? catLabel : catLabel + ' 소식');
  const titles = (hl.alts && hl.alts.length ? hl.alts : [hl.title]).slice(0, 4);
  const srcNorm = normText(String(item.title || '') + ' ' + String(item.snippet || ''));
  const nums = f.nums;
  const dates = f.dates;
  const seenOrg = new Set();
  const orgs = f.orgs.filter(o => { const k = normText(o).toLowerCase(); if (!k || seenOrg.has(k)) return false; seenOrg.add(k); return true; }).slice(0, 3);
  const numList = nums.slice(0, 3).join(', ');
  const dateList = dates.slice(0, 2).join(', ');
  const orgList = orgs.slice(0, 2).join(', ');

  let summary, points, titleAlts;
  if (en) {
    const L1 = nums.length
      ? 'Figures highlighted in the report include ' + numList + '.'
      : 'The report covers a recent development; details are in the original source.';
    const orgSentence = (orgs.length > 1 && normText(orgs[0]) !== normText(orgs[1])) ? 'Names in the report include ' + orgs[0] + ' and ' + orgs[1] + '.'
      : (orgs.length ? 'Names in the report include ' + orgs[0] + '.' : '');
    const L2 = dates.length
      ? 'Dates mentioned include ' + dateList + '. Confirm the exact timing in the original.'
      : (orgSentence && longestCommonRun(normText(orgSentence), srcNorm) < 12 ? orgSentence : 'Background and context are in the original source.');
    const L3 = 'Check the original for exact terms, and credit the publisher and link when you share.';
    summary = [L1, L2, L3];
    points = [
      { kicker: '01 · KEY POINT', headline: 'What the report says', body: L1, bullets: nums.slice(0, 3).map(n => 'Figure: ' + n) },
      { kicker: '02 · NUMBERS & TIMING', headline: 'By the numbers', body: L2, bullets: (dates.concat(nums)).slice(0, 4).map(n => '· ' + n) },
      { kicker: '03 · CHECK', headline: 'Before you post', body: L3, bullets: orgs.length ? orgs.map(o => 'Named: ' + o) : ['Re-check figures in the original'] }
    ];
    titleAlts = titles;
  } else {
    const L1 = nums.length
      ? topic + ' 관련 보도에서 눈에 띄는 수치는 ' + numList + '입니다.'
      : topic + ' 관련 보도가 나왔습니다.';
    const orgSentence = orgs.length === 1 ? '보도에는 ' + josa(orgs[0], '이', '가') + ' 등장합니다.'
      : (orgs.length > 1 && normText(orgs[0]) !== normText(orgs[1]) ? '보도에는 ' + orgs[0] + (hasBatchim(orgs[0]) ? '과 ' : '와 ') + orgs[1] + ' 등이 등장합니다.' : (orgs.length ? '보도에는 ' + josa(orgs[0], '이', '가') + ' 등장합니다.' : ''));
    const orgOk = orgSentence && longestCommonRun(normText(orgSentence), srcNorm) < 12;
    const L2 = dates.length
      ? '시점은 ' + dateList + ' 등으로 언급됐습니다. 정확한 일정은 원문에서 확인해야 합니다.'
      : (orgOk ? orgSentence : '세부 배경과 기준은 원문 기사에서 확인할 수 있습니다.');
    const L3 = '게시 전 원문에서 사실관계를 다시 확인하고, 매체와 링크를 함께 밝혀 주세요.';
    summary = [L1, L2, L3];
    points = [
      { kicker: '01 · 핵심', headline: clip(topic + ' 관련 보도', 60), body: L1, bullets: nums.slice(0, 3).map(n => '수치: ' + n) },
      { kicker: '02 · 숫자와 일정', headline: '숫자와 일정으로 보기', body: L2, bullets: (dates.concat(nums)).slice(0, 4).map(n => '· ' + n) },
      { kicker: '03 · 확인', headline: '원문에서 확인할 점', body: L3, bullets: orgs.length ? orgs.map(o => '관련 주체: ' + o) : ['정확한 수치와 일정은 원문 대조'] }
    ];
    titleAlts = titles;
  }
  const keywords = uniq([topic].concat((hl.tokens || []).slice(0, 5), [catLabel, category])).filter(Boolean).slice(0, 8);
  const checklist = en
    ? ['No article sentence was copied', 'Publisher, link and date are credited', 'Facts re-checked in the original before posting']
    : ['원문 문장을 그대로 옮기지 않았어요', '매체·링크·발행일을 함께 표기했어요', '게시 전 원문에서 사실을 다시 확인해요'];
  const outro = en
    ? { ticker: 'AI REWORK', headline: 'A draft rewritten in new words', body: disclosureText('en'), cta: 'Save & Follow' }
    : { ticker: 'AI 재구성', headline: '새 문장으로 다시 쓴 초안이에요', body: disclosureText('ko'), cta: '저장하고 팔로우하기' };
  return {
    version: 1,
    kind: 'rework',
    title: clip(titleAlts[0], 60),
    titleAlts: titleAlts.map(t => clip(t, 60)),
    subtitle: en ? (catLabel + ' · 3 key facts · sources cited') : (catLabel + ' · 핵심 사실 3줄 · 출처 표기'),
    category,
    lang,
    topic: clip(topic, 60),
    summary: summary.map(s => clip(s, 160)),
    keywords,
    points: points.map(p => ({ kicker: clip(p.kicker, 40), headline: clip(p.headline, 60), body: clip(p.body, 700), bullets: (p.bullets || []).map(b => clip(b, 160)) })),
    checklist: checklist.map(b => clip(b, 160)),
    outro: { kicker: clip(outro.ticker, 40), headline: clip(outro.headline, 60), body: clip(outro.body, 300), cta: clip(outro.cta, 40) },
    disclosure: disclosureText(lang),
    provider: 'template',
    model: 'rule-based'
  };
}

export function summaryTexts(s) {
  const out = [s.title, s.title];
  /* the 3-line fact summary is user-visible (index/top5), so it is checked too */
  (s.summary || []).forEach(x => out.push(x));
  (s.points || []).forEach(p => {
    if (p.headline) out.push(p.headline);
    if (p.body) out.push(p.body);
    (p.bullets || []).forEach(b => out.push(b));
  });
  (s.checklist || []).forEach(b => out.push(b));
  if (s.outro) { if (s.outro.headline) out.push(s.outro.headline); if (s.outro.body) out.push(s.outro.body); }
  return out;
}

/* Keep a rule summary only if it passes the originality guard; try alternate titles, then neutral text. */
export function ruleSummarySafe(item) {
  const s = ruleSummary(item);
  let orig = checkOriginality(s.title, summaryTexts(s), [item]);
  if (orig.verdict === 'pass') return { summary: s, originality: orig };
  for (const alt of (s.titleAlts || [])) {
    s.title = alt;
    orig = checkOriginality(s.title, summaryTexts(s), [item]);
    if (orig.verdict === 'pass') return { summary: s, originality: orig };
  }
  const en = s.lang === 'en';
  const catLabel = (CAT_LABEL[s.lang] && CAT_LABEL[s.lang][s.category]) || CAT_LABEL[s.lang].general;
  // Neutral rewrite: drop any fact tokens that could collide with the source.
  const neutral = en
    ? ['A recent report covers this topic.', 'Check the original source for exact dates and figures.', 'Credit the publisher and link when you share it.']
    : ['이 주제를 다룬 최근 보도가 있습니다.', '정확한 일정과 수치는 원문에서 확인하세요.', '공유할 때는 매체와 링크를 함께 밝혀 주세요.'];
  s.summary = neutral.slice();
  s.points = s.points.map((p, i) => ({ kicker: p.kicker, headline: (en ? 'Point ' : '포인트 ') + (i + 1), body: neutral[i % 3], bullets: [] }));
  s.title = en ? (catLabel + ' brief') : (catLabel + ' 브리핑');
  orig = checkOriginality(s.title, summaryTexts(s), [item]);
  if (orig.verdict === 'pass') return { summary: s, originality: orig };
  return { summary: null, originality: orig };
}

/* ───────────── AI rework (Groq / Gemini / OpenRouter — optional) ───────────── */
export function buildPrompt(item) {
  const en = item.lang === 'en';
  const schema = '{"title":"","subtitle":"","category":"economy|policy|tech|life|health|world|general","summary":["fact 1","fact 2","fact 3"],"keywords":[""],"points":[{"kicker":"","headline":"","body":"","bullets":[""]}],"checklist":[""],"outro":{"kicker":"","headline":"","body":"","cta":""}}';
  const system = en
    ? 'You are a news editor who rewrites public RSS metadata into an original card-news outline.\n' +
      'Rules:\n1. Output one JSON object only (no markdown, no code fences).\n' +
      '2. Use ONLY the RSS title, publisher, date and short snippet below. Never invent numbers, names or quotes. If a detail is missing, say "check the original".\n' +
      '3. Extract the core facts, figures, dates and actors, then write brand-new sentences. Do not copy the title or the snippet. Never reuse 8+ consecutive words or 12+ consecutive characters from the source.\n' +
      '4. summary must have exactly 3 short fact lines. points must have 3 items (what happened, numbers/timing, what to check). checklist 3 items. outro states the AI rework notice.\n' +
      '5. Limits: title ≤60 chars, subtitle ≤120, headline ≤60, body ≤160, bullet ≤70.\n6. Write entirely in English.\n\nJSON schema:\n' + schema
    : '너는 공개 RSS 메타데이터를 오리지널 카드뉴스 개요로 재구성하는 뉴스 편집자다.\n' +
      '규칙:\n1. JSON 객체 하나만 출력한다. 마크다운·코드펜스·설명 금지.\n' +
      '2. 아래 RSS 제목·매체·날짜·짧은 요약만 근거로 쓴다. 숫자·고유명사·인용문을 지어내지 않는다. 없는 내용은 "원문 확인 필요"라고 쓴다.\n' +
      '3. 핵심 사실·수치·일정·주체만 뽑아 완전히 새로운 문장으로 다시 쓴다. 제목과 요약을 그대로 옮기지 않는다. 원문과 8단어(한국어 12자) 이상 연속으로 같은 표현을 쓰지 않는다.\n' +
      '4. summary는 정확히 3줄의 핵심 사실. points는 3개(무슨 일인가, 숫자·일정, 확인할 점). checklist 3개. outro에는 AI 재구성 안내를 쓴다.\n' +
      '5. 한도: title ≤60자, subtitle ≤120자, headline ≤60자, body ≤160자, bullet ≤70자.\n6. 전부 한국어로 쓴다.\n\nJSON 스키마:\n' + schema;
  const user = (en
    ? '[Publisher] ' + (item.publisher || '-') + '\n[Date] ' + (item.publishedAt || '-') + '\n[Title] ' + item.title + '\n[Snippet] ' + (item.snippet || '') + '\n[Link] ' + item.url
    : '[매체] ' + (item.publisher || '-') + '\n[날짜] ' + (item.publishedAt || '-') + '\n[제목] ' + item.title + '\n[요약] ' + (item.snippet || '') + '\n[링크] ' + item.url) +
    (en ? '\n\nOutput one JSON object matching the schema.' : '\n\n스키마에 맞는 JSON 하나만 출력하라.');
  return { system, user };
}

export function extractJson(text) {
  if (text && typeof text === 'object') return text;
  let s = String(text || '').trim();
  if (!s) return null;
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const tryParse = x => { try { return JSON.parse(x); } catch (e) { return null; } };
  let p = tryParse(s);
  if (p && typeof p === 'object') return p;
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  p = tryParse(s.slice(a, b + 1));
  if (p && typeof p === 'object') return p;
  p = tryParse(s.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1'));
  return (p && typeof p === 'object') ? p : null;
}

export function validateSummary(obj) {
  if (!obj || typeof obj !== 'object') return { ok: false, reason: 'not an object' };
  if (typeof obj.title !== 'string' || obj.title.trim().length < 4 || obj.title.length > 100) return { ok: false, reason: 'bad title' };
  if (!Array.isArray(obj.summary) || obj.summary.length !== 3) return { ok: false, reason: 'summary must have 3 lines' };
  if (obj.summary.some(s => typeof s !== 'string' || !s.trim() || s.length > 220)) return { ok: false, reason: 'bad summary line' };
  if (!Array.isArray(obj.points) || obj.points.length < 2 || obj.points.length > 4) return { ok: false, reason: 'points must have 2-4 items' };
  for (const p of obj.points) {
    if (!p || typeof p !== 'object') return { ok: false, reason: 'bad point' };
    if (typeof p.headline !== 'string' || !p.headline.trim() || p.headline.length > 120) return { ok: false, reason: 'bad point headline' };
    if (typeof p.body !== 'string' || p.body.length > 700) return { ok: false, reason: 'bad point body' };
    if (p.bullets !== undefined && (!Array.isArray(p.bullets) || p.bullets.length > 6)) return { ok: false, reason: 'bad bullets' };
  }
  if (!obj.outro || typeof obj.outro !== 'object' || typeof obj.outro.headline !== 'string') return { ok: false, reason: 'bad outro' };
  return { ok: true, reason: '' };
}

function normalizeAiSummary(obj, item) {
  const lang = item.lang === 'en' ? 'en' : 'ko';
  const en = lang === 'en';
  const category = ['economy', 'policy', 'tech', 'life', 'health', 'world', 'general'].indexOf(obj.category) >= 0 ? obj.category : classifyCategory(obj.title + ' ' + obj.summary.join(' '), lang);
  return {
    version: 1, kind: 'rework', lang, category,
    title: clip(obj.title, 60),
    subtitle: clip(obj.subtitle || ((CAT_LABEL[lang][category] || '') + (en ? ' · 3 key facts · sources cited' : ' · 핵심 사실 3줄 · 출처 표기')), 120),
    summary: obj.summary.map(s => clip(s, 220)),
    keywords: Array.isArray(obj.keywords) ? uniq(obj.keywords.map(k => clip(k, 24)).filter(Boolean)).slice(0, 8) : keywordsOf(obj.title, obj.summary.join(' ')),
    points: obj.points.map(p => ({
      kicker: clip(p.kicker || '', 40), headline: clip(p.headline, 60), body: clip(p.body || '', 700),
      bullets: Array.isArray(p.bullets) ? p.bullets.map(b => clip(b, 160)).filter(Boolean).slice(0, 5) : []
    })),
    checklist: Array.isArray(obj.checklist) ? obj.checklist.map(b => clip(b, 160)).filter(Boolean).slice(0, 4)
      : (en ? ['No article sentence was copied', 'Publisher, link and date are credited', 'Facts re-checked in the original'] : ['원문 문장을 그대로 옮기지 않았어요', '매체·링크·발행일을 함께 표기했어요', '게시 전 원문에서 사실을 다시 확인해요']),
    outro: { kicker: clip(obj.outro.kicker || (en ? 'AI REWORK' : 'AI 재구성'), 40), headline: clip(obj.outro.headline || (en ? 'A draft rewritten in new words' : '새 문장으로 다시 쓴 초안이에요'), 60), body: clip(obj.outro.body || disclosureText(lang), 300), cta: clip(obj.outro.cta || (en ? 'Save & Follow' : '저장하고 팔로우하기'), 40) },
    disclosure: disclosureText(lang),
    provider: 'ai', model: ''
  };
}

export async function callProvider(provider, model, key, prompt, opts = {}) {
  const fetchImpl = opts.fetchImpl || fetch;
  const timeoutMs = opts.timeoutMs || 40000;
  const ctrl = new AbortController();
  const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) { } }, timeoutMs);
  try {
    let url, headers, body;
    if (provider === 'gemini') {
      url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
      headers = { 'content-type': 'application/json', 'x-goog-api-key': key };
      body = { systemInstruction: { parts: [{ text: prompt.system }] }, contents: [{ role: 'user', parts: [{ text: prompt.user }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 2048, responseMimeType: 'application/json' } };
    } else {
      const base = provider === 'groq' ? 'https://api.groq.com/openai/v1' : 'https://openrouter.ai/api/v1';
      url = base + '/chat/completions';
      headers = { 'content-type': 'application/json', authorization: 'Bearer ' + key };
      body = { model, temperature: 0.3, max_tokens: 2048, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: prompt.system }, { role: 'user', content: prompt.user }] };
    }
    const res = await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctrl.signal });
    const raw = await res.text();
    if (!res.ok) {
      let code = 'HTTP_' + res.status;
      if (res.status === 401 || res.status === 403) code = 'AUTH';
      else if (res.status === 429) code = 'RATE_LIMIT';
      else if (res.status >= 500) code = 'SERVER';
      return { ok: false, error: { code, status: res.status, message: redactKeys(raw.slice(0, 200), [key]) } };
    }
    let text = '';
    try {
      const data = JSON.parse(raw);
      if (provider === 'gemini') {
        const parts = (((data.candidates || [])[0] || {}).content || {}).parts || [];
        text = parts.map(p => p.text || '').join('');
      } else {
        text = (((data.choices || [])[0] || {}).message || {}).content || '';
      }
    } catch (e) { return { ok: false, error: { code: 'PARSE', message: 'bad response json' } }; }
    return { ok: true, text };
  } catch (e) {
    const aborted = e && (e.name === 'AbortError' || /aborted/i.test(String(e.message || '')));
    return { ok: false, error: { code: aborted ? 'TIMEOUT' : 'NETWORK', message: redactKeys(String(e && e.message || e), [key]).slice(0, 200) } };
  } finally { clearTimeout(timer); }
}

/* Input: normalized item. opts: {offline, provider, model, keys:{gemini,groq,openrouter}, fetchImpl, timeoutMs} */
export async function summarizeItem(item, opts = {}) {
  const started = Date.now();
  const keys = opts.keys || {};
  let provider = opts.provider && keys[opts.provider] ? opts.provider : null;
  if (!provider) {
    for (const p of ['gemini', 'groq', 'openrouter']) { if (keys[p]) { provider = p; break; } }
  }
  if (!opts.offline && provider) {
    const model = opts.model || DEFAULT_MODELS[provider];
    const prompt = buildPrompt(item);
    let res = await callProvider(provider, model, keys[provider], prompt, opts);
    let aiObj = null, reason = '';
    if (res.ok) {
      aiObj = extractJson(res.text);
      const v = validateSummary(aiObj);
      if (!v.ok) { reason = v.reason; aiObj = null; }
    } else { reason = (res.error && res.error.code) || 'ERROR'; }
    if (!aiObj && reason && reason !== 'AUTH' && reason !== 'RATE_LIMIT' && reason !== 'TIMEOUT' && reason !== 'NETWORK') {
      // one repair attempt for schema/format issues
      const repair = { system: prompt.system, user: prompt.user + '\n\nPrevious output failed: ' + reason + '. Output only the JSON object.' };
      res = await callProvider(provider, model, keys[provider], repair, opts);
      if (res.ok) {
        aiObj = extractJson(res.text);
        const v = validateSummary(aiObj);
        if (!v.ok) { reason = v.reason; aiObj = null; }
      }
    }
    if (aiObj) {
      const s = normalizeAiSummary(aiObj, item);
      s.model = model;
      let orig = checkOriginality(s.title, summaryTexts(s), [item]);
      if (orig.verdict !== 'pass') {
        // one repair for originality
        const repair = {
          system: prompt.system,
          user: prompt.user + '\n\nPrevious output was too close to the source text (' + (orig.flags || []).map(f => f.type).join(', ') + '). Rewrite every line in brand-new words and do not reuse the source title. Output only the JSON object.'
        };
        const res2 = await callProvider(provider, model, keys[provider], repair, opts);
        if (res2.ok) {
          const o2 = extractJson(res2.text);
          if (validateSummary(o2).ok) {
            const s2 = normalizeAiSummary(o2, item); s2.model = model;
            const orig2 = checkOriginality(s2.title, summaryTexts(s2), [item]);
            if (orig2.verdict === 'pass') return { ok: true, summary: s2, provider, model, template: false, originality: orig2, elapsedMs: Date.now() - started };
            orig = orig2;
          }
        }
      } else {
        return { ok: true, summary: s, provider, model, template: false, originality: orig, elapsedMs: Date.now() - started };
      }
      // AI output kept colliding with the source → safe rule-based rework instead
      const safe = ruleSummarySafe(item);
      if (!safe.summary) return { ok: false, error: 'originality', originality: safe.originality, provider, model, elapsedMs: Date.now() - started };
      return { ok: true, summary: safe.summary, provider: 'template', model: 'rule-based', template: true, originality: safe.originality, fallbackFrom: provider, elapsedMs: Date.now() - started };
    }
    const safe = ruleSummarySafe(item);
    if (!safe.summary) return { ok: false, error: 'originality', originality: safe.originality, provider, model, elapsedMs: Date.now() - started };
    return { ok: true, summary: safe.summary, provider: 'template', model: 'rule-based', template: true, originality: safe.originality, fallbackFrom: provider, fallbackReason: reason, elapsedMs: Date.now() - started };
  }
  const safe = ruleSummarySafe(item);
  if (!safe.summary) return { ok: false, error: 'originality', originality: safe.originality, provider: 'template', model: 'rule-based', elapsedMs: Date.now() - started };
  return { ok: true, summary: safe.summary, provider: 'template', model: 'rule-based', template: true, originality: safe.originality, elapsedMs: Date.now() - started };
}
