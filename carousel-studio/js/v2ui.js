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
    applyArmed: false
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
      if (typeof c.relevance === 'number' && c.relevance > 0) meta.appendChild(mk('span', 'cand-rel', t('candRelevance', { n: Math.round(c.relevance * 100) })));
      body.appendChild(meta);
      if (c.snippet) body.appendChild(mk('p', 'cand-snippet', c.snippet.slice(0, 300)));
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

  function feedCandidatesFromIndex(index, topic, langCode) {
    var out = [];
    (index.items || []).forEach(function (it) {
      if (!it) return;
      if (it.lang && it.lang !== langCode) return;
      var rel = CS_NEWS.relevance(topic, (it.topic || '') + ' ' + (it.title || ''));
      if (rel < 0.2) return;
      var path = String(it.path || '');
      var url = '';
      try { url = CS_NEWS.validHttpsUrl(new URL(path, location.href).href); } catch (e) { url = ''; }
      var c = CS_NEWS.normalize({
        title: it.title || it.topic || '', url: url, publisher: 'CarouselStudio feed', publishedAt: it.publishDate || null,
        snippet: '', kind: 'blog'
      }, 'feed', topic);
      if (c) { c.relevance = rel; out.push(c); }
    });
    return CS_NEWS.dedupe(out).slice(0, 12);
  }

  function doFetchInfo() {
    var topic = $('startTopic').value.trim();
    if (!topic) { toast(t('infoNeedTopic')); $('startTopic').focus(); return; }
    var mode = radioVal('startSource');
    $('candidateEmpty').removeAttribute('data-msg');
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

    var p;
    if (mode === 'byok') {
      if (!CS_AI.getKey('gemini')) {
        btn.disabled = false; span.textContent = old;
        setInfoStatus(t('infoNeedKey'), 'bad');
        openAiModal('gemini');
        return;
      }
      p = CS_AI.groundingSearch(topic, lang()).then(function (r) {
        if (!r.ok) {
          var msg = t(CS_SIM.errorMessageKey(r.error && r.error.code));
          setInfoStatus(msg, 'bad');
          return 0;
        }
        var n = addCandidates(r.candidates || []);
        setInfoStatus(n ? t('infoFound', { n: n }) : t('infoGroundingNone'));
        return n;
      });
    } else {
      p = CS_RELAY.loadFeedIndex().then(function (idx) {
        if (idx.ok) {
          var fc = feedCandidatesFromIndex(idx, topic, lang());
          if (fc.length) {
            var n = addCandidates(fc);
            setInfoStatus(t('infoFound', { n: n }));
            return n;
          }
        }
        if (CS_AI.getKey('gemini')) {
          return CS_AI.groundingSearch(topic, lang()).then(function (r) {
            if (r.ok && r.candidates && r.candidates.length) {
              var n2 = addCandidates(r.candidates);
              setInfoStatus(t('infoFound', { n: n2 }));
              return n2;
            }
            $('candidateEmpty').setAttribute('data-msg', t('infoEmpty'));
            setInfoStatus(t('infoEmpty'));
            return 0;
          });
        }
        $('candidateEmpty').setAttribute('data-msg', t('infoFeedNone'));
        setInfoStatus(t('infoFeedNone'));
        return 0;
      });
    }
    p.then(function () { btn.disabled = false; span.textContent = old; renderCandidates(); })
      .catch(function () { btn.disabled = false; span.textContent = old; setInfoStatus(t('infoEmpty'), 'bad'); renderCandidates(); });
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
      /* Feed candidates first, else Gemini grounding when a key exists. Manual source mode → no external info. */
      if (s.sourceMode === 'manual') return Promise.resolve([]);
      return CS_RELAY.loadFeedIndex().then(function (idx) {
        if (idx.ok) {
          var fc = feedCandidatesFromIndex(idx, topic, langCode);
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
    }
  }

  function onLangChange() {
    var tr = $('startTone'), ar = $('startAudience');
    /* option text handled by data-i18n */
    renderCandidates();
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
    document.querySelectorAll('input[name="startSource"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.value === 'manual' && r.checked) setHidden($('manualBox'), false); });
    });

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
    exportIcs: exportIcs
  };
})();
