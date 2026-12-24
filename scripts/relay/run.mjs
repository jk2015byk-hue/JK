#!/usr/bin/env node
// CarouselStudio relay — entry point (Phase 3)
// Usage (local dry run or GitHub Actions):
//   node scripts/relay/run.mjs --out carousel-studio/feed [--count 3] [--keyword "AI"] [--topic "최저임금"]
//                               [--lang both|ko|en] [--seed 30] [--offline] [--delay 900]
// Env (optional): GROQ_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY (Secrets only),
//                 RELAY_PROVIDER, RELAY_MODEL, RELAY_DAILY, INPUT_TOPIC, INPUT_KEYWORD, INPUT_COUNT, INPUT_LANG.
// With no API key the relay still works: it uses the offline rule-based rework (copyright-safe).
// Security: keys are never printed, logged, written to files or committed.

import {
  collectDirect, collectKeyword, classifyCategory, classifyItem, relevance, scoreForTop, dedupeItems, titleSimilar, sleep
} from './collect.mjs';
import { summarizeItem, redactKeys, PROMPT_VERSION } from './summarize.mjs';
import { buildFeedItem, writeFeed, readExistingFeed, MAX_ITEMS } from './build-feed.mjs';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

function clampInt(v, lo, hi, dflt) {
  const n = parseInt(v, 10);
  if (isNaN(n)) return dflt;
  return Math.max(lo, Math.min(hi, n));
}

function pickDiverse(pool, lang, categories, n) {
  const picked = [];
  const used = new Set();
  const byCat = new Map();
  for (const it of pool) {
    if (it.lang !== lang || used.has(it.url)) continue;
    const c = it.category || 'general';
    if (!byCat.has(c)) byCat.set(c, []);
    byCat.get(c).push(it);
  }
  for (const list of byCat.values()) list.sort((a, b) => scoreForTop(b, Date.now()) - scoreForTop(a, Date.now()));
  let round = 0;
  while (picked.length < n && round < 5) {
    for (const c of categories) {
      const list = byCat.get(c) || [];
      const cand = list.find(x => !used.has(x.url));
      if (cand) { used.add(cand.url); picked.push(cand); if (picked.length >= n) break; }
    }
    round++;
  }
  /* fill from remaining (any category) */
  const rest = pool.filter(it => it.lang === lang && !used.has(it.url)).sort((a, b) => scoreForTop(b, Date.now()) - scoreForTop(a, Date.now()));
  for (const it of rest) { if (picked.length >= n) break; used.add(it.url); picked.push(it); }
  return picked;
}

const KO_CATS = ['economy', 'policy', 'tech', 'life', 'health', 'world', 'general'];
const EN_CATS = ['economy', 'world', 'tech', 'health', 'policy', 'general', 'life'];

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const outDir = args.out || process.env.RELAY_OUT || 'carousel-studio/feed';
  const langsArg = String(args.lang || process.env.INPUT_LANG || 'both').toLowerCase();
  const langs = langsArg === 'ko' ? ['ko'] : langsArg === 'en' ? ['en'] : ['ko', 'en'];
  const keyword = String(args.keyword || process.env.INPUT_KEYWORD || '').trim().slice(0, 80);
  const topic = String(args.topic || process.env.INPUT_TOPIC || '').trim().slice(0, 120);
  const count = clampInt(args.count !== undefined ? args.count : (process.env.INPUT_COUNT || process.env.RELAY_DAILY || 3), 1, 5, 3);
  const seed = args.seed !== undefined ? clampInt(args.seed, 1, MAX_ITEMS, 0) : 0;
  const offline = !!args.offline;
  const delayMs = args.delay !== undefined ? clampInt(args.delay, 0, 5000, 900) : (process.env.CI ? 900 : 500);
  const maxItems = clampInt(args['max-items'] || MAX_ITEMS, 10, 60, MAX_ITEMS);
  const timeoutMs = clampInt(args['timeout-ms'] || 12000, 3000, 60000, 12000);
  const runStarted = Date.now();
  const runId = new Date(runStarted).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';

  const keys = {
    gemini: process.env.GEMINI_API_KEY || '',
    groq: process.env.GROQ_API_KEY || '',
    openrouter: process.env.OPENROUTER_API_KEY || ''
  };
  const allKeys = Object.values(keys).filter(Boolean);
  let provider = (process.env.RELAY_PROVIDER || '').toLowerCase();
  if (!provider || !keys[provider]) provider = ['gemini', 'groq', 'openrouter'].find(p => keys[p]) || '';
  const model = offline ? '' : (process.env.RELAY_MODEL || '');
  const mode = keyword ? 'keyword' : (topic ? 'topic' : (seed ? 'seed' : 'daily'));
  const log = (...a) => console.log(...a.map(x => typeof x === 'string' ? redactKeys(x, allKeys) : x));

  log('[relay] run ' + runId + ' | mode=' + mode + ' | langs=' + langs.join(',') + ' | ai=' + (offline || !provider ? 'offline-rule' : provider + (model ? '/' + model : '')) + ' | max=' + maxItems);

  /* ── 1. collect ── */
  let pool = [];
  const reports = [];
  let selected = [];
  const top5 = { ko: [], en: [] };
  let updateTop5 = false;

  if (mode === 'keyword') {
    const kr = await collectKeyword(keyword, { langs, delayMs, timeoutMs, perFeed: 25 });
    reports.push(...kr.reports);
    pool = kr.items;
    selected = pool.filter(it => (it.relevance || 0) >= 0.2).slice(0, count);
    if (!selected.length) selected = pool.slice(0, count);
    log('[collect] keyword="' + keyword + '" → ' + pool.length + ' items, selected ' + selected.length);
  } else {
    const dr = await collectDirect({ langs, delayMs, timeoutMs, perFeed: 25 });
    reports.push(...dr.reports);
    pool = dr.items;
    for (const it of pool) it.category = classifyItem(it);
    let errCount = reports.filter(r => !r.ok).length;
    log('[collect] direct feeds: ' + reports.length + ' requested, ' + errCount + ' errors, ' + pool.length + ' unique items');
    if (pool.length === 0) {
      log('[relay] ERROR: no RSS items could be collected. Feed left untouched.');
      process.exit(1);
    }
    if (mode === 'topic') {
      for (const it of pool) it.relevance = relevance(topic, it.title + ' ' + it.snippet + ' ' + it.publisher);
      selected = pool.filter(it => it.relevance >= 0.2).sort((a, b) => (b.relevance - a.relevance) || (scoreForTop(b, Date.now()) - scoreForTop(a, Date.now()))).slice(0, count);
      log('[collect] topic="' + topic + '" → ' + selected.length + ' matches');
    } else if (mode === 'seed') {
      /* diverse seeding: round-robin categories per requested lang (+ optional keyword picks) */
      const kwExtra = [];
      if (args.keywords) {
        for (const kw of String(args.keywords).split(',').map(s => s.trim()).filter(Boolean)) {
          const kr = await collectKeyword(kw, { langs, delayMs, timeoutMs, perFeed: 20 });
          reports.push(...kr.reports);
          /* keyword picks: prefer newsy coverage over promotional/PR-style titles and keep publishers distinct */
          const promo = /(출시|선보|이벤트|할인|판매|모집|캠페인|후원|협약|수상|인증|오픈|출범|기념|론칭)/;
          const kwPool = kr.items.filter(it => (it.relevance || 0) >= 0.2);
          const picks = [];
          const seenPub = new Set();
          for (const it of kwPool) {
            if (picks.length >= 2) break;
            if (promo.test(it.title)) continue;
            if (seenPub.has(it.publisher)) continue;
            picks.push(it); seenPub.add(it.publisher);
          }
          if (!picks.length) picks.push(...kwPool.slice(0, 2));
          for (const it of picks) { it.topic = kw; it.category = classifyItem(it); kwExtra.push(it); }
          log('[collect] seed keyword="' + kw + '" → ' + picks.length + ' pick(s)');
          if (delayMs) await sleep(delayMs);
        }
      }
      const restCount = Math.max(1, seed - kwExtra.length);
      const perLang = Math.max(1, Math.floor(restCount / langs.length));
      let extraSlot = restCount - perLang * langs.length;
      for (const lang of langs) {
        const cats = lang === 'en' ? EN_CATS : KO_CATS;
        let want = perLang;
        if (extraSlot > 0) { want++; extraSlot--; }
        const picks = pickDiverse(pool, lang, cats, want);
        selected.push(...picks);
      }
      selected.push(...kwExtra);
      for (const lang of langs) top5[lang] = selected.filter(x => x.lang === lang).slice(0, 5);
      updateTop5 = true;
      log('[collect] seed → selected ' + selected.length + ' (ko+en)');
    } else {
      /* daily: Top 5 per lang (diverse categories, fresh) */
      for (const lang of langs) {
        const cats = lang === 'en' ? EN_CATS : KO_CATS;
        const picks = pickDiverse(pool, lang, cats, 5);
        selected.push(...picks);
        top5[lang] = picks.slice();
      }
      updateTop5 = true;
      log('[collect] daily top5 → selected ' + selected.length);
    }
  }

  /* dedupe selection across lists + against existing feed */
  selected = dedupeItems(selected);
  const existing = readExistingFeed(outDir);
  const existingUrls = new Set(existing.items.map(i => i.url));
  const existingTitles = existing.items.map(i => i.title);
  const fresh = selected.filter(it => {
    if (existingUrls.has(it.url)) return false;
    for (const t of existingTitles) if (titleSimilar(t, it.title) >= 0.72) return false;
    return true;
  });
  log('[relay] selected ' + selected.length + ', new after dedupe ' + fresh.length + ' (existing feed: ' + existing.items.length + ')');

  /* ── 2. summarize + build ── */
  const built = [];
  const failed = [];
  const results = new Map();
  for (let i = 0; i < fresh.length; i++) {
    const it = fresh[i];
    if (mode === 'keyword') it.topic = keyword;
    else if (mode === 'topic') it.topic = topic;
    else if (!it.topic) it.topic = '';
    let res;
    try {
      res = await summarizeItem(it, { offline, provider, model, keys, timeoutMs: 40000 });
    } catch (e) {
      res = { ok: false, error: 'exception', message: redactKeys(String(e && e.message || e), allKeys) };
    }
    if (!res.ok) {
      failed.push({ title: it.title.slice(0, 60), reason: res.error || 'error', flags: (res.originality && res.originality.flags || []).map(f => f.type) });
      log('  ✗ skip "' + it.title.slice(0, 48) + '" (' + (res.error || 'error') + ')');
      continue;
    }
    const b = buildFeedItem(it, res, { runId });
    if (!b.ok) {
      failed.push({ title: it.title.slice(0, 60), reason: b.reason, flags: (b.originality && b.originality.flags || []).map(f => f.type) });
      log('  ✗ skip "' + it.title.slice(0, 48) + '" (' + b.reason + ')');
      continue;
    }
    built.push({ item: it, feedItem: b.feedItem, res });
    results.set(it.url, b.feedItem);
    log('  ✓ ' + b.feedItem.lang + ' [' + b.feedItem.category + '] ' + b.feedItem.id + ' | ' + b.feedItem.title.slice(0, 50) + ' | via ' + res.provider + ' | originality ' + (res.originality && res.originality.verdict));
    if (i < fresh.length - 1 && delayMs > 0 && !offline && provider) await sleep(Math.min(delayMs, 600));
  }

  if (!built.length) {
    log('[relay] nothing built (' + failed.length + ' skipped). Feed left untouched.');
    if (reports.length && reports.every(r => !r.ok)) process.exit(1);
    process.exit(0);
  }

  /* ── 3. write feed files ── */
  let top5Arg = null;
  if (updateTop5) {
    top5Arg = { ko: [], en: [] };
    for (const lang of langs) {
      top5Arg[lang] = (top5[lang] || []).map(it => results.get(it.url)).filter(Boolean).map(fi => fi.id);
    }
  }
  const w = writeFeed(outDir, built.map(b => b.feedItem), { top5: top5Arg, maxItems, now: new Date() });
  const changedIds = built.filter(b => w.added.indexOf(b.feedItem.id) >= 0).map(b => b.feedItem.id);

  /* ── 4. summary (no secrets) ── */
  log('[relay] built ' + built.length + ' / written ' + changedIds.length + ' new item(s); feed total ' + w.kept.length + '; pruned ' + w.pruned.length + '; skipped ' + (failed.length + w.skipped.length));
  log('[relay] updatedAt ' + w.updatedAt + ' | promptVersion ' + PROMPT_VERSION);
  if (args.json) {
    console.log(JSON.stringify({
      runId, mode, provider: offline || !provider ? 'template' : provider, updatedAt: w.updatedAt,
      added: changedIds, failed, kept: w.kept.length, pruned: w.pruned.length,
      top5: w.top5 ? { ko: w.top5.ko.map(x => x.id), en: w.top5.en.map(x => x.id) } : null
    }));
  }
}

main().catch(err => {
  // Never dump env/keys — only a redacted message.
  console.error('[relay] FATAL: ' + redactKeys(String(err && err.stack || err), Object.values({
    gemini: process.env.GEMINI_API_KEY || '', groq: process.env.GROQ_API_KEY || '', openrouter: process.env.OPENROUTER_API_KEY || ''
  })).slice(0, 400));
  process.exit(1);
});
