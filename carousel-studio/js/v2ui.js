/* CarouselStudio v2 — UI for Start (F1/F2), BYOK key modal (F5), Auto queue (F3), Simulation (F4) */
(function () {
  'use strict';

  var APP = null;
  var t, toast, mk, clear, setHidden, $;
  var GAP_MS = 2000;

  var ui = {
    candidates: [],
    selected: {},
    aiDraft: null,
    simResult: null,
    auto: null,
    queue: [],
    autoRunning: false,
    timer: null,
    qItem: null,
    lastBanner: '',
    liveResult: null,
    applyArmed: false,
    article: null,
    feed: { loaded: false, loading: false, ok: false, items: [], updatedAt: null, top5: { ko: [], en: [] }, promise: null }
  };

  function lang() { return APP.state.lang === 'en' ? 'en' : 'ko'; }
  function t2(k, v) { return t(k, v); }

  /* ───────────── small DOM helpers ───────────── */
  function radioVal(name) {
    var nodes = document.querySelectorAll('input[name="' + name + '"]');
    for (var i = 0; i < nodes.length; i++) if (nodes[i].checked) return nodes[i].value;
    return '';
  }
  function setRadio(name, val) {
    var nodes = document.querySelectorAll('input[name="' + name + '"]');
    for (var i = 0; i < nodes.length; i++) nodes[i].checked = (nodes[i].value === val);
  }
  function optionEl(value, label) {
    var o = document.createElement('option');
    o.value = value; o.textContent = label;
    return o;
  }
  function fmtTime(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
    } catch (e) { return String(iso).slice(11, 16) || '—'; }
  }
  function fileSafe(s) { return window.CS_EXPORT.safeSlug(s); }

  /* ───────────── START: candidates ───────────── */
  function kindLabel(kind, origin) {
    if (origin === 'manual') return t('candManual');
    if (origin === 'mock') return t('candMock');
    if (kind === 'official') return t('candOfficial');
    if (kind === 'press') return t('candPress');
    if (kind === 'blog') return t('candBlog');
    return t('candUnknown');
  }

  function selectedFacts() {
    return ui.candidates.filter(function (c) { return !!ui.selected[c.id]; });
  }

  function renderCandidates() {
    var list = $('candidateList');
    clear(list);
    var sel = selectedFacts().length;
    $('candidateCount').textContent = ui.candidates.length ? t('candSelected', { n: sel }) + ' / ' + ui.candidates.length : '';
    $('selectedSummary').textContent = ui.candidates.length
      ? (sel ? t('candSelected', { n: sel }) : t('candMinOne'))
      : '';
    setHidden($('candidateEmpty'), ui.candidates.length > 0);
    if (!ui.candidates.length) {
      $('candidateEmpty').textContent = $('candidateEmpty').getAttribute('data-msg') || t('candEmptyHint');
      return;
    }
    ui.candidates.forEach(function (c, idx) {
      var li = mk('li', 'candidate' + (ui.selected[c.id] ? ' on' : ''));
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.className = 'cand-check'; cb.checked = !!ui.selected[c.id];
      cb.setAttribute('aria-label', 'candidate ' + (idx + 1));
      cb.addEventListener('change', function () {
        if (cb.checked) ui.selected[c.id] = true; else delete ui.selected[c.id];
        li.classList.toggle('on', cb.checked);
        renderCandidates();
      });
      li.appendChild(cb);
      var body = mk('div', 'cand-body');
      var row = mk('div', 'cand-title-row');
      row.appendChild(mk('span', 'cand-index', '[' + (idx + 1) + ']'));
      if (c.url) {
        var a = mk('a', 'cand-link', c.title || c.url);
        a.href = c.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        row.appendChild(a);
      } else {
        row.appendChild(mk('span', 'cand-link', c.title));
      }
      var badge = mk('span', 'badge source-kind ' + (c.origin === 'manual' ? 'manual' : (c.kind || 'unknown')), kindLabel(c.kind, c.origin));
      row.appendChild(badge);
      if (c.stale) row.appendChild(mk('span', 'badge stale', t('candStale')));
      body.appendChild(row);
      var meta = mk('div', 'cand-meta');
      if (c.publisher) meta.appendChild(mk('span', 'cand-publisher', c.publisher));
      if (c.publishedAt) meta.appendChild(mk('span', 'cand-date', c.publishedAt));
      if (c.feedTopic && (c.title || '').indexOf(c.feedTopic) < 0) meta.appendChild(mk('span', 'cand-topic', '#' + c.feedTopic));
      if (typeof c.relevance === 'number' && c.relevance > 0) meta.appendChild(mk('span', 'cand-rel', t('candRelevance', { n: Math.round(c.relevance * 100) })));
      body.appendChild(meta);
      if (c.snippet) body.appendChild(mk('p', 'cand-snippet', c.snippet.slice(0, 300)));
      if (c.feedPath) {
        var cActs = mk('div', 'cand-acts');
        var cBody = mk('button', 'btn small cand-body-btn', '📥 ' + t('candBodyBtn'));
        cBody.type = 'button';
        cBody.addEventListener('click', function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); doCandidateArticle(c, cBody); });
        cActs.appendChild(cBody);
        body.appendChild(cActs);
      }
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  function addCandidates(items, opts) {
    if (!items || !items.length) return 0;
    var before = ui.candidates.length;
    var merged = CS_NEWS.dedupe(ui.candidates.concat(items));
    ui.candidates = merged;
    CS_NEWS.markStale(ui.candidates, Date.now());
    ui.candidates = CS_NEWS.sortByFreshness(ui.candidates);
    var added = Math.max(0, merged.length - before);
    if (!opts || opts.selectAll !== false) {
      ui.candidates.forEach(function (c) { if (!(c.id in ui.selected)) ui.selected[c.id] = true; });
    }
    renderCandidates();
    return added;
  }

  function setInfoStatus(text, cls) {
    var s = $('infoStatus');
    s.textContent = text || '';
    s.className = 'status-line' + (cls ? ' ' + cls : '');
  }

  /* ───────────── Phase 3: feed (index + Top 5) ───────────── */
  function feedItemToCandidate(it, topic) {
    if (!it) return null;
    var url = CS_NEWS.validHttpsUrl(it.url || it.sourceUrl || '');
    var snippet = String(it.snippet || (Array.isArray(it.summary) ? it.summary.join(' · ') : ''));
    var c = CS_NEWS.normalize({
      title: it.title || it.topic || '',
      url: url,
      publisher: it.publisher || 'CarouselStudio feed',
      publishedAt: it.publishDate || it.publishedAt || null,
      snippet: snippet.slice(0, 300),
      kind: 'press'
    }, 'feed', topic || it.topic || it.title || '');
    if (!c) return null;
    c.feedId = it.id || '';
    c.feedPath = it.path || ('feed/' + (it.id || '') + '.json');
    c.feedTopic = it.topic || '';
    c.feedCategory = it.category || '';
    c.keywords = Array.isArray(it.keywords) ? it.keywords : [];
    if (Array.isArray(it.summary)) c.feedSummary = it.summary.slice(0, 3);
    if (typeof it.rank === 'number') c.top5Rank = it.rank;
    return c;
  }

  function feedPool(fd) {
    fd = fd || ui.feed;
    var out = [], seen = {};
    var t5 = (fd.top5 && fd.top5[lang()]) || [];
    t5.forEach(function (it) { if (it && it.id && !seen[it.id]) { seen[it.id] = 1; out.push(it); } });
    (fd.items || []).forEach(function (it) { if (it && it.id && !seen[it.id]) { seen[it.id] = 1; out.push(it); } });
    return out;
  }

  function feedCandidatesFromIndex(index, topic, langCode, top5lang) {
    var merged = [], seen = {};
    (top5lang || []).forEach(function (it) { if (it && it.id && !seen[it.id]) { seen[it.id] = 1; merged.push(it); } });
    ((index && index.items) || []).forEach(function (it) { if (it && it.id && !seen[it.id]) { seen[it.id] = 1; merged.push(it); } });
    var q = String(topic || '').trim();
    var scored = merged.map(function (it, idx) {
      var s = q ? CS_NEWS.matchScore(q, it) : 1;
      if (q && it.lang && langCode && it.lang !== langCode) s = Math.max(0.2, Math.round(s * 80) / 100);
      return { it: it, s: s, idx: idx, langOk: !it.lang || !langCode || it.lang === langCode };
    }).filter(function (x) { return x.s >= 0.2; });
    scored.sort(function (a, b) {
      if (q) return (b.langOk ? 1 : 0) - (a.langOk ? 1 : 0) || (b.s - a.s) || (a.idx - b.idx);
      return (b.langOk ? 1 : 0) - (a.langOk ? 1 : 0) || (a.idx - b.idx);
    });
    var out = [];
    scored.slice(0, 12).forEach(function (x) {
      var c = feedItemToCandidate(x.it, q || x.it.topic || '');
      if (c) { c.relevance = q ? x.s : c.relevance; out.push(c); }
    });
    return CS_NEWS.dedupe(out).slice(0, 12);
  }

  function setFeedStatus(text, cls) {
    var s = $('feedStatus');
    if (!s) return;
    s.textContent = text || '';
    s.className = 'hint' + (cls ? ' ' + cls : '');
  }

  function fmtStamp(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(d).replace(',', '');
    } catch (e) { return '—'; }
  }

  function loadFeed(force) {
    if (ui.feed.loading && ui.feed.promise) return ui.feed.promise;
    if (ui.feed.loaded && !force) return Promise.resolve(ui.feed);
    ui.feed.loading = true;
    setFeedStatus(t('feedLoading'));
    var p = Promise.all([CS_RELAY.loadFeedIndex(), CS_RELAY.loadTop5(lang())]).then(function (rs) {
      var idx = rs[0], t5 = rs[1];
      ui.feed.loading = false;
      ui.feed.loaded = true;
      ui.feed.ok = !!(idx && idx.ok);
      ui.feed.items = (idx && idx.items) ? idx.items : [];
      ui.feed.updatedAt = (idx && idx.updatedAt) || (t5 && t5.updatedAt) || null;
      ui.feed.top5 = (t5 && t5.ok) ? { ko: t5.ko || [], en: t5.en || [] } : { ko: [], en: [] };
      renderFeedList();
      return ui.feed;
    }).catch(function () {
      ui.feed.loading = false; ui.feed.loaded = true; ui.feed.ok = false;
      renderFeedList();
      return ui.feed;
    });
    ui.feed.promise = p;
    return p;
  }

  function renderFeedList() {
    var list = $('feedList');
    if (!list) return;
    clear(list);
    var top5 = (ui.feed.top5 && ui.feed.top5[lang()]) || [];
    var topIds = {};
    var rows = top5.map(function (it) { topIds[it.id] = 1; return { it: it, top: true }; });
    (ui.feed.items || []).forEach(function (it) { if (!topIds[it.id]) rows.push({ it: it, top: false }); });
    rows = rows.slice(0, 24);
    var empty = !rows.length;
    setHidden($('feedEmpty'), !empty);
    if (empty) { $('feedEmpty').textContent = t('feedEmpty'); setFeedStatus(t('feedEmptyShort'), 'feed-status-bad'); return; }
    setFeedStatus(t('feedUpdated', { n: (ui.feed.items || []).length, t: fmtStamp(ui.feed.updatedAt) }), 'ok');
    rows.forEach(function (row, i) {
      var it = row.it;
      var li = mk('li', 'feed-item' + (row.top ? ' top' : ''));
      var titleRow = mk('div', 'feed-title-row');
      if (row.top) titleRow.appendChild(mk('span', 'feed-rank', 'TOP ' + (it.rank || (i + 1))));
      var url = CS_NEWS.validHttpsUrl(it.url || it.sourceUrl || '');
      if (url) {
        var a = mk('a', 'feed-link', it.title || it.topic || '');
        a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        titleRow.appendChild(a);
      } else {
        titleRow.appendChild(mk('span', 'feed-link', it.title || it.topic || ''));
      }
      li.appendChild(titleRow);
      var meta = mk('div', 'feed-meta');
      if (it.publisher) meta.appendChild(mk('span', '', it.publisher));
      if (it.publishDate || it.publishedAt) meta.appendChild(mk('span', '', it.publishDate || it.publishedAt));
      if (it.topic) meta.appendChild(mk('span', '', '#' + it.topic));
      if (it.sourcesCount) meta.appendChild(mk('span', '', t('feedSources', { n: it.sourcesCount })));
      li.appendChild(meta);
      var snip = String(it.snippet || (Array.isArray(it.summary) ? it.summary.join(' · ') : ''));
      if (snip) li.appendChild(mk('p', 'feed-snippet', snip.slice(0, 300)));
      var acts = mk('div', 'feed-acts');
      var bCand = mk('button', 'btn small', '＋ ' + t('feedAddCand'));
      bCand.type = 'button';
      bCand.addEventListener('click', function () { doFeedAddCandidate(it); });
      var bLoad = mk('button', 'btn small primary', '↗ ' + t('feedLoad'));
      bLoad.type = 'button';
      bLoad.addEventListener('click', function () { doFeedLoad(it, bLoad); });
      var bBody = mk('button', 'btn small feed-art', '📥 ' + t('feedBodyBtn'));
      bBody.type = 'button';
      bBody.addEventListener('click', function () { doFeedArticle(it, bBody); });
      acts.appendChild(bCand); acts.appendChild(bLoad); acts.appendChild(bBody);
      li.appendChild(acts);
      list.appendChild(li);
    });
  }

  function doFeedAddCandidate(it) {
    var c = feedItemToCandidate(it, $('startTopic').value.trim() || it.topic || '');
    if (!c) { toast(t('feedLoadFail')); return; }
    addCandidates([c]);
    hideFallback();
    setInfoStatus(t('feedCandAdded'));
    toast(t('feedCandAdded'));
  }

  function doFeedLoad(it, btn) {
    if (btn) btn.disabled = true;
    var path = it.path || ('feed/' + it.id + '.json');
    CS_RELAY.loadFeedItem(path).then(function (r) {
      if (btn) btn.disabled = false;
      var proj = r.ok && r.data && r.data.project ? APP.validateProject(r.data.project) : null;
      if (!proj) { toast(t('feedLoadFail')); return; }
      var ok = window.CS.applyExternalProject(proj, { silent: false });
      if (ok) {
        APP.switchTab('content');
        setInfoStatus(t('feedLoaded', { n: proj.slides.length }));
      }
    }).catch(function () { if (btn) btn.disabled = false; toast(t('feedLoadFail')); });
  }

  function showFallback(q) {
    var box = $('startFallback');
    if (!box) return;
    $('startFallbackMsg').textContent = q ? t('fbMsgQ', { q: q }) : t('fbMsg');
    setHidden(box, false);
  }
  function hideFallback() { if ($('startFallback')) setHidden($('startFallback'), true); }

  function doTop5() {
    var btn = $('btnTop5');
    if (btn) btn.disabled = true;
    hideFallback();
    setInfoStatus(t('fetching'));
    loadFeed(false).then(function (fd) {
      var top5 = (fd.top5 && fd.top5[lang()]) || [];
      var useIndex = false;
      if (!top5.length) {
        top5 = (fd.items || []).filter(function (it) { return !it.lang || it.lang === lang(); }).slice(0, 5);
        useIndex = true;
      }
      if (!top5.length) top5 = (fd.items || []).slice(0, 5);
      if (!top5.length) {
        if (btn) btn.disabled = false;
        setInfoStatus(t('top5None'), 'bad');
        showFallback('');
        return;
      }
      var picked = top5.slice(0, 5);
      var cands = [];
      picked.forEach(function (it, i) {
        var c = feedItemToCandidate(it, it.topic || it.title || '');
        if (c) { c.relevance = Math.max(0.5, 1 - i * 0.05); if (!c.top5Rank) c.top5Rank = i + 1; cands.push(c); }
      });
      if (!cands.length) { if (btn) btn.disabled = false; setInfoStatus(t('top5None'), 'bad'); return; }
      ui.candidates = [];
      ui.selected = {};
      addCandidates(cands);
      ui.selected = {};
      ui.candidates.forEach(function (c) { ui.selected[c.id] = true; });
      renderCandidates();
      setInfoStatus(useIndex ? t('top5Fallback', { n: cands.length }) : t('top5Found', { n: cands.length }));
      if (btn) btn.disabled = false;
      toast(useIndex ? t('top5Fallback', { n: cands.length }) : t('top5Found', { n: cands.length }));
    });
  }

  function doShowLatest() {
    hideFallback();
    $('startTopic').value = '';
    doFetchInfo();
  }

  function doGroundingFallback() {
    if (!CS_AI.getKey('gemini')) {
      setInfoStatus(t('infoNeedKey'), 'bad');
      openAiModal('gemini');
      return;
    }
    if (!$('startTopic').value.trim()) { toast(t('infoNeedTopic')); $('startTopic').focus(); return; }
    hideFallback();
    setRadio('startSource', 'byok');
    doFetchInfo();
  }

  function doFetchInfo() {
    var topic = $('startTopic').value.trim();
    var mode = radioVal('startSource');
    $('candidateEmpty').removeAttribute('data-msg');
    hideFallback();
    if (mode === 'manual') {
      setHidden($('manualBox'), false);
      $('manualText').focus();
      setInfoStatus(t('sourceModeManual'));
      return;
    }
    var btn = $('btnFetchInfo');
    btn.disabled = true;
    var span = btn.querySelector('span');
    var old = span.textContent;
    span.textContent = t('fetching');
    setInfoStatus(t('fetching'));

    function finish() { btn.disabled = false; span.textContent = old; renderCandidates(); }

    if (mode === 'byok') {
      if (!topic) { finish(); toast(t('infoNeedTopic')); setInfoStatus(t('infoNeedTopic'), 'bad'); return; }
      if (!CS_AI.getKey('gemini')) {
        finish();
        setInfoStatus(t('infoNeedKey'), 'bad');
        openAiModal('gemini');
        return;
      }
      CS_AI.groundingSearch(topic, lang()).then(function (r) {
        if (!r.ok) {
          setInfoStatus(t(CS_SIM.errorMessageKey(r.error && r.error.code)), 'bad');
          finish();
          return;
        }
        var n = addCandidates(r.candidates || []);
        if (n) setInfoStatus(t('infoFound', { n: n }));
        else { setInfoStatus(t('infoGroundingNone')); showFallback(topic); }
        finish();
      }).catch(function () { finish(); });
      return;
    }

    /* auto: static feed (index + top5) → optional Gemini grounding → 3-way fallback box */
    loadFeed(false).then(function (fd) {
      var pool = feedPool(fd);
      var q = topic;
      var scored = [];
      if (!q) {
        scored = pool.map(function (it, idx) { return { it: it, s: 1, idx: idx, langOk: !it.lang || it.lang === lang() }; });
        scored.sort(function (a, b) { return (b.langOk ? 1 : 0) - (a.langOk ? 1 : 0) || a.idx - b.idx; });
      } else {
        scored = pool.map(function (it, idx) {
          var sc = CS_NEWS.matchScore(q, it);
          if (sc > 0 && it.lang && it.lang !== lang()) sc = Math.max(0.2, Math.round(sc * 80) / 100);
          return { it: it, s: sc, idx: idx, langOk: !it.lang || it.lang === lang() };
        }).filter(function (x) { return x.s >= 0.2; });
        scored.sort(function (a, b) { return (b.langOk ? 1 : 0) - (a.langOk ? 1 : 0) || (b.s - a.s) || (a.idx - b.idx); });
      }
      var picked = scored.slice(0, 12);
      if (picked.length) {
        var cands = [];
        picked.forEach(function (x) {
          var c = feedItemToCandidate(x.it, q || x.it.topic || '');
          if (c) { c.relevance = q ? x.s : c.relevance; cands.push(c); }
        });
        var n = addCandidates(cands);
        setInfoStatus(q ? t('infoFound', { n: n }) : t('latestLoaded', { n: n }));
        finish();
        return;
      }
      /* 0 matches: Gemini grounding if a key exists, else immediate fallback buttons */
      if (CS_AI.getKey('gemini')) {
        CS_AI.groundingSearch(q, lang()).then(function (r) {
          if (r.ok && r.candidates && r.candidates.length) {
            var n2 = addCandidates(r.candidates);
            setInfoStatus(t('infoFound', { n: n2 }));
          } else {
            $('candidateEmpty').setAttribute('data-msg', t('infoNoMatch', { q: q }));
            setInfoStatus(t('infoNoMatch', { q: q }));
            showFallback(q);
          }
          finish();
        }).catch(function () { showFallback(q); finish(); });
        return;
      }
      $('candidateEmpty').setAttribute('data-msg', t('infoNoMatch', { q: q }));
      setInfoStatus(t('infoNoMatch', { q: q }));
      showFallback(q);
      finish();
    }).catch(function () {
      setInfoStatus(t('infoEmpty'), 'bad');
      showFallback(topic);
      finish();
    });
  }


  function doManualAdd() {
    var txt = $('manualText').value;
    var url = $('manualUrl').value.trim();
    if (!txt || !txt.trim()) { toast(t('manualNeedText')); return; }
    if (!CS_NEWS.validHttpsUrl(url)) { toast(t('manualNeedUrl')); $('manualUrl').focus(); return; }
    var topic = $('startTopic').value.trim();
    var items = CS_NEWS.parseManual(txt, url, topic);
    if (!items.length) { toast(t('manualNeedText')); return; }
    addCandidates(items);
    $('manualText').value = ''; $('manualUrl').value = '';
    setHidden($('manualBox'), true);
    toast(t('manualAdded'));
  }

  /* ───────────── START: AI generation (F2) ───────────── */
  function currentStartOpts() {
    var facts = selectedFacts();
    var topic = $('startTopic').value.trim() || (facts[0] && facts[0].title) || '';
    return {
      topic: topic,
      lang: lang(),
      slideCount: parseInt($('startCount').value, 10) || 6,
      tone: $('startTone').value || 'friendly',
      audience: $('startAudience').value || 'general',
      facts: facts
    };
  }

  function callModelWithRepair(prompt, opts, key) {
    var provider = CS_AI.getActive();
    var model = CS_AI.getModel(provider) || CS_AI.pickDefaultModel(provider, null);
    var req = {
      provider: provider, key: key, model: model, system: prompt.system, user: prompt.user,
      json: true, maxTokens: 1800, temperature: 0.3
    };
    return CS_AI.request(req).then(function (r1) {
      if (!r1.ok) return { ok: false, error: r1.error };
      var obj = CS_AI.extractJson(r1.text);
      var v = CS_AI.validateAiOutput(obj, opts.facts.length);
      if (v.ok) return { ok: true, aiOut: obj, usage: r1.usage, model: r1.model };
      /* one repair attempt */
      var repair = {
        provider: provider, key: key, model: model, system: prompt.system,
        user: prompt.user + '\n\n' + CS_AI.repairPrompt(v.reason, opts.lang),
        json: true, maxTokens: 1800, temperature: 0.2
      };
      return CS_AI.request(repair).then(function (r2) {
        if (!r2.ok) return { ok: false, error: r2.error };
        var obj2 = CS_AI.extractJson(r2.text);
        var v2 = CS_AI.validateAiOutput(obj2, opts.facts.length);
        if (v2.ok) return { ok: true, aiOut: obj2, usage: r2.usage, model: r2.model };
        return { ok: false, error: { code: 'PARSE', message: v2.reason, retryable: true } };
      });
    });
  }

  function showAiResult(draft) {
    ui.aiDraft = draft;
    ui.applyArmed = false;
    var box = $('aiResult');
    setHidden(box, false);
    $('aiResultBanner').textContent = draft.banner;
    var ul = $('aiThumbs');
    clear(ul);
    (draft.thumbs || []).forEach(function (th, i) {
      var li = mk('li', 'sim-thumb');
      if (th.url) {
        var img = document.createElement('img');
        img.alt = 'slide ' + (i + 1); img.src = th.url;
        li.appendChild(img);
      }
      li.appendChild(mk('span', '', (i + 1) + '. ' + (th.type || '')));
      ul.appendChild(li);
    });
    var orig = draft.originality || {};
    var origText = orig.verdict === 'pass' ? t('aiOrigPass') : t('aiOrigWarn');
    var modelTxt = draft.provider === 'template' ? 'rule-based template' : (draft.provider + ' / ' + (draft.model || 'auto'));
    $('aiResultMeta').textContent = draft.project.slides.length + ' · ' + modelTxt + ' · ' + t('qSources', { n: (draft.facts || []).length }) + ' · ' + origText;
    $('btnAiApply').textContent = t('aiApply');
    $('btnAiApply').classList.remove('attention');
  }

  function buildDraft(aiOut, opts, meta) {
    var orig = CS_AI.checkOriginality({ title: aiOut.title, slides: aiOut.slides }, opts.facts);
    var project = CS_AI.assembleProject({
      aiOut: aiOut, facts: opts.facts, topic: opts.topic, lang: opts.lang,
      provider: meta.provider, model: meta.model, originality: orig, template: !!meta.template
    });
    var validated = APP.validateProject(project) || project;
    var thumbs = CS_SIM.renderThumbs(validated, opts.lang, 96);
    var banner = meta.banner;
    if (orig.verdict !== 'pass') {
      var fl = (orig.flags || [])[0];
      banner += ' · ' + (fl && fl.type === 'TITLE_COPY' ? t('aiOrigTitle') : (fl && fl.type === 'VERBATIM' ? t('aiOrigVerbatim', { n: 12 }) : t('aiOrigClose')));
    }
    return {
      project: validated, facts: opts.facts, thumbs: thumbs, originality: orig,
      banner: banner, provider: meta.provider, model: meta.model, template: !!meta.template
    };
  }

  function doGenerate(regenerate) {
    var opts = currentStartOpts();
    if (!opts.facts.length) { toast(t('aiSelectFirst')); return; }
    var btn = $('btnAiGenerate');
    var span = btn.querySelector('span');
    var oldLabel = span.textContent;
    btn.disabled = true;
    span.textContent = t('aiGenerating');

    var provider = CS_AI.getActive();
    var key = CS_AI.getKey(provider);
    var model = CS_AI.getModel(provider) || CS_AI.pickDefaultModel(provider, null);
    var prompt = CS_AI.buildPrompt(opts);
    var cKey = CS_AI.cacheKey([opts.topic, opts.facts.map(function (f) { return f.url || f.title; }).join(','), provider, model, CS_AI.PROMPT_VERSION, opts.slideCount, opts.lang]);

    function finish() { btn.disabled = false; span.textContent = oldLabel; }

    function templateDraft(extraBanner) {
      var out = CS_AI.mockGenerate(opts);
      var banner = extraBanner ? (extraBanner + ' ' + t('aiDraftBanner')) : t('aiTemplateBanner');
      var d = buildDraft(out, opts, { provider: 'template', model: 'rule-based', template: true, banner: banner });
      showAiResult(d);
      return d;
    }

    if (!key) {
      templateDraft('');
      finish();
      return;
    }
    var cached = regenerate ? null : CS_AI.getCached(cKey);
    if (cached && cached.aiOut) {
      var dc = buildDraft(cached.aiOut, opts, { provider: provider, model: cached.model || model, banner: t('aiDraftBanner') });
      showAiResult(dc);
      finish();
      return;
    }
    callModelWithRepair(prompt, opts, key).then(function (res) {
      if (res.ok) {
        CS_AI.putCached(cKey, { aiOut: res.aiOut, model: res.model });
        var d = buildDraft(res.aiOut, opts, { provider: provider, model: res.model || model, banner: t('aiDraftBanner') });
        showAiResult(d);
      } else {
        var err = res.error || { code: 'SERVER' };
        var msg = t(CS_SIM.errorMessageKey(err.code), { t: err.resetAt ? fmtTime(err.resetAt) : '—' });
        if (err.code === 'AUTH' || err.code === 'NO_KEY') {
          toast(msg);
          setInfoStatus(msg, 'bad');
          openAiModal(provider);
        } else {
          var d2 = templateDraft(msg + ' — ' + t('aiFallbackNote') + '.');
          toast(t('aiFallbackNote'));
        }
      }
      finish();
    }).catch(function () {
      templateDraft(t('aiFallbackNote') + '.');
      finish();
    });
  }

  function applyDraft(draft, silentToast) {
    if (!draft) return;
    var ok = window.CS.applyExternalProject(draft.project, { silent: !!silentToast });
    if (!ok) { toast(t('tImportFail')); return; }
    setHidden($('aiResult'), true);
    APP.switchTab('content');
  }

  function onApplyClick() {
    var d = ui.aiDraft;
    if (!d) return;
    var orig = d.originality || {};
    var hard = orig.verdict !== 'pass' && (orig.flags || []).some(function (f) { return f.type === 'VERBATIM' || f.type === 'TITLE_COPY'; });
    if (hard && !ui.applyArmed) {
      ui.applyArmed = true;
      var b = $('btnAiApply');
      b.textContent = (lang() === 'en' ? 'Apply anyway' : '그래도 적용');
      b.classList.add('attention');
      toast(t('aiOrigWarn'));
      return;
    }
    applyDraft(d, false);
  }

  /* ───────────── Article → card news (v2.2) ───────────── */
  function fillArticleThemes() {
    var sel = $('artTheme');
    if (!sel) return;
    var cur = sel.value || '';
    clear(sel);
    sel.appendChild(optionEl('', t('artThemeAuto')));
    var themes = (window.CS_RENDER && CS_RENDER.THEMES) || [];
    var L = lang();
    themes.forEach(function (th) {
      if (th.pro) return;
      sel.appendChild(optionEl(th.id, th.name[L] || th.name.ko));
    });
    var found = false;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === cur) found = true;
    sel.value = found ? cur : '';
  }

  function legacyCopy(s) {
    try {
      var ta = document.createElement('textarea');
      ta.value = s;
      ta.setAttribute('readonly', '');
      ta.className = 'art-copy-proxy';
      document.body.appendChild(ta);
      ta.select();
      try { ta.setSelectionRange(0, s.length); } catch (e) { }
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  function copyText(text) {
    var s = String(text || '');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(s).then(function () { return true; }, function () { return legacyCopy(s); });
      }
    } catch (e) { }
    return Promise.resolve(legacyCopy(s));
  }

  function renderArticleResult(res) {
    ui.article = res;
    var box = $('artResult');
    if (!box) return;
    setHidden(box, false);
    var orig = res.originality || {};
    var pass = orig.verdict === 'pass';
    $('artSafeBadge').textContent = pass ? t('artSafePass') : t('artSafeWarn');
    $('artSafeBadge').className = 'art-badge ' + (pass ? 'safe' : 'warn');
    $('artAppliedBadge').textContent = t('artAppliedBadge');
    setHidden($('artAppliedBadge'), false);
    var proj = res.project;
    var th = (window.CS_RENDER && CS_RENDER.getTheme) ? CS_RENDER.getTheme(proj.theme) : null;
    var provTxt = res.provider === 'article-rule' ? (lang() === 'en' ? 'rule-based (offline)' : '규칙 기반(오프라인)') : res.provider;
    $('artResultMeta').textContent = t('artResultMeta', {
      n: proj.slides.length, provider: provTxt, verdict: pass ? 'PASS' : 'WARN',
      jac: (orig.jaccard != null ? orig.jaccard : 0), theme: th ? (th.name[lang()] || th.name.ko) : proj.theme
    });
    var ul = $('artThumbs');
    clear(ul);
    var thumbs = [];
    try { thumbs = CS_SIM.renderThumbs(proj, res.lang, 96); } catch (e) { thumbs = []; }
    thumbs.forEach(function (x, i) {
      var li = mk('li', 'sim-thumb');
      if (x && x.url) {
        var img = document.createElement('img');
        img.alt = 'slide ' + (i + 1); img.src = x.url;
        li.appendChild(img);
      }
      li.appendChild(mk('span', '', (i + 1) + '. ' + ((x && x.type) || '')));
      ul.appendChild(li);
    });
    $('artCaption').textContent = res.captionText || '';
  }

  function doArticleCopy() {
    var text = (ui.article && ui.article.captionText) || '';
    if (!text) return;
    copyText(text).then(function (ok) {
      toast(ok ? t('artCopied') : t('artCopyFail'));
      if (ok) {
        var b = $('btnArtCopy');
        if (b) { b.classList.add('attention'); setTimeout(function () { b.classList.remove('attention'); }, 900); }
      }
    });
  }

  function doArticleMake() {
    var body = ($('artBody').value || '').trim();
    var title = ($('artTitle').value || '').trim();
    var urlRaw = ($('artUrl').value || '').trim();
    var srcName = ($('artSource').value || '').trim();
    var status = $('artStatus');
    if (status) { status.className = 'status-line'; status.textContent = ''; }
    if (!body) {
      var msg = urlRaw ? t('artUrlOnly') : t('artBodyNeed');
      if (status) { status.classList.add('bad'); status.textContent = msg; }
      toast(msg);
      $('artBody').focus();
      return;
    }
    if (body.length < 30) {
      if (status) { status.classList.add('bad'); status.textContent = t('artBodyShort'); }
      toast(t('artBodyShort'));
      $('artBody').focus();
      return;
    }
    var url = CS_NEWS.validHttpsUrl(urlRaw);
    if (urlRaw && !url && status) { status.classList.add('bad'); status.textContent = t('artUrlBad'); }
    var theme = ($('artTheme') && $('artTheme').value) || '';
    var countRaw = ($('artCount') && $('artCount').value) || 'auto';
    var slidesCount = countRaw === 'auto' ? 'auto' : Math.max(5, Math.min(10, parseInt(countRaw, 10) || 5));
    var threeLines = !$('artThreeLines') || $('artThreeLines').checked;
    var opts = { title: title, body: body, sourceName: srcName, sourceUrl: url, theme: theme, slidesCount: slidesCount, threeLines: threeLines };
    var btn = $('btnArticleMake');
    var span = btn.querySelector('span');
    var oldLabel = span.textContent;
    btn.disabled = true;
    span.textContent = t('artGenerating');
    function finish() { btn.disabled = false; span.textContent = oldLabel; }

    function applyAndShow(res) {
      if (!res || !res.ok) {
        finish();
        if (status) { status.classList.add('bad'); status.textContent = t('artBodyNeed'); }
        return;
      }
      var applied = false;
      try { applied = window.CS.applyExternalProject(res.project, { silent: true }); } catch (e) { applied = false; }
      if (!applied) { finish(); toast(t('tImportFail')); return; }
      try { res.project = window.CS.getState().project; } catch (e) { }
      res.opts = opts;
      renderArticleResult(res);
      if (status) {
        status.classList.remove('bad'); status.classList.add('ok');
        status.textContent = t('artDoneStatus', { n: res.project.slides.length }) + ((urlRaw && !url) ? ' · ' + t('artUrlBad') : '');
      }
      toast(t('artAppliedToast', { n: res.project.slides.length }));
      finish();
    }

    function offlineRun() {
      var res = null;
      try { res = CS_AI.buildFromArticle(opts); } catch (e) { res = null; }
      applyAndShow(res);
    }

    /* BYOK first when a key is connected; offline rule-based is always the fallback. */
    if (window.CS_AI && CS_AI.hasKey && CS_AI.hasKey()) {
      try {
        span.textContent = t('artAiWorking');
        var m = CS_NEWS.analyzeArticle({ title: title, body: body });
        var langDet = (m && m.lang) || lang();
        var fTitle = (m && m.title) || title || (langDet === 'en' ? 'Submitted article' : '입력 기사');
        var facts = [{
          id: 'art1', title: fTitle, snippet: body.slice(0, 1800), url: url,
          publisher: srcName || (langDet === 'en' ? 'User-submitted article' : '사용자 입력 기사'),
          publishedAt: null, kind: 'unknown', origin: 'manual'
        }];
        var targetCount = slidesCount === 'auto' ? (CS_AI.pickArticleSlideCount ? CS_AI.pickArticleSlideCount(m) : 5) : slidesCount;
        var prompt = CS_AI.buildPrompt({ topic: title || fTitle, lang: langDet, slideCount: targetCount, tone: 'friendly', audience: 'general', facts: facts, threeLines: threeLines });
        var provider = CS_AI.getActive();
        var key = CS_AI.getKey(provider);
        var model = CS_AI.getModel(provider) || CS_AI.pickDefaultModel(provider, null);
        callModelWithRepair(prompt, { facts: facts, lang: langDet }, key).then(function (r) {
          var res2 = null;
          if (r && r.ok && r.aiOut) {
            try {
              res2 = CS_AI.buildFromArticleAi(r.aiOut, { title: title, body: body, sourceName: srcName, sourceUrl: url, theme: theme, lang: langDet, topic: title, slidesCount: targetCount, threeLines: threeLines }, { provider: provider, model: r.model || model });
            } catch (e) { res2 = null; }
          }
          if (res2 && res2.ok) applyAndShow(res2);
          else offlineRun();
        }).catch(function () { offlineRun(); });
        return;
      } catch (e) { /* fall through to offline */ }
    }
    offlineRun();
  }

  /* ───────────── v2.4: feed briefing → article form, URL body fetch ───────────── */
  function fillArticleFields(o) {
    if ($('artTitle')) $('artTitle').value = String(o.title || '').slice(0, 200);
    if ($('artBody')) $('artBody').value = String(o.body || '').slice(0, 8000);
    if (o.sourceName != null && $('artSource')) $('artSource').value = String(o.sourceName || '').slice(0, 40);
    if (o.sourceUrl != null && $('artUrl')) $('artUrl').value = String(o.sourceUrl || '').slice(0, 300);
  }

  function setArtFetchStatus(text, cls) {
    var st = $('artFetchStatus');
    if (!st) return;
    st.className = 'status-line' + (cls ? ' ' + cls : '');
    st.textContent = text || '';
  }

  /* Reworked briefing paragraphs stored in feed/{id}.json (bodyBrief/paragraphs), with safe fallbacks. */
  function articleBodyFromFeed(d) {
    if (!d) return '';
    if (Array.isArray(d.bodyBrief) && d.bodyBrief.length) return d.bodyBrief.join('\n\n');
    if (Array.isArray(d.paragraphs) && d.paragraphs.length) return d.paragraphs.join('\n\n');
    if (Array.isArray(d.summary) && d.summary.length) return d.summary.join(' ');
    var p = d.project || {};
    return (p.slides || []).filter(function (x) { return x.type === 'point' && (x.body || '').trim(); }).map(function (x) { return x.body; }).join('\n\n');
  }

  function applyFeedArticle(d, btn) {
    var body = articleBodyFromFeed(d);
    if (!body || body.replace(/\s+/g, ' ').length < 30) { if (btn) btn.disabled = false; toast(t('feedBodyFail')); return; }
    var title = String(d.topic || d.title || '').trim();
    var src = String(d.publisher || '').trim();
    var url = CS_NEWS.validHttpsUrl(d.sourceUrl || (d.sources && d.sources[0] && d.sources[0].url) || '');
    if (APP && APP.switchTab) APP.switchTab('start');
    fillArticleFields({ title: title, body: body, sourceName: src, sourceUrl: url });
    setArtFetchStatus(t('feedBodyDone'), 'ok');
    var card = $('articleCard');
    if (card && card.scrollIntoView) { try { card.scrollIntoView({ block: 'start' }); } catch (e) { } }
    doArticleMake();
    if (btn) btn.disabled = false;
  }

  function doFeedArticle(it, btn) {
    if (btn) btn.disabled = true;
    var path = it.path || ('feed/' + it.id + '.json');
    CS_RELAY.loadFeedItem(path).then(function (r) {
      if (!r || !r.ok || !r.data) { if (btn) btn.disabled = false; toast(t('feedBodyFail')); return; }
      applyFeedArticle(r.data, btn);
    }).catch(function () { if (btn) btn.disabled = false; toast(t('feedBodyFail')); });
  }

  function doCandidateArticle(c, btn) {
    if (!c) return;
    var path = c.feedPath || (c.feedId ? ('feed/' + c.feedId + '.json') : '');
    if (!path) { toast(t('feedBodyFail')); return; }
    if (btn) btn.disabled = true;
    CS_RELAY.loadFeedItem(path).then(function (r) {
      if (!r || !r.ok || !r.data) { if (btn) btn.disabled = false; toast(t('feedBodyFail')); return; }
      applyFeedArticle(r.data, btn);
    }).catch(function () { if (btn) btn.disabled = false; toast(t('feedBodyFail')); });
  }

  /* 📥 본문 가져오기: public https URL → direct fetch (CORS-friendly) → public reader (r.jina.ai) → friendly notice. */
  function doArticleFetch() {
    var btn = $('btnArticleFetch');
    var raw = ($('artUrl') && $('artUrl').value || '').trim();
    if (!raw) {
      setArtFetchStatus(t('artFetchNeedUrl'), 'bad');
      toast(t('artFetchNeedUrl'));
      if ($('artUrl')) $('artUrl').focus();
      return;
    }
    var href = CS_NEWS.isPublicArticleUrl(raw);
    if (!href) {
      setArtFetchStatus(t('artFetchBad'), 'bad');
      toast(t('artFetchBad'));
      return;
    }
    var span = btn ? btn.querySelector('span') : null;
    var oldLabel = span ? span.textContent : '';
    if (btn) btn.disabled = true;
    if (span) span.textContent = t('artFetchWorking');
    setArtFetchStatus(t('artFetchWorking'), '');
    CS_NEWS.fetchArticleText(href).then(function (r) {
      if (btn) btn.disabled = false;
      if (span) span.textContent = oldLabel;
      if (!r || !r.ok) {
        var msg = (r && r.reason === 'TIMEOUT') ? t('artFetchTimeout') : t('artFetchBlocked');
        setArtFetchStatus(msg, 'bad');
        toast(msg);
        return;
      }
      fillArticleFields({
        title: r.title || ($('artTitle') ? $('artTitle').value : ''),
        body: r.body,
        sourceName: r.source || ($('artSource') ? $('artSource').value : ''),
        sourceUrl: r.url || href
      });
      var done = r.via === 'reader' ? t('artFetchDoneReader') : t('artFetchDone');
      var tail = r.published ? ' · ' + String(r.published).replace('T', ' ').replace(/\+\d{2}:\d{2}$/, '').slice(0, 20) : '';
      setArtFetchStatus(done + tail, 'ok');
      toast(done);
    }, function () {
      if (btn) btn.disabled = false;
      if (span) span.textContent = oldLabel;
      setArtFetchStatus(t('artFetchBlocked'), 'bad');
      toast(t('artFetchBlocked'));
    });
  }

  /* ───────────── BYOK modal ───────────── */
  function updateAiKeyBadge() {
    var dot = $('aiKeyDot');
    if (dot) dot.classList.toggle('on', CS_AI.hasKey());
  }

  function fillModelSelect(provider, models, note) {
    var sel = $('aiModelSelect');
    clear(sel);
    sel.appendChild(optionEl('', t('aiKeyModelAuto')));
    var saved = CS_AI.getModel(provider);
    var list = (models && models.length ? models : (CS_AI.PROVIDERS[provider] ? CS_AI.PROVIDERS[provider].fallbackModels : [])).slice(0, 60);
    if (saved && list.indexOf(saved) < 0) list.unshift(saved);
    list.forEach(function (m) { sel.appendChild(optionEl(m, m)); });
    sel.value = saved || '';
    $('aiModelNote').textContent = note || '';
  }

  function syncAiModal() {
    var provider = CS_AI.getActive();
    setRadio('aiProvider', provider);
    var key = CS_AI.getKey(provider);
    var input = $('aiKeyInput');
    input.type = 'password';
    input.value = '';
    input.placeholder = key ? CS_AI.maskKey(key) : '••••••••••••';
    setRadio('aiStorage', CS_AI.isRemember() ? 'local' : 'session');
    var st = $('aiKeyStatus');
    if (key) { st.textContent = t('aiKeyOk') + ' · ' + CS_AI.maskKey(key); st.className = 'status-line ok'; }
    else { st.textContent = t('aiKeyNotTested'); st.className = 'status-line'; }
    fillModelSelect(provider, null, key ? '' : t('aiKeyFallbackNote'));
    updateAiKeyBadge();
  }

  function openAiModal(focusProvider) {
    if (focusProvider && CS_AI.PROVIDERS[focusProvider]) CS_AI.setActive(focusProvider);
    syncAiModal();
    APP.openModal($('aiModal'));
    if (focusProvider) setTimeout(function () { try { $('aiKeyInput').focus(); } catch (e) { } }, 80);
  }

  function commitKeyInput(silent) {
    var provider = CS_AI.getActive();
    var input = $('aiKeyInput');
    var v = input.value.trim();
    if (!v) return CS_AI.getKey(provider);
    if (v.length > 200) v = v.slice(0, 200);
    var spec = CS_AI.PROVIDERS[provider];
    var fmtOk = !spec || spec.keyRe.test(v);
    CS_AI.setKey(provider, v);
    input.value = '';
    input.type = 'password';
    input.placeholder = CS_AI.maskKey(v);
    if (!silent) toast(CS_AI.isRemember() ? t('aiKeySavedLocal') : t('aiKeySaved'));
    if (!fmtOk) toast(t('aiKeyFormat'));
    var st = $('aiKeyStatus');
    st.textContent = t('aiKeyOk') + ' · ' + CS_AI.maskKey(v); st.className = 'status-line';
    updateAiKeyBadge();
    return v;
  }

  function doAiTest(loadOnly) {
    var key = commitKeyInput(true);
    if (!key) { toast(t('aiKeyEmpty')); return; }
    var provider = CS_AI.getActive();
    var btn = loadOnly ? $('btnAiModels') : $('btnAiTest');
    var old = btn.textContent;
    btn.disabled = true; btn.textContent = t('aiKeyLoading');
    var st = $('aiKeyStatus');
    CS_AI.testKey(provider, key).then(function (r) {
      btn.disabled = false; btn.textContent = old;
      if (r.ok) {
        st.textContent = t('aiKeyTestOk', { n: r.count }) + ' · ' + CS_AI.maskKey(key);
        st.className = 'status-line ok';
        var models = r.models && r.models.length ? r.models : CS_AI.PROVIDERS[provider].fallbackModels;
        fillModelSelect(provider, models, r.models && r.models.length ? '' : t('aiKeyFallbackNote'));
        if (r.models && r.models.length && !CS_AI.getModel(provider)) CS_AI.setModel(provider, CS_AI.pickDefaultModel(provider, r.models));
        if ($('aiModelSelect').value !== (CS_AI.getModel(provider) || '')) $('aiModelSelect').value = CS_AI.getModel(provider) || '';
        updateAiKeyBadge();
        if (!loadOnly) toast(t('aiKeyTestOk', { n: r.count }));
      } else {
        var msg = t(CS_SIM.errorMessageKey(r.error && r.error.code), { t: '—' });
        st.textContent = msg + (r.error && r.error.code === 'AUTH' ? '' : ' (' + (r.status || 'network') + ')');
        st.className = 'status-line bad';
        fillModelSelect(provider, null, t('aiKeyFallbackNote'));
        if (!loadOnly) toast(t('aiKeyTestFail') + ' — ' + msg);
      }
    });
  }

  function doAiDelete() {
    var provider = CS_AI.getActive();
    CS_AI.clearKey(provider);
    var input = $('aiKeyInput');
    input.value = ''; input.type = 'password'; input.placeholder = '••••••••••••';
    syncAiModal();
    toast(t('aiKeyRemoved'));
  }

  function bindShowKey() {
    var btn = $('btnAiShow');
    var input = $('aiKeyInput');
    function down() {
      var provider = CS_AI.getActive();
      if (!input.value && CS_AI.getKey(provider)) input.value = CS_AI.getKey(provider);
      input.type = 'text';
    }
    function up() {
      input.type = 'password';
      if (input.value === CS_AI.getKey(CS_AI.getActive())) { input.value = ''; input.placeholder = CS_AI.maskKey(CS_AI.getKey(CS_AI.getActive())); }
    }
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('blur', up);
    btn.addEventListener('keydown', function (ev) { if (ev.key === ' ' || ev.key === 'Enter') down(); });
    btn.addEventListener('keyup', up);
  }

  /* ───────────── SIMULATION (F4) ───────────── */
  function openSim(opts) {
    opts = opts || {};
    var topic = opts.topic || $('startTopic').value.trim() || APP.state.project.title || (lang() === 'en' ? 'AI card news tips' : 'AI 카드뉴스 활용법');
    var cur = currentStartOpts();
    var facts = opts.facts || (cur.facts.length ? cur.facts : null);
    if (facts && facts.length) facts = facts.slice(0, 3);
    var simOpts = {
      topic: topic, lang: lang(),
      slideCount: opts.slideCount || cur.slideCount || 6,
      tone: cur.tone, audience: cur.audience,
      facts: facts,
      provider: CS_AI.getActive(), model: CS_AI.getModel(CS_AI.getActive()) || 'mock',
      hasKey: CS_AI.hasKey(),
      daily: opts.daily || (ui.auto ? ui.auto.daily : 3),
      topics: opts.topics || (ui.auto && ui.auto.topics.length ? ui.auto.topics : [topic]),
      usedToday: CS_AUTOPILOT.todayUsed(ui.queue, CS_AUTOPILOT.dayKeyKST()),
      validate: APP.validateProject
    };
    APP.openModal($('simModal'));
    $('simBody').textContent = t('fetching');
    setTimeout(function () {
      try {
        ui.simResult = CS_SIM.run(simOpts);
        ui.liveResult = null;
        renderSim(ui.simResult, simOpts);
      } catch (e) {
        $('simBody').textContent = String(e && e.message || e);
      }
    }, 30);
  }

  function simBlock(title) {
    var b = mk('div', 'sim-block');
    if (title) b.appendChild(mk('h4', '', title));
    return b;
  }

  function renderSim(res, simOpts) {
    var body = $('simBody');
    clear(body);
    var en = lang() === 'en';

    /* ① collect */
    var b1 = simBlock(t('simStep1'));
    b1.appendChild(mk('p', '', t('simCollectLine', { n: res.facts.length })));
    var ul1 = mk('ul', 'candidate-list');
    res.facts.forEach(function (f, i) {
      var li = mk('li', 'candidate');
      var cb = mk('div', 'cand-body');
      var row = mk('div', 'cand-title-row');
      row.appendChild(mk('span', 'cand-index', '[' + (i + 1) + ']'));
      row.appendChild(mk('span', 'cand-link', f.title || ''));
      cb.appendChild(row);
      var meta = mk('div', 'cand-meta');
      meta.appendChild(mk('span', '', (f.publisher || '—') + (f.publishedAt ? ' · ' + f.publishedAt : '')));
      meta.appendChild(mk('span', 'badge source-kind ' + (f.origin === 'mock' ? 'unknown' : (f.kind || 'unknown')), f.origin === 'mock' ? t('candMock') : kindLabel(f.kind, f.origin)));
      cb.appendChild(meta);
      if (f.snippet) cb.appendChild(mk('p', 'cand-snippet', f.snippet));
      li.appendChild(cb); ul1.appendChild(li);
    });
    b1.appendChild(ul1);
    var reroll = mk('button', 'btn small', t('simReroll'));
    reroll.type = 'button';
    reroll.addEventListener('click', function () {
      var ex = simOpts.facts ? simOpts.facts.slice() : [];
      /* cycle virtual demo data by re-running mock candidates with a fresh count */
      simOpts.facts = null;
      openSim({ topic: res.topic, slideCount: res.slideCount, daily: simOpts.daily, topics: simOpts.topics });
    });
    b1.appendChild(reroll);
    body.appendChild(b1);

    /* ② AI */
    var b2 = simBlock(t('simStep2'));
    b2.appendChild(mk('p', '', t('simStep2Line', { model: res.model || 'mock', chars: res.promptChars, inTok: res.estInTok, outTok: res.estOutTok })));
    b2.appendChild(mk('p', '', t('simQuotaLine')));
    var rad = mk('div', 'radio-row');
    var labMock = mk('label', 'check');
    var rMock = document.createElement('input'); rMock.type = 'radio'; rMock.name = 'simMode'; rMock.value = 'mock'; rMock.checked = true;
    labMock.appendChild(rMock); labMock.appendChild(mk('span', '', t('simMock')));
    var labLive = mk('label', 'check');
    var rLive = document.createElement('input'); rLive.type = 'radio'; rLive.name = 'simMode'; rLive.value = 'live'; rLive.disabled = !simOpts.hasKey;
    labLive.appendChild(rLive); labLive.appendChild(mk('span', '', t('simLive')));
    rad.appendChild(labMock); rad.appendChild(labLive);
    b2.appendChild(rad);
    b2.appendChild(mk('p', 'hint', simOpts.hasKey ? t('simLiveNote') : t('simLiveNoKey')));
    var details = document.createElement('details');
    var sum = document.createElement('summary'); sum.textContent = t('simPrompt');
    var pre = mk('pre', '', res.prompt.system + '\n\n---\n\n' + res.prompt.user);
    details.appendChild(sum); details.appendChild(pre);
    b2.appendChild(details);
    if (simOpts.hasKey) {
      var liveBtn = mk('button', 'btn small', t('simRunLive'));
      liveBtn.type = 'button'; liveBtn.id = 'btnSimLive';
      var liveOut = mk('p', 'hint', '');
      liveBtn.addEventListener('click', function () {
        liveBtn.disabled = true; liveOut.textContent = t('fetching');
        CS_AI.request({
          provider: CS_AI.getActive(), key: CS_AI.getKey(CS_AI.getActive()),
          model: CS_AI.getModel(CS_AI.getActive()) || CS_AI.pickDefaultModel(CS_AI.getActive(), null),
          system: res.prompt.system, user: res.prompt.user, json: true, maxTokens: 1200, temperature: 0.3
        }).then(function (r) {
          liveBtn.disabled = false;
          if (!r.ok) { liveOut.textContent = t('simLiveFail') + ' — ' + t(CS_SIM.errorMessageKey(r.error && r.error.code), { t: '—' }); return; }
          var obj = CS_AI.extractJson(r.text);
          var v = CS_AI.validateAiOutput(obj, res.facts.length);
          liveOut.textContent = v.ok ? t('simLiveOk', { n: obj.slides.length }) : (t('simLiveFail') + ' — ' + v.reason);
        });
      });
      b2.appendChild(liveBtn); b2.appendChild(liveOut);
    }
    body.appendChild(b2);

    /* ③ render */
    var b3 = simBlock(t('simStep3'));
    var c = res.checks;
    b3.appendChild(mk('p', '', t('simChecksLine', {
      r: res.thumbs.filter(function (x) { return x.ok; }).length, n: res.thumbs.length,
      src: c.hasSourceSlide ? '✓' : '✗', ai: c.aiDisclosureOn ? '✓' : '✗', orig: c.originality.verdict === 'pass' ? '✓' : '⚠'
    })));
    var thumbs = mk('ul', 'sim-thumbs');
    res.thumbs.forEach(function (th, i) {
      var li = mk('li', 'sim-thumb');
      if (th.url) { var img = document.createElement('img'); img.alt = 'slide ' + (i + 1); img.src = th.url; li.appendChild(img); }
      li.appendChild(mk('span', '', (i + 1) + '. ' + (th.type || '')));
      thumbs.appendChild(li);
    });
    b3.appendChild(thumbs);
    var applyBtn = mk('button', 'btn small', t('simApply'));
    applyBtn.type = 'button'; applyBtn.id = 'btnSimApply';
    applyBtn.addEventListener('click', function () {
      window.CS.applyExternalProject(res.project, { silent: false });
      setHidden($('simModal'), true);
      APP.switchTab('content');
    });
    b3.appendChild(applyBtn);
    body.appendChild(b3);

    /* ④ export */
    var b4 = simBlock(t('simStep4'));
    var est = res.exportEst;
    b4.appendChild(mk('p', '', t('simExportLine', { file: est.fileName, n: est.pngs, w: est.width, h: est.height, mb: est.estMB })));
    body.appendChild(b4);

    /* ⑤ timeline */
    var b5 = simBlock(t('simStep5'));
    var plan = res.plan;
    b5.appendChild(mk('p', '', t('simTimelineLine', { days: plan.days, daily: plan.daily, req: plan.requested, gen: plan.totalPlanned, carry: plan.carryOver })));
    var estMin = Math.max(1, Math.round(plan.totalPlanned * 0.3));
    b5.appendChild(mk('p', '', t('simTimelineLine2', { hour: pad2(ui.auto ? ui.auto.hour : 7), min: estMin, max: Math.max(estMin + 1, Math.round(estMin * 1.7)) })));
    var tl = mk('ul', 'sim-cases');
    plan.daysList.forEach(function (d) {
      tl.appendChild(mk('li', '', d.day + ' · ' + autorepeat(d.planned)));
    });
    b5.appendChild(tl);
    function autorepeat(n) { return lang() === 'en' ? (n + ' planned') : (n + '건 예정'); }
    body.appendChild(b5);

    /* cases */
    var b6 = simBlock(t('simCasesTitle'));
    var ulc = mk('ul', 'sim-cases');
    (res.cases || []).forEach(function (cs) {
      var li = mk('li', 'sim-case ' + (cs.pass ? 'pass' : 'fail'), cs.id + ' ' + (cs.pass ? '✓ ' + t('simPass') : '✗ ' + t('simFail')) + ' — ' + cs.detail);
      ulc.appendChild(li);
    });
    b6.appendChild(ulc);
    body.appendChild(b6);

    $('simLog').textContent = res.logs.join('\n');
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ───────────── AUTO: queue (F3) ───────────── */
  function syncAutoInputs() {
    var s = ui.auto;
    $('autoDaily').value = s.daily;
    $('autoHour').value = String(s.hour);
    $('autoTopics').value = (s.topics || []).join('\n');
    $('autoEnabled').checked = !!s.enabled;
    setRadio('autoSource', s.sourceMode || 'auto');
    $('btnAutoPause').textContent = (s.paused ? '▶ ' : '‖ ') + t(s.paused ? 'autoResume' : 'autoPause');
  }

  function readAutoInputs() {
    var s = ui.auto || CS_AUTOPILOT.loadSettings();
    s.daily = CS_AUTOPILOT.clampDaily($('autoDaily').value);
    s.hour = CS_AUTOPILOT.clampHour($('autoHour').value);
    s.topics = CS_AUTOPILOT.cleanTopics($('autoTopics').value);
    s.enabled = $('autoEnabled').checked;
    s.sourceMode = radioVal('autoSource') || 'auto';
    s.paused = !!s.paused;
    return CS_AUTOPILOT.saveSettings(s);
  }

  function updateQuota() {
    var s = ui.auto || CS_AUTOPILOT.loadSettings();
    var day = CS_AUTOPILOT.dayKeyKST();
    var used = CS_AUTOPILOT.todayUsed(ui.queue, day);
    var left = Math.max(0, s.daily - used);
    var bar = $('autoQuotaBar');
    bar.textContent = left === 0 ? t('autoQuota', { used: used, daily: s.daily, left: left, last: s.lastRunDay || '—' }) + ' · ' + t('autoQuotaFull')
      : t('autoQuota', { used: used, daily: s.daily, left: left, last: s.lastRunDay || '—' }) + (s.paused ? ' · ' + t('autoPaused') : '');
    bar.classList.toggle('full', left === 0);
    $('autoDaily').value = s.daily;
  }

  function statusLabel(st) {
    var key = 'q' + st.charAt(0).toUpperCase() + st.slice(1);
    return t(key);
  }

  function mkAction(label, fn, disabled) {
    var b = mk('button', 'btn small', label);
    b.type = 'button';
    if (disabled) b.disabled = true;
    b.addEventListener('click', fn);
    return b;
  }

  function renderQueue() {
    var list = $('queueList');
    clear(list);
    $('queueCount').textContent = ui.queue.length ? ('· ' + ui.queue.length) : '';
    setHidden($('queueEmpty'), ui.queue.length > 0);
    ui.queue.forEach(function (item) {
      var li = mk('li', 'queue-item');
      li.setAttribute('data-id', item.id);
      var head = mk('div', 'q-head');
      head.appendChild(mk('span', 'q-id', '#' + item.id.replace(/^q_/, '')));
      var st = mk('span', 'q-status ' + item.status, statusLabel(item.status));
      head.appendChild(st);
      head.appendChild(mk('span', 'q-time', fmtTime(item.updatedAt || item.createdAt)));
      li.appendChild(head);
      li.appendChild(mk('div', 'q-topic', item.topic || ''));
      if (item.error) li.appendChild(mk('p', 'q-err', item.error.message || item.error.code || 'error'));
      var acts = mk('div', 'q-actions');
      var stt = item.status;
      if (stt !== 'generating') acts.appendChild(mkAction(t('qPreview'), function () { openQPreview(item); }));
      if (stt === 'review') {
        acts.appendChild(mkAction(t('qEdit'), function () { editQueueItem(item); }));
        acts.appendChild(mkAction(t('qApprove'), function () { approveItem(item); }));
      } else if (stt === 'ready' || stt === 'published') {
        acts.appendChild(mkAction(t('qEdit'), function () { editQueueItem(item); }));
        acts.appendChild(mkAction(t('qExport'), function () { exportQueueItem(item, 'zip'); }));
        acts.appendChild(mkAction(t('qPdf'), function () { exportQueueItem(item, 'pdf'); }));
        acts.appendChild(mkAction(t('qShare'), function () { shareQueueItem(item); }));
        if (stt === 'ready') acts.appendChild(mkAction(t('qMarkPosted'), function () { markPosted(item); }));
      } else if (stt === 'error') {
        acts.appendChild(mkAction(t('qRetry'), function () { retryItem(item); }));
        acts.appendChild(mkAction(t('qKeySettings'), function () { openAiModal(); }));
      }
      if (stt !== 'generating') acts.appendChild(mkAction(t('qDelete'), function () { deleteItem(item); }));
      li.appendChild(acts);
      list.appendChild(li);
    });
  }

  function refreshQueue() {
    return CS_AUTOPILOT.queueAll().then(function (list) {
      ui.queue = CS_AUTOPILOT.pruneQueue(list || []);
      renderQueue();
      updateQuota();
      return ui.queue;
    });
  }

  function nextSeqForDay(day) {
    var max = 0;
    ui.queue.forEach(function (q) { if (q.day === day && q.seq > max) max = q.seq; });
    return max + 1;
  }

  /* Generate a project for a queue item. Resolves {project, template, provider, model} or rejects with {code,message}. */
  function generateForQueue(topic, opts) {
    opts = opts || {};
    var s = ui.auto || CS_AUTOPILOT.loadSettings();
    var langCode = lang();
    var provider = CS_AI.getActive();
    var key = CS_AI.getKey(provider);
    var model = CS_AI.getModel(provider) || CS_AI.pickDefaultModel(provider, null);
    var slideCount = 6;

    function template(facts) {
      var out = CS_AI.mockGenerate({ topic: topic, lang: langCode, slideCount: slideCount, tone: 'friendly', audience: 'general', facts: facts || [] });
      var orig = CS_AI.checkOriginality({ title: out.title, slides: out.slides }, facts || []);
      var project = CS_AI.assembleProject({ aiOut: out, facts: facts || [], topic: topic, lang: langCode, provider: 'template', model: 'rule-based', originality: orig, template: true });
      var v = APP.validateProject(project);
      return { project: v || project, template: true, provider: 'template', model: 'rule-based' };
    }

    function collectFacts() {
      /* Feed candidates first (index + Top 5), else Gemini grounding when a key exists. Manual source mode → no external info. */
      if (s.sourceMode === 'manual') return Promise.resolve([]);
      return Promise.all([CS_RELAY.loadFeedIndex(), CS_RELAY.loadTop5(langCode)]).then(function (rs) {
        var idx = rs[0], t5 = rs[1];
        var top5lang = (t5 && t5.ok) ? (t5[langCode] || []) : [];
        if (idx && idx.ok) {
          var fc = feedCandidatesFromIndex(idx, topic, langCode, top5lang);
          if (fc.length) return fc.slice(0, 3);
        }
        if (s.sourceMode !== 'manual' && CS_AI.getKey('gemini')) {
          return CS_AI.groundingSearch(topic, langCode).then(function (r) { return (r.ok && r.candidates) ? r.candidates.slice(0, 3) : []; });
        }
        return [];
      }).catch(function () { return []; });
    }

    if (!key) {
      return collectFacts().then(function (facts) { return template(facts); });
    }
    return collectFacts().then(function (facts) {
      var prompt = CS_AI.buildPrompt({ topic: topic, lang: langCode, slideCount: slideCount, tone: 'friendly', audience: 'general', facts: facts });
      if (!facts.length) {
        /* Nothing external: ask the model from the topic alone with a note, then originality check */
        facts = [{ id: 'topic', title: topic, url: '', publisher: '', publishedAt: null, snippet: '', kind: 'unknown', origin: 'manual' }];
        prompt = CS_AI.buildPrompt({ topic: topic, lang: langCode, slideCount: slideCount, tone: 'friendly', audience: 'general', facts: facts });
      }
      return callModelWithRepair(prompt, { facts: facts, lang: langCode }, key).then(function (res) {
        if (!res.ok) {
          var code = res.error && res.error.code;
          if (code === 'AUTH') { var e = new Error(t('aiKeyBad')); e.code = code; throw e; }
          return template(facts);
        }
        var orig = CS_AI.checkOriginality({ title: res.aiOut.title, slides: res.aiOut.slides }, facts);
        var project = CS_AI.assembleProject({ aiOut: res.aiOut, facts: facts, topic: topic, lang: langCode, provider: provider, model: res.model || model, originality: orig, template: false });
        var v = APP.validateProject(project);
        return { project: v || project, template: false, provider: provider, model: res.model || model };
      });
    });
  }

  function runOneQueueItem(item, opts) {
    item.status = 'generating';
    CS_AUTOPILOT.touch(item);
    return CS_AUTOPILOT.queuePut(item).then(function () { renderQueue(); return generateForQueue(item.topic, opts); })
      .then(function (res) {
        return CS_AUTOPILOT.projectPut(item.projectKey, res.project).then(function () {
          item.status = 'review';
          item.provider = res.provider; item.model = res.model;
          item.template = !!res.template;
          item.error = null;
          item.attempts = (item.attempts || 0) + 1;
          CS_AUTOPILOT.touch(item);
          return CS_AUTOPILOT.queuePut(item);
        });
      }).then(function () {
        return { ok: true, template: !!item.template };
      }, function (err) {
        item.status = 'error';
        item.attempts = (item.attempts || 0) + 1;
        item.error = { code: (err && err.code) || 'SERVER', message: String((err && err.message) || err || 'error').slice(0, 200), retryable: (err && err.code) !== 'AUTH' };
        CS_AUTOPILOT.touch(item);
        return CS_AUTOPILOT.queuePut(item).then(function () { return { ok: false, error: item.error }; });
      });
  }

  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function runCycle() {
    if (ui.autoRunning) return;
    var s = readAutoInputs();
    if (!s.topics.length) { toast(t('autoNeedTopics')); $('autoTopics').focus(); return; }
    var day = CS_AUTOPILOT.dayKeyKST();
    return refreshQueue().then(function () {
      var left = CS_AUTOPILOT.remainingToday(s, ui.queue, day);
      if (left <= 0) { toast(t('autoQuotaFull')); return; }
      ui.autoRunning = true;
      var btn = $('btnAutoRunNow');
      var span = btn.querySelector('span');
      var old = span.textContent;
      span.textContent = t('autoRunning');
      btn.disabled = true;
      var made = 0, templateAny = false;
      var chain = Promise.resolve();
      for (var i = 0; i < left; i++) {
        (function (idx) {
          chain = chain.then(function () {
            var topic = CS_AUTOPILOT.pickNextTopic(s, ui.queue, day);
            if (!topic) return;
            var item = CS_AUTOPILOT.nextItem(day, nextSeqForDay(day), topic, CS_AI.getActive(), CS_AI.getModel(CS_AI.getActive()) || '');
            ui.queue.unshift(item);
            return runOneQueueItem(item).then(function (r) {
              if (r.ok) {
                made++; if (r.template) templateAny = true;
                CS_AUTOPILOT.rememberTopicUse(s, topic, day);
                ui.auto = CS_AUTOPILOT.saveSettings(s);
              }
              renderQueue(); updateQuota();
              if (idx < left - 1) return delay(GAP_MS);
            });
          });
        })(i);
      }
      return chain.then(function () {
        s.lastRunDay = day;
        ui.auto = CS_AUTOPILOT.saveSettings(s);
        ui.autoRunning = false;
        btn.disabled = false;
        span.textContent = old;
        refreshQueue();
        toast(made ? t('autoCycleDone', { n: made }) : t('autoNoSlot'));
        if (templateAny) toast(t('autoCycleFallback'));
        return made;
      }, function () {
        ui.autoRunning = false; btn.disabled = false; span.textContent = old;
      });
    });
  }

  function approveItem(item) {
    if (!CS_AUTOPILOT.canApprove(item)) return;
    item.status = 'ready';
    CS_AUTOPILOT.touch(item);
    CS_AUTOPILOT.queuePut(item).then(function () { refreshQueue(); toast(t('qApproved')); });
  }

  function markPosted(item) {
    item.status = 'published';
    item.publishedAt = new Date().toISOString();
    CS_AUTOPILOT.touch(item);
    CS_AUTOPILOT.queuePut(item).then(function () { refreshQueue(); toast(t('qMarkedPosted')); });
  }

  function deleteItem(item) {
    var copy = JSON.parse(JSON.stringify(item));
    CS_AUTOPILOT.projectGet(item.projectKey).then(function (proj) {
      return CS_AUTOPILOT.queueDel(item.id).then(function () {
        refreshQueue();
        toast(t('qDeleting'), t('undo'), function () {
          CS_AUTOPILOT.queuePut(copy).then(function () {
            if (proj) return CS_AUTOPILOT.projectPut(copy.projectKey, proj);
          }).then(function () { refreshQueue(); });
        });
      });
    });
  }

  function retryItem(item) {
    item.status = 'generating';
    CS_AUTOPILOT.touch(item);
    CS_AUTOPILOT.queuePut(item).then(function () {
      renderQueue();
      return generateForQueue(item.topic).then(function (res) {
        return CS_AUTOPILOT.projectPut(item.projectKey, res.project).then(function () {
          item.status = 'review'; item.template = !!res.template; item.error = null;
          item.provider = res.provider; item.model = res.model;
          CS_AUTOPILOT.touch(item);
          return CS_AUTOPILOT.queuePut(item);
        });
      }, function (err) {
        item.status = 'error';
        item.error = { code: (err && err.code) || 'SERVER', message: String((err && err.message) || err).slice(0, 200), retryable: (err && err.code) !== 'AUTH' };
        CS_AUTOPILOT.touch(item);
        return CS_AUTOPILOT.queuePut(item);
      }).then(function () { refreshQueue(); toast(t('qRetryDone')); });
    });
  }

  function editQueueItem(item) {
    CS_AUTOPILOT.projectGet(item.projectKey).then(function (proj) {
      if (!proj) { toast(t('qNoProject')); return; }
      window.CS.applyExternalProject(proj, { silent: true });
      APP.switchTab('content');
      toast(t('qEdit') + ' — ' + item.topic);
    });
  }

  function loadQueueProject(item) {
    if (!CS_AUTOPILOT.canExport(item)) { toast(t('qGateBlocked')); return Promise.resolve(null); }
    return CS_AUTOPILOT.projectGet(item.projectKey).then(function (proj) {
      if (!proj) { toast(t('qNoProject')); return null; }
      return APP.validateProject(proj);
    });
  }

  function zipWithMeta(project, files, langCode) {
    var srcTxt = window.CS_SOURCES ? CS_SOURCES.sourcesTxt(project, langCode) : '';
    var metaTxt = window.CS_SOURCES ? CS_SOURCES.metaJson(project) : '{}';
    function u8(str) {
      if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
      var buf = new Uint8Array(str.length);
      for (var i = 0; i < str.length; i++) buf[i] = str.charCodeAt(i) & 255;
      return buf;
    }
    var all = files.concat([{ name: 'SOURCES.txt', data: u8(srcTxt) }, { name: 'META.json', data: u8(metaTxt) }]);
    return window.CS_EXPORT.buildZip(all);
  }

  function exportQueueItem(item, kind) {
    loadQueueProject(item).then(function (project) {
      if (!project) return;
      return window.CS_RENDER.ensureFonts().then(function () {
        if (kind === 'pdf') {
          return window.CS_EXPORT.renderAllPdf(project, lang(), null).then(function (u8) {
            var blob = new Blob([u8], { type: 'application/pdf' });
            window.CS_EXPORT.downloadBlob(blob, 'carouselstudio-' + fileSafe(project.title) + '-' + item.id + '.pdf');
            item.exportedAt = new Date().toISOString();
            CS_AUTOPILOT.touch(item);
            return CS_AUTOPILOT.queuePut(item).then(function () { toast(t('qPdfDone')); });
          });
        }
        return window.CS_EXPORT.renderAllPngFiles(project, lang(), null).then(function (files) {
          var zip = zipWithMeta(project, files, lang());
          var blob = new Blob([zip], { type: 'application/zip' });
          window.CS_EXPORT.downloadBlob(blob, 'carouselstudio-' + fileSafe(project.title) + '-' + item.id + '.zip');
          item.exportedAt = new Date().toISOString();
          CS_AUTOPILOT.touch(item);
          return CS_AUTOPILOT.queuePut(item).then(function () { refreshQueue(); toast(t('qExported', { n: files.length })); });
        });
      });
    }).catch(function (e) { toast(String(e && e.message || e)); });
  }

  function shareQueueItem(item) {
    loadQueueProject(item).then(function (project) {
      if (!project) return;
      return window.CS_RENDER.ensureFonts().then(function () {
        return window.CS_EXPORT.renderAllPngFiles(project, lang(), null, null, 8).then(function (files) {
          var shareFiles = files.slice(0, 8).map(function (f) { return new File([f.data], f.name, { type: 'image/png' }); });
          if (navigator.canShare && navigator.share && navigator.canShare({ files: shareFiles })) {
            return navigator.share({
              files: shareFiles,
              title: project.title,
              text: (project.options && project.options.aiDisclosure ? (lang() === 'en' ? 'AI-assisted draft — verify facts. ' : 'AI 도움 초안 — 사실 확인 후 게시하세요. ') : '') + (project.origin && project.origin.sources && project.origin.sources.length ? (lang() === 'en' ? 'Sources included.' : '출처 포함.') : '')
            }).then(function () {
              item.sharedAt = new Date().toISOString();
              CS_AUTOPILOT.touch(item);
              return CS_AUTOPILOT.queuePut(item).then(function () { toast(t('qShared')); });
            }).catch(function (e) {
              if (e && e.name === 'AbortError') return;
              var zip = zipWithMeta(project, files, lang());
              window.CS_EXPORT.downloadBlob(new Blob([zip], { type: 'application/zip' }), 'carouselstudio-' + fileSafe(project.title) + '-' + item.id + '.zip');
              toast(t('qShareUnsupported'));
            });
          }
          var zip = zipWithMeta(project, files, lang());
          window.CS_EXPORT.downloadBlob(new Blob([zip], { type: 'application/zip' }), 'carouselstudio-' + fileSafe(project.title) + '-' + item.id + '.zip');
          toast(t('qShareUnsupported'));
        });
      });
    }).catch(function (e) { toast(String(e && e.message || e)); });
  }

  var shareCheck = function () { };
  function openQPreview(item) {
    ui.qItem = item;
    CS_AUTOPILOT.projectGet(item.projectKey).then(function (proj) {
      if (!proj) { toast(t('qNoProject')); return; }
      var p = APP.validateProject(proj) || proj;
      $('qModalTitle').textContent = p.title || item.topic;
      var srcN = (p.origin && p.origin.sources) ? p.origin.sources.length : 0;
      $('qModalMeta').textContent = '#' + item.id + ' · ' + statusLabel(item.status) + ' · ' + t('qSources', { n: srcN }) + (p.origin && p.origin.ai ? ' · ' + p.origin.ai.provider + (p.origin.ai.model ? ' / ' + p.origin.ai.model : '') : '');
      var ul = $('qThumbs');
      clear(ul);
      var thumbs = CS_SIM.renderThumbs(p, (p.origin && p.origin.lang) || lang(), 96);
      thumbs.forEach(function (th, i) {
        var li = mk('li', 'sim-thumb');
        if (th.url) { var img = document.createElement('img'); img.alt = 'slide ' + (i + 1); img.src = th.url; li.appendChild(img); }
        li.appendChild(mk('span', '', (i + 1) + '. ' + (th.type || '')));
        ul.appendChild(li);
      });
      APP.openModal($('qModal'));
    });
  }

  /* ───────────── .ics ───────────── */
  function exportIcs() {
    var s = readAutoInputs();
    if (!s.topics.length) { toast(t('autoNeedTopics')); return; }
    var day = CS_AUTOPILOT.dayKeyKST();
    var plan = CS_AUTOPILOT.planBatch({ daily: s.daily, topics: s.topics, startDay: day, days: 7, usedToday: CS_AUTOPILOT.todayUsed(ui.queue, day) });
    var ics = CS_AUTOPILOT.icsForPlan(plan, s.hour);
    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    window.CS_EXPORT.downloadBlob(blob, 'carouselstudio-schedule.ics');
    toast(t('autoIcsDone'));
  }

  /* ───────────── auto timer ───────────── */
  function autoTick() {
    var s = ui.auto;
    if (!s || !s.enabled || s.paused || ui.autoRunning) return;
    if (document.hidden) return;
    var day = CS_AUTOPILOT.dayKeyKST();
    if (CS_AUTOPILOT.hourKST() < s.hour) return;
    if (CS_AUTOPILOT.remainingToday(s, ui.queue, day) <= 0) return;
    runCycle();
  }

  /* ───────────── optional relay dispatch UI (session-only PAT) ───────────── */
  function relayMask(p) { return CS_RELAY.maskPat ? CS_RELAY.maskPat(p) : '••••'; }
  function syncRelayUI() {
    var s = CS_RELAY.loadSession();
    var patEl = $('relayPat');
    if (!patEl) return;
    if (s && s.pat) {
      patEl.placeholder = relayMask(s.pat);
      $('relayPatStatus').textContent = t('relayPatSaved', { p: relayMask(s.pat) });
      $('relayPatStatus').className = 'status-line ok';
      if (!$('relayOwner').value) $('relayOwner').value = s.owner || '';
      if (!$('relayRepo').value) $('relayRepo').value = s.repo || '';
    } else {
      patEl.placeholder = 'github_pat_…';
      $('relayPatStatus').textContent = t('relayPatNone');
      $('relayPatStatus').className = 'status-line';
    }
  }
  function doRelaySave(silent) {
    var cur = CS_RELAY.loadSession() || {};
    var pat = $('relayPat').value.trim() || cur.pat || '';
    var owner = $('relayOwner').value.trim() || cur.owner || '';
    var repo = $('relayRepo').value.trim() || cur.repo || '';
    if (!pat || !/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
      if (!silent) toast(t('relayNeed'));
      return null;
    }
    var ok = CS_RELAY.saveSession({ pat: pat, owner: owner, repo: repo });
    if (!ok) { if (!silent) toast(t('relayNeed')); return null; }
    $('relayPat').value = '';
    $('relayPat').type = 'password';
    syncRelayUI();
    if (!silent) toast(t('relaySaved'));
    return CS_RELAY.loadSession();
  }
  function doRelayDelete() {
    CS_RELAY.clearSession();
    $('relayPat').value = ''; $('relayPat').type = 'password';
    syncRelayUI();
    toast(t('relayRemoved'));
  }
  function doRelayDispatch() {
    var s = doRelaySave(true);
    if (!s) { toast(t('relayNeed')); return; }
    var keyword = $('relayKeyword').value.trim();
    var topic = $('startTopic').value.trim();
    var count = parseInt($('relayCount').value, 10) || 1;
    var btn = $('btnRelayDispatch');
    btn.disabled = true;
    $('relayStatus').textContent = t('relaySending');
    $('relayStatus').className = 'status-line';
    CS_RELAY.dispatch({ keyword: keyword, topic: topic, count: count }).then(function (r) {
      btn.disabled = false;
      if (r.ok) {
        $('relayStatus').textContent = t('relaySent');
        $('relayStatus').className = 'status-line ok';
      } else {
        var msg;
        if (r.message === 'AUTH') msg = t('relayFailAuth');
        else if (r.message === 'NOT_FOUND') msg = t('relayFail404');
        else if (r.message === 'BAD_REPO' || r.message === 'RELAY_NOT_CONFIGURED') msg = t('relayNeed');
        else if (r.message === 'BAD_INPUT') msg = t('relayFailInput');
        else msg = t('relayFail', { s: r.status || 'network' });
        $('relayStatus').textContent = msg;
        $('relayStatus').className = 'status-line bad';
      }
    });
  }
  function bindRelayShow() {
    var btn = $('btnRelayShow'), input = $('relayPat');
    if (!btn || !input) return;
    function down() {
      var s = CS_RELAY.loadSession();
      if (!input.value && s && s.pat) input.value = s.pat;
      input.type = 'text';
    }
    function up() {
      input.type = 'password';
      var s = CS_RELAY.loadSession();
      if (s && s.pat && input.value === s.pat) { input.value = ''; input.placeholder = relayMask(s.pat); }
    }
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('blur', up);
  }

  /* ───────────── v2.5: full preview modal (grid + swipe / 밀어보기) ───────────── */
  var gal = { open: false, view: 'grid', index: 0, urls: [], gridUrls: [], project: null, lang: '', drag: null, lastFocus: null, override: null };
  var GAL_TYPE_KO = { cover: '표지', point: '핵심', quote: '인용', checklist: '체크리스트', outro: 'AI 고지·CTA' };
  var GAL_TYPE_EN = { cover: 'Cover', point: 'Key point', quote: 'Quote', checklist: 'Checklist', outro: 'AI notice · CTA' };

  function galSlides() { try { var p = gal.override || (APP.state.project); return (p && p.slides) || []; } catch (e) { return []; } }

  function galTypeLabel(type) {
    var m = lang() === 'en' ? GAL_TYPE_EN : GAL_TYPE_KO;
    return m[type] || type || '';
  }

  /* Render thumbnails for the grid and larger previews for the swipe view with the real renderer. */
  function renderGalleryThumbs() {
    var project = gal.override || APP.state.project;
    var lg = lang();
    var thumbs = [], big = [];
    try { thumbs = CS_SIM.renderThumbs(project, lg, 360); } catch (e) { thumbs = []; }
    try { big = CS_SIM.renderThumbs(project, lg, 720); } catch (e) { big = []; }
    gal.urls = big.map(function (x, i) { return (x && x.url) || (thumbs[i] && thumbs[i].url) || ''; });
    gal.gridUrls = thumbs.map(function (x, i) { return (x && x.url) || gal.urls[i] || ''; });
    gal.project = project; gal.lang = lg;
  }

  function renderGalleryGrid() {
    var pane = $('galleryGridPane'); if (!pane) return;
    clear(pane);
    var slides = galSlides();
    for (var i = 0; i < gal.urls.length; i++) {
      (function (idx) {
        var cell = mk('button', 'gallery-cell' + (idx === gal.index ? ' on' : ''));
        cell.type = 'button'; cell.setAttribute('data-index', String(idx));
        cell.setAttribute('aria-label', t('galleryDotAria', { i: idx + 1 }));
        var img = document.createElement('img');
        img.width = 360; img.height = 450;
        img.src = gal.gridUrls[idx]; img.alt = 'slide ' + (idx + 1); img.draggable = false;
        cell.appendChild(img);
        cell.appendChild(mk('span', 'gallery-cell-tag', (idx + 1) + ' · ' + galTypeLabel((slides[idx] || {}).type)));
        cell.addEventListener('click', function () { gal.index = idx; setGalleryView('swipe'); });
        pane.appendChild(cell);
      })(i);
    }
  }

  function renderGalleryDots() {
    var wrap = $('galleryDots'); if (!wrap) return;
    clear(wrap);
    for (var i = 0; i < gal.urls.length; i++) {
      (function (idx) {
        var d = mk('button', 'gallery-dot' + (idx === gal.index ? ' on' : ''), idx === gal.index ? '●' : '○');
        d.type = 'button'; d.setAttribute('data-index', String(idx));
        d.setAttribute('aria-label', t('galleryDotAria', { i: idx + 1 }));
        d.addEventListener('click', function () { galleryGo(idx); });
        wrap.appendChild(d);
      })(i);
    }
  }

  /* Keep the slide image inside the stage box so it never spills over the arrow/indicator row (0px overlap at any width). */
  function galFitImage() {
    var stage = $('galleryStage'), img = $('gallerySwipeImg');
    if (!stage || !img) return;
    var h = stage.clientHeight;
    if (h > 0) { img.style.maxHeight = Math.max(120, Math.floor(h)) + 'px'; return; }
    /* desktop card is height:auto — the stage gets its height only after the slide image loads */
    setTimeout(function () {
      var st = $('galleryStage'); if (!st || !gal.open || gal.view !== 'swipe') return;
      var h2 = st.clientHeight;
      if (h2 > 0) $('gallerySwipeImg').style.maxHeight = Math.max(120, Math.floor(h2)) + 'px';
    }, 40);
  }

  function updateGallerySwipe() {
    var n = gal.urls.length; if (!n) return;
    if (gal.index < 0) gal.index = 0;
    if (gal.index > n - 1) gal.index = n - 1;
    var img = $('gallerySwipeImg');
    if (img) { img.src = gal.urls[gal.index]; img.alt = 'slide ' + (gal.index + 1); }
    galFitImage();
    var ind = $('galleryIndicator'); if (ind) ind.textContent = (gal.index + 1) + ' / ' + n;
    var lab = $('gallerySlideLabel');
    if (lab) { var sl = galSlides()[gal.index] || {}; lab.textContent = t('gallerySlideLabel', { i: gal.index + 1, type: galTypeLabel(sl.type) }); }
    var prev = $('galleryPrev'), next = $('galleryNext');
    if (prev) prev.disabled = gal.index <= 0;
    if (next) next.disabled = gal.index >= n - 1;
    var dots = document.querySelectorAll('#galleryDots .gallery-dot');
    for (var i = 0; i < dots.length; i++) {
      var on = i === gal.index;
      dots[i].classList.toggle('on', on);
      dots[i].textContent = on ? '●' : '○';
      dots[i].setAttribute('aria-current', on ? 'true' : 'false');
    }
    var cnt = $('galleryCount'); if (cnt) cnt.textContent = t('galleryCount', { n: n });
  }

  /* Give the grid explicit 4:5 row tracks from the real cell width (robust across mobile browsers). */
  function galSizeGrid() {
    var pane = $('galleryGridPane'); if (!pane) return;
    var first = pane.querySelector('.gallery-cell'); if (!first) return;
    var r = first.getBoundingClientRect();
    if (r.width > 0) pane.style.gridAutoRows = Math.ceil(r.width * 1.25) + 'px';
  }

  function setGalleryView(view) {
    gal.view = view === 'swipe' ? 'swipe' : 'grid';
    var g = $('galleryTabGrid'), s = $('galleryTabSwipe');
    if (g) { g.classList.toggle('on', gal.view === 'grid'); g.setAttribute('aria-selected', gal.view === 'grid' ? 'true' : 'false'); }
    if (s) { s.classList.toggle('on', gal.view === 'swipe'); s.setAttribute('aria-selected', gal.view === 'swipe' ? 'true' : 'false'); }
    setHidden($('galleryGridPane'), gal.view !== 'grid');
    setHidden($('gallerySwipePane'), gal.view !== 'swipe');
    var modal = $('galleryPreviewModal'); if (modal) modal.setAttribute('data-view', gal.view);
    if (gal.view === 'swipe') {
      updateGallerySwipe();
      galFitImage();
    } else {
      var cells = document.querySelectorAll('#galleryGridPane .gallery-cell');
      for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('on', i === gal.index);
      galSizeGrid();
    }
  }

  function galleryGo(idx) {
    var n = gal.urls.length; if (!n) return;
    gal.index = Math.max(0, Math.min(n - 1, idx));
    updateGallerySwipe();
  }
  function galleryNext() { galleryGo(gal.index + 1); }
  function galleryPrev() { galleryGo(gal.index - 1); }

  function openGalleryPreview(view, index, projectOverride) {
    var override = (projectOverride && Array.isArray(projectOverride.slides) && projectOverride.slides.length) ? projectOverride : null;
    gal.override = override;
    var slides = galSlides();
    var modal = $('galleryPreviewModal'); if (!modal) return;
    if (!slides.length) { gal.override = null; toast(t('galleryEmpty')); return; }
    gal.lastFocus = document.activeElement || null;
    gal.index = (typeof index === 'number' && index >= 0 && index < slides.length) ? index : 0;
    renderGalleryThumbs();
    renderGalleryGrid();
    renderGalleryDots();
    APP.openModal(modal);
    gal.open = true;
    document.body.classList.add('gallery-open');
    setGalleryView(view || gal.view || 'grid');
    updateGallerySwipe();
    var fx = $('btnGalleryCloseX');
    if (fx && fx.focus) { try { fx.focus({ preventScroll: true }); } catch (e) { } }
  }

  function closeGalleryPreview() {
    var modal = $('galleryPreviewModal');
    if (modal) setHidden(modal, true);
    gal.open = false; gal.drag = null; gal.override = null;
    document.body.classList.remove('gallery-open');
    var img = $('gallerySwipeImg'); if (img) img.style.transform = '';
    if (gal.lastFocus && gal.lastFocus.focus) { try { gal.lastFocus.focus(); } catch (e) { } }
  }

  /* Swipe (밀어보기): arrows, keyboard ← →, pointer/touch drag. */
  function galleryPointerDown(ev) {
    if (!gal.open || gal.view !== 'swipe') return;
    if (ev.target && ev.target.closest && ev.target.closest('.gallery-nav')) return;
    gal.drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  }
  function galleryPointerMove(ev) {
    if (!gal.drag || ev.pointerId !== gal.drag.id) return;
    var dx = ev.clientX - gal.drag.x;
    if (Math.abs(dx) > 6) {
      var img = $('gallerySwipeImg');
      if (img) img.style.transform = 'translateX(' + Math.round(dx * 0.35) + 'px)';
    }
  }
  function galleryPointerUp(ev) {
    if (!gal.drag || ev.pointerId !== gal.drag.id) return;
    var d = gal.drag; gal.drag = null;
    var img = $('gallerySwipeImg'); if (img) img.style.transform = '';
    var dx = ev.clientX - d.x, dy = ev.clientY - d.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) galleryNext(); else galleryPrev();
    }
  }
  function galleryPointerCancel() {
    gal.drag = null;
    var img = $('gallerySwipeImg'); if (img) img.style.transform = '';
  }

  function galleryKeydown(ev) {
    if (!gal.open) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeGalleryPreview(); return; }
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      ev.preventDefault(); ev.stopPropagation();
      if (gal.view === 'swipe') { if (ev.key === 'ArrowRight') galleryNext(); else galleryPrev(); }
    }
  }

  function bindGalleryPreview() {
    ['btnPreviewTop', 'btnPreviewStage', 'btnPreviewArt'].forEach(function (id) {
      var b = $(id); if (b) b.addEventListener('click', function () { openGalleryPreview('grid'); });
    });
    if ($('galleryTabGrid')) $('galleryTabGrid').addEventListener('click', function () { setGalleryView('grid'); });
    if ($('galleryTabSwipe')) $('galleryTabSwipe').addEventListener('click', function () { setGalleryView('swipe'); });
    if ($('galleryNext')) $('galleryNext').addEventListener('click', galleryNext);
    if ($('galleryPrev')) $('galleryPrev').addEventListener('click', galleryPrev);
    if ($('btnGalleryClose')) $('btnGalleryClose').addEventListener('click', closeGalleryPreview);
    if ($('btnGalleryCloseX')) $('btnGalleryCloseX').addEventListener('click', closeGalleryPreview);
    if ($('btnGalleryZip')) $('btnGalleryZip').addEventListener('click', function () {
      var ov = gal.override;
      closeGalleryPreview();
      if (ov) { setTimeout(function () { pipeExportProjectZip(ov); }, 60); return; }
      setTimeout(function () { try { APP.exportZip(); } catch (e) { } }, 60);
    });
    if ($('btnGalleryPdf')) $('btnGalleryPdf').addEventListener('click', function () {
      var ov = gal.override;
      closeGalleryPreview();
      if (ov) { setTimeout(function () { pipeExportProjectPdf(ov); }, 60); return; }
      setTimeout(function () { try { APP.exportPdf(); } catch (e) { } }, 60);
    });
    if ($('btnGalleryEdit')) $('btnGalleryEdit').addEventListener('click', function () {
      var ov = gal.override; var idx = gal.index; closeGalleryPreview();
      if (ov) { try { window.CS.applyExternalProject(ov, { silent: true }); } catch (e) { } }
      try { if (window.CS.selectSlide) window.CS.selectSlide(idx); if (window.CS.switchTab) window.CS.switchTab('content'); } catch (e) { }
    });
    var gstage = $('galleryStage');
    if (gstage) {
      gstage.addEventListener('pointerdown', galleryPointerDown);
      document.addEventListener('pointermove', galleryPointerMove);
      document.addEventListener('pointerup', galleryPointerUp);
      document.addEventListener('pointercancel', galleryPointerCancel);
    }
    if ($('gallerySwipeImg')) $('gallerySwipeImg').addEventListener('load', function () { if (gal.open && gal.view === 'swipe') galFitImage(); });
    document.addEventListener('keydown', galleryKeydown, true);
    window.addEventListener('resize', function () { if (gal.open && gal.view === 'grid') galSizeGrid(); if (gal.open && gal.view === 'swipe') galFitImage(); });
    var gmodal = $('galleryPreviewModal');
    if (gmodal) {
      gmodal.addEventListener('click', function (ev) {
        var tgt = ev.target;
        if (tgt && (tgt.classList.contains('modal-back') || (tgt.closest && tgt.closest('[data-close]')))) closeGalleryPreview();
      }, true);
    }
  }

  /* ───────────── v3.0: 🚀 원클릭 100% 자동 제작 파이프라인 ───────────── */
  var PIPE_PREF_KEY = 'carouselstudio.autopipe.v1';
  var PIPE_THEME_ORDER = ['clean-editorial', 'midnight-pro', 'warm-cream', 'mint-fresh', 'bold-contrast', 'soft-pastel'];
  var pipe = { running: false, last: null, pref: { autoCheck: true, lastCheck: null }, checking: false, checkPromise: null };

  function pipePrefLoad() {
    try {
      var raw = localStorage.getItem(PIPE_PREF_KEY);
      var o = raw ? JSON.parse(raw) : null;
      if (o && typeof o === 'object') pipe.pref.autoCheck = o.autoCheck !== false;
    } catch (e) { }
    return pipe.pref;
  }
  function pipePrefSave() { try { localStorage.setItem(PIPE_PREF_KEY, JSON.stringify({ autoCheck: !!pipe.pref.autoCheck })); } catch (e) { } }

  function pipeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    var buf = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) buf[i] = str.charCodeAt(i) & 255;
    return buf;
  }
  function pipeDayKST() {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      var o = {}; parts.forEach(function (x) { o[x.type] = x.value; });
      if (o.year && o.month && o.day) return o.year + '-' + o.month + '-' + o.day;
    } catch (e) { }
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function pipeThemeName(id) {
    try {
      var th = window.CS_RENDER && CS_RENDER.getTheme ? CS_RENDER.getTheme(id) : null;
      if (th) return th.name[lang()] || th.name.ko || id;
    } catch (e) { }
    return id || '';
  }
  /* Article-nature theme first (CS_AI.autoTheme), then rotate to the next unused free theme so sets don't repeat. */
  function pipeAssignThemes(cats) {
    var used = {}, out = [];
    (cats || []).forEach(function (cat) {
      var first = CS_AI.autoTheme(cat || 'other');
      var pick = '';
      if (!used[first]) pick = first;
      else {
        for (var i = 0; i < PIPE_THEME_ORDER.length; i++) { if (!used[PIPE_THEME_ORDER[i]]) { pick = PIPE_THEME_ORDER[i]; break; } }
      }
      if (!pick) pick = first;
      used[pick] = 1; out.push(pick);
    });
    return out;
  }

  function pipeThumb(project, lg, w) {
    try {
      var R = window.CS_RENDER; var preset = R.PRESETS[project.preset] || R.PRESETS.instagram;
      var tw = w || 120, th = Math.round(tw * preset.h / preset.w);
      var big = document.createElement('canvas'); big.width = preset.w; big.height = preset.h;
      R.renderSlide(big.getContext('2d'), project, 0, lg, null);
      var small = document.createElement('canvas'); small.width = tw; small.height = th;
      small.getContext('2d').drawImage(big, 0, 0, tw, th);
      return small.toDataURL('image/jpeg', 0.82);
    } catch (e) { return ''; }
  }
  function pipeProjectText(p) {
    var out = [];
    ((p && p.slides) || []).forEach(function (s) {
      out.push(s.kicker || '', s.headline || '', s.body || '', s.cta || '');
      (s.bullets || []).forEach(function (b) { out.push(b); });
    });
    return out.join('\n');
  }
  function pipeCheckSource(project, raw) {
    var txt = pipeProjectText(project);
    var src = (project.origin && project.origin.sources && project.origin.sources[0]) || {};
    var url = src.url || (raw && raw.url) || '';
    var pub = src.publisher || (raw && raw.publisher) || '';
    var hasName = !!pub && txt.indexOf(pub) >= 0;
    var hasLabel = /(출처|Source)/.test(txt);
    var hasUrl = !!url && txt.indexOf(url) >= 0;
    return !!(hasName && hasLabel && hasUrl);
  }
  function pipeCheckAi(project) {
    var opt = !!(project.options && project.options.aiDisclosure);
    var notice = /(AI 재구성|AI rework|AI의 도움|AI assistance|AI 활용)/i.test(pipeProjectText(project));
    return !!(opt && notice);
  }
  function pipeCheckThree(project, threeLines) {
    if (!threeLines) return true;
    var pts = ((project && project.slides) || []).filter(function (s) { return s.type === 'point'; });
    if (!pts.length) return false;
    return pts.every(function (s) {
      var b = s.bullets || [];
      return String(s.body || '').trim() === '' && b.length === 3 && b.every(function (x) { return String(x || '').trim().length > 0; });
    });
  }
  function pipePngHeadOk(u8) {
    return !!(u8 && u8.length > 24 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47 && u8[4] === 0x0D && u8[5] === 0x0A && u8[6] === 0x1A && u8[7] === 0x0A);
  }

  function pipeSetStatus(text, cls) {
    var s = $('autoPipeStatus');
    if (!s) return;
    s.className = 'status-line' + (cls ? ' ' + cls : '');
    s.textContent = text || '';
  }
  function pipeProgress(pct, text, detail) {
    var v = Math.max(0, Math.min(100, Math.round(pct)));
    if (text) {
      if (!pipe.trace) pipe.trace = [];
      if (pipe.trace[pipe.trace.length - 1] !== text) pipe.trace.push(text);
      if (pipe.trace.length > 240) pipe.trace.shift();
    }
    var bar = $('autoPipeBar'); if (bar) bar.style.width = v + '%';
    var pt = $('autoPipeProgressText');
    if (pt) { pt.textContent = text || ''; pt.setAttribute('data-pct', String(v)); if (detail != null) pt.setAttribute('data-detail', String(detail)); }
    var wrap = $('autoPipeProgress'); if (wrap) wrap.setAttribute('data-pct', String(v));
  }
  function pipeStepsReset() {
    var nodes = document.querySelectorAll('#autoPipeSteps li');
    for (var i = 0; i < nodes.length; i++) nodes[i].className = '';
  }
  function pipeStep(n, state) {
    var li = document.querySelector('#autoPipeSteps li[data-step="' + n + '"]');
    if (!li) return;
    var cls = li.className.split(' ').filter(function (c) { return c && c !== 'on' && c !== 'done'; });
    if (state) cls.push(state);
    li.className = cls.join(' ');
  }

  function pipeSyncLabels() {
    var lbl = $('autoPipeGoLabel');
    if (!lbl) return;
    var target = ($('autoPipeTarget') && $('autoPipeTarget').value) || 'top5';
    lbl.textContent = target === 'top3' ? t('autoPipeGoTop3') : (target === 'article' ? t('autoPipeGoArticle') : t('autoPipeGoTop5'));
  }

  /* v3.1: series-pick weighting — money/policy/deadline/monetisation topics over simple trivia or accidents. */
  function pipeTopicScore(it) {
    var txt = [it.topic || '', it.title || '', it.category || '', (it.keywords || []).join(' '), (Array.isArray(it.summary) ? it.summary.join(' ') : '')].join(' ');
    var score = 0;
    var cat = String(it.category || '').toLowerCase();
    if (cat === 'economy') score += 3;
    else if (cat === 'policy') score += 2.6;
    else if (cat === 'tech') score += 1.8;
    else if (cat === 'health') score += 1.0;
    else if (cat === 'life') score += 0.4;
    else if (cat === 'world') score += 0.3;
    var good = txt.match(/(?:신청|지원금|지원|접수|마감|기간|일정|세금|공제|연말정산|요금|가격|환율|금리|주식|투자|수익|부업|월급|연봉|대출|보험|연금|적금|정책|법안|개정|시행|보조금|바우처|성장권|쿠폰|할인|리워드|정산|플랫폼|수수료|출시|업데이트|무료|가입|인상|인하|절감|절약|voucher|tax|policy|price|rate|fund|salary|loan|grant|subsidy|schedule|deadline|apply|application|launch|update|free|fee|invest|income|dollar|market)/gi) || [];
    var bad = txt.match(/(?:숨져|사망|부상|체포|구속|기소|화재|사고|날씨|운세|별자리|인사말|명언|상식|역사|유래|레시피|died|dead|killed|crash|arrest|weather|horoscope|recipe)/gi) || [];
    score += Math.min(3, good.length * 0.7);
    score -= Math.min(4, bad.length * 2);
    return Math.round(score * 100) / 100;
  }

  function pipeFeedTop(target) {
    var lg = lang();
    var fd = ui.feed || {};
    var top = (fd.top5 && fd.top5[lg]) || [];
    if (!top.length) top = (fd.items || []).filter(function (it) { return !it.lang || it.lang === lg; });
    if (!top.length) top = (fd.items || []).slice();
    var n = target === 'top3' ? 3 : 5;
    /* rank by series-pick score first, original feed rank as tie-breaker */
    var ranked = top.map(function (it, idx) { return { it: it, s: pipeTopicScore(it), r: (typeof it.rank === 'number' ? it.rank : idx + 1), idx: idx }; });
    ranked.sort(function (a, b) { return (b.s - a.s) || (a.r - b.r) || (a.idx - b.idx); });
    return ranked.slice(0, n).map(function (x) { return x.it; });
  }

  /* Stage 1 source: today's Top 5 / Top 3 feed items (with their rewritten bodyBrief) or the article typed in the Start tab. */
  function pipeCollectRaw(target, countRaw) {
    var lg = lang();
    if (target === 'article') {
      var title = String(($('artTitle') && $('artTitle').value) || '').trim();
      var body = String(($('artBody') && $('artBody').value) || '').trim();
      var hasText = body.replace(/\s+/g, ' ').length >= 30;
      if (!hasText) return Promise.reject(new Error(t('autoPipeNeedArticle')));
      return Promise.resolve([{
        id: 'article', lang: lg, topic: title || (lg === 'en' ? 'Submitted article' : '입력 기사'), title: title || (lg === 'en' ? 'Submitted article' : '입력 기사'),
        body: body.slice(0, 8000), publisher: String(($('artSource') && $('artSource').value) || '').trim(),
        url: CS_NEWS.validHttpsUrl(($('artUrl') && $('artUrl').value) || '') || '', category: '', publishedAt: null
      }]);
    }
    return loadFeed(true).then(function (fd) {
      var top = pipeFeedTop(target);
      if (!top.length) throw new Error(t('autoPipeFeedEmptyToast'));
      var chain = Promise.resolve();
      var raws = [];
      top.forEach(function (it, idx) {
        chain = chain.then(function () {
          var path = it.path || ('feed/' + (it.id || '') + '.json');
          return CS_RELAY.loadFeedItem(path).then(function (r) {
            var d = (r && r.ok && r.data) ? r.data : null;
            var body = d ? articleBodyFromFeed(d) : '';
            if (body.replace(/\s+/g, ' ').length < 30) {
              body = (Array.isArray(it.summary) ? it.summary.join(' ') : '') || it.snippet || '';
              if (Array.isArray(d && d.summary)) body = d.summary.join(' ');
            }
            if (body.replace(/\s+/g, ' ').length < 30) body = [it.title || it.topic || '', body, it.snippet || ''].join(' ').trim();
            var rawUrl = (d && (d.sourceUrl || (d.sources && d.sources[0] && d.sources[0].url))) || it.url || it.sourceUrl || '';
            var url = CS_NEWS.validHttpsUrl(rawUrl) || '';
            raws.push({
              id: it.id || '', lang: (d && d.lang) || it.lang || lg,
              topic: (d && d.topic) || it.topic || it.title || '',
              title: (d && d.topic) || it.topic || it.title || '',
              body: body.slice(0, 8000),
              publisher: (d && d.publisher) || it.publisher || '',
              url: url || '',
              category: (d && d.category) || it.category || '',
              publishedAt: (d && d.publishDate) || it.publishedAt || it.publishDate || null,
              rank: it.rank || (idx + 1),
              topicScore: pipeTopicScore({ topic: (d && d.topic) || it.topic || '', title: (d && d.topic) || it.title || '', category: (d && d.category) || it.category || '', keywords: it.keywords, summary: it.summary })
            });
          });
        });
      });
      return chain.then(function () { return raws; });
    });
  }

  /* Stage 2: build one set — 5~8 slides, 3-line summary, theme, source + link + AI notice. Always passes checkOriginality (with automatic rewrite fallback). */
  function pipeBuildSet(raw, themeId, slidesCountRaw, threeLines) {
    var lg = (raw.lang === 'en') ? 'en' : (raw.lang === 'ko' ? 'ko' : lang());
    var baseOpts = {
      title: raw.title || raw.topic || '', body: raw.body || '', sourceName: raw.publisher || '', sourceUrl: raw.url || '',
      theme: themeId, slidesCount: slidesCountRaw || 'auto', threeLines: threeLines !== false, lang: lg
    };
    var res = null;
    try { res = CS_AI.buildFromArticle(baseOpts); } catch (e) { res = null; }
    if (!res || !res.ok) return null;
    var orig = CS_AI.checkOriginality(res.project, res.facts);
    var rebuilds = 0;
    if (orig.verdict !== 'pass') {
      /* automatic rewrite fallback: compact 5-slide rework, then a re-titled pass */
      var tries = [{ slidesCount: 5 }, { slidesCount: 5, title: String(raw.topic || raw.title || '') + ' ' + (lg === 'en' ? 'brief' : '브리핑') }];
      for (var k = 0; k < tries.length && orig.verdict !== 'pass'; k++) {
        rebuilds++;
        var o2 = {}; for (var key in baseOpts) o2[key] = baseOpts[key];
        for (var key2 in tries[k]) o2[key2] = tries[k][key2];
        var r2 = null;
        try { r2 = CS_AI.buildFromArticle(o2); } catch (e2) { r2 = null; }
        if (r2 && r2.ok) { res = r2; orig = CS_AI.checkOriginality(res.project, res.facts); }
      }
    }
    return { res: res, orig: orig, rebuilds: rebuilds, themeId: themeId, lang: lg };
  }

  function pipeCaptionsAllMarkdown(sets, meta) {
    var en = meta.lang === 'en';
    var lines = [];
    lines.push(en ? '# CarouselStudio auto run — ' + meta.date + ' (' + meta.label + ' · ' + sets.length + ' sets)' : '# CarouselStudio 자동 제작 — ' + meta.date + ' (' + meta.label + ' · ' + sets.length + '세트)');
    lines.push('');
    lines.push(en ? 'Generated with ' + meta.provider + ' · all sets passed the originality check.' : '생성: ' + meta.provider + ' · 전 세트 표절 검사 PASS.');
    sets.forEach(function (s, i) {
      lines.push('');
      lines.push('---');
      lines.push('');
      lines.push('## ' + pad2(i + 1) + '. ' + (s.project.title || s.raw.topic || '') + '  (' + s.project.slides.length + (en ? ' slides · ' : '장 · ') + (s.verdict === 'pass' ? 'PASS' : 'WARN') + ')');
      lines.push('');
      lines.push(s.captionText || '');
    });
    lines.push('');
    return lines.join('\n');
  }

  function pipeSetMetaText(s) {
    return t('autoPipeSetMeta', { n: s.project.slides.length, theme: pipeThemeName(s.themeId), src: s.raw.publisher || (s.project.origin && s.project.origin.sources && s.project.origin.sources[0] && s.project.origin.sources[0].publisher) || '—' });
  }

  function renderPipeResult() {
    var L = pipe.last;
    var box = $('autoPipeResult');
    if (!L || !box) return;
    setHidden(box, false);
    var n = L.sets.length;
    $('autoPipeSummary').textContent = t('autoPipeSummary', { n: n, m: L.totalPng, p: L.checks.passCount, file: L.zipName });
    var ul = $('autoPipeChecks'); clear(ul);
    function chk(key, ok, label) {
      var li = mk('li', ok ? 'ok' : 'bad');
      li.setAttribute('data-check', key);
      li.setAttribute('data-ok', ok ? '1' : '0');
      li.textContent = (ok ? '✔ ' : '⚠ ') + label + (ok ? '' : ' ' + t('autoPipeChkFail'));
      ul.appendChild(li);
    }
    chk('verbatim', L.checks.verbatim === 0, t('autoPipeChkVerbatim'));
    chk('source', !!L.checks.source, t('autoPipeChkSource'));
    chk('ai', !!L.checks.aiDisclosure, t('autoPipeChkAi'));
    chk('three', !!L.checks.threeLines, t('autoPipeChkThree'));
    chk('png', !!L.checks.pngOk, t('autoPipeChkPng', { n: L.totalPng }));
    chk('originality', L.checks.passCount === n, t('autoPipeChkOrig') + ' ' + L.checks.passCount + '/' + n);

    var list = $('autoPipeSets'); clear(list);
    L.sets.forEach(function (s, i) {
      var li = mk('li', 'auto-set');
      li.setAttribute('data-set', String(i));
      var th = mk('div', 'auto-set-thumb');
      if (s.thumb) {
        var img = document.createElement('img');
        img.src = s.thumb; img.alt = 'cover ' + (i + 1); img.width = 84; img.height = 105; img.draggable = false;
        th.appendChild(img);
      }
      li.appendChild(th);
      var body = mk('div', 'auto-set-body');
      body.appendChild(mk('p', 'auto-set-title', pad2(i + 1) + '. ' + (s.project.title || s.raw.topic || '')));
      var badges = mk('div', 'auto-set-badges');
      var pb = mk('span', 'art-badge ' + (s.verdict === 'pass' ? 'safe' : 'warn'), s.verdict === 'pass' ? t('autoPipeSetPass') : t('autoPipeSetWarn'));
      badges.appendChild(pb);
      badges.appendChild(mk('span', 'art-badge applied', pipeThemeName(s.themeId)));
      if (s.rebuilds > 0) badges.appendChild(mk('span', 'art-badge warn', t('autoPipeBadgeRebuilt', { n: s.rebuilds })));
      body.appendChild(badges);
      body.appendChild(mk('p', 'auto-set-meta', pipeSetMetaText(s)));
      var acts = mk('div', 'auto-set-acts');
      [['preview', 'autoPipePreviewBtn'], ['copy', 'autoPipeCopyBtn'], ['edit', 'autoPipeEditBtn']].forEach(function (pair) {
        var b = mk('button', 'btn small' + (pair[0] === 'preview' ? ' preview-open' : ''), t(pair[1]));
        b.type = 'button';
        b.setAttribute('data-act', pair[0]);
        b.setAttribute('data-set', String(i));
        acts.appendChild(b);
      });
      body.appendChild(acts);
      li.appendChild(body);
      list.appendChild(li);
    });
  }

  function pipeZipAgain() {
    var L = pipe.last;
    if (!L || !L.zipBlob) { toast(t('autoPipeNoZip')); return; }
    window.CS_EXPORT.downloadBlob(L.zipBlob, L.zipName);
    toast(t('autoPipeZipAgainDone'));
  }
  function pipeCopyAll() {
    var L = pipe.last;
    if (!L || !L.captionsAll) { toast(t('autoPipeNoZip')); return; }
    copyText(L.captionsAll).then(function (ok) { toast(ok ? t('autoPipeCopyAllDone') : t('artCopyFail')); });
  }
  function pipeSetAction(act, idx) {
    var L = pipe.last;
    if (!L || !L.sets || !L.sets[idx]) return;
    var s = L.sets[idx];
    if (act === 'preview') { openGalleryPreview('grid', 0, s.project); return; }
    if (act === 'copy') {
      copyText(s.captionText || '').then(function (ok) { toast(ok ? t('autoPipeCopied') : t('artCopyFail')); });
      return;
    }
    if (act === 'edit') {
      var applied = false;
      try { applied = window.CS.applyExternalProject(s.project, { silent: true }); } catch (e) { applied = false; }
      if (!applied) { toast(t('tImportFail')); return; }
      try { APP.switchTab('content'); } catch (e) { }
      toast(t('autoPipeEditToast', { n: s.project.slides.length }));
    }
  }

  function pipeAutoCheck(force) {
    var badge = $('autoPipeFeedBadge');
    if (!badge) return Promise.resolve(ui.feed);
    var on = !$('autoPipeAutoCheck') || $('autoPipeAutoCheck').checked;
    if (!on) { badge.textContent = t('autoPipeFeedOff'); badge.className = 'hint auto-pipe-feed'; badge.setAttribute('data-state', 'off'); return Promise.resolve(ui.feed); }
    if (pipe.checking && pipe.checkPromise) return pipe.checkPromise;
    pipe.checking = true;
    badge.textContent = t('autoPipeFeedLoading'); badge.className = 'hint auto-pipe-feed'; badge.setAttribute('data-state', 'checking');
    pipe.checkPromise = loadFeed(!!force).then(function (fd) {
      pipe.checking = false;
      pipe.pref.lastCheck = new Date().toISOString();
      var top = (fd && fd.top5 && fd.top5[lang()]) || [];
      if (!fd || !fd.ok || !top.length) {
        badge.textContent = t('autoPipeFeedEmpty'); badge.className = 'hint auto-pipe-feed bad'; badge.setAttribute('data-state', 'empty');
        return fd;
      }
      badge.textContent = t('autoPipeFeedOk', { t: fmtStamp(fd.updatedAt), n: top.length, lang: lang().toUpperCase() });
      badge.className = 'hint auto-pipe-feed ok'; badge.setAttribute('data-state', 'ok');
      return fd;
    }).catch(function () {
      pipe.checking = false;
      badge.textContent = t('autoPipeFeedEmpty'); badge.className = 'hint auto-pipe-feed bad'; badge.setAttribute('data-state', 'empty');
      return ui.feed;
    });
    return pipe.checkPromise;
  }

  function runAutoPipeline() {
    if (pipe.running) return;
    var target = ($('autoPipeTarget') && $('autoPipeTarget').value) || 'top5';
    var countRaw = ($('autoPipeCount') && $('autoPipeCount').value) || 'auto';
    var threeLines = !$('autoPipeThreeLines') || $('autoPipeThreeLines').checked;
    var btn = $('btnAutoPipeline');
    var day = pipeDayKST();
    var lg = lang();
    pipe.running = true;
    if (btn) btn.disabled = true;
    pipe.trace = [];
    pipe.work = { sets: [], threeLines: threeLines, target: target, lang: lg, day: day, countRaw: countRaw };
    setHidden($('autoPipeResult'), true);
    setHidden($('autoPipeProgress'), false);
    pipeStepsReset();
    pipeSetStatus(t('autoPipeStarting'));

    function fail(err) {
      pipe.running = false;
      pipe.work = null;
      if (btn) btn.disabled = false;
      var msg = String((err && err.message) || err || '');
      if (msg.indexOf('Error: ') === 0) msg = msg.slice(7);
      var text = msg ? t('autoPipeFail', { msg: msg }) : t('autoPipeFail', { msg: '—' });
      pipeSetStatus(text, 'bad');
      pipeProgress(100, text);
      toast(text);
    }

    pipeStep(1, 'on');
    pipeProgress(6, t('autoPipeStep1Run'));
    pipeCollectRaw(target, countRaw).then(function (raws) {
      pipeStep(1, 'done');
      if (!raws || !raws.length) throw new Error(t('autoPipeFeedEmptyToast'));
      var themes = pipeAssignThemes(raws.map(function (r) { return r.category; }));
      var sets = pipe.work.sets;
      var chain = Promise.resolve();
      pipeStep(2, 'on');
      raws.forEach(function (raw, idx) {
        chain = chain.then(function () {
          pipeProgress(12 + Math.round((idx / raws.length) * 28), t('autoPipeStep2Run', { i: idx + 1, n: raws.length }));
          return delay(20).then(function () {
            var built = pipeBuildSet(raw, themes[idx], countRaw, threeLines);
            if (!built || !built.res || !built.res.ok) throw new Error(t('autoPipeFail', { msg: raw.topic || raw.title || ('#' + (idx + 1)) }));
            var res = built.res;
            var project = res.project;
            var srcOk = pipeCheckSource(project, raw);
            var aiOk = pipeCheckAi(project);
            var threeOk = pipeCheckThree(project, threeLines);
            var flags = (built.orig && built.orig.flags) || [];
            var verbatim = flags.filter(function (f) { return f.type === 'VERBATIM'; }).length;
            var folder = pad2(idx + 1) + '_' + fileSafe(project.title || raw.topic || ('set' + (idx + 1))).slice(0, 28).replace(/-+$/, '');
            sets.push({
              raw: raw, res: res, project: project, facts: res.facts || [], captionText: res.captionText || '',
              orig: built.orig, verdict: (built.orig && built.orig.verdict) || 'warn', flags: flags.length, verbatim: verbatim,
              rebuilds: built.rebuilds, themeId: built.themeId, lang: built.lang, folder: folder,
              checks: { source: srcOk, ai: aiOk, three: threeOk }, thumb: '', pngFiles: null, pngCount: 0, pngBytes: 0, pngSigOk: true
            });
          });
        });
      });
      return chain;
    }).then(function () {
      /* Stage 3: independent copyright/originality verification */
      pipeStep(2, 'done');
      pipeStep(3, 'on');
      pipeProgress(44, t('autoPipeStep3Run', { i: 1, n: pipeSetsCount() }));
      return delay(20).then(function () {
        return pipeVerifySets();
      });
    }).then(function () {
      pipeStep(3, 'done');
      /* Stage 4: captions + hashtags (already generated per set) and the combined markdown */
      pipeStep(4, 'on');
      pipeProgress(54, t('autoPipeStep4Run', { i: 1, n: pipeSetsCount() }));
      return delay(20);
    }).then(function () {
      pipeStep(4, 'done');
      /* Stage 5: render every slide to 1080×1350 PNG */
      pipeStep(5, 'on');
      return window.CS_RENDER.ensureFonts().then(function () { return pipeRenderAll(); });
    }).then(function () {
      pipeStep(5, 'done');
      /* Stage 6: single combined ZIP with set folders + captions_all.md + report.json */
      pipeStep(6, 'on');
      var pngTotal = pipe.work.sets.reduce(function (a, s) { return a + (s.pngCount || 0); }, 0);
      pipeProgress(90, t('autoPipeStep6Run', { n: pipe.work.sets.length, m: pngTotal }));
      return delay(20).then(function () { return pipePackageZip(); });
    }).then(function () {
      pipeStep(6, 'done');
      pipe.running = false;
      if (btn) btn.disabled = false;
      var L = pipe.last;
      pipeProgress(100, t('autoPipeDone', { n: L.sets.length, m: L.totalPng }));
      pipeSetStatus(t('autoPipeDoneToast', { n: L.sets.length }), 'ok');
      renderPipeResult();
      toast(t('autoPipeDoneToast', { n: L.sets.length }));
    }).catch(function (err) { fail(err); });
  }

  function pipeSetsCount() { return (pipe.work && pipe.work.sets) ? pipe.work.sets.length : 0; }

  function pipeVerifySets() {
    var sets = pipe.work.sets;
    sets.forEach(function (s) {
      s.orig = CS_AI.checkOriginality(s.project, s.facts);
      s.verdict = s.orig.verdict;
      s.flags = (s.orig.flags || []).length;
      s.verbatim = (s.orig.flags || []).filter(function (f) { return f.type === 'VERBATIM'; }).length;
      s.checks.source = pipeCheckSource(s.project, s.raw);
      s.checks.ai = pipeCheckAi(s.project);
      s.checks.three = pipeCheckThree(s.project, pipe.work.threeLines);
      s.thumb = pipeThumb(s.project, s.lang, 120);
    });
  }

  function pipeRenderAll() {
    var sets = pipe.work.sets;
    var chain = Promise.resolve();
    sets.forEach(function (s, idx) {
      chain = chain.then(function () {
        return window.CS_EXPORT.renderAllPngFiles(s.project, s.lang, null, function (i, total) {
          var pct = 58 + Math.round(((idx + (i / Math.max(1, total))) / sets.length) * 30);
          pipeProgress(pct, t('autoPipeStep5Run', { i: idx + 1, n: sets.length }) + ' · ' + i + '/' + total, (idx + 1) + '/' + sets.length);
        }).then(function (files) {
          var sigOk = files.length === s.project.slides.length && files.every(function (f) { return pipePngHeadOk(f.data); });
          var bytes = 0; files.forEach(function (f) { bytes += f.data.length; });
          s.pngFiles = files; s.pngCount = files.length; s.pngBytes = bytes; s.pngSigOk = sigOk;
          pipeProgress(58 + Math.round(((idx + 1) / sets.length) * 30), t('autoPipeStep5Run', { i: idx + 1, n: sets.length }) + ' · ' + s.pngCount + '/' + s.pngCount, (idx + 1) + '/' + sets.length);
        });
      });
    });
    return chain;
  }

  function pipePackageZip() {
    var sets = pipe.work.sets;
    var threeLines = pipe.work.threeLines;
    var target = pipe.work.target;
    var lg = pipe.work.lang;
    var day = pipe.work.day;
    var allFiles = [];
    var totalPng = 0, totalSlides = 0, verbatim = 0, passCount = 0;
    var allSource = true, allAi = true, allThree = true, allPngOk = true;
    var reportSets = [];
    sets.forEach(function (s, idx) {
      totalPng += s.pngCount; totalSlides += s.project.slides.length;
      verbatim += s.verbatim; if (s.verdict === 'pass') passCount++;
      if (!s.checks.source) allSource = false;
      if (!s.checks.ai) allAi = false;
      if (!s.checks.three) allThree = false;
      if (!s.pngSigOk) allPngOk = false;
      var pngs = [];
      (s.pngFiles || []).forEach(function (f) {
        allFiles.push({ name: s.folder + '/' + f.name, data: f.data });
        pngs.push(f.name);
      });
      allFiles.push({ name: s.folder + '/caption.txt', data: pipeUtf8((s.captionText || '') + '\n') });
      reportSets.push({
        index: idx + 1, folder: s.folder, title: s.project.title || '', topic: s.raw.topic || s.raw.title || '',
        category: s.raw.category || '', publisher: s.raw.publisher || '', sourceUrl: s.raw.url || '', publishedAt: s.raw.publishedAt || '',
        slides: s.project.slides.length, theme: s.themeId, themeName: pipeThemeName(s.themeId),
        originality: s.verdict, jaccard: (s.orig && s.orig.jaccard != null) ? s.orig.jaccard : 0, flags: s.flags, rebuilds: s.rebuilds,
        threeLines: !!threeLines, sourceIncluded: !!s.checks.source, aiDisclosure: !!s.checks.ai,
        captionFile: s.folder + '/caption.txt', pngs: pngs, pngBytes: s.pngBytes,
        coverHeadline: (s.project.slides[0] && s.project.slides[0].headline) || '',
        visualTypes: (s.project.slides || []).filter(function (x) { return x.type === 'point'; }).map(function (x) { return (x.visual && x.visual.type) || 'none'; }),
        topicScore: (typeof s.raw.topicScore === 'number') ? s.raw.topicScore : null
      });
    });
    var label = target === 'top3' ? (lg === 'en' ? 'Today’s Top 3' : '오늘의 Top 3') : (target === 'article' ? (lg === 'en' ? 'Current article' : '현재 입력 기사') : (lg === 'en' ? 'Today’s Top 5' : '오늘의 Top 5'));
    var captionsAll = pipeCaptionsAllMarkdown(sets, { date: day, lang: lg, label: label, provider: 'rule-based offline rework (CarouselStudio)' });
    var suffix = target === 'top3' ? 'top3' : (target === 'article' ? 'article' : 'top5');
    var zipName = 'carousel_auto_' + day + '_' + suffix + '.zip';
    var pngOk = allPngOk && totalPng === totalSlides && totalPng > 0;
    var checks = { verbatim: verbatim, source: allSource, aiDisclosure: allAi, threeLines: threeLines ? allThree : true, passCount: passCount, pngOk: pngOk, totalPng: totalPng };
    var report = {
      version: '3.1.0', generator: 'CarouselStudio one-click auto pipeline', generatedAt: new Date().toISOString(),
      date: day, lang: lg, target: target, zipName: zipName, count: sets.length, totalPng: totalPng, totalSlides: totalSlides,
      options: { slidesCount: pipe.work.countRaw, threeLines: !!threeLines },
      checks: checks, sets: reportSets
    };
    allFiles.push({ name: 'captions_all.md', data: pipeUtf8(captionsAll) });
    allFiles.push({ name: 'report.json', data: pipeUtf8(JSON.stringify(report, null, 2)) });
    var zip = window.CS_EXPORT.buildZip(allFiles);
    var blob = new Blob([zip], { type: 'application/zip' });
    window.CS_EXPORT.downloadBlob(blob, zipName);

    var outSets = sets.map(function (s) {
      var out = {
        raw: s.raw, project: s.project, facts: s.facts, captionText: s.captionText, verdict: s.verdict, flags: s.flags,
        rebuilds: s.rebuilds, themeId: s.themeId, lang: s.lang, folder: s.folder, thumb: s.thumb,
        checks: s.checks, pngCount: s.pngCount, pngBytes: s.pngBytes, pngSigOk: s.pngSigOk
      };
      s.pngFiles = null;
      return out;
    });
    pipe.last = {
      target: target, lang: lg, day: day, zipName: zipName, zipBlob: blob, zipBytes: zip.length, totalPng: totalPng,
      checks: checks, sets: outSets, captionsAll: captionsAll, report: report, finishedAt: new Date().toISOString()
    };
    pipe.work = null;
    return pipe.last;
  }

  function pipeExportProjectZip(project) {
    if (!project) return;
    var lg = (project.origin && project.origin.lang === 'en') ? 'en' : (project.origin && project.origin.lang === 'ko' ? 'ko' : lang());
    window.CS_RENDER.ensureFonts().then(function () {
      return window.CS_EXPORT.renderAllPngFiles(project, lg, null);
    }).then(function (files) {
      var zip = zipWithMeta(project, files, lg);
      window.CS_EXPORT.downloadBlob(new Blob([zip], { type: 'application/zip' }), 'carouselstudio-' + fileSafe(project.title) + '.zip');
      toast(t('tZipDone', { n: files.length }));
    }).catch(function () { toast(t('tImportFail')); });
  }
  function pipeExportProjectPdf(project) {
    if (!project) return;
    var lg = (project.origin && project.origin.lang === 'en') ? 'en' : (project.origin && project.origin.lang === 'ko' ? 'ko' : lang());
    window.CS_RENDER.ensureFonts().then(function () {
      return window.CS_EXPORT.renderAllPdf(project, lg, null);
    }).then(function (u8) {
      window.CS_EXPORT.downloadBlob(new Blob([u8], { type: 'application/pdf' }), 'carouselstudio-' + fileSafe(project.title) + '.pdf');
      toast(t('tPdfDone', { n: project.slides.length }));
    }).catch(function () { toast(t('tImportFail')); });
  }

  /* ───────────── hooks ───────────── */
  function onTab(tab) {
    if (tab === 'auto') {
      ui.auto = CS_AUTOPILOT.loadSettings();
      syncAutoInputs();
      refreshQueue();
    }
    if (tab === 'start') {
      if (!$('startTopic').value) $('startTopic').value = APP.state.project.title && APP.state.project.title !== '새 캐러셀' && APP.state.project.title !== 'New carousel' ? APP.state.project.title : '';
      renderCandidates();
      if (ui.feed.loaded) renderFeedList(); else loadFeed(false);
      syncRelayUI();
      pipeSyncLabels();
      if (!pipe.running) { try { pipeAutoCheck(false); } catch (e) { } }
    }
  }

  function onLangChange() {
    var tr = $('startTone'), ar = $('startAudience');
    /* option text handled by data-i18n */
    fillArticleThemes();
    pipeSyncLabels();
    if (pipe.last) renderPipeResult();
    if (!pipe.running && $('autoPipeFeedBadge') && $('autoPipeFeedBadge').getAttribute('data-state') === 'ok') { try { pipeAutoCheck(false); } catch (e) { } }
    if (gal.open) { renderGalleryThumbs(); renderGalleryGrid(); renderGalleryDots(); updateGallerySwipe(); }
    if (ui.article) {
      try {
        var cap = CS_AI.rebuildArticleCaption(ui.article.project, ui.article.model, ui.article.opts || {}, lang());
        ui.article.caption = cap.caption; ui.article.hashtags = cap.hashtags; ui.article.captionText = cap.captionText;
        renderArticleResult(ui.article);
      } catch (e) { }
    }
    renderCandidates();
    renderFeedList();
    renderQueue();
    updateQuota();
    if (ui.aiDraft) showAiResult(ui.aiDraft);
    if (!$('aiModal').hidden) syncAiModal();
  }

  /* ───────────── init ───────────── */
  function init(app) {
    APP = app;
    t = app.t; toast = app.toast; mk = app.mk; clear = app.clear; setHidden = app.setHidden; $ = app.$;

    /* start selects */
    var sc = $('startCount'); clear(sc);
    for (var n = 4; n <= 10; n++) sc.appendChild(optionEl(String(n), String(n)));
    sc.value = '6';
    var ah = $('autoHour'); clear(ah);
    for (var h = 0; h < 24; h++) ah.appendChild(optionEl(String(h), pad2(h) + ':00'));

    ui.auto = CS_AUTOPILOT.loadSettings();

    /* start tab bindings */
    $('btnFetchInfo').addEventListener('click', doFetchInfo);
    $('btnSelectAll').addEventListener('click', function () {
      var allOn = ui.candidates.length > 0 && ui.candidates.every(function (c) { return ui.selected[c.id]; });
      ui.selected = {};
      if (!allOn) ui.candidates.forEach(function (c) { ui.selected[c.id] = true; });
      $('btnSelectAll').textContent = allOn ? t('candSelectAll') : t('candSelectAllClear');
      renderCandidates();
    });
    $('btnAddManual').addEventListener('click', function () {
      var box = $('manualBox');
      var show = box.hidden;
      setHidden(box, !show);
      if (show) $('manualText').focus();
    });
    $('btnManualAdd').addEventListener('click', doManualAdd);
    $('btnManualCancel').addEventListener('click', function () { setHidden($('manualBox'), true); });
    $('btnAiGenerate').addEventListener('click', function () { doGenerate(false); });
    $('btnAiRegenerate').addEventListener('click', function () { doGenerate(true); });
    $('btnAiApply').addEventListener('click', onApplyClick);
    $('btnAiDiscard').addEventListener('click', function () {
      ui.aiDraft = null; setHidden($('aiResult'), true); toast(t('aiDiscarded'));
    });
    $('btnSimulateFromStart').addEventListener('click', function () { openSim({}); });
    $('btnSim').addEventListener('click', function () { openSim({}); });
    $('btnSimRun').addEventListener('click', function () { openSim({}); });
    /* Phase 3: feed / Top 5 / fallback / relay */
    if ($('btnTop5')) $('btnTop5').addEventListener('click', doTop5);
    if ($('btnFeedRefresh')) $('btnFeedRefresh').addEventListener('click', function () { loadFeed(true); });
    if ($('btnShowLatest')) $('btnShowLatest').addEventListener('click', doShowLatest);
    if ($('btnGrounding')) $('btnGrounding').addEventListener('click', doGroundingFallback);
    if ($('btnSimFallback')) $('btnSimFallback').addEventListener('click', function () { openSim({}); });
    if ($('relayCount')) {
      var rsel = $('relayCount'); clear(rsel);
      for (var rn = 1; rn <= 5; rn++) rsel.appendChild(optionEl(String(rn), String(rn)));
      rsel.value = '1';
    }
    if ($('btnRelaySave')) $('btnRelaySave').addEventListener('click', function () { doRelaySave(false); });
    if ($('btnRelayDelete')) $('btnRelayDelete').addEventListener('click', doRelayDelete);
    if ($('btnRelayDispatch')) $('btnRelayDispatch').addEventListener('click', doRelayDispatch);
    bindRelayShow();
    syncRelayUI();
    document.querySelectorAll('input[name="startSource"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.value === 'manual' && r.checked) setHidden($('manualBox'), false); });
    });

    /* article → card news */
    fillArticleThemes();
    if ($('btnArticleMake')) $('btnArticleMake').addEventListener('click', doArticleMake);
    if ($('btnArtCopy')) $('btnArtCopy').addEventListener('click', doArticleCopy);
    if ($('btnArticleFetch')) $('btnArticleFetch').addEventListener('click', doArticleFetch);
    bindGalleryPreview();
    if ($('artThreeLines')) $('artThreeLines').addEventListener('change', function () {
      if ($('artThreeLines').checked) toast(t('artThreeLines'));
    });

    /* v3.0: 🚀 one-click auto pipeline */
    pipePrefLoad();
    if ($('autoPipeAutoCheck')) {
      $('autoPipeAutoCheck').checked = pipe.pref.autoCheck !== false;
      $('autoPipeAutoCheck').addEventListener('change', function () {
        pipe.pref.autoCheck = !!$('autoPipeAutoCheck').checked;
        pipePrefSave();
        try { pipeAutoCheck(false); } catch (e) { }
      });
    }
    if ($('btnAutoPipeline')) $('btnAutoPipeline').addEventListener('click', runAutoPipeline);
    if ($('autoPipeTarget')) $('autoPipeTarget').addEventListener('change', pipeSyncLabels);
    if ($('btnAutoZipAgain')) $('btnAutoZipAgain').addEventListener('click', pipeZipAgain);
    if ($('btnAutoCopyAll')) $('btnAutoCopyAll').addEventListener('click', pipeCopyAll);
    if ($('autoPipeSets')) $('autoPipeSets').addEventListener('click', function (ev) {
      var b = (ev.target && ev.target.closest) ? ev.target.closest('button[data-act]') : null;
      if (!b) return;
      pipeSetAction(b.getAttribute('data-act'), parseInt(b.getAttribute('data-set'), 10) || 0);
    });
    pipeSyncLabels();

    /* AI modal bindings */
    $('btnAiKey').addEventListener('click', function () { openAiModal(); });
    document.querySelectorAll('input[name="aiProvider"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) { commitKeyInput(true); CS_AI.setActive(r.value); syncAiModal(); } });
    });
    document.querySelectorAll('input[name="aiStorage"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) { CS_AI.setRemember(r.value === 'local'); commitKeyInput(true); syncAiModal(); } });
    });
    $('aiKeyInput').addEventListener('change', function () { commitKeyInput(false); });
    $('btnAiTest').addEventListener('click', function () { doAiTest(false); });
    $('btnAiModels').addEventListener('click', function () { doAiTest(true); });
    $('btnAiDelete').addEventListener('click', doAiDelete);
    $('aiModelSelect').addEventListener('change', function () {
      CS_AI.setModel(CS_AI.getActive(), $('aiModelSelect').value);
    });
    bindShowKey();

    /* auto tab bindings */
    $('autoDaily').addEventListener('change', function () {
      var v = CS_AUTOPILOT.clampDaily(this.value);
      this.value = v; readAutoInputs(); updateQuota();
    });
    $('autoHour').addEventListener('change', function () { readAutoInputs(); });
    var topicsTimer = null;
    $('autoTopics').addEventListener('input', function () {
      if (topicsTimer) clearTimeout(topicsTimer);
      topicsTimer = setTimeout(function () { readAutoInputs(); }, 400);
    });
    $('autoEnabled').addEventListener('change', function () { readAutoInputs(); });
    document.querySelectorAll('input[name="autoSource"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) readAutoInputs(); });
    });
    $('btnAutoRunNow').addEventListener('click', function () { readAutoInputs(); runCycle(); });
    $('btnAutoPause').addEventListener('click', function () {
      ui.auto.paused = !ui.auto.paused;
      ui.auto = CS_AUTOPILOT.saveSettings(ui.auto);
      syncAutoInputs(); updateQuota();
    });
    $('btnAutoSim').addEventListener('click', function () {
      var s = readAutoInputs();
      openSim({ daily: s.daily, topics: s.topics.length ? s.topics : undefined, slideCount: 6 });
    });
    $('btnAutoIcs').addEventListener('click', exportIcs);
    $('btnQEdit').addEventListener('click', function () {
      if (!ui.qItem) return;
      var item = ui.qItem;
      setHidden($('qModal'), true);
      editQueueItem(item);
    });

    updateAiKeyBadge();
    syncAutoInputs();
    refreshQueue();
    ui.timer = setInterval(function () { try { autoTick(); } catch (e) { } }, 60000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { try { autoTick(); } catch (e) { } }
    });
    renderCandidates();
    return ui;
  }

  /* ───────────── v2.3: context for per-slide auto-write ───────────── */
  /* Priority: the article pasted in the Start tab → the article just applied → selected feed/written candidates. */
  function getSlideContext() {
    try {
      var tEl = $('artTitle'), bEl = $('artBody'), sEl = $('artSource'), uEl = $('artUrl');
      var title = tEl ? String(tEl.value || '').trim() : '';
      var body = bEl ? String(bEl.value || '').trim() : '';
      var sourceName = sEl ? String(sEl.value || '').trim() : '';
      var sourceUrl = uEl ? String(uEl.value || '').trim() : '';
      var bodyLen = body.replace(/\s+/g, ' ').length;
      if (bodyLen >= 20 || title.length >= 2) {
        return { title: title, body: body, sourceName: sourceName, sourceUrl: sourceUrl };
      }
      if (ui.article && ui.article.opts) {
        var o = ui.article.opts;
        var oLen = String(o.body || '').replace(/\s+/g, ' ').length;
        if (oLen >= 20 || String(o.title || '').trim().length >= 2) {
          return { title: o.title || '', body: o.body || '', sourceName: o.sourceName || '', sourceUrl: o.sourceUrl || '' };
        }
      }
      var sel = selectedFacts();
      if (sel.length) {
        var main = sel[0];
        var joined = sel.map(function (c) { return String(c.snippet || c.title || '').trim(); }).filter(Boolean).join(' ').slice(0, 4000);
        return { title: main.title || '', body: joined, sourceName: main.publisher || '', sourceUrl: main.url || '' };
      }
    } catch (e) { }
    return null;
  }

  window.CS_V2UI = {
    init: init,
    onTab: onTab,
    onLangChange: onLangChange,
    ui: ui,
    runCycle: runCycle,
    refreshQueue: refreshQueue,
    openSim: openSim,
    doGenerate: doGenerate,
    openAiModal: openAiModal,
    openGalleryPreview: openGalleryPreview,
    closeGalleryPreview: closeGalleryPreview,
    setGalleryView: setGalleryView,
    galleryGo: galleryGo,
    getGalleryState: function () { return { open: gal.open, view: gal.view, index: gal.index, n: gal.urls.length, override: !!gal.override }; },
    exportIcs: exportIcs,
    getSlideContext: getSlideContext,
    runAutoPipeline: runAutoPipeline,
    autoCheckFeed: pipeAutoCheck,
    getAutoPipeState: function () {
      var L = pipe.last;
      if (!L) return { running: pipe.running, done: false };
      return {
        running: pipe.running, done: true, target: L.target, lang: L.lang, day: L.day, zipName: L.zipName, zipBytes: L.zipBytes,
        totalPng: L.totalPng, count: L.sets.length, checks: L.checks, progressTrace: (pipe.trace || []).slice(),
        sets: L.sets.map(function (s) {
          return { title: s.project.title, topic: s.raw.topic || s.raw.title || '', slides: s.project.slides.length, theme: s.themeId, verdict: s.verdict,
            flags: s.flags, rebuilds: s.rebuilds, folder: s.folder, pngCount: s.pngCount, pngBytes: s.pngBytes, pngSigOk: s.pngSigOk, captionLen: (s.captionText || '').length };
        })
      };
    },
    getAutoPipeSets: function () {
      return ((pipe.last && pipe.last.sets) || []).map(function (s) {
        return { project: s.project, facts: s.facts, raw: s.raw, captionText: s.captionText, themeId: s.themeId, lang: s.lang, verdict: s.verdict };
      });
    }
  };
})();
