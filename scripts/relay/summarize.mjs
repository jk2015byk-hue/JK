// CarouselStudio relay — copyright-safe rework (Phase 3)
// Turns public RSS metadata (title + short snippet) into: 3-line fact summary + reworked slide outline.
// Rules enforced here:
//  • Only the RSS title and short snippet are given to the model. Article bodies are never fetched.
//  • Output must be new sentences: checkOriginality blocks 12+ char runs (KO) / 8+ word runs (EN),
//    near-identical titles and overly close n-gram overlap.
//  • When no API key is configured (or the call fails), a deterministic rule-based rework is used.
//  • API keys are read from environment by the caller and are never printed, stored or echoed.

import { tokens, expandQuery, classifyCategory, koStem, STOPWORDS } from './collect.mjs';

export const PROMPT_VERSION = 'cs-relay-1.0';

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
const NUM_RE = /(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(?:%|％|퍼센트|원|달러|유로|엔|위안|명|개|건|곳|개국|배|포인트|bp|조|억|만|천|년|개월|주|일|시간|분|세|살|층|위|톤|MW|GW|km|㎞|도|회|차례|兆|億|万)/g;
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

export function ruleSummary(item) {
  const lang = item.lang === 'en' ? 'en' : 'ko';
  const en = lang === 'en';
  const category = item.category || classifyCategory(item.title + ' ' + item.snippet, lang);
  const catLabel = (CAT_LABEL[lang] && CAT_LABEL[lang][category]) || CAT_LABEL[lang].general;
  const f = extractFacts(item.title, item.snippet);
  const kw = f.keywords[0] || (en ? 'today’s news' : '오늘의 소식');
  const nums = f.nums;
  const dates = f.dates;
  const orgs = f.quoted.concat(f.orgs).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
  const numList = nums.slice(0, 3).join(', ');
  const dateList = dates.slice(0, 2).join(', ');
  const orgList = orgs.slice(0, 2).join(', ');

  let summary, points, titleAlts;
  if (en) {
    const L1 = nums.length
      ? cap1(kw) + ' reports cite figures such as ' + numList + '.'
      : 'The report focuses on ' + kw + '.';
    const L2 = dates.length
      ? 'Timing: ' + dateList + ' is mentioned — confirm exact dates in the original.'
      : (orgs.length ? 'Named in the report: ' + orgList + '.' : 'The background and details are in the original source.');
    const L3 = 'Check the original source for exact criteria and exceptions, and always credit the publisher.';
    summary = [L1, L2, L3];
    points = [
      { kicker: '01 · KEY POINT', headline: 'What happened with ' + clip(kw, 24), body: L1, bullets: nums.slice(0, 3).map(n => 'Figure: ' + n) },
      { kicker: '02 · NUMBERS & TIMING', headline: 'By the numbers', body: L2, bullets: (dates.concat(nums)).slice(0, 4).map(n => '· ' + n) },
      { kicker: '03 · CHECK', headline: 'Before you post', body: L3, bullets: orgs.length ? orgs.map(o => 'Named: ' + o) : ['Re-check figures in the original'] }
    ];
    titleAlts = [
      catLabel + ' brief: ' + clip(kw, 24),
      'Key facts on ' + clip(kw, 24) + ' — ' + catLabel,
      catLabel + ' rework | ' + clip(kw, 26)
    ];
  } else {
    const L1 = nums.length
      ? kw + ' 관련 보도에서 눈에 띄는 숫자는 ' + numList + '입니다.'
      : aboutKo(kw) + '최근 보도가 있었습니다.';
    const L2 = dates.length
      ? '시점은 ' + dateList + ' 등으로 언급됐어요. 정확한 일정은 원문에서 확인해야 합니다.'
      : (orgs.length ? '관련 주체로 ' + orgList + ' 등이 거론됩니다.' : '세부 배경은 원문 기사에서 확인할 수 있습니다.');
    const L3 = '게시 전 원문에서 기준과 예외 조건을 다시 확인하고, 매체와 링크를 함께 밝혀 주세요.';
    summary = [L1, L2, L3];
    points = [
      { kicker: '01 · 핵심', headline: clip(kw, 20) + ' 무슨 일인가', body: L1, bullets: nums.slice(0, 3).map(n => '수치: ' + n) },
      { kicker: '02 · 숫자와 일정', headline: '숫자·일정으로 보기', body: L2, bullets: (dates.concat(nums)).slice(0, 4).map(n => '· ' + n) },
      { kicker: '03 · 확인', headline: '원문에서 확인할 점', body: L3, bullets: orgs.length ? orgs.map(o => '관련 주체: ' + o) : ['정확한 수치와 일정은 원문 대조'] }
    ];
    titleAlts = [
      catLabel + ' 브리핑: ' + clip(kw, 24),
      clip(kw, 24) + ' 핵심 정리 — ' + catLabel,
      catLabel + ' 재구성 | ' + clip(kw, 26)
    ];
  }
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
    summary: summary.map(s => clip(s, 160)),
    keywords: uniq(f.keywords.concat([category])).slice(0, 8),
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
