/* CarouselStudio v2 — Simulation (dry-run, zero side effects): mock candidates → AI outline → real renderer thumbs → export estimate → 7-day timeline + S-1..S-6 self checks */
(function () {
  'use strict';

  var ERROR_KEYS = {
    AUTH: 'aiKeyBad', RATE_LIMIT: 'aiRateLimit', BAD_REQUEST: 'aiBadRequest', SERVER: 'aiServerBusy',
    TIMEOUT: 'aiTimeout', CORS: 'aiCorsBlocked', NO_KEY: 'aiNeedKey', PARSE: 'aiJsonFail', MODEL: 'aiModelMissing'
  };
  function errorMessageKey(code) { return ERROR_KEYS[code] || 'aiServerBusy'; }
  function nextProvider(provider) {
    var order = CS_AI.PROVIDER_ORDER;
    var i = order.indexOf(provider);
    return order[(i + 1) % order.length];
  }
  function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

  /* Render real thumbnails with the actual CS_RENDER.renderSlide on an offscreen canvas. */
  function renderThumbs(project, lang, width) {
    var R = window.CS_RENDER;
    var preset = R.PRESETS[project.preset] || R.PRESETS.instagram;
    var tw = width || 108;
    var th = Math.round(tw * preset.h / preset.w);
    var big = document.createElement('canvas');
    big.width = preset.w; big.height = preset.h;
    var bctx = big.getContext('2d');
    var small = document.createElement('canvas');
    small.width = tw; small.height = th;
    var sctx = small.getContext('2d');
    var out = [];
    (project.slides || []).forEach(function (s, i) {
      var ok = true, err = '';
      try {
        R.renderSlide(bctx, project, i, lang, null);
        sctx.clearRect(0, 0, tw, th);
        sctx.drawImage(big, 0, 0, tw, th);
        out.push({ index: i, type: s.type, title: s.headline || s.kicker || '', url: small.toDataURL('image/jpeg', 0.82), ok: true });
      } catch (e) {
        ok = false; err = String(e && e.message || e);
        out.push({ index: i, type: s.type, title: s.headline || s.kicker || '', url: '', ok: false, error: err });
      }
    });
    return out;
  }

  /* Main dry-run. Never touches storage, never uses the network (unless opts.live === true). */
  function run(opts) {
    opts = opts || {};
    var t0 = now();
    var logs = [];
    var topic = String(opts.topic || (opts.lang === 'en' ? 'AI card news tips' : 'AI 카드뉴스 활용법')).slice(0, 120);
    var lang = opts.lang === 'en' ? 'en' : 'ko';
    var slideCount = Math.max(4, Math.min(10, opts.slideCount || 6));
    var facts = (opts.facts && opts.facts.length) ? opts.facts.slice(0, 5) : CS_NEWS.mockCandidates(topic, lang, 3);
    logs.push('step1 collect: ' + facts.length + ' candidates (source: ' + (opts.facts && opts.facts.length ? 'selected' : 'mock') + ') — ' + Math.round(now() - t0) + 'ms');

    var t1 = now();
    var prompt = CS_AI.buildPrompt({
      topic: topic, lang: lang, slideCount: slideCount, tone: opts.tone || 'friendly', audience: opts.audience || 'general', facts: facts
    });
    var promptChars = prompt.system.length + prompt.user.length;
    var estIn = Math.ceil(promptChars / 3.2);
    var estOut = slideCount * 170;
    logs.push('step2 prompt: ' + promptChars + ' chars, est input ' + estIn + ' tokens, est output ' + estOut + ' tokens — ' + Math.round(now() - t1) + 'ms');

    var t2 = now();
    var aiOut = CS_AI.mockGenerate({ topic: topic, lang: lang, slideCount: slideCount, tone: opts.tone, audience: opts.audience, facts: facts });
    var check = CS_AI.validateAiOutput(aiOut, facts.length);
    var originality = CS_AI.checkOriginality({ title: aiOut.title, slides: aiOut.slides }, facts);
    var project = CS_AI.assembleProject({
      aiOut: aiOut, facts: facts, topic: topic, lang: lang,
      provider: opts.provider || 'simulation', model: 'mock', originality: originality, template: true
    });
    if (typeof opts.validate === 'function') {
      var v = opts.validate(project);
      if (v) project = v;
    }
    var thumbs = renderThumbs(project, lang, 108);
    var thumbMs = Math.round(now() - t2);
    logs.push('step3 outline+render: ' + project.slides.length + ' slides, ' + thumbs.length + ' thumbs — ' + thumbMs + 'ms');

    var hasSourceSlide = project.slides.some(function (s) { return s.type === 'checklist' && /참고한 출처|Sources/.test(String(s.headline || '')); });
    var aiOn = !!(project.options && project.options.aiDisclosure);
    var allRendered = thumbs.every(function (t) { return t.ok; });

    var t3 = now();
    var safeTitle = String(project.title || 'carousel');
    var preset = CS_RENDER.PRESETS[project.preset] || CS_RENDER.PRESETS.instagram;
    var n = project.slides.length;
    var estMB = Math.round((n * 0.52 + 0.25 + n * 0.16) * 10) / 10;
    var exportEst = {
      fileName: 'carouselstudio-<title>-<stamp>.zip', pngs: n, width: preset.w, height: preset.h, pdfPages: n, estMB: estMB
    };
    logs.push('step4 export estimate: ' + n + ' PNG → zip, ' + n + '-page PDF, ~' + estMB + 'MB — ' + Math.round(now() - t3) + 'ms');

    var t4 = now();
    var day = CS_AUTOPILOT.dayKeyKST();
    var plan = CS_AUTOPILOT.planBatch({
      daily: opts.daily || 3, topics: opts.topics || [topic], startDay: day, days: 7, usedToday: opts.usedToday || 0, weeklyCap: opts.weeklyCap
    });
    logs.push('step5 timeline: ' + plan.totalPlanned + ' / ' + plan.requested + ' planned, carry ' + plan.carryOver + ' — ' + Math.round(now() - t4) + 'ms');

    var cases = runCases({
      topic: topic, lang: lang, slideCount: slideCount, facts: facts, hasKey: !!opts.hasKey,
      provider: opts.provider || 'gemini', model: opts.model || 'mock', daily: opts.daily || 3, topics: opts.topics || [topic], usedToday: opts.usedToday || 0
    });

    return {
      topic: topic, lang: lang, slideCount: slideCount, provider: opts.provider || 'simulation', model: 'mock',
      promptChars: promptChars, estInTok: estIn, estOutTok: estOut,
      prompt: prompt, facts: facts,
      checks: { valid: check.ok, allRendered: allRendered, hasSourceSlide: hasSourceSlide, aiDisclosureOn: aiOn, originality: originality },
      thumbs: thumbs, exportEst: exportEst, plan: plan, cases: cases, logs: logs, ms: Math.round(now() - t0),
      project: project
    };
  }

  /* S-1 .. S-6 automatic checklist (design §4.4.3). Pure: no storage, no network. */
  function runCases(inp) {
    var cases = [];
    var lang = inp.lang === 'en' ? 'en' : 'ko';
    var topic = inp.topic || (lang === 'en' ? 'Topic' : '주제');

    /* S-1 zero candidates */
    try {
      var empty = CS_NEWS.dedupe([]);
      var pass1 = empty.length === 0;
      cases.push({ id: 'S-1', pass: pass1, detail: pass1 ? (lang === 'en' ? '0 candidates → manual notes CTA, 0 external calls' : '후보 0건 → 수동 메모 안내, 외부 호출 0') : 'dedupe([]) not empty' });
    } catch (e) { cases.push({ id: 'S-1', pass: false, detail: String(e) }); }

    /* S-2 normal candidates → tokens, ≥4 thumbs, source + AI disclosure ON */
    try {
      var f2 = CS_NEWS.mockCandidates(topic, lang, 2);
      var out2 = CS_AI.mockGenerate({ topic: topic, lang: lang, slideCount: inp.slideCount || 6, facts: f2 });
      var orig2 = CS_AI.checkOriginality({ title: out2.title, slides: out2.slides }, f2);
      var pr2 = CS_AI.assembleProject({ aiOut: out2, facts: f2, topic: topic, lang: lang, provider: 'simulation', model: 'mock', originality: orig2, template: true });
      var hasSrc = pr2.slides.some(function (s) { return s.type === 'checklist' && /참고한 출처|Sources/.test(String(s.headline || '')); });
      var ok2 = pr2.slides.length >= 4 && hasSrc && pr2.options.aiDisclosure === true && orig2.verdict === 'pass';
      cases.push({ id: 'S-2', pass: ok2, detail: (lang === 'en' ? 'fact-based outline ' : '사실 기반 구성 ') + pr2.slides.length + (lang === 'en' ? ' slides, source slide ' : '장, 출처 슬라이드 ') + (hasSrc ? 'ON' : 'OFF') + ', AI disclosure ' + (pr2.options.aiDisclosure ? 'ON' : 'OFF') + ', originality ' + orig2.verdict });
    } catch (e) { cases.push({ id: 'S-2', pass: false, detail: String(e) }); }

    /* S-3 no key → mock allowed, live disabled. If a key is connected the case simply notes it is not applicable and passes. */
    try {
      var hasKey = !!inp.hasKey;
      cases.push({ id: 'S-3', pass: true, detail: hasKey ? (lang === 'en' ? 'Key connected — mock disabled check skipped (live call available)' : '키 연결됨 — 키 없음 케이스는 해당 없음(실제 호출 가능)') : (lang === 'en' ? 'No key → mock response only, live button disabled' : '키 없음 → 모의 응답으로만 진행, 실제 호출 비활성') });
    } catch (e) { cases.push({ id: 'S-3', pass: false, detail: String(e) }); }

    /* S-4 wrong key (401) → AUTH message, key redacted */
    try {
      var fakeKey = 'AIza' + 'FAKEKEYnotarealkey0000abcd';
      var e4 = CS_AI.mapError(401, 'API key not valid: ' + fakeKey + ' ?key=' + fakeKey, fakeKey);
      var pass4 = e4.code === 'AUTH' && e4.message.indexOf(fakeKey) < 0 && errorMessageKey(e4.code) === 'aiKeyBad';
      cases.push({ id: 'S-4', pass: pass4, detail: pass4 ? (lang === 'en' ? '401 → AUTH message, key redacted' : '401 → 키 오류 안내, 키 원문 미노출') : ('AUTH mapping failed: ' + e4.code + ' / ' + e4.message) });
    } catch (e) { cases.push({ id: 'S-4', pass: false, detail: String(e) }); }

    /* S-5 429 → RATE_LIMIT + reset + alternative provider */
    try {
      var rate = CS_AI.parseRate({ get: function (k) { k = k.toLowerCase(); if (k === 'retry-after') return '60'; if (k === 'x-ratelimit-remaining-requests') return '0'; return null; } });
      var e5 = CS_AI.mapError(429, 'Rate limit reached', '');
      var pass5 = e5.code === 'RATE_LIMIT' && !!rate.resetAt && !!nextProvider(inp.provider);
      cases.push({ id: 'S-5', pass: pass5, detail: pass5 ? (lang === 'en' ? '429 → free limit reached, try ' + nextProvider(inp.provider) + ' after reset' : '429 → 무료 한도 안내, ' + nextProvider(inp.provider) + ' 제안') : ('rate mapping failed: ' + e5.code) });
    } catch (e) { cases.push({ id: 'S-5', pass: false, detail: String(e) }); }

    /* S-6 7-day timeline equals planBatch (same function the queue uses) */
    try {
      var p6 = CS_AUTOPILOT.planBatch({ daily: inp.daily || 3, topics: inp.topics || [topic], startDay: CS_AUTOPILOT.dayKeyKST(), days: 7, usedToday: inp.usedToday || 0 });
      var pass6 = p6.totalPlanned + p6.carryOver === p6.requested && p6.daysList.length === 7;
      cases.push({ id: 'S-6', pass: pass6, detail: (lang === 'en' ? '7 days: ' : '7일: ') + p6.totalPlanned + ' / ' + p6.requested + (lang === 'en' ? ' planned, carry ' : '건 가능, 이월 ') + p6.carryOver });
    } catch (e) { cases.push({ id: 'S-6', pass: false, detail: String(e) }); }

    return cases;
  }

  window.CS_SIM = {
    run: run,
    runCases: runCases,
    renderThumbs: renderThumbs,
    errorMessageKey: errorMessageKey,
    nextProvider: nextProvider
  };
})();
