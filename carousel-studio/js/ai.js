/* CarouselStudio v2 — BYOK free AI adapters (Groq · Google Gemini · OpenRouter), key store, prompts, originality guard */
(function () {
  'use strict';

  var PROMPT_VERSION = 'cs-v2.1';
  var SESSION_KEY = 'carouselstudio.ai.session.v2';
  var LOCAL_KEY = 'carouselstudio.ai.v2';
  var CACHE_KEY = 'carouselstudio.ai.cache.v2';
  var CACHE_TTL = 30 * 60 * 1000;
  var CACHE_MAX = 10;

  var KEY_PATTERNS = [
    /gsk_[A-Za-z0-9_-]{16,}/g,
    /AIza[0-9A-Za-z_-]{20,}/g,
    /sk-or-v1-[0-9a-fA-F]{16,}/g,
    /Bearer\s+[A-Za-z0-9._-]{16,}/g
  ];

  var PROVIDERS = {
    gemini: {
      id: 'gemini', name: 'Google Gemini',
      base: 'https://generativelanguage.googleapis.com/v1beta',
      modelsPath: '/models',
      chatPath: function (m) { return '/models/' + encodeURIComponent(m) + ':generateContent'; },
      keyRe: /^AIza[0-9A-Za-z_-]{20,}$/,
      fallbackModels: ['gemini-2.5-flash', 'gemini-2.0-flash'],
      docs: 'aistudio.google.com/apikey'
    },
    groq: {
      id: 'groq', name: 'Groq',
      base: 'https://api.groq.com/openai/v1',
      modelsPath: '/models',
      chatPath: function () { return '/chat/completions'; },
      keyRe: /^gsk_[A-Za-z0-9_-]{20,}$/,
      fallbackModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
      docs: 'console.groq.com/keys'
    },
    openrouter: {
      id: 'openrouter', name: 'OpenRouter',
      base: 'https://openrouter.ai/api/v1',
      modelsPath: '/models',
      chatPath: function () { return '/chat/completions'; },
      keyRe: /^sk-or-v1-[0-9a-fA-F]{20,}$/,
      fallbackModels: ['google/gemma-4-31b-it:free', 'prime-intellect/intellect-4:free'],
      docs: 'openrouter.ai/keys'
    }
  };
  var PROVIDER_ORDER = ['gemini', 'groq', 'openrouter'];

  /* ───────────── key store (session default, optional local) ───────────── */
  var store = { active: 'gemini', keys: {}, models: {}, remember: false, loaded: false };

  function safeParse(raw) {
    if (!raw) return null;
    try { var o = JSON.parse(raw); return (o && typeof o === 'object') ? o : null; } catch (e) { return null; }
  }
  function readSession() { try { return safeParse(sessionStorage.getItem(SESSION_KEY)); } catch (e) { return null; } }
  function readLocal() { try { return safeParse(localStorage.getItem(LOCAL_KEY)); } catch (e) { return null; } }

  function hydrate() {
    store = { active: 'gemini', keys: {}, models: {}, remember: false, loaded: true };
    var loc = readLocal();
    if (loc) {
      store.remember = true;
      if (loc.active && PROVIDERS[loc.active]) store.active = loc.active;
      if (loc.keys && typeof loc.keys === 'object') {
        PROVIDER_ORDER.forEach(function (p) { if (typeof loc.keys[p] === 'string' && loc.keys[p]) store.keys[p] = loc.keys[p]; });
      }
      if (loc.models && typeof loc.models === 'object') {
        PROVIDER_ORDER.forEach(function (p) { if (typeof loc.models[p] === 'string' && loc.models[p]) store.models[p] = loc.models[p]; });
      }
    }
    var ses = readSession();
    if (ses) {
      if (ses.active && PROVIDERS[ses.active]) store.active = ses.active;
      if (ses.keys && typeof ses.keys === 'object') {
        PROVIDER_ORDER.forEach(function (p) { if (typeof ses.keys[p] === 'string' && ses.keys[p]) store.keys[p] = ses.keys[p]; });
      }
      if (ses.models && typeof ses.models === 'object') {
        PROVIDER_ORDER.forEach(function (p) { if (typeof ses.models[p] === 'string' && ses.models[p]) store.models[p] = ses.models[p]; });
      }
    }
    return store;
  }
  function ensure() { if (!store.loaded) hydrate(); return store; }

  function writeStores() {
    var payload = { active: store.active, keys: {}, models: {}, savedAt: new Date().toISOString(), v: 1 };
    PROVIDER_ORDER.forEach(function (p) {
      if (store.keys[p]) payload.keys[p] = store.keys[p];
      if (store.models[p]) payload.models[p] = store.models[p];
    });
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload)); } catch (e) { }
    try {
      if (store.remember) localStorage.setItem(LOCAL_KEY, JSON.stringify(payload));
      else localStorage.removeItem(LOCAL_KEY);
    } catch (e) { }
  }

  function setRemember(flag) {
    ensure();
    store.remember = !!flag;
    writeStores();
  }
  function setActive(provider) {
    ensure();
    if (PROVIDERS[provider]) store.active = provider;
    writeStores();
  }
  function setKey(provider, key) {
    ensure();
    if (!PROVIDERS[provider]) return;
    var k = String(key || '').trim().slice(0, 200);
    if (k) store.keys[provider] = k; else delete store.keys[provider];
    writeStores();
  }
  function setModel(provider, model) {
    ensure();
    if (!PROVIDERS[provider]) return;
    var m = String(model || '').trim().slice(0, 120);
    if (m) store.models[provider] = m; else delete store.models[provider];
    writeStores();
  }
  function getKey(provider) { ensure(); return store.keys[provider || store.active] || ''; }
  function getModel(provider) { ensure(); return store.models[provider || store.active] || ''; }
  function getActive() { ensure(); return store.active; }
  function hasKey(provider) { ensure(); return !!(provider ? store.keys[provider] : (store.keys.gemini || store.keys.groq || store.keys.openrouter)); }
  function clearKey(provider) {
    ensure();
    delete store.keys[provider];
    delete store.models[provider];
    writeStores();
  }
  function clearAll() {
    ensure();
    store.keys = {}; store.models = {}; store.remember = false;
    try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(LOCAL_KEY); sessionStorage.removeItem(CACHE_KEY); } catch (e) { }
  }
  function maskKey(k) {
    k = String(k || '');
    if (k.length < 12) return '••••';
    return k.slice(0, 4) + '…' + k.slice(-4);
  }

  function redact(text, key) {
    var s = String(text == null ? '' : text);
    if (key) s = s.split(String(key)).join('[key]');
    s = s.replace(/([?&]key=)[^&\s"']+/gi, '$1[key]');
    s = s.replace(/(x-goog-api-key["':\s=]+)[^\s"',}]+/gi, '$1[key]');
    s = s.replace(/(authorization["':\s=]+bearer\s+)[^\s"',}]+/gi, '$1[key]');
    KEY_PATTERNS.forEach(function (re) { s = s.replace(re, '[key]'); });
    return s;
  }

  /* Remove anything that looks like an API key/token from strings/objects before saving or exporting. */
  function stripSecrets(value) {
    if (typeof value === 'string') {
      var s = value;
      KEY_PATTERNS.forEach(function (re) { s = s.replace(re, '[redacted]'); });
      return s;
    }
    if (Array.isArray(value)) return value.map(stripSecrets);
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).forEach(function (k) {
        if (k === 'apiKey' || k === 'key' || k === 'token' || k === 'pat') return;
        out[k] = stripSecrets(value[k]);
      });
      return out;
    }
    return value;
  }

  /* ───────────── HTTP ───────────── */
  function authHeaders(provider, key) {
    if (provider === 'gemini') return { 'x-goog-api-key': key, 'Content-Type': 'application/json' };
    var h = { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' };
    if (provider === 'openrouter') h['X-Title'] = 'CarouselStudio';
    return h;
  }

  function errInfo(status, body, key) {
    var msg = redact(String(body || '').slice(0, 400), key);
    if (status === 400 && /API key not valid|API_KEY_INVALID|invalid api key|api key expired/i.test(String(body || ''))) {
      return { code: 'AUTH', status: status, retryable: false, message: msg };
    }
    if (status === 401 || status === 403) return { code: 'AUTH', status: status, retryable: false, message: msg };
    if (status === 429) return { code: 'RATE_LIMIT', status: status, retryable: true, message: msg };
    if (status === 400) return { code: 'BAD_REQUEST', status: status, retryable: false, message: msg };
    if (status === 404) return { code: 'MODEL', status: status, retryable: false, message: msg };
    if (status >= 500) return { code: 'SERVER', status: status, retryable: true, message: msg };
    return { code: 'HTTP', status: status, retryable: false, message: msg };
  }

  function parseRate(headers) {
    var rate = { remainingReq: null, resetAt: null };
    if (!headers) return rate;
    function num(names) {
      for (var i = 0; i < names.length; i++) {
        var v = headers.get ? headers.get(names[i]) : null;
        if (v != null && v !== '' && !isNaN(Number(v))) return Number(v);
      }
      return null;
    }
    rate.remainingReq = num(['x-ratelimit-remaining-requests', 'x-ratelimit-remaining', 'ratelimit-remaining']);
    var ra = headers.get ? headers.get('retry-after') : null;
    if (ra) {
      var n = Number(ra);
      if (!isNaN(n)) rate.resetAt = new Date(Date.now() + n * 1000).toISOString();
      else { var d = new Date(ra); if (!isNaN(d.getTime())) rate.resetAt = d.toISOString(); }
    }
    var rst = num(['x-ratelimit-reset-requests', 'x-ratelimit-reset']);
    if (!rate.resetAt && rst !== null) {
      /* can be seconds or a duration string like "1m2s"; numeric seconds only */
      rate.resetAt = new Date(Date.now() + rst * 1000).toISOString();
    }
    return rate;
  }

  function fetchWithTimeout(url, opts, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;
    if (ctrl) {
      opts.signal = ctrl.signal;
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, timeoutMs || 45000);
    }
    return fetch(url, opts).then(function (res) { if (timer) clearTimeout(timer); return res; },
      function (e) { if (timer) clearTimeout(timer); throw e; });
  }

  function listModels(provider, key, modelsPathOnly) {
    var spec = PROVIDERS[provider];
    if (!spec) return Promise.resolve({ ok: false, models: [], error: { code: 'PROVIDER', message: 'Unknown provider' } });
    return fetchWithTimeout(spec.base + spec.modelsPath, { method: 'GET', headers: authHeaders(provider, key), cache: 'no-store' }, 15000)
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (t) { return { ok: false, status: res.status, models: [], error: errInfo(res.status, t, key) }; });
        }
        return res.json().then(function (data) {
          var list = [];
          if (provider === 'gemini') {
            (data.models || []).forEach(function (m) {
              var id = String(m.name || '').replace(/^models\//, '');
              var methods = m.supportedGenerationMethods || [];
              if (id && methods.indexOf('generateContent') >= 0) list.push(id);
            });
          } else if (provider === 'groq') {
            (data.data || []).forEach(function (m) {
              var id = String(m.id || '');
              if (id && !/whisper|tts|guard|embed|vision-preview/i.test(id)) list.push(id);
            });
          } else {
            (data.data || []).forEach(function (m) {
              var p = m.pricing || {};
              if (String(p.prompt) === '0' && String(p.completion) === '0' && m.id) list.push(String(m.id));
            });
          }
          return { ok: true, status: res.status, models: list.slice(0, 60) };
        }).catch(function () { return { ok: false, status: res.status, models: [], error: { code: 'PARSE', message: 'Bad model list response' } }; });
      }).catch(function (e) {
        var aborted = e && (e.name === 'AbortError' || /aborted/i.test(String(e.message || '')));
        return { ok: false, status: 0, models: [], error: { code: aborted ? 'TIMEOUT' : 'CORS', message: String(e && e.message || e) } };
      });
  }

  function pickDefaultModel(provider, models) {
    var list = models && models.length ? models : (PROVIDERS[provider] ? PROVIDERS[provider].fallbackModels : []);
    if (!list.length) return '';
    var i;
    if (provider === 'gemini') {
      for (i = 0; i < list.length; i++) if (/2\.5-flash(?!.*lite)/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/flash/i.test(list[i])) return list[i];
    }
    if (provider === 'groq') {
      for (i = 0; i < list.length; i++) if (/70b/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/8b/i.test(list[i])) return list[i];
    }
    return list[0];
  }

  /* POST a generation request. Returns normalized {ok, text, usage, rawStatus, rate} or {ok:false, error}. */
  function request(opts) {
    opts = opts || {};
    var provider = opts.provider || getActive();
    var spec = PROVIDERS[provider];
    if (!spec) return Promise.resolve({ ok: false, error: { code: 'PROVIDER', message: 'Unknown provider' } });
    var key = opts.key || getKey(provider);
    if (!key) return Promise.resolve({ ok: false, error: { code: 'NO_KEY', message: 'No API key', retryable: false } });
    var model = opts.model || getModel(provider) || pickDefaultModel(provider, null);
    var url = spec.base + spec.chatPath(model);
    var body;
    if (provider === 'gemini') {
      body = {
        contents: [{ role: 'user', parts: [{ text: opts.user || '' }] }],
        generationConfig: { temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.3, maxOutputTokens: opts.maxTokens || 1800 }
      };
      if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };
      if (opts.json !== false) body.generationConfig.responseMimeType = 'application/json';
      if (opts.googleSearch) body.tools = [{ google_search: {} }];
    } else {
      body = {
        model: model,
        messages: [{ role: 'system', content: opts.system || 'You are a helpful editor.' }, { role: 'user', content: opts.user || '' }],
        temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.3,
        max_tokens: opts.maxTokens || 1800
      };
      if (opts.json !== false) body.response_format = { type: 'json_object' };
    }
    return fetchWithTimeout(url, { method: 'POST', headers: authHeaders(provider, key), body: JSON.stringify(body), cache: 'no-store' },
      opts.timeoutMs || 45000).then(function (res) {
      var rate = parseRate(res.headers);
      if (!res.ok) {
        return res.text().then(function (t) {
          var e = errInfo(res.status, t, key);
          e.resetAt = rate.resetAt;
          return { ok: false, rawStatus: res.status, rate: rate, error: e };
        });
      }
      return res.json().then(function (data) {
        var text = '', usage = { inTok: 0, outTok: 0 };
        if (provider === 'gemini') {
          var cand = (data.candidates && data.candidates[0]) || {};
          var parts = (cand.content && cand.content.parts) || [];
          text = parts.map(function (p) { return p.text || ''; }).join('');
          var um = data.usageMetadata || {};
          usage.inTok = um.promptTokenCount || 0;
          usage.outTok = um.candidatesTokenCount || 0;
        } else {
          var ch = (data.choices && data.choices[0]) || {};
          text = (ch.message && ch.message.content) || ch.text || '';
          if (data.usage) { usage.inTok = data.usage.prompt_tokens || 0; usage.outTok = data.usage.completion_tokens || 0; }
        }
        return { ok: true, rawStatus: res.status, text: String(text || ''), usage: usage, rate: rate, model: model, provider: provider };
      }).catch(function () { return { ok: false, rawStatus: res.status, rate: rate, error: { code: 'PARSE', message: 'Bad response JSON', retryable: true } }; });
    }).catch(function (e) {
      var aborted = e && (e.name === 'AbortError' || /aborted/i.test(String(e.message || '')));
      return {
        ok: false, rawStatus: 0,
        error: aborted
          ? { code: 'TIMEOUT', message: 'Request timed out', retryable: true }
          : { code: 'CORS', message: redact(String(e && e.message || e), key), retryable: true }
      };
    });
  }

  function testKey(provider, key) {
    return listModels(provider, key || getKey(provider)).then(function (r) {
      if (r.ok) return { ok: true, status: r.status, models: r.models, count: r.models.length };
      return { ok: false, status: r.status, models: [], error: r.error };
    });
  }

  /* Gemini Google Search grounding (BYOK). Returns candidates normalized by CS_NEWS. */
  function groundingSearch(topic, lang, providerOverride) {
    var provider = providerOverride || getActive();
    if (provider !== 'gemini') return Promise.resolve({ ok: false, candidates: [], error: { code: 'PROVIDER', message: 'Grounding needs Gemini' } });
    var key = getKey('gemini');
    if (!key) return Promise.resolve({ ok: false, candidates: [], error: { code: 'NO_KEY', message: 'No API key' } });
    var model = getModel('gemini') || pickDefaultModel('gemini', null);
    var q = lang === 'en'
      ? 'Search for recent news about: ' + topic + '. List factual, current items from reliable outlets with dates. Keep each summary under 300 characters.'
      : '다음 주제에 관한 최신 뉴스를 검색해 주세요: ' + topic + '. 신뢰할 수 있는 매체의 최근 사실만, 날짜와 함께 짧게(300자 이내) 정리하세요.';
    /* Reuse request() but allow plain text response with grounding tool. */
    var spec = PROVIDERS.gemini;
    var url = spec.base + spec.chatPath(model);
    var body = {
      contents: [{ role: 'user', parts: [{ text: q }] }],
      tools: [{ google_search: {} }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 800 }
    };
    return fetchWithTimeout(url, { method: 'POST', headers: authHeaders('gemini', key), body: JSON.stringify(body), cache: 'no-store' }, 45000)
      .then(function (res) {
        if (!res.ok) return res.text().then(function (t) { return { ok: false, rawStatus: res.status, candidates: [], error: errInfo(res.status, t, key) }; });
        return res.json().then(function (data) {
          var cand = (data.candidates && data.candidates[0]) || {};
          var gm = cand.groundingMetadata || {};
          var chunks = gm.groundingChunks || [];
          var srcs = [];
          chunks.forEach(function (c) {
            var w = c && c.web;
            if (!w || !w.uri) return;
            var u = CS_NEWS.validHttpsUrl(w.uri);
            if (!u) return;
            srcs.push(CS_NEWS.normalize({
              title: w.title || CS_NEWS.hostOf(u), url: u, publisher: CS_NEWS.hostOf(u),
              snippet: '', kind: CS_NEWS.classifyKind(CS_NEWS.hostOf(u)), publishedAt: null
            }, 'grounding', topic));
          });
          srcs = CS_NEWS.dedupe(srcs.filter(Boolean)).slice(0, 8);
          var parts = (cand.content && cand.content.parts) || [];
          var text = parts.map(function (p) { return p.text || ''; }).join('');
          return { ok: true, candidates: srcs, text: text, rawStatus: res.status };
        });
      }).catch(function (e) {
        var aborted = e && (e.name === 'AbortError' || /aborted/i.test(String(e.message || '')));
        return { ok: false, rawStatus: 0, candidates: [], error: aborted ? { code: 'TIMEOUT' } : { code: 'CORS', message: redact(String(e && e.message || e), key) } };
      });
  }

  /* ───────────── prompt & validation ───────────── */
  function buildPrompt(p) {
    var en = p.lang === 'en';
    var slideCount = Math.max(4, Math.min(10, p.slideCount || 7));
    var facts = (p.facts || []).slice(0, 5);
    var factLines = facts.map(function (f, i) {
      return (i + 1) + '. ' + (en ? 'Publisher' : '매체') + ': ' + (f.publisher || '-') + ' | ' + (en ? 'Date' : '날짜') + ': ' + (f.publishedAt || '-') +
        ' | ' + (en ? 'Title' : '제목') + ': ' + (f.title || '') + '\n   ' + (en ? 'Summary' : '요약 스니펫') + ': ' + (f.snippet || '') +
        '\n   ' + (en ? 'Link' : '링크') + ': ' + (f.url || '');
    }).join('\n');
    var schema = '{"title":"","subtitle":"","category":"economy|tech|life|health|culture|other",' +
      '"slides":[{"type":"cover|point|quote|checklist|outro","kicker":"","headline":"","body":"","bullets":[],"cta":"","sourceRefs":[1]}],' +
      '"sourcesUsed":[1],"disclosure":""}';
    var system;
    if (en) {
      system = 'You are a social media carousel editor. Goal: write an original card-news script from ONLY the [FACTS] below.\n\n' +
        'Rules:\n1. Output one JSON object only. No markdown, no explanation, no code fences.\n' +
        '2. Use only what is in [FACTS]. Numbers, dates, proper nouns and quotes must come from the list; if unsure write "needs verification". Never invent.\n' +
        '3. Do not copy source text. Do not reuse article titles as-is. Rewrite in new sentences. Never use 8+ consecutive identical words or 12+ consecutive identical characters.\n' +
        '4. Do not exaggerate. Attribute claims: "said ...", "appears to ...".\n' +
        '5. No personal data (phone, account, ID, address), no hate or sexual content.\n' +
        '6. sourceRefs holds only the [FACTS] numbers supporting that slide.\n' +
        '7. Limits: title <=60 chars, subtitle <=120, headline <=60, body <=160, bullet <=70, max 5 bullets.\n' +
        '8. Order: cover, point (3-6), optional quote, checklist, outro. Total slides = slideCount.\n' +
        '9. Write entirely in English.\n\nOutput JSON schema:\n' + schema;
    } else {
      system = '너는 SNS 카드뉴스(캐러셀) 편집자다. 목표: 아래 [사실 목록]만 근거로 독자가 저장해 갈 만한 오리지널 카드뉴스 대본을 만든다.\n\n' +
        '반드시 지키는 규칙:\n1. 출력은 JSON 객체 하나만. 마크다운·설명·코드펜스 금지.\n' +
        '2. [사실 목록]에 있는 내용만 사실로 쓴다. 숫자·날짜·고유명사·인용문은 목록에 있는 것만. 없으면 쓰지 않는다. 불확실하면 "추가 확인이 필요하다"고 쓴다. 모르는 것을 지어내지 않는다.\n' +
        '3. 원문을 그대로 옮기지 않는다. 기사 제목을 그대로 쓰지 않는다. 새 문장으로 재구성한다. 원문과 8단어(한국어 12자) 이상 연속으로 같은 표현을 쓰지 않는다.\n' +
        '4. 기사 내용을 과장하거나 단정하지 않는다. 전망·주장은 "~라고 밝혔다" 또는 "~로 보인다"로 출처와 함께 쓴다.\n' +
        '5. 개인정보(연락처·계좌·주민번호·주소)·혐오·차별·선정 표현을 쓰지 않는다.\n' +
        '6. 각 슬라이드의 sourceRefs에는 그 슬라이드의 근거가 된 [사실 목록] 번호만 넣는다.\n' +
        '7. 제목·본문·불릿 한도: title ≤60자, subtitle ≤120자, headline ≤60자, body ≤160자, bullet ≤70자, 최대 5개.\n' +
        '8. 슬라이드 구성: [cover, point(3~6), (선택)quote, checklist, outro] 순서. 요청 장수 = slideCount.\n9. 전부 한국어로 쓴다.\n\n출력 JSON 스키마:\n' + schema;
    }
    var user = (en
      ? '[Topic] ' + p.topic + '\n[Language] en   [Slides] ' + slideCount + '   [Tone] ' + p.tone + '   [Audience] ' + p.audience + '\n[Today] ' + (p.today || new Date().toISOString().slice(0, 10)) + '\n\n[FACTS]\n' + factLines
      : '[주제] ' + p.topic + '\n[언어] ko   [장수] ' + slideCount + '   [톤] ' + p.tone + '   [독자] ' + p.audience + '\n[오늘 날짜] ' + (p.today || new Date().toISOString().slice(0, 10)) + '\n\n[사실 목록]\n' + factLines) +
      (en ? '\n\nUse only the facts above and output one JSON object matching the schema.' : '\n\n위 사실 목록만 사용해 스키마에 맞는 JSON 하나만 출력하라.');
    return { system: system, user: user, version: PROMPT_VERSION, slideCount: slideCount };
  }

  function repairPrompt(reason, lang) {
    return lang === 'en'
      ? 'The previous output failed validation: ' + reason + '. Output one JSON object matching the schema, with no explanation.'
      : '이전 출력이 형식 검증에 실패했다: ' + reason + '. 설명 없이 스키마에 맞는 JSON 객체 하나만 다시 출력하라.';
  }

  function extractJson(text) {
    if (text && typeof text === 'object') return text;
    var s = String(text || '').trim();
    if (!s) return null;
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    function tryParse(x) { try { return JSON.parse(x); } catch (e) { return null; } }
    var direct = tryParse(s);
    if (direct && typeof direct === 'object') return direct;
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    var cut = s.slice(a, b + 1);
    var p = tryParse(cut);
    if (p && typeof p === 'object') return p;
    p = tryParse(cut.replace(/,\s*([}\]])/g, '$1'));
    return (p && typeof p === 'object') ? p : null;
  }

  function validateAiOutput(obj, factCount) {
    if (!obj || typeof obj !== 'object') return { ok: false, reason: 'not an object' };
    if (!Array.isArray(obj.slides)) return { ok: false, reason: 'slides is not an array' };
    var n = obj.slides.length;
    if (n < 4 || n > 10) return { ok: false, reason: 'slides count must be 4-10 (got ' + n + ')' };
    var types = ['cover', 'point', 'quote', 'checklist', 'outro'];
    for (var i = 0; i < n; i++) {
      var s = obj.slides[i];
      if (!s || typeof s !== 'object') return { ok: false, reason: 'slide ' + (i + 1) + ' is not an object' };
      if (types.indexOf(s.type) < 0) return { ok: false, reason: 'slide ' + (i + 1) + ' has unknown type' };
      if (i === 0 && s.type !== 'cover') return { ok: false, reason: 'first slide must be cover' };
      if (i === n - 1 && s.type !== 'outro') return { ok: false, reason: 'last slide must be outro' };
      if (typeof s.headline === 'string' && s.headline.length > 200) return { ok: false, reason: 'headline too long on slide ' + (i + 1) };
      if (typeof s.body === 'string' && s.body.length > 700) return { ok: false, reason: 'body too long on slide ' + (i + 1) };
      if (Array.isArray(s.bullets)) {
        if (s.bullets.length > 10) return { ok: false, reason: 'too many bullets on slide ' + (i + 1) };
        for (var j = 0; j < s.bullets.length; j++) {
          if (typeof s.bullets[j] === 'string' && s.bullets[j].length > 160) return { ok: false, reason: 'bullet too long on slide ' + (i + 1) };
        }
      }
      if (Array.isArray(s.sourceRefs)) {
        for (var k = 0; k < s.sourceRefs.length; k++) {
          var r = s.sourceRefs[k];
          if (typeof r !== 'number' || r !== Math.floor(r) || r < 1 || (factCount && r > factCount)) return { ok: false, reason: 'bad sourceRefs on slide ' + (i + 1) };
        }
      }
    }
    return { ok: true, reason: '' };
  }

  /* ───────────── originality guard ───────────── */
  function normText(s) { return String(s || '').toLowerCase().replace(/[^0-9a-z\uac00-\ud7a3]/g, ''); }
  function wordList(s) { return String(s || '').toLowerCase().match(/[a-z0-9]+/g) || []; }

  function hasCharRun(gen, src, len) {
    if (gen.length < len || src.length < len) return false;
    for (var i = 0; i <= gen.length - len; i++) if (src.indexOf(gen.slice(i, i + len)) >= 0) return gen.slice(i, i + len);
    return false;
  }
  function hasWordRun(genWords, srcWords, len) {
    if (genWords.length < len || srcWords.length < len) return false;
    var set = {};
    for (var i = 0; i <= srcWords.length - len; i++) set[srcWords.slice(i, i + len).join(' ')] = 1;
    for (var j = 0; j <= genWords.length - len; j++) {
      var key = genWords.slice(j, j + len).join(' ');
      if (set[key]) return key;
    }
    return false;
  }
  function shingles(s, n) {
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
  function levenshtein(a, b) {
    var m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    var prev = [], cur = [];
    for (var j = 0; j <= n; j++) prev[j] = j;
    for (var i = 1; i <= m; i++) {
      cur[0] = i;
      for (var k = 1; k <= n; k++) {
        cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1));
      }
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[n];
  }

  function genTexts(project) {
    var out = [];
    (project.slides || []).forEach(function (s, i) {
      /* the source citation slide quotes the source title as credit — it is attribution, not generated copy
         (same rule as the server-side relay check). */
      if (s.type === 'checklist' && /^(출처|참고한 출처|Sources)$/.test(String(s.headline || '').trim())) return;
      if (s.headline) out.push({ where: 'slide ' + (i + 1) + ' headline', text: s.headline });
      if (s.body) out.push({ where: 'slide ' + (i + 1) + ' body', text: s.body });
      (s.bullets || []).forEach(function (b, j) { out.push({ where: 'slide ' + (i + 1) + ' bullet ' + (j + 1), text: b }); });
    });
    return out;
  }

  function checkOriginality(project, facts) {
    var flags = [];
    var src = (facts || []).map(function (f) {
      return { title: String(f.title || ''), text: String(f.title || '') + ' ' + String(f.snippet || '') };
    });
    var srcNorms = src.map(function (s) { return { title: normText(s.title), titleWords: wordList(s.title), text: normText(s.text), textWords: wordList(s.text) }; });
    var items = genTexts(project);
    var verbatim = null;
    items.forEach(function (it) {
      if (verbatim) return;
      var g = normText(it.text), gw = wordList(it.text);
      for (var i = 0; i < srcNorms.length; i++) {
        var run = hasCharRun(g, srcNorms[i].text, 12);
        if (run) { verbatim = { type: 'VERBATIM', where: it.where, match: run }; return; }
        var wrun = hasWordRun(gw, srcNorms[i].textWords, 8);
        if (wrun) { verbatim = { type: 'VERBATIM', where: it.where, match: wrun }; return; }
      }
    });
    if (verbatim) flags.push(verbatim);

    var titleCopy = null;
    var pt = normText(project.title);
    if (pt.length >= 6) {
      srcNorms.forEach(function (s) {
        if (titleCopy || !s.title || s.title.length < 6) return;
        var d = levenshtein(pt, s.title) / Math.max(pt.length, s.title.length);
        if (d <= 0.15) titleCopy = { type: 'TITLE_COPY', detail: 'title similarity ' + d.toFixed(2) };
      });
    }
    if (titleCopy) flags.push(titleCopy);

    var genAll = items.map(function (x) { return normText(x.text); }).join('');
    var srcAll = srcNorms.map(function (s) { return s.text; }).join('');
    var gj = jaccard(shingles(genAll, 5), shingles(srcAll, 5));
    if (gj >= 0.35) flags.push({ type: 'TOO_CLOSE', detail: '5-gram Jaccard ' + gj.toFixed(2) });

    return { checked: true, verdict: flags.length ? 'warn' : 'pass', flags: flags, jaccard: Math.round(gj * 100) / 100 };
  }

  /* ───────────── offline rule-based generator (mock / template fallback) ───────────── */
  function guessCategory(topic) {
    var t = String(topic || '').toLowerCase();
    if (/주식|증시|금리|환율|세금|연말정산|임금|물가|경제|투자|코인|비트|달러|펀드|예금/.test(t)) return 'economy';
    if (/ai|인공지능|앱|소프트웨어|테크|반도체|로봇|클라우드|데이터|스마트폰/.test(t)) return 'tech';
    if (/건강|병원|운동|다이어트|영양|수면|멘탈|의료/.test(t)) return 'health';
    if (/영화|음악|드라마|아이돌|축제|전시|공연|패션|예능/.test(t)) return 'culture';
    if (/생활|요리|집|육아|여행|쇼핑|반려|날씨|계절/.test(t)) return 'life';
    return 'other';
  }

  function shortPiece(s, n) {
    var t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n) + '…' : t;
  }

  /* Numbers / dates only — short tokens safe to reuse in a rule-based rework. */
  function extractBits(text) {
    var s = String(text || '');
    var numRe = /(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s?(?:%|％|퍼센트|원|달러|유로|엔|위안|명|개|건|곳|개국|배|포인트|bp|조|억|만|천|년|개월|주|일|시간|분|세|살|층|위|톤|MW|GW|km|㎞|도|회|차례)/g;
    var dateRe = /\d{1,2}월\s?\d{1,2}일|\d{4}년(?:\s?\d{1,2}월)?|\d{1,2}분기|상반기|하반기|올해|내년|지난달|이번 달|다음 달|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*|\bQ[1-4]\b/gi;
    function u(arr) { var o = {}, r = []; (arr || []).forEach(function (x) { x = String(x).replace(/\s+/g, ' ').trim(); if (x && !o[x]) { o[x] = 1; r.push(x); } }); return r; }
    return { nums: u(s.match(numRe)).slice(0, 4), dates: u(s.match(dateRe)).slice(0, 3) };
  }

  /* Ultra-safe template (no source words at all except a 6-char title fragment). */
  function safeMockGenerate(p) {
    var en = p.lang === 'en';
    var count = Math.max(4, Math.min(10, p.slideCount || 6));
    var facts = (p.facts && p.facts.length ? p.facts : [{ title: p.topic || '', snippet: '', publisher: '', publishedAt: null, url: '' }]).slice(0, 5);
    var topic = String(p.topic || '').slice(0, 60) || (en ? 'Today’s topic' : '오늘의 주제');
    var topicShort = shortPiece(topic, 10);
    var cat = guessCategory(topic + ' ' + facts.map(function (f) { return f.title; }).join(' '));
    var slides = [];
    slides.push({
      type: 'cover',
      kicker: en ? 'ORIGINAL BRIEF' : '오리지널 브리핑',
      headline: (en ? 'Brief: ' : '브리핑: ') + topicShort,
      body: en ? 'Key points in ' + count + ' slides, rewritten from public summaries.' : '핵심 ' + (count - 2) + '가지를 짧게 정리했어요. 공개 요약을 참고해 새로 쓴 초안입니다.'
    });
    var pointCount = Math.max(1, count - 3);
    for (var i = 0; i < pointCount; i++) {
      var f = facts[i % facts.length];
      var pub = shortPiece(f.publisher || (en ? 'the report' : '보도'), 20);
      slides.push({
        type: 'point',
        kicker: (en ? 'POINT ' : '포인트 ') + ('0' + (i + 1)).slice(-2),
        headline: en ? 'Point ' + (i + 1) + ' — ' + topicShort : '핵심 포인트 ' + (i + 1) + ' — ' + topicShort,
        body: en
          ? 'Reports mention “' + shortPiece(f.title, 6) + '…” among the details. Check the original source for exact dates and figures.'
          : '관련 보도에서는 “' + shortPiece(f.title, 6) + '…”라는 내용이 다뤄졌습니다. 정확한 일정과 기준은 원문에서 확인하세요.',
        bullets: en
          ? ['Source: ' + pub, 'Verify exact figures before posting']
          : ['출처 매체: ' + pub, '정확한 수치는 게시 전 원문 대조'],
        sourceRefs: [i + 1]
      });
    }
    slides.push({
      type: 'checklist',
      kicker: en ? 'CHECKLIST' : '체크리스트',
      headline: en ? 'Before you post' : '게시 전 확인 목록',
      bullets: en
        ? ['Re-check facts and dates in the original source', 'Keep source credit and AI disclosure on', 'Rewrite any sentence too close to the original']
        : ['원문에서 사실·날짜 다시 확인', '출처 표기와 AI 고지 유지', '원문과 겹치는 문장은 내 말로 다시 쓰기'],
      sourceRefs: []
    });
    slides.push({
      type: 'outro',
      kicker: en ? 'NEXT STEP' : '마무리',
      headline: en ? 'Save it and check one point today' : '저장해 두고 오늘 하나만 확인해 보세요',
      body: en ? 'This is an AI-assisted draft. Verify the facts before posting.' : 'AI 도움을 받은 초안입니다. 게시 전 사실을 확인해 주세요.',
      cta: en ? 'Save & Follow' : '저장하고 팔로우하기',
      sourceRefs: []
    });
    var titleBase = en ? topicShort + ' — key points' : topicShort + ' 핵심 정리';
    return {
      title: shortPiece(titleBase, 60),
      subtitle: en ? 'What changed and what to check' : '달라지는 것과 확인할 것',
      category: cat,
      slides: slides.slice(0, count),
      sourcesUsed: facts.map(function (_, idx) { return idx + 1; }),
      disclosure: en ? 'This content was created with AI assistance.' : '이 콘텐츠는 AI의 도움으로 작성되었습니다.'
    };
  }

  function mockGenerate(p) {
    var en = p.lang === 'en';
    var count = Math.max(4, Math.min(10, p.slideCount || 6));
    var facts = (p.facts && p.facts.length ? p.facts : [{ title: p.topic || '', snippet: '', publisher: '', publishedAt: null, url: '' }]).slice(0, 5);
    var topic = String(p.topic || '').slice(0, 60) || (en ? 'Today’s topic' : '오늘의 주제');
    var topicShort = shortPiece(topic, 10);
    var cat = guessCategory(topic + ' ' + facts.map(function (f) { return (f.title || '') + ' ' + (f.snippet || ''); }).join(' '));
    var slides = [];
    slides.push({
      type: 'cover',
      kicker: en ? 'ORIGINAL BRIEF' : '오리지널 브리핑',
      headline: (en ? 'Brief: ' : '브리핑: ') + topicShort,
      body: en ? 'Key facts in ' + count + ' slides, rewritten in new words from public summaries.' : '핵심 ' + (count - 2) + '가지를 짧게 정리했어요. 공개 요약을 참고해 새 문장으로 다시 쓴 초안입니다.'
    });
    var pointCount = Math.max(1, count - 3);
    for (var i = 0; i < pointCount; i++) {
      var f = facts[i % facts.length];
      var pub = shortPiece(f.publisher || (en ? 'the report' : '보도'), 20);
      var bits = extractBits((f.snippet || '') + ' ' + (f.title || ''));
      var numTxt = bits.nums.slice(0, 3).join(', ');
      var dateTxt = bits.dates.slice(0, 2).join(', ');
      var body;
      if (en) {
        body = 'Rewritten from the ' + pub + ' report. ' + (numTxt ? 'Figures such as ' + numTxt + ' stand out. ' : '') + (dateTxt ? dateTxt + ' is mentioned. ' : '') + 'Confirm details in the original source.';
      } else {
        body = pub + ' 보도를 새 문장으로 정리한 내용입니다. ' + (numTxt ? '눈에 띄는 숫자는 ' + numTxt + '이고, ' : '') + (dateTxt ? '시점은 ' + dateTxt + '로 언급됐어요. ' : '') + '정확한 내용은 원문에서 확인하세요.';
      }
      var bullets = en
        ? ['Source: ' + pub].concat(bits.nums.slice(0, 2).map(function (n) { return 'Figure: ' + n; })).concat(['Verify facts in the original'])
        : ['출처 매체: ' + pub].concat(bits.nums.slice(0, 2).map(function (n) { return '수치: ' + n; })).concat(['원문에서 사실 확인']);
      slides.push({
        type: 'point',
        kicker: (en ? 'POINT ' : '포인트 ') + ('0' + (i + 1)).slice(-2),
        headline: en ? 'Point ' + (i + 1) + ' — ' + topicShort : '핵심 포인트 ' + (i + 1) + ' — ' + topicShort,
        body: shortPiece(body, 300),
        bullets: bullets.slice(0, 4),
        sourceRefs: [i + 1]
      });
    }
    slides.push({
      type: 'checklist',
      kicker: en ? 'COPYRIGHT SAFE' : '저작권 안전',
      headline: en ? 'Check before you post' : '게시 전 확인 목록',
      bullets: en
        ? ['No article sentence was copied', 'Keep publisher, link and date', 'Re-check facts and dates in the original']
        : ['원문 문장을 그대로 옮기지 않았어요', '매체·링크·발행일을 함께 표기해요', '원문에서 사실과 날짜를 다시 확인해요'],
      sourceRefs: []
    });
    slides.push({
      type: 'outro',
      kicker: en ? 'AI REWORK' : 'AI 재구성',
      headline: en ? 'A draft rewritten in new words' : '새 문장으로 다시 쓴 초안이에요',
      body: en ? 'AI rework notice: rewritten from public RSS titles and short summaries. Verify the facts before posting.' : 'AI 재구성 안내: 공개 RSS의 제목과 짧은 요약만 참고해 새 문장으로 다시 썼습니다. 게시 전 사실을 확인하세요.',
      cta: en ? 'Save & Follow' : '저장하고 팔로우하기',
      sourceRefs: []
    });
    var titleBase = en ? topicShort + ' — key points' : topicShort + ' 핵심 정리';
    var out = {
      title: shortPiece(titleBase, 60),
      subtitle: en ? 'What changed and what to check' : '달라지는 것과 확인할 것',
      category: cat,
      slides: slides.slice(0, count),
      sourcesUsed: facts.map(function (_, idx) { return idx + 1; }),
      disclosure: en ? 'This content was created with AI assistance.' : '이 콘텐츠는 AI의 도움으로 작성되었습니다.'
    };
    var chk = checkOriginality({ title: out.title, slides: out.slides }, p.facts || []);
    if (chk.verdict !== 'pass') return safeMockGenerate(p);
    return out;
  }

  function autoTheme(category) {
    switch (category) {
      case 'economy': return 'clean-editorial';
      case 'tech': return 'midnight-pro';
      case 'life': return 'warm-cream';
      case 'health': return 'mint-fresh';
      case 'culture': return 'soft-pastel';
      default: return 'clean-editorial';
    }
  }

  function nowIso() { return new Date().toISOString(); }

  function sourceFromCandidate(c) {
    return {
      id: String(c.id || '').slice(0, 40),
      title: String(c.title || '').slice(0, 200),
      url: CS_NEWS.validHttpsUrl(c.url || ''),
      publisher: String(c.publisher || '').slice(0, 40),
      publishedAt: c.publishedAt || null,
      accessedAt: nowIso(),
      kind: c.kind || 'unknown',
      origin: c.origin || 'manual'
    };
  }

  /* Build a Project v2 from AI output + facts. Returns plain object (validateProject runs when applied). */
  function assembleProject(o) {
    var out = o.aiOut || {};
    var en = o.lang === 'en';
    var slides = (out.slides || []).map(function (s) {
      return {
        type: s.type,
        kicker: String(s.kicker || '').slice(0, 40),
        headline: String(s.headline || '').slice(0, 200),
        body: String(s.body || '').slice(0, 700),
        bullets: Array.isArray(s.bullets) ? s.bullets.slice(0, 10).map(function (b) { return String(b).slice(0, 160); }).filter(function (b) { return b.trim(); }) : [],
        footer: '', showPage: true,
        cta: String(s.cta || '').slice(0, 40)
      };
    });
    if (slides.length && slides[0].type !== 'cover') slides[0].type = 'cover';
    if (slides.length && slides[slides.length - 1].type !== 'outro') slides[slides.length - 1].type = 'outro';
    var project = {
      version: 2,
      title: String(out.title || o.topic || '').slice(0, 60),
      preset: 'instagram',
      theme: autoTheme(out.category || guessCategory(o.topic)),
      colors: { primary: null, accent: null, bg: null },
      brand: { name: '', handle: '@your.handle', logo: null },
      options: { pageNumbers: true, originalBadge: true, aiDisclosure: true, sourceCitation: true },
      slides: slides,
      origin: {
        kind: 'ai',
        topic: String(o.topic || '').slice(0, 120),
        lang: en ? 'en' : 'ko',
        sources: (o.facts || []).slice(0, 5).map(sourceFromCandidate),
        ai: {
          provider: o.provider || 'template',
          model: o.model || '',
          promptVersion: PROMPT_VERSION,
          generatedAt: nowIso(),
          editedByHuman: false
        },
        originality: { checked: true, verdict: (o.originality && o.originality.verdict) || 'pass' },
        template: !!o.template
      }
    };
    return CS_SOURCES.ensureSourceSlide(project, en ? 'en' : 'ko');
  }

  /* ───────────── response cache (session, 30 min, max 10) ───────────── */
  function cacheKey(parts) {
    var s = parts.join('|');
    var h = 0;
    for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
    return 'k' + (h >>> 0).toString(36);
  }
  function getCached(key) {
    try {
      var obj = safeParse(sessionStorage.getItem(CACHE_KEY)) || {};
      var e = obj[key];
      if (!e || Date.now() - e.t > CACHE_TTL) return null;
      return e.v;
    } catch (err) { return null; }
  }
  function putCached(key, val) {
    try {
      var obj = safeParse(sessionStorage.getItem(CACHE_KEY)) || {};
      obj[key] = { t: Date.now(), v: val };
      var keys = Object.keys(obj).sort(function (a, b) { return obj[b].t - obj[a].t; });
      if (keys.length > CACHE_MAX) keys.slice(CACHE_MAX).forEach(function (k) { delete obj[k]; });
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(obj));
    } catch (err) { }
  }

  window.CS_AI = {
    PROMPT_VERSION: PROMPT_VERSION,
    PROVIDERS: PROVIDERS,
    PROVIDER_ORDER: PROVIDER_ORDER,
    SESSION_KEY: SESSION_KEY,
    LOCAL_KEY: LOCAL_KEY,
    hydrate: hydrate,
    setRemember: setRemember,
    setActive: setActive,
    setKey: setKey,
    setModel: setModel,
    getKey: getKey,
    getModel: getModel,
    getActive: getActive,
    hasKey: hasKey,
    isRemember: function () { return !!ensure().remember; },
    clearKey: clearKey,
    clearAll: clearAll,
    maskKey: maskKey,
    redact: redact,
    stripSecrets: stripSecrets,
    listModels: listModels,
    pickDefaultModel: pickDefaultModel,
    testKey: testKey,
    request: request,
    mapError: errInfo,
    parseRate: parseRate,
    groundingSearch: groundingSearch,
    buildPrompt: buildPrompt,
    repairPrompt: repairPrompt,
    extractJson: extractJson,
    validateAiOutput: validateAiOutput,
    checkOriginality: checkOriginality,
    mockGenerate: mockGenerate,
    autoTheme: autoTheme,
    assembleProject: assembleProject,
    cacheKey: cacheKey,
    getCached: getCached,
    putCached: putCached
  };
})();
