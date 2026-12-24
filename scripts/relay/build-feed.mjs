// CarouselStudio relay — build Project v2 + static feed files (Phase 3)
// Output layout (under carousel-studio/feed):
//   index.json         recent summaries (max 30; newest first)
//   {id}.json          one FeedItem = {version, project:ProjectV2, relay, checks, ...}
//   top5.json          daily Top 5 for ko + en (3-line summary, source link, AI rework notice)
//   archive/YYYY-MM.json monthly list
//   notice.json        attribution / copyright notice
// No API keys, prompts or raw model output are ever written.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { checkOriginality, disclosureText, CAT_LABEL, PROMPT_VERSION } from './summarize.mjs';

export const MAX_ITEMS = 30;
export const FEED_VERSION = 1;
const THEME_BY_CAT = { economy: 'clean-editorial', policy: 'soft-pastel', tech: 'midnight-pro', life: 'warm-cream', health: 'mint-fresh', world: 'bold-contrast', general: 'clean-editorial' };
const ALLOWED_THEMES = ['clean-editorial', 'warm-cream', 'midnight-pro', 'mint-fresh', 'bold-contrast', 'soft-pastel'];
const SLIDE_TYPES = ['cover', 'point', 'quote', 'checklist', 'outro'];
const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

function clip(s, n) { s = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim(); return s.slice(0, n); }
function sha1(s) { return createHash('sha1').update(String(s)).digest('hex'); }
function pad2(n) { return n < 10 ? '0' + n : '' + n; }

export function kstDateStr(d) {
  const t = d ? new Date(d) : new Date();
  const k = new Date(t.getTime() + 9 * 3600 * 1000);
  return k.getUTCFullYear() + '-' + pad2(k.getUTCMonth() + 1) + '-' + pad2(k.getUTCDate());
}

export function slugOf(text) {
  const s = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!s) return 'brief';
  const parts = Array.from(new Set(s.split('-').filter(Boolean)));
  let out = '';
  for (const p of parts) { if ((out + (out ? '-' : '') + p).length > 12) break; out += (out ? '-' : '') + p; }
  return out.slice(0, 12) || 'brief';
}
export function feedIdFor(item, summary) {
  const day = (item.publishedAt || kstDateStr()).replace(/-/g, '');
  const topicSlug = slugOf(summary && summary.keywords && summary.keywords.length ? summary.keywords.join(' ') : item.topic || '');
  return day + '-' + topicSlug + '-' + sha1(item.url || item.title).slice(0, 6);
}

export function sourceFromItem(item, idx) {
  return {
    id: 'src' + (idx + 1),
    title: clip(item.title, 200),
    url: item.url,
    publisher: clip(item.publisher || '', 40),
    publishedAt: item.publishedAt || null,
    accessedAt: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
    kind: item.kind || (item.via === 'rss' ? 'press' : 'unknown'),
    origin: 'feed'
  };
}

function sourceLine(s, i, lang) {
  const pub = clip(s.publisher, 40) || (lang === 'en' ? 'Unknown source' : '출처 미확인');
  const d = s.publishedAt || '';
  const prefix = CIRCLED[i] || ((i + 1) + '.');
  return clip(prefix + ' ' + pub + (d ? ' (' + d + ')' : '') + ' — ' + clip(s.title, 110), 160);
}

export function buildProject(item, summary, meta) {
  const lang = item.lang === 'en' ? 'en' : 'ko';
  const en = lang === 'en';
  const cat = summary.category || item.category || 'general';
  const catLabel = (CAT_LABEL[lang] && CAT_LABEL[lang][cat]) || CAT_LABEL[lang].general;
  const nowIso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const sources = [sourceFromItem(item, 0)].filter(s => /^https:\/\//.test(s.url));

  const slides = [];
  slides.push({
    id: 's_cover', type: 'cover',
    kicker: clip((en ? 'TODAY’S ' : '오늘의 ') + catLabel, 40),
    headline: clip(summary.title, 120),
    body: clip(summary.subtitle || '', 300),
    bullets: [], footer: '', showPage: true, cta: ''
  });
  (summary.points || []).slice(0, 4).forEach((p, i) => {
    slides.push({
      id: 's_p' + (i + 1), type: 'point',
      kicker: clip(p.kicker || ((en ? 'POINT ' : '포인트 ') + pad2(i + 1)), 40),
      headline: clip(p.headline, 160),
      body: clip(p.body, 700),
      bullets: (p.bullets || []).map(b => clip(b, 160)).filter(Boolean).slice(0, 6),
      footer: '', showPage: true, cta: ''
    });
  });
  slides.push({
    id: 's_check', type: 'checklist',
    kicker: en ? 'COPYRIGHT SAFE' : '저작권 안전',
    headline: en ? 'Check before you post' : '게시 전 확인',
    body: '',
    bullets: (summary.checklist || []).map(b => clip(b, 160)).filter(Boolean).slice(0, 5),
    footer: '', showPage: true, cta: ''
  });
  /* source citation slide (inserted before outro) */
  if (sources.length) {
    slides.push({
      id: 's_src', type: 'checklist',
      kicker: en ? 'SOURCES' : '출처',
      headline: en ? 'Sources' : '참고한 출처',
      body: '',
      bullets: sources.map((s, i) => sourceLine(s, i, lang)),
      footer: '', showPage: true, cta: ''
    });
  }
  const o = summary.outro || {};
  slides.push({
    id: 's_outro', type: 'outro',
    kicker: clip(o.kicker || (en ? 'AI REWORK' : 'AI 재구성'), 40),
    headline: clip(o.headline || (en ? 'A draft rewritten in new words' : '새 문장으로 다시 쓴 초안이에요'), 160),
    body: clip(o.body || disclosureText(lang), 700),
    bullets: [], footer: '', showPage: true, cta: clip(o.cta || (en ? 'Save & Follow' : '저장하고 팔로우하기'), 40)
  });

  const project = {
    version: 2,
    title: clip(summary.title, 60),
    preset: 'instagram',
    theme: THEME_BY_CAT[cat] || 'clean-editorial',
    colors: { primary: null, accent: null, bg: null },
    brand: { name: '', handle: '@your.handle', logo: null },
    options: { pageNumbers: true, originalBadge: true, aiDisclosure: true, sourceCitation: true },
    slides,
    origin: {
      kind: 'ai',
      topic: clip(item.topic || summary.topic || (summary.keywords && summary.keywords[0]) || catLabel, 120),
      lang,
      sources,
      ai: {
        provider: meta.provider || 'template',
        model: meta.model || 'rule-based',
        promptVersion: PROMPT_VERSION,
        generatedAt: nowIso,
        editedByHuman: false
      },
      originality: { checked: true, verdict: (meta.originality && meta.originality.verdict) || 'pass' },
      template: !!meta.template
    }
  };
  return project;
}

/* Collect texts checked for originality: everything except the citation slide bullets (they quote the source title as credit). */
export function projectCheckTexts(project) {
  const out = [project.title];
  for (const s of project.slides) {
    if (s.id === 's_src') continue;
    if (s.headline) out.push(s.headline);
    if (s.body) out.push(s.body);
    for (const b of (s.bullets || [])) out.push(b);
  }
  return out;
}

/* Server-side schema check mirroring the app's validateProject rules. */
export function validateProjectShape(p) {
  const errors = [];
  if (!p || typeof p !== 'object') return { ok: false, errors: ['not object'] };
  if (p.version !== 2) errors.push('version must be 2');
  if (typeof p.title !== 'string' || !p.title.trim() || p.title.length > 60) errors.push('bad title');
  if (p.preset !== 'instagram' && p.preset !== 'square' && p.preset !== 'linkedin') errors.push('bad preset');
  if (ALLOWED_THEMES.indexOf(p.theme) < 0) errors.push('bad theme');
  if (!Array.isArray(p.slides) || p.slides.length < 4 || p.slides.length > 10) errors.push('slides must be 4-10');
  if (p.slides && p.slides[0] && p.slides[0].type !== 'cover') errors.push('first slide must be cover');
  if (p.slides && p.slides[p.slides.length - 1] && p.slides[p.slides.length - 1].type !== 'outro') errors.push('last slide must be outro');
  for (const s of (p.slides || [])) {
    if (SLIDE_TYPES.indexOf(s.type) < 0) errors.push('bad slide type ' + s.type);
    if (typeof s.headline === 'string' && s.headline.length > 200) errors.push('headline too long');
    if (typeof s.body === 'string' && s.body.length > 700) errors.push('body too long');
    if (s.bullets && s.bullets.length > 10) errors.push('too many bullets');
  }
  const opt = p.options || {};
  if (opt.aiDisclosure !== true) errors.push('aiDisclosure must be true');
  if (opt.sourceCitation !== true) errors.push('sourceCitation must be true');
  const o = p.origin || {};
  if (!Array.isArray(o.sources) || o.sources.length < 1) errors.push('origin.sources required');
  for (const s of (o.sources || [])) {
    if (!/^https:\/\//.test(String(s.url || ''))) errors.push('source url must be https');
    if (!s.publisher) errors.push('source publisher required');
    if (!s.publishedAt) errors.push('source publishedAt required');
  }
  if (!o.ai || !o.ai.generatedAt) errors.push('origin.ai required');
  if (!o.originality || o.originality.checked !== true || o.originality.verdict !== 'pass') errors.push('originality must pass');
  return { ok: errors.length === 0, errors };
}

export function indexEntryOf(feedItem) {
  const p = feedItem.project;
  const o = p.origin;
  return {
    id: feedItem.id,
    topic: feedItem.topic,
    lang: feedItem.lang,
    title: feedItem.title,
    publishDate: feedItem.publishDate,
    sourcesCount: (o.sources || []).length,
    status: 'ready',
    path: 'feed/' + feedItem.id + '.json',
    category: feedItem.category,
    publisher: feedItem.publisher,
    url: feedItem.sourceUrl,
    snippet: clip(feedItem.summary.join(' · '), 300),
    keywords: feedItem.keywords
  };
}
export function top5EntryOf(feedItem, rank) {
  return {
    rank,
    id: feedItem.id,
    lang: feedItem.lang,
    topic: feedItem.topic,
    title: feedItem.title,
    category: feedItem.category,
    publisher: feedItem.publisher,
    publishedAt: feedItem.publishDate,
    url: feedItem.sourceUrl,
    summary: feedItem.summary,
    snippet: clip(feedItem.summary.join(' · '), 300),
    sourcesCount: (feedItem.project.origin.sources || []).length,
    path: 'feed/' + feedItem.id + '.json',
    disclosure: feedItem.disclosure
  };
}

/* Build a FeedItem from a normalized item + summarize result. Returns null if originality/schema fail. */
export function buildFeedItem(item, sumResult, opts = {}) {
  const summary = sumResult.summary;
  const meta = { provider: sumResult.provider, model: sumResult.model, template: sumResult.template, originality: sumResult.originality };
  const project = buildProject(item, summary, meta);
  /* final originality check against the RSS source (title + snippet), including the 3-line summary */
  const orig = checkOriginality(project.title, projectCheckTexts(project).concat(summary.summary || []), [{ title: item.title, snippet: item.snippet }]);
  if (orig.verdict !== 'pass') return { ok: false, reason: 'originality', originality: orig };
  project.origin.originality = { checked: true, verdict: orig.verdict };
  const shape = validateProjectShape(project);
  if (!shape.ok) return { ok: false, reason: 'schema', errors: shape.errors };
  const id = feedIdFor(item, summary);
  const lang = item.lang === 'en' ? 'en' : 'ko';
  const feedItem = {
    version: 2,
    id,
    topic: clip(item.topic || summary.topic || (summary.keywords && summary.keywords[0]) || CAT_LABEL[lang][summary.category || 'general'], 60),
    lang,
    title: project.title,
    publishDate: item.publishedAt || kstDateStr(),
    category: summary.category || item.category || 'general',
    publisher: item.publisher || '',
    sourceUrl: item.url,
    summary: summary.summary.slice(0, 3),
    keywords: (summary.keywords || []).slice(0, 8),
    disclosure: summary.disclosure || disclosureText(lang),
    sources: project.origin.sources,
    originality: { checked: true, verdict: orig.verdict, flags: [] },
    project,
    relay: {
      runId: opts.runId || 'local',
      provider: sumResult.provider,
      model: sumResult.model,
      elapsedMs: sumResult.elapsedMs || 0,
      promptVersion: PROMPT_VERSION,
      generator: 'carousel-relay ' + PROMPT_VERSION
    },
    checks: { originality: orig.verdict, schema: 'ok', disclosure: true, sourceUrlHttps: /^https:\/\//.test(item.url) }
  };
  return { ok: true, feedItem, indexEntry: indexEntryOf(feedItem) };
}

/* ───────────── feed directory I/O ───────────── */
const RESERVED = new Set(['index.json', 'top5.json', 'notice.json', 'autopilot.json']);

export function readJsonIfExists(file) {
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { }
  return null;
}

export function readExistingFeed(outDir) {
  const idx = readJsonIfExists(path.join(outDir, 'index.json'));
  const items = (idx && Array.isArray(idx.items)) ? idx.items : [];
  return { updatedAt: idx && idx.updatedAt || null, items };
}

/*
 * Merge new FeedItems into outDir:
 *  - skips items whose url or title collides with an existing/newer item
 *  - keeps maxItems newest (by publishDate, then createdAt)
 *  - deletes pruned item files, rewrites index.json, archive/YYYY-MM.json, notice.json, top5.json
 */
export function writeFeed(outDir, newFeedItems, opts = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const archiveDir = path.join(outDir, 'archive');
  fs.mkdirSync(archiveDir, { recursive: true });
  const maxItems = opts.maxItems || MAX_ITEMS;
  const now = opts.now ? new Date(opts.now) : new Date();
  const updatedAt = now.toISOString().replace(/\.\d+Z$/, 'Z');

  const existing = readExistingFeed(outDir);
  const byId = new Map();
  for (const it of existing.items) byId.set(it.id, { ...it, _existing: true });
  const existingUrls = new Set(existing.items.map(i => i.url));
  const added = [];
  const skipped = [];
  for (const fi of (newFeedItems || [])) {
    const entry = indexEntryOf(fi);
    const same = Array.from(byId.values()).find(x => x.url === fi.sourceUrl || x.id === fi.id);
    if (same && !added.find(a => a.id === fi.id)) { skipped.push({ id: fi.id, reason: 'duplicate' }); continue; }
    byId.set(fi.id, entry);
    added.push(fi);
  }
  /* remove duplicates that came in within this batch by url */
  const seenUrl = new Map();
  for (const [id, e] of byId) {
    const prev = seenUrl.get(e.url);
    if (prev && prev !== id) { byId.delete(id); continue; }
    seenUrl.set(e.url, id);
  }
  const all = Array.from(byId.values());
  const byDateDesc = (a, b) => {
    const pa = String(a.publishDate || ''), pb = String(b.publishDate || '');
    if (pa !== pb) return pa < pb ? 1 : -1;
    return String(b.id) < String(a.id) ? -1 : 1;
  };
  /* Newly built items are always kept (so keyword runs are never pruned instantly); old items fill the rest. */
  const addedIds = new Set(added.map(a => a.id));
  const addedSorted = all.filter(e => addedIds.has(e.id)).sort(byDateDesc);
  const existingSorted = all.filter(e => !addedIds.has(e.id)).sort(byDateDesc);
  const kept = addedSorted.concat(existingSorted).slice(0, maxItems).sort(byDateDesc);
  const keptIds = new Set(kept.map(k => k.id));
  const pruned = all.filter(e => !keptIds.has(e.id));

  /* write new item files */
  for (const fi of added) {
    if (!keptIds.has(fi.id)) continue;
    fs.writeFileSync(path.join(outDir, fi.id + '.json'), JSON.stringify(fi, null, 1) + '\n', 'utf8');
  }
  /* delete pruned item files */
  if (pruned.length) {
    for (const p of pruned) {
      if (RESERVED.has(p.id)) continue;
      const f = path.join(outDir, p.id + '.json');
      try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (e) { }
    }
  }
  /* delete orphan item files not in kept list (old leftovers) */
  try {
    for (const f of fs.readdirSync(outDir)) {
      if (!f.endsWith('.json') || RESERVED.has(f)) continue;
      const id = f.slice(0, -5);
      if (!keptIds.has(id)) { try { fs.unlinkSync(path.join(outDir, f)); } catch (e) { } }
    }
  } catch (e) { }

  const index = { version: FEED_VERSION, updatedAt, items: kept.map(k => { const { _existing, ...rest } = k; return rest; }) };
  fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 1) + '\n', 'utf8');

  /* archive by month of publishDate */
  const byMonth = new Map();
  for (const k of kept) {
    const m = String(k.publishDate || updatedAt).slice(0, 7);
    if (!byMonth.has(m)) byMonth.set(m, []);
    byMonth.get(m).push({ id: k.id, lang: k.lang, title: k.title, publishDate: k.publishDate, url: k.url, path: k.path });
  }
  for (const [m, list] of byMonth) {
    const f = path.join(archiveDir, m + '.json');
    const prev = readJsonIfExists(f);
    const merged = new Map();
    for (const x of ((prev && prev.items) || [])) merged.set(x.id, x);
    for (const x of list) merged.set(x.id, x);
    fs.writeFileSync(f, JSON.stringify({ version: 1, month: m, updatedAt, items: Array.from(merged.values()) }, null, 1) + '\n', 'utf8');
  }

  /* notice (attribution + copyright-safe rework policy) */
  fs.writeFileSync(path.join(outDir, 'notice.json'), JSON.stringify({
    version: 1,
    updatedAt,
    policy: {
      ko: '이 피드는 공개 HTTPS RSS(연합뉴스·매일경제·전자신문·BBC·CNBC·TechCrunch·NPR 등)의 제목·링크·매체·발행일과 짧은 스니펫만 참고해 핵심 사실을 새로운 문장으로 재구성했습니다. 기사 원문 본문은 수집·저장하지 않으며 원문 문장을 복제하지 않습니다. 모든 항목에는 출처와 AI 재구성 안내가 포함됩니다.',
      en: 'This feed rewrites core facts in new sentences from public HTTPS RSS metadata only (title, link, publisher, date and a short snippet) of outlets such as Yonhap, Maeil Business, ETNews, BBC, CNBC, TechCrunch and NPR. Article bodies are never fetched or stored and no article sentence is copied. Every item credits its source and carries an AI rework notice.'
    },
    googleNews: 'Google News is a news aggregator; its RSS is used only as a search index for titles and links.'
  }, null, 1) + '\n', 'utf8');

  /* top5.json: use provided selection (daily/seed); otherwise repair the previous file against the kept list. */
  let top5 = opts.top5 || null;
  if (!top5) {
    const prev = readJsonIfExists(path.join(outDir, 'top5.json'));
    if (prev && (Array.isArray(prev.ko) || Array.isArray(prev.en))) {
      top5 = { ko: (prev.ko || []).map(x => x.id).filter(id => keptIds.has(id)), en: (prev.en || []).map(x => x.id).filter(id => keptIds.has(id)), repairOnly: true };
    }
  }
  if (top5) {
    const map = new Map(kept.map(k => [k.id, k]));
    const out = { version: 1, updatedAt, ko: [], en: [] };
    for (const lang of ['ko', 'en']) {
      const ids = (top5[lang] || []).filter(id => map.has(id)).slice(0, 5);
      let rank = 1;
      for (const id of ids) {
        const fi = readJsonIfExists(path.join(outDir, id + '.json'));
        if (!fi) continue;
        const e = top5EntryOf(fi, rank++);
        out[lang].push(e);
      }
      /* fill from kept list if fewer than 5 (only when top5 is managed by this run or needs repair) */
      if (out[lang].length < 5 && (opts.top5 || (top5[lang] || []).length < 5)) {
        for (const k of kept) {
          if (k.lang !== lang) continue;
          if (out[lang].find(x => x.id === k.id)) continue;
          const fi = readJsonIfExists(path.join(outDir, k.id + '.json'));
          if (!fi) continue;
          out[lang].push(top5EntryOf(fi, rank++));
          if (out[lang].length >= 5) break;
        }
      }
    }
    if (opts.top5 || (top5.ko || []).length < 5 || (top5.en || []).length < 5) {
      fs.writeFileSync(path.join(outDir, 'top5.json'), JSON.stringify(out, null, 1) + '\n', 'utf8');
    }
    top5 = out;
  }
  return { added: added.map(a => a.id), skipped, kept: kept.map(k => k.id), pruned: pruned.map(p => p.id), updatedAt, top5 };
}
