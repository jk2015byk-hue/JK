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
    var threeRule = p.threeLines ? (en
      ? '\n10. THREE-LINE MODE: every point slide MUST have exactly 3 lines. Set body to "" (empty string) and put exactly 3 short, clear bullets — each line one key fact, about 25–70 characters, no long paragraph.'
      : '\n10. 3줄 요약 모드: 각 point 슬라이드는 반드시 정확히 3줄이다. body는 빈 문자열("")로 두고, bullets에 짧고 명확한 핵심 줄을 정확히 3개 넣는다. 각 줄은 22~45자 내외로 한눈에 읽히게 쓰고, 장황한 문단은 쓰지 않는다.') : '';
    var hookRule = en
      ? '\n11. COVER HOOK: do not spell out the conclusion in the cover headline. Write a 25–50 character hook built on a question, curiosity, a number or the reader’s benefit (e.g. "… — 3 key points that affect you", "…, what changes for you?").'
      : '\n11. 표지 후킹: cover의 headline은 결론을 다 말하지 말고 질문·호기심·숫자·독자 이익 중 하나를 자극하는 25~50자 후킹 카피로 쓴다(예: "…, 지금 꼭 알아야 할 3가지", "…? 이 3가지만 알면 돼요").';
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
        '9. Write entirely in English.\n' + threeRule + hookRule + '\n\nOutput JSON schema:\n' + schema;
    } else {
      system = '너는 SNS 카드뉴스(캐러셀) 편집자다. 목표: 아래 [사실 목록]만 근거로 독자가 저장해 갈 만한 오리지널 카드뉴스 대본을 만든다.\n\n' +
        '반드시 지키는 규칙:\n1. 출력은 JSON 객체 하나만. 마크다운·설명·코드펜스 금지.\n' +
        '2. [사실 목록]에 있는 내용만 사실로 쓴다. 숫자·날짜·고유명사·인용문은 목록에 있는 것만. 없으면 쓰지 않는다. 불확실하면 "추가 확인이 필요하다"고 쓴다. 모르는 것을 지어내지 않는다.\n' +
        '3. 원문을 그대로 옮기지 않는다. 기사 제목을 그대로 쓰지 않는다. 새 문장으로 재구성한다. 원문과 8단어(한국어 12자) 이상 연속으로 같은 표현을 쓰지 않는다.\n' +
        '4. 기사 내용을 과장하거나 단정하지 않는다. 전망·주장은 "~라고 밝혔다" 또는 "~로 보인다"로 출처와 함께 쓴다.\n' +
        '5. 개인정보(연락처·계좌·주민번호·주소)·혐오·차별·선정 표현을 쓰지 않는다.\n' +
        '6. 각 슬라이드의 sourceRefs에는 그 슬라이드의 근거가 된 [사실 목록] 번호만 넣는다.\n' +
        '7. 제목·본문·불릿 한도: title ≤60자, subtitle ≤120자, headline ≤60자, body ≤160자, bullet ≤70자, 최대 5개.\n' +
        '8. 슬라이드 구성: [cover, point(3~6), (선택)quote, checklist, outro] 순서. 요청 장수 = slideCount.\n9. 전부 한국어로 쓴다.\n' + threeRule + hookRule + '\n\n출력 JSON 스키마:\n' + schema;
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
      /* v3.0: attribution links (https://…) are citations, not copied sentences — strip them before the verbatim scan */
      if (s.body) out.push({ where: 'slide ' + (i + 1) + ' body', text: stripUrls(s.body) });
      (s.bullets || []).forEach(function (b, j) { out.push({ where: 'slide ' + (i + 1) + ' bullet ' + (j + 1), text: stripUrls(b) }); });
    });
    return out;
  }
  function stripUrls(s) { return String(s == null ? '' : s).replace(/https?:\/\/[^\s]+/g, ' '); }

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
    var themeOverride = (typeof o.theme === 'string' && o.theme) ? o.theme : null;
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
        cta: String(s.cta || '').slice(0, 40),
        visual: (s.visual && typeof s.visual === 'object') ? s.visual : null,
        bridge: String(s.bridge || '').slice(0, 80)
      };
    });
    if (slides.length && slides[0].type !== 'cover') slides[0].type = 'cover';
    if (slides.length && slides[slides.length - 1].type !== 'outro') slides[slides.length - 1].type = 'outro';
    var project = {
      version: 2,
      title: String(out.title || o.topic || '').slice(0, 60),
      preset: 'instagram',
      theme: themeOverride || autoTheme(out.category || guessCategory(o.topic)),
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
    return o.skipSourceSlide ? project : CS_SOURCES.ensureSourceSlide(project, en ? 'en' : 'ko');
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

  /* ───────────── article → card news (rule-based offline rework + originality guard) ───────────── */
  var ART_CAT_KO = { economy: '경제', policy: '정책', tech: 'AI·테크', life: '생활', health: '건강', culture: '문화', other: '뉴스' };
  var ART_CAT_EN = { economy: 'Economy', policy: 'Policy', tech: 'AI & Tech', life: 'Life', health: 'Health', culture: 'Culture', other: 'News' };
  var ART_TAGS_KO = {
    economy: ['경제뉴스', '재테크', '경제', '투자정보'],
    policy: ['정책', '정부정책', '생활정보', '지원금'],
    tech: ['AI', '인공지능', '테크', 'AI뉴스', 'IT'],
    life: ['생활정보', '일상', '꿀팁', '정보'],
    health: ['건강', '건강정보', '의료', '웰빙'],
    culture: ['문화', '트렌드', '콘텐츠', '이슈'],
    other: ['뉴스', '시사', '이슈', '정보']
  };
  var ART_TAGS_GEN_KO = ['카드뉴스', '뉴스요약', '오늘의뉴스', '꿀정보', '필수정보', '스크랩'];
  var ART_TAGS_EN = {
    economy: ['Economy', 'Money', 'Finance', 'Investing'],
    policy: ['Policy', 'Government', 'PublicInfo', 'Korea'],
    tech: ['AI', 'Tech', 'Innovation', 'FutureOfWork'],
    life: ['Lifestyle', 'DailyLife', 'Tips', 'Korea'],
    health: ['Health', 'Wellness', 'Medical', 'Healthcare'],
    culture: ['Culture', 'Trend', 'Content', 'Korea'],
    other: ['News', 'Daily', 'Korea', 'Info']
  };
  var ART_TAGS_EN_GEN = ['CardNews', 'NewsBrief', 'DailyNews', 'MustKnow', 'SaveForLater', 'Trending'];

  function artText(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  }
  function artDistinct(arr) {
    var seen = {}, out = [];
    (arr || []).forEach(function (k) {
      var key = String(k || '').toLowerCase();
      if (key && !seen[key]) { seen[key] = 1; out.push(k); }
    });
    return out;
  }
  function artNormLen(s) { return normText(s).length; }
  /* Clip a token so its normalized length stays below the 12-char verbatim limit. */
  function artClipNorm(s, max) {
    var str = String(s || ''), out = '', c = 0, cut = false;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (/[0-9a-zA-Z\uac00-\ud7a3]/.test(ch)) {
        if (c >= max) { cut = true; break; }
        c++;
      }
      out += ch;
    }
    if (!cut) return str;
    return out.replace(/[\s·\-_,]+$/, '') + '…';
  }
  function artHasBatchim(w) {
    var c = String(w || '').charCodeAt(String(w || '').length - 1);
    return c >= 0xAC00 && c <= 0xD7A3 && ((c - 0xAC00) % 28) !== 0;
  }
  function artJosa(word, a, b) {
    var w = String(word || '');
    if (!w) return w;
    var c = w.charCodeAt(w.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return w + (artHasBatchim(w) ? a : b);
    return w + b;
  }
  function artClipEnd(s, n) {
    var t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  }
  function pickPool(pool, n) { return pool[((n % pool.length) + pool.length) % pool.length]; }

  function artSafePools(en) {
    if (en) {
      return {
        headlines: ['Key point', 'Worth knowing', 'At a glance', 'What to check', 'Quick summary'],
        bodies: [
          'Only the key facts are summarised here.',
          'Numbers and dates are worth a quick check.',
          'The full context sits with the reporter’s piece.',
          'A compact take, written for a quick scroll.',
          'Short version — the long story is on the source site.'
        ],
        bullets: ['Double-check with the linked report', 'Credit the source and link', 'Check dates against the report', 'Compare figures with the source']
      };
    }
    return {
      headlines: ['핵심 포인트', '알아둘 점', '한눈에 보기', '확인할 내용', '짧은 요약'],
      bodies: [
        '핵심 내용을 새 문장으로 간단히 정리했습니다.',
        '자세한 내용과 수치는 원문에서 확인할 수 있습니다.',
        '기사의 핵심만 짧게 나누어 담았습니다.',
        '정확한 기준과 일정은 출처 슬라이드의 원문을 참고하세요.',
        '이 부분은 원문에서 숫자와 날짜를 다시 확인해 주세요.'
      ],
      bullets: ['원문에서 사실 확인', '출처와 링크 함께 표기', '일정은 원문에서 확인', '수치는 원문과 대조']
    };
  }

  function artQuoteable(m) {
    var kws = [];
    (m.titleTerms || []).concat(m.keywords || []).forEach(function (k) {
      if (!k || artNormLen(k) < 2 || artNormLen(k) > 10) return;
      if (/^\d+$/.test(k)) return;
      kws.push(k);
    });
    kws = artDistinct(kws);
    return kws.slice(0, 8);
  }
  function artVerbish(w) { return /(?:겨|해|돼|져|왔|갔|났)$/.test(String(w || '')); }
  function artKwForBullets(kws) { return (kws || []).filter(function (k) { return !artVerbish(k); }); }
  function artMainKw(kws) {
    var best = '', bestLen = 0;
    for (var i = 0; i < kws.length && i < 6; i++) {
      var k = kws[i];
      if (!k || /\d/.test(k)) continue;
      if (/(?:겨|해|돼|져|왔|갔|났|었다|았다)$/.test(k)) continue;
      var n = artNormLen(k);
      if (n >= 2 && n > bestLen) { best = k; bestLen = n; }
    }
    return best || kws[0] || '';
  }

  function artTitleCandidates(m, catL, en) {
    var k = artQuoteable(m);
    var out = [];
    function add(s) { s = String(s || '').trim(); if (s && out.indexOf(s) < 0) out.push(s.slice(0, 60)); }
    if (en) {
      if (k[0] && k[1]) add('[' + catL + '] ' + k[0] + ' ' + k[1] + ' — key points');
      if (k[0]) add('[' + catL + '] ' + k[0] + ' — key points');
      if (k[0]) add('[' + catL + '] ' + k[0] + ' at a glance');
      add('[' + catL + '] Today’s brief');
    } else {
      if (k[0] && k[1]) add('[' + catL + '] ' + k[0] + ' ' + k[1] + ' 핵심 정리');
      if (k[0]) add('[' + catL + '] ' + k[0] + ' 핵심 정리');
      if (k[0]) add('[' + catL + '] ' + k[0] + ' 한눈에 보기');
      add('[' + catL + '] 오늘의 이슈 정리');
      add('오늘의 카드뉴스 핵심 정리');
    }
    return out;
  }

  function artDerivedTitle(m, en) {
    var k = artQuoteable(m).slice(0, 3);
    if (k.length) return k.join(' ');
    var first = (m.sentences && m.sentences[0]) || '';
    return artClipEnd(first, 60) || (en ? 'Submitted article' : '입력 기사');
  }

  function articleFacts(m, o, lang) {
    var en = lang === 'en';
    var url = CS_NEWS.validHttpsUrl(o.sourceUrl || '');
    var pub = artText(o.sourceName, 40) || (en ? 'User-submitted article' : '사용자 입력 기사');
    var title = m.title || artDerivedTitle(m, en);
    var host = url ? CS_NEWS.hostOf(url) : '';
    return [{
      id: 'art1', title: String(title).slice(0, 200), snippet: m.body, url: url,
      publisher: pub, publishedAt: null, accessedAt: nowIso(),
      kind: host ? CS_NEWS.classifyKind(host) : 'unknown', origin: 'manual'
    }];
  }

  /* v2.5: choose 5–8 slides from the article's length, paragraphs, figures and keywords.
     Short article → 5–6, medium → 6–7, long / figure-rich → 7–8. */
  function pickArticleSlideCount(m) {
    if (!m) return 5;
    var flatLen = String(m.flat || '').length;
    var sentences = (m.sentences || []).length;
    var facts = (m.nums || []).length + (m.dates || []).length + (m.orgs || []).length;
    var kws = (m.keywords || []).length;
    var score = 0;
    if (flatLen >= 550) score++;
    if (flatLen >= 1100) score++;
    if (flatLen >= 1900) score++;
    if (sentences >= 9) score++;
    if (sentences >= 15) score++;
    if (facts >= 7) score++;
    if (facts >= 10) score++;
    if (kws >= 8 && facts >= 5) score++;
    return 5 + Math.min(3, Math.floor(score / 2));
  }

  /* Category-aware context lines for the background / outlook / action angles (generic, no invented facts). */
  var ART_BG_KO = {
    economy: ['경제·금융 소식은 기준 시점과 적용 대상에 따라 체감이 크게 달라집니다. 비슷한 발표가 앞뒤로 이어졌는지 함께 보면 흐름이 잡힙니다.', '숫자 하나만 보면 놓치기 쉬운 전제가 있습니다. 어떤 기준과 기간을 두고 나온 발표인지 함께 살펴보는 것이 좋습니다.'],
    policy: ['정책·행정 소식은 누가, 언제부터, 어떤 조건으로 적용되는지가 핵심입니다. 비슷한 제도가 이어졌는지 함께 보면 맥락이 분명해집니다.', '제도가 발표에서 끝나지 않고 안내와 시행으로 이어지는 경우가 많아, 배경과 취지를 함께 보면 이해가 쉽습니다.'],
    tech: ['기술·산업 소식은 누가 먼저 움직이는지, 실제 서비스에 언제 적용되는지가 관전 포인트입니다.', '새 기술이나 서비스 소식은 발표와 실제 적용 사이의 간격을 함께 봐야 의미가 분명해집니다.'],
    life: ['생활 밀착 소식은 내 일상에 어떻게 적용되는지가 핵심입니다. 조건과 시기가 사례마다 다를 수 있습니다.', '일상과 맞닿은 내용일수록 대상과 조건이 세부적으로 나뉘는 경우가 많습니다.'],
    health: ['건강·의료 소식은 연구 단계와 실제 적용 사이에 시간이 걸리는 경우가 많습니다. 수치보다 맥락을 함께 보는 것이 중요합니다.', '의료 정보는 대상과 전제 조건이 중요해, 한 줄 결론만으로 판단하기 어려운 경우가 많습니다.'],
    culture: ['문화·콘텐츠 소식은 누가, 무엇을, 어떤 방식으로 선보이는지가 핵심입니다.', '문화 이슈는 작품·행사·참여 방식이 함께 소개되는 경우가 많아 세부 정보를 같이 보면 이해가 쉽습니다.'],
    other: ['이번 소식은 단독 발표보다 주변 맥락을 함께 봐야 의미가 분명해집니다.', '발표 하나만 보면 놓치기 쉬운 전제가 있습니다. 관련 내용을 함께 보면 이해가 넓어집니다.']
  };
  var ART_OUT_KO = {
    economy: ['당장의 수치보다 앞으로 이어질 후속 조치와 공식 발표를 지켜보는 것이 중요합니다.', '발표가 실제 생활에 반영되기까지는 시간이 걸릴 수 있어, 후속 안내가 나오는지 함께 보면 좋습니다.'],
    policy: ['시행 시점과 세부 지침이 나오면 대상과 신청 방법이 더 분명해집니다.', '적용 범위와 예외 조건이 뒤늦게 정해지는 경우가 있어, 공식 안내가 나오는지 확인하는 것이 좋습니다.'],
    tech: ['발표 뒤 실제 출시·적용 단계에서 속도와 범위가 달라질 수 있어 후속 소식을 함께 보는 것이 좋습니다.', '기술 변화는 실제 서비스에 녹아들기까지 시간이 걸리므로, 다음 단계 발표를 지켜볼 만합니다.'],
    life: ['실제 이용이나 신청 전에 대상과 일정이 바뀌지 않았는지 공식 안내를 확인하는 것이 안전합니다.', '생활 정보는 변경 안내가 잦은 편이라, 실행 전에 최신 공지를 한 번 더 보는 것이 좋습니다.'],
    health: ['후속 연구와 공식 기관의 안내가 나오기 전까지는 과장된 해석을 경계하는 것이 좋습니다.', '개인의 상황에 따라 적용이 달라질 수 있어, 전문가나 공식 기관 안내를 함께 보는 것이 안전합니다.'],
    culture: ['이번 소식을 계기로 관련 작품이나 행사 소식도 이어질 수 있어 후속 소식을 지켜볼 만합니다.', '참여나 관람을 계획한다면 일정과 예매 정보가 추가로 공개되는지 확인해 보세요.'],
    other: ['후속 발표와 공식 안내를 함께 확인하면 더 정확한 판단이 가능합니다.', '남은 궁금증은 공식 안내와 원문에서 확인하는 것이 가장 정확합니다.']
  };
  var ART_BG_EN = {
    economy: ['Money stories can feel very different depending on the reference period and who they apply to. Looking at what came before helps frame the number.', 'A single figure rarely tells the whole story — the basis and the time window behind it matter.'],
    policy: ['Policy news hinges on who is covered, from when, and under what conditions. Placing it next to similar measures helps the context click.', 'Rules often move from announcement to guidance to enforcement, so the background explains a lot.'],
    tech: ['Tech stories are best read by asking who moves first and when the change reaches real products and services.', 'There is often a gap between an announcement and real-world rollout — watching both keeps the story clear.'],
    life: ['Everyday stories matter most through how they apply to daily life. Conditions and timing can differ from case to case.', 'Practical news usually splits into fine-print eligibility and dates.'],
    health: ['Health stories often travel a long road from study to everyday practice, so context matters more than a headline number.', 'Medical news depends on who is included and under what conditions.'],
    culture: ['Culture news is about who is making or showing what, and how audiences can take part.', 'These stories usually come with schedules and participation details worth checking.'],
    other: ['A single announcement rarely tells the whole story — nearby context makes the meaning clearer.', 'Looking at the surrounding coverage fills in the gaps.']
  };
  var ART_OUT_EN = {
    economy: ['Watch the follow-up measures and official releases — they matter more than the headline number.', 'It can take time before a decision shows up in daily life, so keep an eye out for follow-up guidance.'],
    policy: ['Once implementation guidance arrives, eligibility and how to apply will become clearer.', 'Scope and exceptions are sometimes settled later, so check for official updates.'],
    tech: ['Rollout speed and reach can shift after the announcement — follow-up news is worth tracking.', 'It takes time for technology to reach everyday services, so watch the next milestone.'],
    life: ['Before you act, check that eligibility and dates have not changed in the official notice.', 'Practical notices change often — re-check the latest announcement before applying or booking.'],
    health: ['Until follow-up studies and official guidance arrive, treat bold claims with caution.', 'Personal situations differ, so check official health guidance alongside this brief.'],
    culture: ['More related releases or events may follow — worth keeping an eye on.', 'If you plan to take part, watch for schedule and booking details.'],
    other: ['Follow-up releases and official notices will sharpen the picture.', 'For anything still unclear, the original source is the most accurate place to check.']
  };
  var ART_TODO_KO = {
    economy: ['가계·사업에 미칠 영향을 확인하고, 비슷한 제도가 있는지 찾아보세요.', '신청이나 적용 대상에 해당하는지 먼저 확인해 보세요.', '숫자와 기준일을 메모해 두고 발표 시점과 비교해 보세요.'],
    policy: ['신청 기간·대상·준비물을 공식 안내에서 확인하세요.', '비슷한 지원 제도가 함께 운영되는지 찾아보세요.', '변경 사항이 있는지 공식 누리집 공지를 다시 확인하세요.'],
    tech: ['실제로 쓸 수 있는 기능인지, 출시 시점은 언제인지 확인하세요.', '관련 서비스의 조건과 요금을 함께 비교해 보세요.', '업데이트 소식이 나오면 직접 사용해 보고 기록해 두세요.'],
    life: ['대상과 일정이 바뀌지 않았는지 공식 안내를 확인하세요.', '주변 사람과 나눠 볼 때 출처를 함께 적어 주세요.', '실행 전에 준비물과 신청 방법을 한 번 더 점검하세요.'],
    health: ['증상과 상황에 따라 다르니 전문가 안내를 함께 확인하세요.', '검사·진료 대상과 비용은 의료기관 안내를 확인하세요.', '건강 정보는 공신력 있는 기관의 안내를 우선 확인하세요.'],
    culture: ['일정·장소·예매 방법을 공식 공지에서 확인하세요.', '참여 전에 취소·변경 규정을 함께 확인하세요.', '관련 작품이나 행사가 더 있는지 찾아보세요.'],
    other: ['원문에서 세부 조건과 일정을 확인하세요.', '관련 공식 안내가 있는지 함께 찾아보세요.', '저장해 두고 필요할 때 다시 확인하세요.']
  };
  var ART_TODO_EN = {
    economy: ['Check whether it applies to you or your business, and look for similar schemes.', 'Note the figures and the reference date so you can compare later.', 'Look up any related notices before acting.'],
    policy: ['Check dates, eligibility and documents in the official notice.', 'See whether similar programs run alongside it.', 'Re-check the official site for any changes.'],
    tech: ['Check when it actually launches and what is available to you.', 'Compare terms and pricing across related services.', 'Try the update once it arrives and note how it works.'],
    life: ['Confirm eligibility and dates in the official notice.', 'Share the source credit when you pass it on.', 'Double-check what you need before applying or booking.'],
    health: ['Situations differ — check guidance from a professional too.', 'Check eligibility and costs with the clinic or official source.', 'Prefer guidance from established health bodies.'],
    culture: ['Confirm dates, venue and booking in the official notice.', 'Check cancellation and change rules before joining.', 'Look for related works or events.'],
    other: ['Confirm details and dates on the linked page.', 'Look for related official updates.', 'Save this and check again when you need it.']
  };

  /* ───────────── v2.5: three-line summary helpers (3 short lines per point slide) ───────────── */
  var ART_3L_GENERIC_KO = ['핵심은 짧게, 자세한 내용은 원문에서 확인하세요', '숫자와 일정은 공식 안내를 기준으로 보세요', '게시 전 출처와 날짜를 한 번 더 확인하세요', '핵심만 추려 담았으니 원문도 함께 보세요'];
  var ART_3L_GENERIC_EN = ['Keep it short — the full report has more', 'Check figures and dates against the report', 'Re-check the source and date before posting', 'Only the key points are here — read the full report too'];

  function tlClip(s, max) {
    var t = String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (t.length <= max) return t;
    return t.slice(0, max - 1).replace(/[\s·,.\-…]+$/, '') + '…';
  }
  /* Clean, de-duplicate and pad to exactly 3 short lines. */
  function tlClean(lines, max, lang, idx) {
    var out = [], seen = {};
    (lines || []).forEach(function (l) {
      var t = tlClip(l, max);
      if (t.length < 4) return;
      var k = normText(t);
      if (!k || seen[k]) return;
      seen[k] = 1; out.push(t);
    });
    var gen = lang === 'en' ? ART_3L_GENERIC_EN : ART_3L_GENERIC_KO;
    for (var i = 0; out.length < 3 && i < gen.length * 2; i++) {
      var g = tlClip(gen[(i + (idx || 0)) % gen.length], max);
      var gk = normText(g);
      if (gk && !seen[gk]) { seen[gk] = 1; out.push(g); }
    }
    return out.slice(0, 3);
  }

  /* Build the 3 short lines for a point angle (0..5). All lines are new phrases around figures/keywords. */
  function artThreeLineLines(angle, ctx, en) {
    var maxLen = en ? 76 : 46;
    var nums = ctx.nums || [], dates = ctx.dates || [], orgs = ctx.orgs || [], quotes = ctx.quotes || [];
    var mainKw = ctx.mainKw || (en ? 'today’s news' : '오늘의 소식');
    var cat = ctx.cat || 'other', catL = ctx.catL || (en ? 'News' : '뉴스');
    var p3kw = ctx.p3kw || mainKw;
    var org0 = orgs[0] && normText(orgs[0]) !== normText(mainKw) ? orgs[0] : '';
    var q0 = '';
    for (var qi = 0; qi < quotes.length; qi++) { if (normText(quotes[qi]) !== normText(mainKw) && normText(quotes[qi]) !== normText(p3kw)) { q0 = quotes[qi]; break; } }
    var lines = [];
    if (en) {
      if (angle === 0) {
        lines = [
          org0 ? org0 + ' shared details about ' + mainKw + '.' : 'The report covers ' + mainKw + ' in detail.',
          dates[0] ? dates[0] + ' is the key date mentioned in the report.' : 'See the original for the exact dates.',
          nums.length ? 'Key figure: ' + nums.slice(0, 2).join(', ') + '.' : 'Read the original for the full background.'
        ];
      } else if (angle === 1) {
        lines = [
          nums.length ? 'Key figures: ' + nums.slice(0, 2).join(', ') + '.' : 'Few big numbers — the change in rules is the point.',
          dates.length ? 'Key dates: ' + dates.slice(0, 2).join(', ') + '.' : 'Check the timing against the latest notice.',
          'Double-check each figure with the report.'
        ];
      } else if (angle === 2) {
        lines = [
          orgs.length ? orgs.slice(0, 2).join(' and ') + ' are the main names in the report.' : 'The main actors feature in the report.',
          'The focus is on ' + p3kw + ' and who it affects.',
          q0 ? 'The report also quotes “' + q0 + '”.' : 'Look at who is affected before acting.'
        ];
      } else if (angle === 3) {
        lines = [
          'This ' + catL + ' story is part of a wider trend.',
          'Compare it with earlier coverage for context.',
          'Read up on the background behind ' + artClipEnd(mainKw, 28) + '.'
        ];
      } else if (angle === 4) {
        lines = [
          'Watch for follow-up announcements as they land.',
          'Check whether you or your group are covered.',
          'Revisit the original link for updates.'
        ];
      } else {
        lines = (ART_TODO_EN[cat] || ART_TODO_EN.other).slice(0, 3);
      }
    } else {
      if (angle === 0) {
        lines = [
          org0 ? artJosa(org0, '이', '가') + ' ' + mainKw + ' 관련 소식을 전했습니다' : mainKw + ' 관련 소식이 전해졌어요',
          dates[0] ? dates[0] + ' 일정이 기사에 언급됐어요' : '핵심 일정은 원문에서 확인할 수 있어요',
          nums.length ? '기사 속 숫자: ' + nums.slice(0, 2).join(', ') : '자세한 배경은 원문에서 확인하세요'
        ];
      } else if (angle === 1) {
        lines = [
          nums.length ? '눈에 띄는 숫자: ' + nums.slice(0, 2).join(', ') : '뚜렷한 수치보다 바뀌는 기준이 핵심이에요',
          dates.length ? '기사 속 일정: ' + dates.slice(0, 2).join(', ') : '정확한 시점은 공식 발표에서 확인해 보세요',
          '세부 기준과 적용 시점은 원문에서 확인하세요'
        ];
      } else if (angle === 2) {
        lines = [
          orgs.length ? orgs.slice(0, 2).join(', ') + ' 등이 기사 속 주요 주체예요' : '주요 주체는 원문에서 확인할 수 있어요',
          '쟁점은 ' + p3kw + ' 관련 내용이에요',
          q0 ? '“' + q0 + '”' + (artHasBatchim(q0) ? '이라는' : '라는') + ' 표현도 눈에 띄어요' : '누가 영향을 받는지 함께 살펴보세요'
        ];
      } else if (angle === 3) {
        lines = [
          '이번 소식은 ' + catL + ' 분야 흐름과 이어져요',
          '비슷한 이전 발표와 비교하면 맥락이 잡혀요',
          artClipEnd(mainKw, 20) + ' 관련 배경을 함께 보면 이해가 쉬워요'
        ];
      } else if (angle === 4) {
        lines = [
          '후속 발표와 공식 안내를 함께 지켜보세요',
          '내게 해당되는 대상과 조건인지 점검해 보세요',
          '바뀐 내용이 없는지 원문 링크를 다시 확인하세요'
        ];
      } else {
        lines = (ART_TODO_KO[cat] || ART_TODO_KO.other).slice(0, 3);
      }
    }
    return tlClean(lines, maxLen, en ? 'en' : 'ko', angle);
  }

  /* ───────────── v3.1: visual blocks, bridge hints & cover hook copy ───────────── */
  var ART_ANGLE_KO = ['한 줄 요약', '숫자와 일정', '주체와 쟁점', '배경', '전망', '활용'];
  var ART_ANGLE_EN = ['In one line', 'Numbers & dates', 'Who & what', 'Background', 'Outlook', 'How to use'];
  var ART_VIS_DATE_RES = [
    /\d{4}\s?[-./]\s?\d{1,2}\s?[-./]\s?\d{1,2}/g,
    /(?:\d{4}년\s?)?\d{1,2}월\s?\d{1,2}일/g,
    /\d{4}년(?:\s?\d{1,2}월)?/g,
    /\d{1,2}분기|상반기|하반기|올해|내년|지난해|지난달|이번 달|다음 달/g,
    /\d+\s?(?:주|개월)\s?(?:이내에?|후|전|만에|뒤|앞당겨|단축해|빨라져|늦어져)/g
  ];
  var ART_VIS_EN_DATE_RE = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\b|\bQ[1-4]\b/gi;
  var ART_VIS_NUM_RE = /(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s?(?:천|백|만|억|조)\s?\d*)*\s?(?:%|％|퍼센트|원|달러|유로|엔|위안|명|개|건|곳|개국|배|포인트|bp|톤|MW|GW|km|㎞|회|차례|위|대|세|살|층|시간|분)/g;
  var ART_TAG_STOP = { in: 1, on: 1, of: 1, to: 1, at: 1, by: 1, for: 1, and: 1, the: 1, original: 1, number: 1, number_: 1, brief: 1, report: 1, news: 1, today: 1, update: 1, read: 1, here: 1, more: 1, know: 0 };

  /* Scans the article text for dates and numbers (richer than analyzeArticle.nums) — used only for the visual block. */
  function artVisScan(m, o) {
    var text = String((o && o.title) || (m && m.title) || '') + ' ' + String((m && (m.flat || m.body)) || '');
    var dates = [], nums = [];
    function push(arr, v, max) {
      v = String(v || '').replace(/\s+/g, ' ').trim();
      if (v && arr.indexOf(v) < 0 && arr.length < max) arr.push(v);
    }
    ART_VIS_DATE_RES.forEach(function (rx) {
      var mm; rx.lastIndex = 0;
      while ((mm = rx.exec(text))) push(dates, mm[0], 6);
    });
    var em; ART_VIS_EN_DATE_RE.lastIndex = 0;
    while ((em = ART_VIS_EN_DATE_RE.exec(text))) push(dates, em[0], 6);
    var masked = text.replace(/https?:\/\/\S+/g, ' ');
    ART_VIS_DATE_RES.forEach(function (rx) { masked = masked.replace(rx, ' '); });
    masked = masked.replace(ART_VIS_EN_DATE_RE, ' ');
    var nm; ART_VIS_NUM_RE.lastIndex = 0;
    while ((nm = ART_VIS_NUM_RE.exec(masked))) push(nums, nm[0], 6);
    return { dates: dates, nums: nums };
  }
  function artFmtDateVis(v, en) {
    var mm = /^(\d{4})\s?[-./]\s?(\d{1,2})\s?[-./]\s?(\d{1,2})$/.exec(String(v || ''));
    if (mm) {
      var mo = parseInt(mm[2], 10), d = parseInt(mm[3], 10);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
        return en ? (['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][mo - 1] + ' ' + d) : (mo + '월 ' + d + '일');
      }
    }
    return String(v || '');
  }
  /* One visual per point angle: big number box, mini timeline / compare block, or a keyword card as the no-number fallback. */
  function artVisPool(scan, en, mainKw, tags, srcName) {
    var pool = [];
    if (srcName) tags = (tags || []).filter(function (t) { return normText(t) !== normText(srcName); });
    var nums = (scan && scan.nums) || [];
    var dates = ((scan && scan.dates) || []).map(function (d) { return artFmtDateVis(d, en); });
    var uniq = function (arr) { var o = {}, r = []; arr.forEach(function (x) { if (x && !o[x]) { o[x] = 1; r.push(x); } }); return r; };
    dates = uniq(dates); nums = uniq(nums);
    var mk = mainKw || (en ? 'Key figure' : '핵심 수치');
    if (nums.length) pool.push({ type: 'bignumber', value: nums[0].slice(0, 16), label: (en ? 'Key number' : '기사 속 숫자') });
    var dateOnly = dates.filter(function (d) { return /(?:월|일|년|분기|반기|올해|내년|지난해|지난달|이번 달|다음 달|Q[1-4]|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.test(d); });
    if (dateOnly.length >= 2) {
      pool.push({ type: 'timeline', label: en ? 'Timeline' : '일정 한눈에', items: dateOnly.slice(0, 3).map(function (d, i) { return { v: d.slice(0, 16), t: (en ? ['Reference date', 'Key date', 'Next date'] : ['기준 시점', '확인할 일정', '추가 일정'])[i] || '' }; }) });
    } else if (dates.length >= 1 && nums.length >= 1) {
      pool.push({ type: 'compare', label: en ? 'At a glance' : '한눈에 비교', items: [{ v: dates[0].slice(0, 16), t: en ? 'Date' : '일정' }, { v: nums[0].slice(0, 16), t: (en ? (mainKw || 'Figure') : (mainKw || '수치')).slice(0, 24) }] });
    }
    if (nums.length >= 2) {
      pool.push({ type: 'compare', label: en ? 'Compare the numbers' : '숫자 비교', items: nums.slice(0, 3).map(function (n, i) { return { v: n.slice(0, 16), t: (en ? ['Key figure', 'Compare', 'Reference'] : ['핵심 수치', '비교 수치', '참고 수치'])[i] || '' }; }) });
    }
    if (tags && tags.length) pool.push({ type: 'keyword', label: en ? 'Key terms' : '핵심 키워드', keyword: mk.slice(0, 24), tags: tags.slice(0, 4) });
    if (dates.length >= 1) pool.push({ type: 'bignumber', value: dates[0].slice(0, 16), label: en ? 'Reference date' : '기준 시점' });
    if (!pool.length) pool.push({ type: 'keyword', label: en ? 'Key terms' : '핵심 키워드', keyword: mk.slice(0, 24), tags: [] });
    return pool;
  }
  function artVisAt(pool, idx, en) {
    if (!pool || !pool.length) return null;
    var src = pool[idx % pool.length];
    var v = JSON.parse(JSON.stringify(src));
    if (v.type === 'keyword' && Array.isArray(v.tags) && v.tags.length && idx > 0) {
      /* rotate keyword + chips so repeated keyword cards across point slides look different */
      var wordTags = v.tags.filter(function (x) { return x && !/^\d/.test(x) && x !== v.keyword; });
      if (wordTags.length) {
        var k = idx % wordTags.length;
        var nkw = wordTags[k];
        var rest = [];
        if (v.keyword) rest.push(v.keyword);
        v.tags.forEach(function (x) { if (x !== nkw && rest.indexOf(x) < 0) rest.push(x); });
        v.keyword = nkw;
        v.tags = rest.slice(0, 4);
        v.label = en ? 'Key terms' : '핵심 키워드';
      }
    }
    return v;
  }
  function artBridgeText(idx, pointCount, en) {
    var labels = en ? ART_ANGLE_EN : ART_ANGLE_KO;
    if (idx < pointCount - 1) {
      var nxt = labels[Math.min(labels.length - 1, idx + 1)];
      return (en ? '↓ Next: ' : '↓ 다음 장: ') + nxt;
    }
    return en ? '↓ Last slide: source, AI notice & save tips' : '↓ 마지막 장: 출처·AI 안내·저장 팁';
  }
  function artAngleLabel(idx, en) {
    var labels = en ? ART_ANGLE_EN : ART_ANGLE_KO;
    return labels[idx] || (en ? 'More' : '추가');
  }
  function artTags(m) {
    var out = [];
    function add(k) {
      var s = String(k || '').trim();
      if (!s || s.length < 2 || s.length > 14 || /^\d+$/.test(s)) return;
      if (ART_TAG_STOP[s.toLowerCase()] === 1) return;
      if (/^\d/.test(s) || /^(?:수치|소식|원문|기사|내용|관련|확인|정리|기준|방법|대상|발표|공개|시작|진행|운영|참여|이용|제공|결과|계획|관계자)$/.test(s)) return;
      var n = normText(s);
      if (!n || normText(out.join('')).indexOf(n) >= 0) return;
      out.push(s);
    }
    (m.titleTerms || []).forEach(add);
    (m.keywords || []).forEach(add);
    return out.slice(0, 4);
  }
  /* Cover hook headline: question / curiosity / number / reader benefit instead of repeating the conclusion. */
  function artHookHeadline(mainKw, pointCount, cat, en) {
    var kw = mainKw || (en ? 'today’s news' : '오늘의 소식');
    if (en) {
      if (cat === 'policy' || cat === 'health') return kw + ', what changes for you? ' + pointCount + ' key points';
      return kw + ' — ' + pointCount + ' key points that affect you';
    }
    if (cat === 'policy' || cat === 'health') return kw + '? 이 ' + pointCount + '가지만 알면 돼요';
    return kw + ', 지금 꼭 알아야 할 ' + pointCount + '가지';
  }

  /* v3.1: attach visual blocks, bridge hints and angle tags to any article project (rule-based or BYOK). */
  function artAttachVisuals(project, m, o, lang) {
    if (!project || !Array.isArray(project.slides) || !m) return project;
    var en = lang === 'en';
    o = o || {};
    var kw = artQuoteable(m);
    var mainKw = artMainKw(kw) || (en ? 'today’s news' : '오늘의 소식');
    var vpool = artVisPool(artVisScan(m, o), en, mainKw, artTags(m), (o && o.sourceName) || '');
    var pts = project.slides.filter(function (s) { return s && s.type === 'point'; });
    var n = pts.length, ord = 0;
    project.slides.forEach(function (s) {
      if (!s || s.type !== 'point') return;
      if (!s.visual) s.visual = artVisAt(vpool, ord, en);
      if (!s.bridge) s.bridge = artBridgeText(ord, n, en);
      var k = String(s.kicker || '').trim();
      if (/^(포인트|POINT)\s*\d+$/i.test(k)) s.kicker = k + ' · ' + artAngleLabel(ord, en);
      ord++;
    });
    /* checklist: compress to at most 3 action items (source citation checklist is never touched) */
    project.slides.forEach(function (s) {
      if (!s || s.type !== 'checklist') return;
      if (/^(출처|참고한 출처|Sources)$/.test(String(s.headline || '').trim())) return;
      if (Array.isArray(s.bullets) && s.bullets.length > 3) s.bullets = s.bullets.slice(0, 3);
    });
    return project;
  }

  /* Deterministic rule-based rework: extracted numbers, dates, subjects and keywords → new sentences.
     Points are split into distinct angles so 3–6 point slides never repeat each other.
     v2.5: slidesCount 5 / 6 use compact layouts (no separate checklist/source slide); threeLines (default ON)
     writes exactly 3 short lines per point slide (body ""). */
  function composeArticleRework(m, o, lang, slidesCount) {
    o = o || {};
    var en = lang === 'en';
    var threeLines = o.threeLines !== false;
    var compact = slidesCount <= 6;
    var catL = en ? (ART_CAT_EN[m.category] || 'News') : (ART_CAT_KO[m.category] || '뉴스');
    var kw = artQuoteable(m);
    var qk = artKwForBullets(kw);
    var mainKw = artMainKw(kw) || (en ? 'today’s news' : '오늘의 소식');
    var srcName = artText(o.sourceName, 40) || (en ? 'User-submitted article' : '사용자 입력 기사');
    var nums = (m.nums || []).slice(0, 4);
    var dates = (m.dates || []).slice(0, 4);
    var orgs = (m.orgs || []).slice(0, 3);
    var quotes = (m.quoted || []).slice(0, 2);
    var pointCount = compact ? 3 : Math.max(3, Math.min(6, slidesCount - 4));
    var cat = (ART_BG_KO[m.category] ? m.category : 'other');
    var slides = [];

    if (en) {
      slides.push({
        type: 'cover', kicker: catL + ' Brief',
        headline: artClipEnd(artHookHeadline(mainKw, pointCount, cat, true), 60),
        body: compact
          ? 'A new-word rework of the ' + srcName + ' report, with ' + pointCount + ' key points plus source and AI notes.'
          : 'A new-word rework of the ' + srcName + ' report, with ' + pointCount + ' key points and a pre-post checklist.'
      });
    } else {
      slides.push({
        type: 'cover', kicker: catL + ' 브리핑',
        headline: artClipEnd(artHookHeadline(mainKw, pointCount, cat, false), 60),
        body: srcName + ' 보도를 새 문장으로 다시 쓴 카드뉴스입니다. ' + (compact
          ? '핵심 ' + pointCount + '가지와 출처·AI 안내를 담았어요.'
          : '핵심 ' + pointCount + '가지와 확인 목록을 담았어요.')
      });
    }

    var points = [];
    if (en) {
      /* 01 one-line summary */
      points.push({
        type: 'point', kicker: 'POINT 01', headline: 'The story in one line',
        body: 'According to the report, ' + (orgs[0] && normText(orgs[0]) !== normText(mainKw) ? orgs[0] + ' shared details about ' : '') + mainKw + '.' +
          (dates[0] ? ' The article points to ' + dates[0] + ' as a key date.' : '') + ' Check the original article for the full background.',
        bullets: qk.slice(0, 3).map(function (k) { return 'Keyword: ' + k; })
      });
      /* 02 numbers & dates */
      points.push({
        type: 'point', kicker: 'POINT 02', headline: 'Numbers and dates at a glance',
        body: (nums.length || dates.length)
          ? 'Figures and dates mentioned in the report' + (nums.length ? ': ' + nums.slice(0, 3).join(', ') : '') + '. Verify each one in the original source before sharing.'
          : 'The report highlights few hard numbers, so this slide focuses on the key terms of ' + mainKw + '.',
        bullets: nums.slice(0, 2).map(function (n) { return 'Figure: ' + n; }).concat(dates.slice(0, 2).map(function (d) { return 'Date: ' + d; })).slice(0, 4)
      });
      /* 03 actors & issues */
      var p3kw = '';
      for (var ke = 0; ke < kw.length && ke < 6; ke++) { if ((!orgs.length || kw[ke] !== orgs[0]) && !artVerbish(kw[ke])) { p3kw = kw[ke]; break; } }
      points.push({
        type: 'point', kicker: 'POINT 03', headline: 'Who and what matter',
        body: (orgs.length ? orgs.slice(0, 2).join(' and ') + ' are the main names in the report. ' : 'The main actors are the parties behind ') +
          (p3kw ? p3kw + ' and the people it affects.' : 'this issue.') + (quotes.length ? ' The report also quotes “' + quotes[0] + '”.' : ''),
        bullets: quotes.map(function (q) { return 'Quote: ' + q; }).concat(orgs.map(function (og) { return 'Subject: ' + og; })).concat(qk.slice(3, 5).map(function (k) { return 'Keyword: ' + k; })).slice(0, 4)
      });
      /* 04 background */
      points.push({
        type: 'point', kicker: 'POINT 04', headline: 'Background you should know',
        body: ART_BG_EN[cat][0],
        bullets: ['Why now: ' + artClipEnd(mainKw, 24) + ' is the trigger', 'Read the earlier coverage for comparison', 'Context: ' + catL]
      });
      /* 05 outlook */
      points.push({
        type: 'point', kicker: 'POINT 05', headline: 'Impact and what comes next',
        body: ART_OUT_EN[cat][0],
        bullets: ['Watch official follow-ups', 'Check who is affected', 'Revisit the original link'].concat(qk.slice(0, 2).map(function (k) { return 'Keyword: ' + k; })).slice(0, 4)
      });
      /* 06 how to use it */
      points.push({
        type: 'point', kicker: 'POINT 06', headline: 'What to do with this',
        body: 'Practical step: ' + ART_TODO_EN[cat][0] + ' Save this brief and check the source link before you act.',
        bullets: ART_TODO_EN[cat].slice(0, 3)
      });
    } else {
      /* 01 한 줄 요약 */
      points.push({
        type: 'point', kicker: '포인트 01', headline: artClipEnd(mainKw + ' 소식, 한 줄 정리', 60),
        body: '보도에 따르면 ' + (orgs[0] && mainKw !== orgs[0] ? orgs[0] + '에서 ' : '') + mainKw + ' 관련 내용을 전했습니다.' +
          (dates[0] ? ' 기사에는 ' + dates[0] + ' 시점이 언급됐습니다.' : '') + ' 자세한 배경은 원문에서 확인하세요.',
        bullets: qk.slice(0, 3).map(function (k) { return '핵심어: ' + k; })
      });
      /* 02 숫자와 일정 */
      points.push({
        type: 'point', kicker: '포인트 02', headline: '숫자와 일정으로 보기',
        body: (nums.length || dates.length)
          ? '기사에서 확인된 수치와 일정입니다' + (nums.length ? ' — ' + nums.slice(0, 3).join(', ') : '') + '. 세부 기준과 적용 시점은 원문에서 다시 확인해 주세요.'
          : '두드러진 수치가 적은 기사라, 무엇이 바뀌고 누구에게 해당되는지를 중심으로 정리했습니다.',
        bullets: nums.slice(0, 2).map(function (n) { return '수치: ' + n; }).concat(dates.slice(0, 2).map(function (d) { return '일정: ' + d; })).slice(0, 4)
      });
      /* 03 주요 주체와 쟁점 */
      var p3kw = '';
      for (var ki = 0; ki < kw.length && ki < 6; ki++) { if ((!orgs.length || kw[ki] !== orgs[0]) && !artVerbish(kw[ki])) { p3kw = kw[ki]; break; } }
      points.push({
        type: 'point', kicker: '포인트 03', headline: '누가, 무엇이 핵심인가',
        body: (orgs.length ? orgs.slice(0, 2).join(', ') + ' 등이 주요 주체로 등장합니다. ' : '기사 속 주요 주체는 ') +
          (p3kw ? p3kw + ' 관련 당사자들입니다.' : '원문에서 확인할 수 있습니다.') + (quotes.length ? ' “' + quotes[0] + '”라는 표현도 눈에 띕니다.' : ''),
        bullets: quotes.map(function (q) { return '인용어: ' + q; }).concat(orgs.map(function (og) { return '주체: ' + og; })).concat(qk.slice(3, 5).map(function (k) { return '핵심어: ' + k; })).slice(0, 4)
      });
      /* 04 배경과 원인 */
      points.push({
        type: 'point', kicker: '포인트 04', headline: '왜 지금, 배경은',
        body: ART_BG_KO[cat][0],
        bullets: ['배경: ' + artClipEnd(mainKw, 24) + ' 이슈', '비슷한 이전 소식과 비교', catL + ' 분야 흐름']
      });
      /* 05 영향과 전망 */
      points.push({
        type: 'point', kicker: '포인트 05', headline: '앞으로 달라질 것',
        body: ART_OUT_KO[cat][0],
        bullets: ['공식 후속 발표 확인', '내게 해당되는 대상인지 점검', '원문 링크 다시 보기'].concat(qk.slice(0, 2).map(function (k) { return '핵심어: ' + k; })).slice(0, 4)
      });
      /* 06 활용과 실천 */
      points.push({
        type: 'point', kicker: '포인트 06', headline: '이렇게 활용해 보세요',
        body: '실천 포인트: ' + ART_TODO_KO[cat][0] + ' 필요할 때 다시 볼 수 있게 저장해 두세요.',
        bullets: ART_TODO_KO[cat].slice(0, 3)
      });
    }
    points = points.slice(0, pointCount);
    /* v3.1: angle tag on the kicker (standalone context for slides 2–3), visual block data, bridge hint */
    var vpool = artVisPool(artVisScan(m, o), en, mainKw, artTags(m), (o && o.sourceName) || '');
    points.forEach(function (p, idx) {
      p.kicker = (en ? 'POINT ' : '포인트 ') + ((idx + 1) < 10 ? '0' : '') + (idx + 1) + ' · ' + artAngleLabel(idx, en);
      p.visual = artVisAt(vpool, idx, en);
      p.bridge = artBridgeText(idx, pointCount, en);
    });
    if (threeLines) {
      var tlCtx = { nums: nums, dates: dates, orgs: orgs, quotes: quotes, mainKw: mainKw, cat: cat, catL: catL, p3kw: p3kw };
      points.forEach(function (p, idx) {
        p.body = '';
        p.bullets = artThreeLineLines(idx, tlCtx, en);
        slides.push(p);
      });
    } else {
      points.forEach(function (p) { if (p.bullets.length > 4) p.bullets = p.bullets.slice(0, 4); slides.push(p); });
    }

    /* 5장: 표지 + 핵심 3 + 통합 마무리(출처·AI 고지·CTA) · 6장: + 체크리스트 · 7~10장: + 출처 슬라이드 */
    if (en) {
      if (slidesCount >= 6) {
        slides.push({
          type: 'checklist', kicker: 'CHECKLIST', headline: 'Before you post',
          bullets: ['Verify — facts and dates with the report', 'Credit — publisher, link and date', 'Keep — the AI-rework disclosure']
        });
      }
      if (compact) {
        slides.push({
          type: 'outro', kicker: 'AI REWORK', headline: 'Save these key points for later',
          body: 'Source: ' + srcName + '\nQuick check: confirm figures and dates with the outlet · credit the publisher and link\nAI rework notice: rewritten from the article in new sentences; no original sentence was copied.',
          cta: 'Save & Follow'
        });
      } else {
        slides.push({
          type: 'outro', kicker: 'AI REWORK', headline: 'Save these key points for later',
          body: 'AI rework notice: this carousel was rewritten from the article you pasted; no original sentence was copied. Verify the facts before posting.',
          cta: 'Save & Follow'
        });
      }
    } else {
      if (slidesCount >= 6) {
        slides.push({
          type: 'checklist', kicker: '체크리스트', headline: '게시 전 확인 목록',
          bullets: ['확인하기 — 원문에서 사실·날짜·수치', '표기하기 — 매체·링크·발행일 함께', '남기기 — AI 재구성 고지 문구']
        });
      }
      if (compact) {
        slides.push({
          type: 'outro', kicker: 'AI 재구성', headline: '오늘 챙길 것, 저장해 두고 다시 보세요',
          body: '출처: ' + srcName + '\n게시 전 확인: 원문에서 사실·날짜 다시 확인 · 매체와 링크 표기\nAI 재구성 안내: 원문을 그대로 옮기지 않고 핵심 사실만 새 문장으로 정리했습니다. 게시 전 원문에서 사실을 확인하세요.',
          cta: '저장하고 팔로우하기'
        });
      } else {
        slides.push({
          type: 'outro', kicker: 'AI 재구성', headline: '오늘 챙길 것, 저장해 두고 다시 보세요',
          body: 'AI 재구성 안내: 기사 원문을 그대로 옮기지 않고 핵심 사실만 새 문장으로 정리했습니다. 게시 전 원문에서 사실을 확인하세요.',
          cta: '저장하고 팔로우하기'
        });
      }
    }
    var titles = artTitleCandidates(m, catL, en);
    return {
      title: titles[0] || (en ? 'Today’s brief' : '오늘의 브리핑'),
      titles: titles,
      subtitle: en ? 'What happened and what to check' : '달라지는 것과 확인할 것',
      category: m.category || 'other',
      slides: slides,
      sourcesUsed: [1],
      disclosure: en ? 'This content was created with AI assistance.' : '이 콘텐츠는 AI의 도움으로 작성되었습니다.'
    };
  }

  /* Runs CS_AI.checkOriginality; if it warns, repairs flagged text with safe template phrases until it passes. */
  function verifyArticleOriginality(project, facts, lang, titleAlts) {
    var en = lang === 'en';
    var pools = artSafePools(en);
    var alts = (titleAlts || []).slice();
    /* v3.0: never pick a replacement phrase that itself overlaps the source text */
    var srcNorms = (facts || []).map(function (f) {
      var txt = String(f.title || '') + ' ' + String(f.snippet || '');
      return { cn: normText(txt), cw: wordList(txt) };
    });
    function safePick(pool, n) {
      for (var k = 0; k < pool.length * 2; k++) {
        var cand = pickPool(pool, n + k);
        var cn = normText(cand), cw = wordList(cand), hit = false;
        for (var si = 0; si < srcNorms.length; si++) {
          if (hasCharRun(cn, srcNorms[si].cn, 12) || hasWordRun(cw, srcNorms[si].cw, 8)) { hit = true; break; }
        }
        if (!hit) return cand;
      }
      return pickPool(pool, n);
    }
    function keepAttribution(body) {
      return String(body || '').split('\n').filter(function (ln) {
        return /^(출처|Source|AI |AI:|원문 링크|Link)/i.test(String(ln).trim());
      }).join('\n');
    }
    var chk = checkOriginality(project, facts);
    var repairs = 0, step = 0;
    var isSourceSlide = function (s) { return s && s.type === 'checklist' && /^(출처|참고한 출처|Sources)$/.test(String(s.headline || '').trim()); };
    while (chk.verdict !== 'pass' && step < 40) {
      step++;
      var flags = chk.flags || [];
      var handled = false;
      for (var i = 0; i < flags.length; i++) {
        var f = flags[i];
        if (f.type === 'VERBATIM') {
          var mt = /^slide (\d+) (headline|body|bullet)(?: (\d+))?$/.exec(String(f.where || ''));
          if (!mt) continue;
          var sl = (project.slides || [])[+mt[1] - 1];
          if (!sl) continue;
          repairs++;
          if (mt[2] === 'headline') sl.headline = safePick(pools.headlines, repairs);
          else if (mt[2] === 'body') {
            sl.body = sl.type === 'outro'
              ? (keepAttribution(sl.body) ? keepAttribution(sl.body) + '\n' : '') + safePick(pools.bodies, repairs)
              : safePick(pools.bodies, repairs);
          } else {
            var bi = mt[3] ? (+mt[3] - 1) : 0;
            if (Array.isArray(sl.bullets) && sl.bullets[bi] != null) sl.bullets[bi] = safePick(pools.bullets, repairs);
            else handled = false;
          }
          handled = true;
        } else if (f.type === 'TITLE_COPY') {
          repairs++;
          if (alts.length) project.title = alts[repairs % alts.length];
          else project.title = (en ? 'Today’s card news ' : '오늘의 카드뉴스 ') + (repairs + 1);
          handled = true;
        } else if (f.type === 'TOO_CLOSE') {
          repairs++;
          (project.slides || []).forEach(function (s, idx) {
            if (s.type === 'point') { s.body = pickPool(pools.bodies, repairs + idx); s.bullets = [pickPool(pools.bullets, repairs + idx)]; }
          });
          handled = true;
        }
      }
      if (!handled) {
        /* last resort: swap every generated text for a safe template line */
        repairs++;
        (project.slides || []).forEach(function (s, idx) {
          if (isSourceSlide(s)) return;
          if (s.type === 'cover') { s.headline = pickPool(pools.headlines, repairs + idx); s.body = pickPool(pools.bodies, repairs + idx); }
          else if (s.type === 'outro') {
            var kept = keepAttribution(s.body);
            s.headline = pickPool(pools.headlines, repairs + idx + 1);
            s.body = (kept ? kept + '\n' : '') + pickPool(pools.bodies, repairs + idx + 1);
          }
          else if (s.type === 'point') { s.headline = pickPool(pools.headlines, repairs + idx); s.body = pickPool(pools.bodies, repairs + idx + 1); s.bullets = [pickPool(pools.bullets, repairs + idx)]; }
          else if (s.type === 'checklist' && !isSourceSlide(s)) { s.headline = pickPool(pools.headlines, repairs + idx); s.bullets = [pickPool(pools.bullets, repairs + idx)]; }
        });
        project.title = (en ? 'Today’s card news ' : '오늘의 카드뉴스 ') + (repairs + 1);
      }
      chk = checkOriginality(project, facts);
    }
    return { originality: chk, repairs: repairs };
  }

  function buildHashtags(m, lang) {
    var en = lang === 'en';
    var cat = (m && m.category) || 'other';
    var out = [], seen = {};
    function add(tag) {
      var t = String(tag || '').replace(/[^0-9A-Za-z\uac00-\ud7a3]/g, '');
      if (t.length < 2 || t.length > 20) return false;
      if (/^\d+$/.test(t)) return false;
      if (/(?:겨|해|돼|져|왔|갔|났|었다|았다|니다)$/.test(t)) return false;
      var key = t.toLowerCase();
      if (seen[key]) return false;
      seen[key] = 1; out.push('#' + t); return true;
    }
    (m.keywords || []).forEach(function (k) { if (out.length < 7 && artNormLen(k) >= 2 && artNormLen(k) <= 12) add(k); });
    (m.orgs || []).slice(0, 2).forEach(function (o) { if (out.length < 8) add(o); });
    (m.quoted || []).slice(0, 2).forEach(function (q) { if (out.length < 9) add(q); });
    if (en) {
      (ART_TAGS_EN[cat] || ART_TAGS_EN.other).forEach(function (t) { if (out.length < 13) add(t); });
      ART_TAGS_EN_GEN.forEach(function (t) { if (out.length < 17) add(t); });
      (ART_TAGS_KO[cat] || ART_TAGS_KO.other).forEach(function (t) { if (out.length < 18) add(t); });
    } else {
      (ART_TAGS_KO[cat] || ART_TAGS_KO.other).forEach(function (t) { if (out.length < 12) add(t); });
      ART_TAGS_GEN_KO.forEach(function (t) { if (out.length < 14) add(t); });
      (ART_TAGS_EN[cat] || ART_TAGS_EN.other).forEach(function (t) { if (out.length < 18) add(t); });
      ART_TAGS_EN_GEN.forEach(function (t) { if (out.length < 18) add(t); });
    }
    var fillers = ['CardNews', 'NewsBrief', 'DailyNews', 'MustKnow', 'SaveForLater', 'Trending', 'News', 'Info', '카드뉴스', '스크랩'];
    for (var i = 0; i < fillers.length && out.length < 15; i++) add(fillers[i]);
    return out.slice(0, 18);
  }

  function captionFromProject(project, m, o, lang) {
    var en = lang === 'en';
    var slides = (project && project.slides) || [];
    var lines = [];
    var cover = slides[0] || {};
    lines.push(String(cover.headline || project.title || '').trim());
    var pts = slides.filter(function (s) { return s.type === 'point'; }).slice(0, 3);
    if (pts.length) {
      lines.push('');
      pts.forEach(function (s) {
        var hl = String(s.headline || '').trim();
        var bd = String(s.body || '').trim() || ((s.bullets && s.bullets[0]) ? String(s.bullets[0]).trim() : '');
        lines.push('• ' + hl + (bd ? ' — ' + artClipEnd(bd, 58) : ''));
      });
    }
    lines.push('');
    var src = (project.origin && project.origin.sources && project.origin.sources[0]) || {};
    var pub = src.publisher || (en ? 'User-submitted article' : '사용자 입력 기사');
    lines.push((en ? 'Source: ' : '출처: ') + pub + (src.url ? ' — ' + src.url : ''));
    lines.push(en
      ? 'AI rework notice: rewritten in new words from the article; no original sentence was copied. Verify facts in the original before posting.'
      : 'AI 재구성 고지: 원문을 그대로 옮기지 않고 핵심 사실만 새 문장으로 다시 정리했습니다. 게시 전 원문에서 사실을 확인해 주세요.');
    lines.push('');
    var tags = buildHashtags(m, lang);
    lines.push(tags.join(' '));
    return { caption: lines.slice(0, -1).join('\n'), hashtags: tags, captionText: lines.join('\n') };
  }

  /* Append the original https link to the source credit slide when the user supplied one.
     Compact 5–6 slide layouts have no separate source slide, so the link goes into the closing slide body. */
  function appendSourceLink(project, lang) {
    var srcs = (project && project.origin && project.origin.sources) || [];
    var url = (srcs[0] && srcs[0].url) || '';
    if (!url) return project;
    var slides = project.slides || [];
    var placed = false;
    for (var i = 0; i < slides.length; i++) {
      var s = slides[i];
      if (s.type === 'checklist' && /^(출처|참고한 출처|Sources)$/.test(String(s.headline || '').trim())) {
        var line = (lang === 'en' ? 'Link: ' : '원문 링크: ') + url;
        if (Array.isArray(s.bullets) && s.bullets.join('\n').indexOf(url) < 0) s.bullets.push(line.slice(0, 160));
        placed = true;
        break;
      }
    }
    if (!placed) {
      for (var j = slides.length - 1; j >= 0; j--) {
        if (slides[j].type === 'outro') {
          var bd = String(slides[j].body || '');
          if (bd.indexOf(url) < 0) {
            var line2 = (lang === 'en' ? 'Link: ' : '원문 링크: ') + url;
            slides[j].body = (bd ? bd + '\n' : '') + line2.slice(0, 300);
          }
          break;
        }
      }
    }
    return project;
  }

  function finishArticleResult(project, facts, m, o, lang, extra) {
    var cap = captionFromProject(project, m, o, lang);
    return {
      ok: true,
      project: project,
      facts: facts,
      model: m,
      lang: lang,
      slidesCount: project.slides.length,
      autoCount: !!(extra && extra.autoCount),
      titleAlts: (extra && extra.titleAlts) || [],
      originality: (extra && extra.originality) || { checked: true, verdict: 'pass', flags: [], jaccard: 0 },
      repairs: (extra && extra.repairs) || 0,
      provider: (project.origin && project.origin.ai && project.origin.ai.provider) || 'article-rule',
      caption: cap.caption,
      hashtags: cap.hashtags,
      captionText: cap.captionText
    };
  }

  /*
   * buildFromArticle({ title, body, sourceName, sourceUrl, lang, theme, slidesCount }) →
   * { ok, project, facts, model, lang, originality, repairs, provider, caption, hashtags, captionText }
   * Fully offline rule-based rework: no network, no key required. Always passes checkOriginality.
   */
  function resolveArticleCount(m, input) {
    if (input === 'auto' || input == null || input === '') return { count: pickArticleSlideCount(m), auto: true };
    return { count: Math.max(5, Math.min(10, parseInt(input, 10) || 5)), auto: false };
  }

  /* ───────────── v2.5: enforce exactly 3 short lines on every point slide ───────────── */
  function threeLineSafePool(lang, start) {
    var pools = artSafePools(lang === 'en');
    var b = pools.bullets || [];
    var out = [];
    for (var i = 0; i < 3; i++) out.push(b[(start + i) % b.length]);
    return out;
  }

  /* Rewrites every point slide to body "" + exactly 3 short lines (bullets).
     AI bullets/sentences come first; rule-based three-line phrases fill any gap. */
  function enforceThreeLinesInProject(project, m, o, lang) {
    if (!project || !project.slides) return project;
    var en = lang === 'en';
    var maxLen = en ? 76 : 46;
    o = o || {};
    o = { title: o.title, body: o.body, sourceName: o.sourceName, sourceUrl: o.sourceUrl, threeLines: true };
    var pcount = project.slides.filter(function (s) { return s.type === 'point'; }).length;
    var rule = composeArticleRework(m, o, lang, pcount <= 3 ? 5 : Math.min(10, pcount + 4));
    var rulePoints = (rule.slides || []).filter(function (s) { return s.type === 'point'; });
    var pi = 0;
    project.slides.forEach(function (s) {
      if (s.type !== 'point') return;
      var rp = rulePoints[pi] || null;
      var cand = [];
      (s.bullets || []).forEach(function (b) { if (String(b).trim()) cand.push(b); });
      String(s.body || '').replace(/([.!?。])\s+/g, '$1\n').split(/\n+/).forEach(function (x) { if (String(x).trim()) cand.push(x); });
      if (rp && rp.bullets) rp.bullets.forEach(function (b) { cand.push(b); });
      s.bullets = tlClean(cand, maxLen, lang, pi);
      s.body = '';
      pi++;
    });
    return project;
  }

  function safeThreeLinesInProject(project, lang) {
    var pi = 0;
    (project.slides || []).forEach(function (s) {
      if (s.type !== 'point') return;
      s.body = '';
      s.bullets = threeLineSafePool(lang, pi++);
    });
    return project;
  }

  /* Normalize the article project after the originality guard: ensure 3 lines, then re-check originality. */
  function finalizeThreeLines(project, facts, m, o, lang) {
    enforceThreeLinesInProject(project, m, o, lang);
    var chk = checkOriginality(project, facts);
    if (chk.verdict !== 'pass') {
      safeThreeLinesInProject(project, lang);
      chk = checkOriginality(project, facts);
      /* v3.0: rotate the safe pool until no bullet overlaps the source text */
      for (var start = 1; start < 4 && chk.verdict !== 'pass'; start++) {
        var pi = 0;
        (project.slides || []).forEach(function (s) {
          if (s.type !== 'point') return;
          s.body = '';
          s.bullets = threeLineSafePool(lang, start + pi++);
        });
        chk = checkOriginality(project, facts);
      }
    }
    return chk;
  }

  function cloneRulePoint(src) {
    return {
      type: 'point', kicker: String(src.kicker || '').slice(0, 40), headline: String(src.headline || '').slice(0, 200),
      body: String(src.body || '').slice(0, 700),
      bullets: (src.bullets || []).slice(0, 10).map(function (b) { return String(b).slice(0, 160); }),
      footer: '', showPage: true, cta: '',
      visual: src.visual ? JSON.parse(JSON.stringify(src.visual)) : null,
      bridge: String(src.bridge || '').slice(0, 80)
    };
  }
  function cloneRuleChecklist(src) {
    return {
      type: 'checklist', kicker: String(src.kicker || '').slice(0, 40), headline: String(src.headline || '').slice(0, 200),
      body: '', bullets: (src.bullets || []).slice(0, 8).map(function (b) { return String(b).slice(0, 160); }),
      footer: '', showPage: true, cta: ''
    };
  }

  /* Pad or trim the project so it lands on exactly `target` slides.
     5–6: cover + content slides + closing slide (source credit + AI notice + CTA merged).
     7–10: cover + point slides + checklist + source slide + outro (v2.4 layout). */
  function fitArticleSlideCount(project, target, m, o, lang) {
    var slides = project.slides || [];
    if (!slides.length) return project;
    o = o || {};
    var en = lang === 'en';
    var rule = composeArticleRework(m, o, lang, target);
    var rulePoints = (rule.slides || []).filter(function (s) { return s.type === 'point'; });
    var ruleChecklist = null;
    for (var rc = 0; rc < (rule.slides || []).length; rc++) { if (rule.slides[rc].type === 'checklist') { ruleChecklist = rule.slides[rc]; break; } }

    if (target <= 6) {
      var first = slides[0], last = slides[slides.length - 1];
      var middle = slides.slice(1, slides.length - 1);
      var want = target - 2;
      while (middle.length > want) {
        var di = -1;
        for (var i = middle.length - 1; i >= 0; i--) { if (middle[i].type === 'point') { di = i; break; } }
        if (di < 0) for (i = middle.length - 1; i >= 0; i--) { if (middle[i].type !== 'outro') { di = i; break; } }
        if (di < 0) break;
        middle.splice(di, 1);
      }
      var kk = 0;
      for (var k = 0; k < rulePoints.length && middle.length < want; k++) {
        var rp = rulePoints[k];
        var dup = middle.some(function (x) { return normText(x.headline) === normText(rp.headline); });
        if (dup) continue;
        middle.push(cloneRulePoint(rp)); kk = k + 1;
      }
      var gl = 0;
      while (middle.length < want && rulePoints.length && gl < 12) {
        middle.push(cloneRulePoint(rulePoints[(kk + gl) % rulePoints.length])); gl++;
      }
      if (target === 6) {
        var hasChk = middle.some(function (x) { return x.type === 'checklist'; });
        if (!hasChk && ruleChecklist) {
          if (middle.length >= want) middle[want - 1] = cloneRuleChecklist(ruleChecklist);
          else middle.push(cloneRuleChecklist(ruleChecklist));
        }
      }
      while (middle.length > want) middle.pop();
      project.slides = [first].concat(middle, [last]);
      /* compact closing slide carries source credit + AI rework notice + CTA */
      var out = project.slides[project.slides.length - 1];
      if (out && out.type === 'outro') {
        var bd = String(out.body || '');
        if (!/AI\s*(재구성|rework)/i.test(bd)) {
          bd = (bd ? bd + '\n' : '') + (en
            ? 'AI rework notice: rewritten from the article in new sentences; no original sentence was copied. Verify the facts before posting.'
            : 'AI 재구성 안내: 원문을 그대로 옮기지 않고 핵심 사실만 새 문장으로 정리했습니다. 게시 전 원문에서 사실을 확인하세요.');
        }
        var srcName = artText(o.sourceName, 40) || (en ? 'User-submitted article' : '사용자 입력 기사');
        if (bd.indexOf(srcName) < 0) bd = (en ? 'Source: ' : '출처: ') + srcName + ' · ' + (en ? 'check before posting' : '게시 전 확인: 원문에서 사실·날짜 다시 확인') + '\n' + bd;
        out.body = bd.slice(0, 700);
        if (!String(out.headline || '').trim()) out.headline = en ? 'Rewritten in new words' : '새 문장으로 다시 쓴 카드뉴스입니다';
        if (!String(out.cta || '').trim()) out.cta = en ? 'Save & Follow' : '저장하고 팔로우하기';
        if (!String(out.kicker || '').trim()) out.kicker = en ? 'AI REWORK' : 'AI 재구성';
      }
      return project;
    }

    if (slides.length === target) return project;
    if (slides.length < target) {
      var have = slides.filter(function (s) { return s.type === 'point'; }).length;
      var need = target - slides.length;
      for (var k2 = have; k2 < rulePoints.length && need > 0; k2++) {
        var add = cloneRulePoint(rulePoints[k2]);
        var insertAt = slides.length;
        for (var i2 = 0; i2 < slides.length; i2++) {
          if (slides[i2].type !== 'point' && slides[i2].type !== 'cover') { insertAt = i2; break; }
        }
        slides.splice(insertAt, 0, add);
        need--;
      }
    } else {
      while (slides.length > target) {
        var lastPoint = -1;
        for (var j = slides.length - 2; j >= 0; j--) { if (slides[j].type === 'point') { lastPoint = j; break; } }
        if (lastPoint < 0) break;
        slides.splice(lastPoint, 1);
      }
    }
    return project;
  }

  function buildFromArticle(o) {
    o = o || {};
    var m = CS_NEWS.analyzeArticle({ title: o.title, body: o.body });
    if (!m) return { ok: false, error: 'EMPTY' };
    var lang = (o.lang === 'en' || o.lang === 'ko') ? o.lang : m.lang;
    var threeLines = o.threeLines !== false;
    var rc = resolveArticleCount(m, o.slidesCount);
    var slidesCount = rc.count;
    var facts = articleFacts(m, o, lang);
    var aiOut = composeArticleRework(m, o, lang, slidesCount);
    var theme = (typeof o.theme === 'string' && o.theme) ? o.theme : autoTheme(m.category);
    var project = assembleProject({
      aiOut: aiOut, facts: facts, topic: aiOut.title, lang: lang,
      provider: 'article-rule', model: 'offline-rules', originality: { checked: true, verdict: 'pass' }, template: true, theme: theme,
      skipSourceSlide: slidesCount <= 6
    });
    var guard = verifyArticleOriginality(project, facts, lang, aiOut.titles);
    var finalOrig = guard.originality;
    if (threeLines) finalOrig = finalizeThreeLines(project, facts, m, o, lang);
    artAttachVisuals(project, m, o, lang);
    if (project.origin) project.origin.originality = { checked: true, verdict: finalOrig.verdict };
    appendSourceLink(project, lang);
    return finishArticleResult(project, facts, m, o, lang, { titleAlts: aiOut.titles, repairs: guard.repairs, originality: finalOrig, slidesCount: project.slides.length, autoCount: rc.auto });
  }

  /* BYOK path: turn a validated model output for an article into a guarded project (falls back to rule-based if it fails). */
  function buildFromArticleAi(aiOut, o, meta) {
    o = o || {};
    var m = CS_NEWS.analyzeArticle({ title: o.title, body: o.body });
    if (!m) return { ok: false, error: 'EMPTY' };
    var lang = (o.lang === 'en' || o.lang === 'ko') ? o.lang : m.lang;
    var threeLines = o.threeLines !== false;
    var rc = resolveArticleCount(m, o.slidesCount);
    var facts = articleFacts(m, o, lang);
    var theme = (typeof o.theme === 'string' && o.theme) ? o.theme : autoTheme(m.category);
    var project = assembleProject({
      aiOut: aiOut, facts: facts, topic: o.topic || aiOut.title || '', lang: lang,
      provider: (meta && meta.provider) || 'gemini', model: (meta && meta.model) || '', originality: { checked: true, verdict: 'pass' }, template: false, theme: theme,
      skipSourceSlide: rc.count <= 6
    });
    fitArticleSlideCount(project, rc.count, m, o, lang);
    if (threeLines) enforceThreeLinesInProject(project, m, o, lang);
    var guard = verifyArticleOriginality(project, facts, lang, []);
    var finalOrig = guard.originality;
    if (threeLines) finalOrig = finalizeThreeLines(project, facts, m, o, lang);
    artAttachVisuals(project, m, o, lang);
    if (finalOrig.verdict !== 'pass') return { ok: false, error: 'ORIGINALITY' };
    if (project.origin) project.origin.originality = { checked: true, verdict: finalOrig.verdict };
    appendSourceLink(project, lang);
    return finishArticleResult(project, facts, m, o, lang, { titleAlts: [], repairs: guard.repairs, originality: finalOrig, slidesCount: project.slides.length, autoCount: rc.auto });
  }

  /* Caption/hashtags for an already-built article project (e.g. after switching UI language). */
  function rebuildArticleCaption(project, m, o, lang) {
    return captionFromProject(project, m, o, lang);
  }

  /* ───────────── v2.3: per-slide auto-write (autofillSlide) ───────────── */
  var AUTOFILL_PROMPT_VERSION = 'cs-v2.3-slide';
  var AF_TYPES = ['cover', 'point', 'quote', 'checklist', 'outro'];
  var AF_PLACEHOLDER_TITLES = ['', '새 캐러셀', 'New carousel', 'CarouselStudio', '새 카드뉴스', 'New card news'];
  var AF_STOP = { the: 1, and: 1, for: 1, with: 1, from: 1, that: 1, this: 1, are: 1, was: 1, were: 1, will: 1, have: 1, has: 1, its: 1, our: 1, your: 1, you: 1, of: 1, to: 1, in: 1, on: 1, at: 1, by: 1, or: 1, as: 1, is: 1, it: 1, be: 1, an: 1, a: 1, how: 1, what: 1, why: 1, when: 1 };

  function afText(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  }
  function afPick(arr, n) { return arr[((n % arr.length) + arr.length) % arr.length]; }
  function afRot(arr, n) {
    var a = (arr || []).slice();
    if (a.length < 2) return a;
    var k = ((n % a.length) + a.length) % a.length;
    return a.slice(k).concat(a.slice(0, k));
  }
  function afClip(s, n) {
    var t = String(s || '').replace(/\s+/g, ' ').trim();
    if (t.length <= n) return t;
    return t.slice(0, n - 1).replace(/[\s·,，、-]+$/, '') + '…';
  }
  function afIsPlaceholderTitle(t) {
    var s = String(t || '').trim();
    return !s || AF_PLACEHOLDER_TITLES.indexOf(s) >= 0;
  }
  function afOrdinal1(n) { return (n < 9 ? '0' : '') + (n + 1); }

  function afTitleTokens(text) {
    var out = [], seen = {};
    String(text || '').toLowerCase().split(/[^0-9A-Za-z\uac00-\ud7a3]+/).forEach(function (w) {
      var s = String(w || '').trim();
      if (s.length < 2 || /^\d+$/.test(s)) return;
      if (AF_STOP[s]) return;
      if (seen[s]) return; seen[s] = 1; out.push(s);
    });
    return out.slice(0, 8);
  }

  function afPointOrdinal(project, slideIndex) {
    var n = 0, slides = (project && project.slides) || [];
    for (var i = 0; i < slideIndex && i < slides.length; i++) if (slides[i] && slides[i].type === 'point') n++;
    return n;
  }

  /* Accepts the article pasted in the Start tab (or a selected feed candidate). Returns null when not usable. */
  function afArticleContext(a) {
    if (!a || typeof a !== 'object') return null;
    var title = afText(a.title, 200);
    var body = String(a.body == null ? '' : a.body).replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim().slice(0, 12000);
    var sourceName = afText(a.sourceName, 40);
    var sourceUrl = CS_NEWS.validHttpsUrl(a.sourceUrl || '');
    var flatLen = body.replace(/\s+/g, ' ').trim().length;
    if (!flatLen && title.length < 4) return null;
    if (!title && !flatLen) return null;
    return { title: title, body: body, sourceName: sourceName, sourceUrl: sourceUrl };
  }

  function afResolveContext(o) {
    var explicitLang = (o.lang === 'en' || o.lang === 'ko') ? o.lang : '';
    var project = o.project || {};
    var slideIndex = (typeof o.slideIndex === 'number') ? o.slideIndex : 0;
    var others = (project.slides || []).filter(function (_, i) { return i !== slideIndex; });
    var ordinal = afPointOrdinal(project, slideIndex);
    var ac = afArticleContext(o.articleContext);

    if (ac) {
      var m = null;
      if (ac.body && ac.body.replace(/\s+/g, ' ').trim().length >= 20) {
        try { m = CS_NEWS.analyzeArticle({ title: ac.title, body: ac.body }); } catch (e) { m = null; }
      }
      var L = explicitLang || (m && m.lang) || CS_NEWS.detectArticleLang(ac.title, ac.body) || 'ko';
      var facts = m ? articleFacts(m, { sourceName: ac.sourceName, sourceUrl: ac.sourceUrl }, L)
        : [{ id: 'art1', title: ac.title || afClip(ac.body, 60), snippet: ac.body || ac.title, url: ac.sourceUrl || '', publisher: ac.sourceName || '', publishedAt: null, kind: 'unknown', origin: 'manual' }];
      var kwA = m ? artQuoteable(m) : afTitleTokens(ac.title);
      if (!kwA.length) kwA = afTitleTokens(ac.title);
      kwA = artDistinct(kwA);
      var topicDerived = afClip(kwA.slice(0, 2).join(' '), 40) || afClip(ac.title, 40);
      return {
        source: 'article', lang: L, article: ac, rawTitle: ac.title, facts: facts, model: m,
        topic: topicDerived, keywords: kwA.slice(0, 8),
        mainKw: (m && artMainKw(kwA)) || kwA[0] || afClip(ac.title, 24),
        nums: (m && m.nums) || [], dates: (m && m.dates) || [], orgs: (m && m.orgs) || [], quoted: (m && m.quoted) || [],
        category: (m && m.category) || 'other', sourceName: ac.sourceName, sourceUrl: ac.sourceUrl, pointOrdinal: ordinal
      };
    }

    /* ② project context: the project title + keywords already written in the other slides */
    var pTitle = afText(project.title, 60);
    /* default kickers ("포인트 01" etc.) are placeholders, so only headline/body/bullets count as written content */
    var othersText = others.map(function (s) {
      return [s.headline, s.body].concat(Array.isArray(s.bullets) ? s.bullets : []).join(' ');
    }).join(' ').replace(/\s+/g, ' ').trim();
    if (!afIsPlaceholderTitle(pTitle) || othersText.length >= 4) {
      var synthTitle = afIsPlaceholderTitle(pTitle) ? afClip(((others[0] && (others[0].headline || others[0].body)) || othersText), 80) : pTitle;
      var mm = null;
      if (othersText.length >= 20) { try { mm = CS_NEWS.analyzeArticle({ title: synthTitle, body: othersText }); } catch (e) { mm = null; } }
      var kwP = mm ? artQuoteable(mm) : [];
      if (!afIsPlaceholderTitle(pTitle)) kwP = artDistinct(afTitleTokens(pTitle).concat(kwP));
      if (!kwP.length) kwP = afTitleTokens(pTitle + ' ' + othersText);
      if (kwP.length || !afIsPlaceholderTitle(pTitle)) {
        var Lp = explicitLang || (mm && mm.lang) || (/([\uac00-\ud7a3])/.test(pTitle + ' ' + othersText) ? 'ko' : 'en');
        return {
          source: 'project', lang: Lp, article: null, rawTitle: synthTitle, facts: null, model: mm,
          topic: afIsPlaceholderTitle(pTitle) ? synthTitle : pTitle,
          keywords: kwP.slice(0, 8),
          mainKw: kwP[0] || afClip(pTitle, 24),
          nums: (mm && mm.nums) || [], dates: (mm && mm.dates) || [], orgs: (mm && mm.orgs) || [], quoted: (mm && mm.quoted) || [],
          category: (mm && mm.category) || 'other', sourceName: '', sourceUrl: '', pointOrdinal: ordinal
        };
      }
    }

    /* ③ no article, no project context → practical guide templates */
    var Lg = explicitLang || ((project.origin && project.origin.lang === 'en') ? 'en' : 'ko');
    return {
      source: 'guide', lang: Lg, article: null, rawTitle: '', facts: null, model: null,
      topic: Lg === 'en' ? 'Small habits you can start today' : '오늘부터 바로 쓰는 작은 습관',
      keywords: [], mainKw: '', nums: [], dates: [], orgs: [], quoted: [], category: 'life',
      sourceName: '', sourceUrl: '', pointOrdinal: ordinal
    };
  }

  /* Practical guide templates: used when there is no article and no project context yet. */
  var AF_GUIDE = {
    ko: {
      cover: {
        kickers: ['오리지널 가이드', '생활 가이드', '실전 가이드', '오늘의 가이드'],
        headlines: ['작은 습관 하나가 하루를 바꿔요', '오늘부터 시작하는 3분 정리 습관', '바쁠수록 먼저 챙겨야 할 것들', '처음이라도 바로 해볼 수 있어요', '하루를 가볍게 만드는 작은 규칙'],
        bodies: ['계획·정리·확인 세 가지만 순서대로 짚어 드려요. 오늘 바로 실행할 수 있는 내용만 담았습니다.', '거창한 준비 없이 오늘부터 시작할 수 있는 방법을 골라 정리했습니다.', '작은 것부터 해보면 부담이 줄어듭니다. 끝까지 스와이프해 보세요.', '매일 반복하기 쉬운 것들만 모았습니다. 저장해 두고 하나씩 해보세요.']
      },
      point: [
        {
          headlines: ['처음엔 하나만 골라요', '오늘의 첫 걸음은 하나부터', '전부 말고 하나만 먼저'],
          bodies: ['할 일이 많아 보여도 가장 중요한 하나를 먼저 정하면 나머지는 훨씬 수월해집니다.', '모두 하려다 지치기 쉬워요. 오늘 안에 끝낼 수 있는 하나만 골라 보세요.', '우선순위를 정하는 것만으로도 머릿속이 정리됩니다.'],
          bullets: [['가장 중요한 일 1개 적기', '5분 안에 끝나는 일부터 처리', '나머지는 순서를 정해 미루기'], ['오늘 꼭 할 일 하나만 표시', '쉬운 것부터 시작해 감 잡기', '큰 일은 작게 쪼개 보기'], ['해야 할 일을 눈에 보이게 쓰기', '가장 짧은 일부터 끝내기', '남은 일은 내일로 넘겨도 괜찮아요']]
        },
        {
          headlines: ['3분이면 충분해요', '시간은 짧게, 횟수는 자주', '하루 10분이면 돼요'],
          bodies: ['짧게라도 매일 반복하는 편이 몰아서 한 번 하는 것보다 오래 남습니다.', '타이머를 3분으로 맞춰 보세요. 시간이 정해지면 집중이 쉬워집니다.', '길게 잡으면 시작이 어려워요. 부담 없는 시간부터 정해 보세요.'],
          bullets: [['타이머 3분으로 맞추기', '한 번에 한 가지만 하기', '주변을 조금만 정리하기'], ['하루 10분, 같은 시간에 하기', '짧게 끝나는 일부터', '휴대폰 알림 잠시 끄기'], ['5분짜리 작은 목표 정하기', '끝나면 바로 체크하기', '내일 할 일 1개 메모']]
        },
        {
          headlines: ['기록하면 오래 남아요', '도구보다 순서가 중요해요', '눈에 보이게 정리하세요'],
          bodies: ['머릿속에만 두면 금방 잊게 됩니다. 짧게라도 적어 두면 다음이 쉬워집니다.', '좋은 도구보다 꾸준히 쓰는 순서가 더 중요합니다.', '자주 보는 곳에 두면 자연스럽게 챙기게 됩니다.'],
          bullets: [['한 줄 메모라도 남기기', '어제 한 일 옆에 오늘 한 일 쓰기', '주 1회 짧게 돌아보기'], ['메모·달력 중 하나만 정하기', '적는 순서를 매번 같게 하기', '한 달에 한 번 정리하기'], ['잘 보이는 곳에 두기', '쓰지 않는 것은 덜어내기', '다음 할 일 하나만 남기기']]
        },
        {
          headlines: ['도구는 하나면 충분해요', '순서를 정하면 쉬워져요', '시작 전에 준비를 줄여요'],
          bodies: ['도구를 여러 개 쓰면 오히려 헷갈립니다. 손에 익은 하나만 정해 보세요.', '준비를 줄이면 시작이 빨라집니다. 지금 있는 것으로 충분합니다.', '순서만 정해 두면 바쁜 날에도 이어가기 쉽습니다.'],
          bullets: [['쓰는 도구 하나만 남기기', '시작 전 1분 준비하기', '끝나면 바로 정리하기'], ['오늘 할 일을 순서대로 적기', '첫 단계만 아주 작게 정하기', '중간에 멈춰도 표시 남기기'], ['준비물을 미리 꺼내 두기', '같은 자리에서 하기', '마칠 때 다음 시작점 적기']]
        }
      ],
      quote: {
        kickers: ['한 줄 인사이트', 'QUOTE', '오늘의 한마디'],
        headlines: ['작게 시작하고, 꾸준히 반복하세요.', '완벽보다 반복이 오래 갑니다.', '하루 3분도 쌓이면 습관이 됩니다.', '먼저 시작한 사람이 조금 더 빨리 익숙해집니다.'],
        bodies: ['매일 같은 시간에 짧게 해 보는 것이 핵심입니다.', '잘하려고 준비만 하면 시작이 늦어져요. 오늘 한 가지만 해보세요.', '빠지지 않는 날이 이어질수록 부담이 줄어듭니다.', '기준을 낮추면 꾸준함이 쉬워집니다.']
      },
      checklist: {
        kickers: ['체크리스트', 'CHECKLIST', '실행 체크'],
        headlines: ['오늘 바로 해볼 체크리스트', '실행 전 4가지만 확인', '바로 해보는 체크 항목'],
        bulletsPools: [
          ['오늘 할 일 하나 정했나요?', '필요한 준비물은 챙겼나요?', '시간은 얼마나 쓸지 정했나요?', '끝나면 체크할 곳을 정했나요?'],
          ['도구·앱은 하나만 골랐나요?', '시간·장소는 정했나요?', '주변을 정리했나요?', '이번 주 한 번 돌아볼 시간을 잡았나요?'],
          ['작은 목표부터 정했나요?', '중간에 멈춰도 이어갈 기록이 있나요?', '오늘 끝낼 일은 하나로 줄였나요?', '쉬는 시간을 정해 두었나요?']
        ]
      },
      outro: {
        kickers: ['정리', '다음 단계', '저장'],
        headlines: ['오늘부터 하나씩 해보세요', '저장해 두고 하나씩 실천해요', '작은 습관이 쌓이면 달라집니다'],
        bodies: ['한 줄 요약 — 하나만 골라 오늘 시작하기, 짧게 자주 반복하기, 짧게라도 기록 남기기.', '마음에 드는 한 가지를 골라 오늘부터 해보세요. 저장해 두면 다시 보기 편해요.', '처음부터 잘하려고 하지 않아도 괜찮습니다. 하나씩 이어가 보세요.'],
        ctas: ['저장하고 팔로우하기', '저장해 두기', '팔로우하고 더 보기']
      }
    },
    en: {
      cover: {
        kickers: ['Original guide', 'Everyday guide', 'Practical guide', 'Today’s guide'],
        headlines: ['One small habit can change your day', 'A 3-minute tidy-up habit to start today', 'What to check first when you are busy', 'Easy to try even on your first day', 'Small rules that make the day lighter'],
        bodies: ['Three steps — plan, tidy, check — in order. Only what you can do today.', 'Simple ways to start today without any big preparation.', 'Starting small lowers the burden. Swipe to the end.', 'Only the habits that are easy to repeat. Save this and try one.']
      },
      point: [
        {
          headlines: ['Pick just one first', 'Start with a single thing today', 'Not everything — one thing first'],
          bodies: ['Even a long list feels lighter once you choose the single most important item.', 'Trying to do it all wears you out. Pick one thing you can finish today.', 'Just setting a priority clears your head.'],
          bullets: [['Write down the one thing that matters most', 'Start with a 5-minute task', 'Put the rest in order for later'], ['Mark only one must-do for today', 'Begin with the easy task to warm up', 'Break big tasks into smaller ones'], ['Write your to-dos where you can see them', 'Finish the shortest task first', 'It is fine to move the rest to tomorrow']]
        },
        {
          headlines: ['Three minutes is enough', 'Short and often beats long and rare', 'Ten minutes a day works'],
          bodies: ['A short daily repeat stays with you longer than one long session.', 'Set a 3-minute timer. A fixed limit makes it easier to focus.', 'Long plans are hard to start. Pick a time that feels light.'],
          bullets: [['Set a 3-minute timer', 'Do one thing at a time', 'Clear a little space around you'], ['Ten minutes a day at the same hour', 'Start with the quickest task', 'Mute phone alerts for a moment'], ['Set a small 5-minute goal', 'Tick it off as soon as you finish', 'Note one task for tomorrow']]
        },
        {
          headlines: ['Writing it down makes it stick', 'Order matters more than tools', 'Keep it where you can see it'],
          bodies: ['Things kept only in your head fade fast. A short note makes the next step easy.', 'A simple, steady order beats a fancy tool.', 'If it is in sight, you will check it naturally.'],
          bullets: [['Leave at least a one-line note', 'Write today next to yesterday', 'Look back briefly once a week'], ['Choose just one: notes or calendar', 'Keep the same order every time', 'Tidy it up once a month'], ['Put it somewhere visible', 'Remove what you no longer use', 'Leave only the next step visible']]
        },
        {
          headlines: ['One tool is enough', 'A clear order makes it easy', 'Fewer steps, faster start'],
          bodies: ['Too many tools get confusing. Pick the one you already know.', 'Fewer steps mean a faster start — what you have is enough.', 'A set order keeps you going even on busy days.'],
          bullets: [['Keep just one tool', 'Take a minute to set up', 'Tidy up right after you finish'], ['List today’s tasks in order', 'Make the first step tiny', 'Mark where you paused'], ['Take out what you need in advance', 'Do it in the same spot', 'Note the next starting point when you stop']]
        }
      ],
      quote: {
        kickers: ['One-line insight', 'QUOTE', 'Thought of the day'],
        headlines: ['Start small and repeat steadily.', 'Consistency lasts longer than perfection.', 'Three minutes a day becomes a habit.', 'Those who start first get used to it sooner.'],
        bodies: ['Do it briefly at the same time every day — that is the point.', 'Waiting to be ready just delays the start. Try one thing today.', 'The more days in a row, the lighter it feels.', 'Lower the bar and consistency becomes easy.']
      },
      checklist: {
        kickers: ['CHECKLIST', 'Quick check', 'Before you start'],
        headlines: ['A checklist to try today', 'Check four things before you start', 'Quick items to try right now'],
        bulletsPools: [
          ['Did you pick one thing for today?', 'Do you have what you need?', 'Did you set how long you will spend?', 'Did you decide where to tick it off?'],
          ['Only one tool or app?', 'Time and place set?', 'Space tidied a little?', 'Did you book a weekly review?'],
          ['Started with a small goal?', 'Is there a note to resume from?', 'Cut today’s list down to one?', 'Did you plan a short break?']
        ]
      },
      outro: {
        kickers: ['SUMMARY', 'Next step', 'Save this'],
        headlines: ['Try one thing from today', 'Save this and do them one by one', 'Small habits add up'],
        bodies: ['In short — pick one thing and start today, repeat it briefly and often, and keep a short note.', 'Pick the tip you liked and try it right away. Save this to find it again.', 'You do not have to get it right the first time. Keep going one step at a time.'],
        ctas: ['Save & Follow', 'Save this', 'Follow for more']
      }
    }
  };

  function afGuideSlide(lang, type, v, ordinal) {
    var en = lang === 'en';
    var G = AF_GUIDE[en ? 'en' : 'ko'];
    var out = { kicker: '', headline: '', body: '', bullets: [], cta: '' };
    if (type === 'cover') {
      out.kicker = afPick(G.cover.kickers, v);
      out.headline = afPick(G.cover.headlines, v);
      out.body = afPick(G.cover.bodies, v);
      return out;
    }
    if (type === 'point') {
      var g = G.point[ordinal % G.point.length];
      out.kicker = (en ? 'Point ' : '포인트 ') + afOrdinal1(ordinal);
      out.headline = afPick(g.headlines, v);
      out.body = afPick(g.bodies, v);
      out.bullets = afPick(g.bullets, v).slice();
      return out;
    }
    if (type === 'quote') {
      out.kicker = afPick(G.quote.kickers, v);
      out.headline = afPick(G.quote.headlines, v);
      out.body = afPick(G.quote.bodies, v);
      return out;
    }
    if (type === 'checklist') {
      out.kicker = afPick(G.checklist.kickers, v);
      out.headline = afPick(G.checklist.headlines, v);
      out.bullets = afPick(G.checklist.bulletsPools, v).slice();
      return out;
    }
    out.kicker = afPick(G.outro.kickers, v);
    out.headline = afPick(G.outro.headlines, v);
    out.body = afPick(G.outro.bodies, v);
    out.cta = afPick(G.outro.ctas, v);
    return out;
  }

  /* Rule-based slide writer for article / project context (keywords, numbers, dates, subjects). */
  function afTopicSlide(ctx, type, v) {
    var en = ctx.lang === 'en';
    var art = ctx.source === 'article';
    var kws = (ctx.keywords || []).slice();
    if (!kws.length) kws = afTitleTokens(ctx.topic);
    var qk = kws.filter(function (k) { return !artVerbish(k); });
    if (!qk.length) qk = kws.slice();
    qk = afRot(qk, v);
    var mk = afClip(ctx.mainKw || qk[0] || ctx.topic || (en ? 'today’s topic' : '오늘의 주제'), 30);
    var tp = afClip(ctx.topic || mk, 46) || mk;
    var catKo = ART_CAT_KO[ctx.category] || '뉴스';
    var catEn = ART_CAT_EN[ctx.category] || 'News';
    var nums = (ctx.nums || []).slice();
    var dates = (ctx.dates || []).slice();
    var orgs = (ctx.orgs || []).slice();
    var quotes = (ctx.quoted || []).slice();
    var srcName = ctx.sourceName || (en ? 'the original article' : '원문 기사');
    var ordinal = ctx.pointOrdinal || 0;
    var out = { kicker: '', headline: '', body: '', bullets: [], cta: '' };

    if (type === 'cover') {
      out.kicker = afPick(en ? [catEn + ' brief', catEn + ' in brief', catEn + ' key points', 'Quick guide'] : [catKo + ' 브리핑', catKo + ' 핵심 정리', '한눈에 보는 ' + catKo, '저장해 둘 ' + catKo], v);
      out.headline = afPick(en ? [tp, afClip(tp, 40) + ' — at a glance', afClip(tp, 38) + ': key points first', afClip(mk, 28) + ' in brief'] : [tp, afClip(tp, 40) + ' — 한눈에 보기', afClip(tp, 38) + ' 핵심만 먼저', '오늘의 ' + afClip(mk, 24) + ' 정리'], v);
      out.body = afPick(en ? [
        (art ? 'Rewritten in new words from ' + srcName + '. ' : '') + 'Key points gathered under ' + afClip(qk.slice(0, 3).join(', ') || mk, 46) + '.',
        'What changed and what to check, in order. Confirm figures and dates in the original source.',
        'A short read for first-timers — swipe through to the end.',
        'Only the important points, summarised briefly.'
      ] : [
        (art ? srcName + ' 내용을 새 문장으로 다시 정리했습니다. ' : '') + '핵심 ' + afClip(qk.slice(0, 3).join(', ') || mk, 44) + ' 순으로 짧게 담았어요.',
        '달라지는 내용과 확인할 일을 순서대로 정리했어요. 숫자와 일정은 원문에서 한 번 더 확인해 주세요.',
        '처음 보는 분도 바로 이해할 수 있게 핵심만 골랐습니다. 끝까지 스와이프해 보세요.',
        (art ? srcName + ' 내용을 바탕으로 ' : '') + '중요한 내용만 골라 새 문장으로 다시 썼습니다.'
      ], v);
      return out;
    }

    if (type === 'point') {
      var angle = ordinal % 6;
      out.kicker = (en ? 'Point ' : '포인트 ') + afOrdinal1(ordinal);
      if (angle === 0) {
        out.headline = afPick(en ? [afClip(mk, 30) + ', in one line', afClip(mk, 30) + ' — start with the key point', 'What happened: ' + afClip(mk, 26)] : [afClip(mk, 30) + ', 한 줄 정리', afClip(mk, 30) + ' — 핵심부터', '무슨 내용인가: ' + afClip(mk, 24)], v);
        out.body = afPick(en ? [
          (orgs[0] && orgs[0] !== mk ? 'According to the report, ' + orgs[0] + ' shared details on ' : 'According to the report, ') + mk + ' is the subject.' + (dates[0] ? ' The article points to ' + dates[0] + ' as a key date.' : '') + ' See the original for the background.',
          'A short summary of ' + mk + '.' + (dates[0] ? ' ' + dates[0] + ' stands out in the timeline.' : '') + ' Confirm the exact criteria in the original.',
          'The gist of ' + mk + ' in a few lines. Detailed terms are in the original article.'
        ] : [
          (art ? '보도에 따르면 ' : '') + (orgs[0] && orgs[0] !== mk ? orgs[0] + '에서 ' : '') + mk + ' 관련 내용을 전했습니다.' + (dates[0] ? ' 기사에는 ' + dates[0] + ' 시점이 언급됐습니다.' : '') + ' 자세한 배경은 원문에서 확인하세요.',
          mk + ' 관련 소식을 짧게 정리했습니다.' + (dates[0] ? ' ' + dates[0] + ' 일정이 눈에 띕니다.' : '') + ' 구체적인 기준은 원문에서 확인할 수 있어요.',
          mk + '의 요점만 몇 줄로 추렸어요. 세부 조건은 원문 기사에서 확인해 주세요.'
        ], v);
        out.bullets = qk.slice(0, 3).map(function (k) { return (en ? 'Keyword: ' : '핵심어: ') + k; });
        return out;
      }
      if (angle === 1) {
        out.headline = afPick(en ? ['Numbers and dates at a glance', 'The figures worth remembering', 'Key dates and numbers'] : ['숫자와 일정으로 보기', '기억할 숫자와 날짜', '숫자로 먼저 보기'], v);
        out.body = (nums.length || dates.length)
          ? afPick(en ? ['Key figures and dates on ' + mk + '. Check each one against the original source.', 'The numbers and dates highlighted for ' + mk + ' — verify them in the original before posting.'] : [mk + ' 관련 수치와 일정입니다. 세부 기준은 원문에서 다시 확인해 주세요.', '눈에 띄는 ' + mk + ' 숫자와 날짜만 골랐습니다. 게시 전 원문과 한 번 더 대조해 주세요.'], v)
          : afPick(en ? ['The source gives few hard numbers, so this slide on ' + mk + ' focuses on the key terms.', 'There are no standout figures on ' + mk + ' — the key terms carry the story.'] : [mk + ' 관련 두드러진 수치가 적어 핵심어 중심으로 정리했습니다.', '숫자보다 핵심어가 중요한 내용이라 ' + mk + ' 용어 중심으로 담았습니다.'], v);
        out.bullets = afRot(nums.map(function (n) { return (en ? 'Figure: ' : '수치: ') + n; }).concat(dates.map(function (d) { return (en ? 'Date: ' : '일정: ') + d; })), v).slice(0, 4);
        if (!out.bullets.length) out.bullets = qk.slice(0, 3).map(function (k) { return (en ? 'Keyword: ' : '핵심어: ') + k; });
        return out;
      }
      if (angle === 2) {
        out.headline = afPick(en ? ['Who and what matter here', 'The main players and keywords', 'Subjects and keywords to know'] : ['누가, 무엇이 핵심인가', '주체와 키워드로 보기', '핵심 주체는 누구'], v);
        var p3 = '';
        for (var ki = 0; ki < kws.length && ki < 6; ki++) { if ((!orgs.length || kws[ki] !== orgs[0]) && !artVerbish(kws[ki])) { p3 = kws[ki]; break; } }
        out.body = afPick(en ? [
          (orgs[0] ? orgs[0] + ' is the main subject. ' : '') + (qk.length ? qk.slice(0, 3).join(', ') + ' are the recurring keywords.' : 'The key terms are listed below.'),
          'Following the main names and terms helps you read the story faster.'
        ] : [
          (orgs[0] ? orgs[0] + ' 관련 보도로, ' : (art ? '기사 속 ' : '')) + (p3 ? p3 + ' 등이 주요 키워드로 반복됩니다.' : '핵심어를 아래에 정리했습니다.'),
          '주요 주체와 키워드만 알면 흐름이 빨리 잡힙니다.'
        ], v);
        out.bullets = quotes.map(function (q) { return (en ? 'Quote: ' : '인용어: ') + q; }).concat(orgs.map(function (og) { return (en ? 'Subject: ' : '주체: ') + og; })).concat(qk.slice(3, 5).map(function (k) { return (en ? 'Keyword: ' : '핵심어: ') + k; })).slice(0, 4);
        if (!out.bullets.length) out.bullets = qk.slice(0, 3).map(function (k) { return (en ? 'Keyword: ' : '핵심어: ') + k; });
        return out;
      }
      var tail = [
        {
          h: en ? ['Why this matters now', 'The background in brief', 'Why it is worth a look'] : ['왜 지금 눈여겨볼까', '배경과 의미 짚어보기', '왜 이 소식인지 정리'],
          b: en ? ['A quick look at why this is being discussed and what it means for you. Check the details in the original source.', 'Context helps: here is why the topic matters and what to check next in the original article.'] : ['이 내용이 왜 화제인지, 나에게 어떤 의미가 있는지 짧게 정리했습니다. 구체적인 기준은 원문에서 확인하세요.', '배경을 알면 이해가 쉬워집니다. 세부 내용은 출처 슬라이드의 원문을 참고하세요.'],
          bl: en ? ['Check the date in the original', 'Confirm who it applies to', 'Look for official announcements'] : ['일정은 원문에서 확인', '대상·조건은 원문에서 확인', '공식 안내 함께 보기']
        },
        {
          h: en ? ['Points easy to miss', 'What to check before you act', 'A quick checklist of details'] : ['놓치기 쉬운 확인 포인트', '체크해 둘 내용', '확인하지 않으면 아쉬운 것'],
          b: en ? ['Small details decide the outcome. Confirm the numbers, dates and names in the original source.', 'Before sharing, double-check the key details in the original article.'] : ['작은 조건이 결과를 가릅니다. 숫자·날짜·이름은 원문과 한 번 더 대조해 주세요.', '공유하기 전에 핵심 조건과 일정을 원문에서 다시 확인해 보세요.'],
          bl: en ? ['Numbers: check the original', 'Dates: check the original', 'Names: check the spelling'] : ['수치는 원문과 대조', '날짜는 원문에서 확인', '기관·이름 표기 확인']
        },
        {
          h: en ? ['What to look at next', 'Good to read together', 'Where to go from here'] : ['이어서 볼 내용', '함께 보면 좋은 점', '더 알아보면 좋은 것'],
          b: en ? ['One step further: read the original article for the full picture and related notices.', 'Useful follow-ups are in the original link on the sources slide.'] : ['더 정확한 내용은 원문 기사와 관련 공지를 함께 확인해 보세요.', '관련 공지와 신청 방법은 출처 슬라이드의 원문 링크에서 확인할 수 있습니다.'],
          bl: en ? ['Open the original link', 'Check related notices', 'Save this for later'] : ['원문 링크 열어 보기', '관련 공지 확인', '필요할 때 다시 보기']
        }
      ][(angle - 3) % 3];
      out.headline = afPick(tail.h, v);
      out.body = afPick(tail.b, v);
      out.bullets = afRot(tail.bl.concat(qk.slice(0, 3).map(function (k) { return (en ? 'Keyword: ' : '핵심어: ') + k; })), v).slice(0, 4);
      return out;
    }

    if (type === 'quote') {
      out.kicker = afPick(en ? ['One-line insight', 'QUOTE', 'Thought of the day'] : ['한 줄 인사이트', 'QUOTE', '오늘의 한마디'], v);
      out.headline = afPick(en ? ['Check it once more with your own eyes.', 'Small checks make a big difference.', 'Knowing is not the same as confirming.'] : ['작은 확인이 큰 차이를 만듭니다.', '핵심만 남기면 이해가 빨라집니다.', '아는 것과 확인하는 것은 다릅니다.', afClip(mk, 20) + ', 눈으로 한 번 더 확인하세요.'], v);
      out.body = afPick(en ? ['A one-line take on ' + afClip(mk, 26) + '. Check the exact terms and dates in the original source.', 'The takeaway on ' + afClip(mk, 26) + ' in one line. Details are on the sources slide.'] : ['오늘 다룬 ' + afClip(mk, 26) + ' 내용을 한 줄로 줄여 봤습니다. 세부 조건과 일정은 출처 슬라이드의 원문에서 확인하세요.', afClip(mk, 22) + ' — 오늘의 핵심을 한 마디로 정리했습니다. 자세한 내용은 원문을 참고하세요.'], v);
      return out;
    }

    if (type === 'checklist') {
      out.kicker = afPick(en ? ['CHECKLIST', 'Before you post', 'Quick check'] : ['체크리스트', '확인 목록', '실행 체크'], v);
      out.headline = afPick(en ? ['Before you post', 'A quick checklist', '4 things to check first'] : ['게시 전 확인 목록', '바로 확인할 체크리스트', '올리기 전 4가지'], v);
      var ck = en ? [
        ['Verify — facts and dates with the report', 'Credit — publisher, link and date', 'Keep — the AI-rework disclosure'],
        ['Open — the source link once more', 'Check — names, dates and numbers', 'Add — the source credit and date'],
        ['Confirm — dates and deadlines', 'Confirm — eligibility and steps', 'Confirm — who to contact']
      ] : [
        ['확인하기 — 원문의 사실·날짜·수치', '표기하기 — 매체·링크·발행일', '남기기 — AI 재구성 고지'],
        ['열어 보기 — 원문 링크 다시 확인', '대조하기 — 이름·숫자 표기', '적기 — 출처와 날짜'],
        ['점검하기 — 일정과 마감', '확인하기 — 대상과 자격', '살펴보기 — 신청 방법']
      ];
      out.bullets = afRot(ck[v % 3], v);
      if (mk && art) out.bullets[0] = afClip(mk, 18) + (en ? ': confirm dates & eligibility' : ' 일정·대상 확인');
      return out;
    }

    /* outro */
    out.kicker = afPick(en ? ['SUMMARY', 'Next step', 'Save this'] : ['정리', '다음 단계', '저장'], v);
    out.headline = afPick(en ? ['Key points, rewritten in new words', 'Save this and check back later', 'That is today’s brief'] : ['핵심만 골라 정리했어요', '오늘 내용, 저장해 두세요', '여기까지가 오늘의 핵심입니다'], v);
    var sum = afClip(qk.slice(0, 3).join(' · '), 60);
    var notice = art
      ? ((ctx.sourceName ? (en ? 'Source: ' : '출처: ') + ctx.sourceName : (en ? 'Source: the original article' : '출처: 원문 기사')) + (ctx.sourceUrl ? ' — ' + ctx.sourceUrl : '') + '. ' + (en ? 'AI rework notice: rewritten in new words from the article; no original sentence was copied. Verify facts before posting.' : 'AI 재구성 안내: 기사 원문을 그대로 옮기지 않고 핵심 사실만 새 문장으로 정리했습니다. 게시 전 원문에서 사실을 확인하세요.'))
      : (en ? 'A short summary of ' + afClip(tp, 30) + '. Pick one thing and try it today.' : '오늘 다룬 ' + afClip(tp, 30) + ' 내용을 정리했습니다. 마음에 드는 한 가지를 골라 바로 해보세요.');
    out.body = sum ? (en ? 'In short: ' + sum + '. ' : '한 줄 요약: ' + sum + '. ') + notice : notice;
    out.cta = afPick(en ? ['Save & Follow', 'Save this', 'Follow for more'] : ['저장하고 팔로우하기', '저장해 두기', '팔로우하고 다음 편 받기'], v);
    return out;
  }

  function afFinalizeSlide(raw, type) {
    raw = raw || {};
    var bullets = Array.isArray(raw.bullets) ? raw.bullets.slice(0, 10).map(function (b) { return afText(b, 160); }).filter(Boolean) : [];
    if (type !== 'point' && type !== 'checklist' && type !== 'outro') bullets = [];
    if (type === 'outro') bullets = bullets.slice(0, 2);
    return {
      kicker: afText(raw.kicker, 40),
      headline: afText(raw.headline, 200),
      body: afText(raw.body, 700),
      bullets: bullets,
      cta: type === 'outro' ? afText(raw.cta, 40) : ''
    };
  }

  /* Originality guard for one slide: if any generated text overlaps the article, swap that field for a safe line until it passes. */
  function afEnsureSafe(slide, facts, lang) {
    if (!facts || !facts.length) return { slide: slide, originality: { checked: true, verdict: 'pass', flags: [], jaccard: 0 } };
    var en = lang === 'en';
    var pools = artSafePools(en);
    var chk = checkOriginality({ title: '', slides: [slide] }, facts);
    var step = 0;
    while (chk.verdict !== 'pass' && step < 16) {
      step++;
      var flags = chk.flags || [];
      var handled = false;
      for (var i = 0; i < flags.length; i++) {
        var f = flags[i];
        if (f.type === 'VERBATIM') {
          var mt = /^slide (\d+) (headline|body|bullet)(?: (\d+))?$/.exec(String(f.where || ''));
          if (!mt) continue;
          if (mt[2] === 'headline') slide.headline = pickPool(pools.headlines, step);
          else if (mt[2] === 'body') slide.body = pickPool(pools.bodies, step);
          else {
            var bi = mt[3] ? (+mt[3] - 1) : 0;
            if (Array.isArray(slide.bullets) && slide.bullets[bi] != null) slide.bullets[bi] = pickPool(pools.bullets, step + bi);
          }
          handled = true;
        } else if (f.type === 'TOO_CLOSE') {
          slide.body = pickPool(pools.bodies, step);
          if (slide.bullets && slide.bullets.length) slide.bullets = [pickPool(pools.bullets, step)];
          handled = true;
        } else if (f.type === 'TITLE_COPY') {
          handled = true;
        }
      }
      if (!handled) break;
      chk = checkOriginality({ title: '', slides: [slide] }, facts);
    }
    return { slide: slide, originality: chk };
  }

  function afOfflineSlide(ctx, type, v) {
    var built = ctx.source === 'guide' ? afGuideSlide(ctx.lang, type, v, ctx.pointOrdinal || 0) : afTopicSlide(ctx, type, v);
    var fin = afFinalizeSlide(built, type);
    if (type === 'outro' && !fin.cta) fin.cta = ctx.lang === 'en' ? 'Save & Follow' : '저장하고 팔로우하기';
    var safe = afEnsureSafe(fin, ctx.facts, ctx.lang);
    return { slide: safe.slide, originality: safe.originality };
  }

  /* One-slide JSON prompt for BYOK providers (the slide is the only thing asked for). */
  function slideAutofillPrompt(o) {
    o = o || {};
    var ctx = o.ctx || {};
    var lang = ctx.lang === 'en' ? 'en' : 'ko';
    var en = lang === 'en';
    var type = AF_TYPES.indexOf(o.type) >= 0 ? o.type : 'point';
    var variation = Math.max(0, parseInt(o.variation, 10) || 0);
    var project = o.project || {};
    var others = (project.slides || []).filter(function (_, i) { return i !== o.slideIndex; }).slice(0, 8);
    var otherLines = others.map(function (s) {
      return '- ' + (s.type || 'point') + ': ' + afClip(s.headline || s.body || (s.bullets || []).join(' / ') || '—', 80);
    }).join('\n') || (en ? '(none yet)' : '(아직 없음)');
    var typeGuide = en ? {
      cover: 'badge (kicker) + hook headline — a question, curiosity, a number or the reader’s benefit, not the full conclusion — + one-line subtitle (body). bullets empty, cta empty.',
      point: 'short subheading (headline) + an easy 2-3 line summary (body) + 2-4 short bullets. Make it clearly different from the other point slides.',
      checklist: 'headline + exactly 3 concrete, immediately actionable checklist items in bullets — each starts with a verb (e.g. Verify — …, Credit — …, Keep — …).',
      quote: 'a one-line insight quote (headline) + a short explanation (body). bullets empty.',
      outro: 'one-line takeaway headline + save/follow CTA in cta; put source credit and AI-rework notice as short footnote lines in body (each line <= 80 chars)' + (ctx.source === 'article' ? ' — first line "Source: …"' : '.') + '.'
    } : {
      cover: '상단 배지(kicker) + 후킹 제목(headline: 질문·호기심·숫자·독자 이익 중심, 결론 전부 노출 금지) + 한 줄 부제(body). bullets·cta는 비움.',
      point: '핵심 소제목(headline) + 읽기 쉬운 2~3줄 요약(body) + 짧은 불릿 2~4개. 다른 포인트 슬라이드와 내용이 겹치지 않게.',
      checklist: '제목(headline) + 동사로 시작하는 구체적 행동 체크 항목 정확히 3개(bullets, 예: 확인하기 — …, 표기하기 — …, 남기기 — …).',
      quote: '핵심 인사이트 한 줄 인용(headline) + 짧은 해설(body). bullets는 비움.',
      outro: '한 줄 핵심 메시지 제목(headline) + 저장/팔로우/공유 CTA(cta); 출처와 AI 재구성 고지는 body에 짧은 각주 줄로 분리(한 줄 80자 이내)' + (ctx.source === 'article' ? ' — 첫 줄 "출처: …"' : '.') + '.'
    }[type] || '';

    var schema = '{"kicker":"","headline":"","body":"","bullets":[],"cta":""}';
    var rules = en ? [
      'You write ONE slide of a social media carousel. Output one JSON object only — no markdown, no explanation, no code fences.',
      'Output schema: ' + schema,
      'Slide type: ' + type + ' — ' + typeGuide,
      'Use ONLY the article excerpt and/or project notes below. Never invent numbers, dates, names or quotes that are not there.',
      'Never copy the source. Do not reuse 8+ consecutive identical words or 12+ consecutive identical characters from the article excerpt; rewrite in fresh sentences.',
      'No exaggeration, no personal data, no hate or sexual content.',
      'Limits: kicker <= 20 chars, headline <= 60 chars, body <= 160 chars, each bullet <= 60 chars, max 4 bullets, cta <= 20 chars.',
      'Write everything in English.',
      'This is attempt #' + (variation + 1) + ': choose a fresh angle and different wording from earlier attempts on this slide.'
    ].join('\n') : [
      '너는 SNS 카드뉴스(캐러셀) 편집자다. 슬라이드 1장만 쓴다. JSON 객체 하나만 출력하고 마크다운·설명·코드펜스는 쓰지 않는다.',
      '출력 스키마: ' + schema,
      '슬라이드 유형: ' + type + ' — ' + typeGuide,
      '아래 기사 발췌·프로젝트 메모에 있는 내용만 근거로 쓴다. 없는 숫자·날짜·이름·인용문을 지어내지 않는다.',
      '원문을 그대로 옮기지 않는다. 기사 발췌와 8단어 이상 연속으로 같거나 한국어 12자 이상 연속으로 같은 표현을 쓰지 않고 새 문장으로 쓴다.',
      '과장·개인정보·혐오·선정 표현을 쓰지 않는다.',
      '길이 한도: kicker 20자 이내, headline 60자 이내, body 160자 이내, 불릿 하나 60자 이내(최대 4개), cta 20자 이내.',
      '전부 한국어로 쓴다.',
      '이번은 ' + (variation + 1) + '번째 시도다. 앞선 시도와 다른 각도·표현으로 쓴다.'
    ].join('\n');

    var parts = [];
    parts.push(en ? '[Project title] ' + (afText(project.title, 60) || '(none)') : '[프로젝트 제목] ' + (afText(project.title, 60) || '(없음)'));
    parts.push((en ? '[Other slides]' : '[다른 슬라이드]') + '\n' + otherLines);
    parts.push((en ? '[This slide] #' : '[이 슬라이드] ') + ((o.slideIndex || 0) + 1) + ' / ' + ((project.slides || []).length || 1) + ' · type=' + type + (en ? ' · attempt #' : ' · 시도 #') + (variation + 1));
    if (ctx.source === 'article' && ctx.article) {
      var art = ctx.article;
      var excerpt = art.body ? art.body.replace(/\s+/g, ' ').slice(0, 1800) : '';
      parts.push((en ? '[Article excerpt]' : '[기사 발췌]') + '\n' + (art.title ? (en ? 'Title: ' : '제목: ') + art.title + '\n' : '') + (art.sourceName ? (en ? 'Publisher: ' : '매체: ') + art.sourceName + '\n' : '') + (art.sourceUrl ? (en ? 'Link: ' : '링크: ') + art.sourceUrl + '\n' : '') + (excerpt ? (en ? 'Body: ' : '본문: ') + excerpt : ''));
    } else if (ctx.source === 'project') {
      parts.push((en ? '[Project notes]' : '[프로젝트 메모]') + '\n' + (en ? 'Topic: ' : '주제: ') + (ctx.topic || '') + (ctx.keywords && ctx.keywords.length ? (en ? '\nKeywords: ' : '\n키워드: ') + ctx.keywords.join(', ') : ''));
    } else {
      parts.push((en ? '[No article or notes yet — write a practical, generic guide slide.]' : '[아직 기사·메모 없음 — 실전 가이드 형태의 범용 예시로 작성]'));
    }
    parts.push(en ? 'Return one JSON object matching the schema now.' : '지금 스키마에 맞는 JSON 객체 하나만 출력하라.');
    return { system: rules, user: parts.join('\n\n'), version: AUTOFILL_PROMPT_VERSION, type: type, lang: lang };
  }

  function afSanitizeAiSlide(raw, type, lang) {
    if (!raw || typeof raw !== 'object') return null;
    var src = raw.slide && typeof raw.slide === 'object' ? raw.slide : raw;
    var headline = afText(src.headline != null ? src.headline : (src.title != null ? src.title : ''), 200);
    var body = afText(src.body != null ? src.body : (src.subtitle != null ? src.subtitle : ''), 700);
    var kicker = afText(src.kicker != null ? src.kicker : (src.badge != null ? src.badge : ''), 40);
    var cta = afText(src.cta || '', 40);
    var bullets = [];
    if (Array.isArray(src.bullets)) {
      src.bullets.slice(0, 10).forEach(function (b) { var s = afText(b, 160); if (s) bullets.push(s); });
    } else if (typeof src.bullets === 'string') {
      src.bullets.split(/\n+/).forEach(function (b) { var s = afText(b, 160); if (s && bullets.length < 10) bullets.push(s); });
    }
    if (type === 'checklist') { if (bullets.length < 2 || !headline) return null; }
    else if (type !== 'point' && !headline) return null;
    else if (type === 'point' && !headline && !body) return null;
    return afFinalizeSlide({ kicker: kicker, headline: headline, body: body, bullets: bullets, cta: cta }, type);
  }

  /*
   * autofillSlide({ project, slideIndex, slide, articleContext, variation, useByok, lang }) → Promise<result>
   *   result = { ok, slide:{kicker,headline,body,bullets,cta}, type, lang, variation, mode:'ai'|'offline',
   *              provider, model?, contextSource:'article'|'project'|'guide', fallback, fallbackReason, originality }
   * Context priority: ① pasted article / selected feed candidate → ② project title + other slides → ③ practical guide templates.
   * BYOK: when a key is connected and useByok !== false, asks the model for this single slide and falls back to the
   * offline rule writer on error, invalid output, or an originality warning.
   */
  function autofillSlide(o) {
    o = o || {};
    var slide = o.slide || {};
    var type = AF_TYPES.indexOf(slide.type) >= 0 ? slide.type : 'point';
    var variation = Math.max(0, parseInt(o.variation, 10) || 0);
    var ctx = afResolveContext(o);
    var lang = ctx.lang;
    var slideIndex = (typeof o.slideIndex === 'number') ? o.slideIndex : 0;

    function offline(extra) {
      var res = {
        ok: true, slide: null, type: type, lang: lang, variation: variation,
        mode: 'offline', provider: ctx.source === 'article' ? 'article-rule' : 'offline-rules', model: 'offline-rules',
        contextSource: ctx.source, fallback: false, fallbackReason: '',
        originality: { checked: true, verdict: 'pass', flags: [], jaccard: 0 },
        promptVersion: AUTOFILL_PROMPT_VERSION
      };
      var built = afOfflineSlide(ctx, type, variation);
      res.slide = built.slide;
      res.originality = built.originality;
      if (extra) for (var k in extra) res[k] = extra[k];
      return res;
    }

    var keyed = false;
    try { keyed = !!(hasKey && hasKey()); } catch (e) { keyed = false; }
    if (o.useByok === false || !keyed) return Promise.resolve(offline({}));

    var provider = getActive();
    var key = getKey(provider);
    if (!key) return Promise.resolve(offline({}));
    var p = slideAutofillPrompt({ type: type, ctx: ctx, variation: variation, project: o.project, slideIndex: slideIndex, slide: slide });
    var model = getModel(provider) || pickDefaultModel(provider, null);
    return request({
      provider: provider, key: key, model: model, system: p.system, user: p.user, json: true,
      temperature: Math.min(1, 0.55 + 0.07 * (variation % 6)), maxTokens: 900, timeoutMs: 25000
    }).then(function (r) {
      if (!r || !r.ok) return offline({ fallback: true, fallbackReason: (r && r.error && r.error.code) || 'AI_ERROR' });
      var obj = extractJson(r.text);
      var clean = afSanitizeAiSlide(obj, type, lang);
      if (!clean) return offline({ fallback: true, fallbackReason: 'AI_INVALID' });
      var chk = { checked: true, verdict: 'pass', flags: [], jaccard: 0 };
      if (ctx.facts && ctx.facts.length) {
        chk = checkOriginality({ title: '', slides: [clean] }, ctx.facts);
        if (chk.verdict !== 'pass') return offline({ fallback: true, fallbackReason: 'ORIGINALITY' });
      }
      return {
        ok: true, slide: clean, type: type, lang: lang, variation: variation,
        mode: 'ai', provider: provider, model: r.model || model,
        contextSource: ctx.source, fallback: false, fallbackReason: '',
        originality: chk, promptVersion: AUTOFILL_PROMPT_VERSION
      };
    }, function () {
      return offline({ fallback: true, fallbackReason: 'AI_ERROR' });
    });
  }

  /* ───────────── v2.4: append content to the selected slide (existing content kept) ───────────── */
  var APPEND_PROMPT_VERSION = 'cs-v2.4-append';

  function apHas(slide, text) {
    var n = normText(text);
    if (!n) return true;
    var all = normText([slide.kicker, slide.headline, slide.body].concat(Array.isArray(slide.bullets) ? slide.bullets : []).concat([slide.cta]).join(' '));
    if (all.indexOf(n) >= 0) return true;
    return !!hasCharRun(n, all, 12);
  }

  /* The new addition alone must pass the originality guard against the article (existing slide text is already safe). */
  function apSafeText(ctx, text, kind) {
    if (!ctx.facts || !ctx.facts.length) return true;
    var probe = kind === 'bullet' || kind === 'cta'
      ? { type: 'point', headline: '', body: '', bullets: [text] }
      : { type: 'quote', headline: '', body: text, bullets: [] };
    var chk = checkOriginality({ title: '', slides: [probe] }, ctx.facts);
    return chk.verdict === 'pass';
  }

  function apJoinBody(body, text, max) {
    var b = String(body || '').trim();
    var t = String(text || '').trim();
    if (!t) return b;
    if (!b) return t.slice(0, max);
    var room = max - b.length - 1;
    if (room < 10) return b;
    var add = t.length > room ? t.slice(0, room - 1).replace(/[\s·,，、-]+$/, '') + '…' : t;
    return b + ' ' + add;
  }

  function apApplyAppend(slide, type, add) {
    var out = { kicker: slide.kicker || '', headline: slide.headline || '', body: slide.body || '', bullets: (slide.bullets || []).slice(), cta: slide.cta || '' };
    var txt = afText(add.text, 160);
    if (type === 'outro' && add.kind === 'cta' && !out.cta) {
      out.cta = txt.slice(0, 40);
    } else if ((type === 'point' || type === 'checklist') && (add.kind === 'bullet' || out.body.length > 600) && out.bullets.length < 10) {
      out.bullets.push(txt);
    } else {
      var joined = apJoinBody(out.body, txt, 700);
      if (joined === out.body) {
        if ((type === 'point' || type === 'checklist') && out.bullets.length < 10) out.bullets.push(txt);
      } else out.body = joined;
    }
    return afFinalizeSlide(out, type);
  }

  function apCand(text, kind) { return { text: afText(text, 160), kind: kind || 'body' }; }

  /* Context-driven additions for each slide type (from the article / project keywords, figures, dates, actors). */
  function apCandidates(ctx, type) {
    var en = ctx.lang === 'en';
    var art = ctx.source === 'article';
    var kws = (ctx.keywords || []).slice();
    if (!kws.length) kws = afTitleTokens(ctx.topic);
    var qk = kws.filter(function (k) { return !artVerbish(k); });
    if (!qk.length) qk = kws.slice();
    var mk = afClip(ctx.mainKw || qk[0] || ctx.topic || (en ? 'today’s topic' : '오늘의 주제'), 26);
    var nums = (ctx.nums || []).slice();
    var dates = (ctx.dates || []).slice();
    var orgs = (ctx.orgs || []).slice();
    var quotes = (ctx.quoted || []).slice();
    var srcName = ctx.sourceName || (en ? 'the original article' : '원문 기사');
    var cat = ART_BG_KO[ctx.category] ? ctx.category : 'other';
    var out = [];

    if (type === 'cover') {
      if (art) out.push(apCand(en ? 'Rewritten in new words from ' + srcName + '.' : srcName + ' 보도를 새 문장으로 다시 정리했습니다.', 'body'));
      if (qk.length) out.push(apCand(en ? 'Topics: ' + qk.slice(0, 3).join(', ') + '.' : '다루는 주제: ' + qk.slice(0, 3).join(', ') + '.', 'body'));
      if (nums.length) out.push(apCand(en ? 'Key figures: ' + nums.slice(0, 3).join(', ') + '.' : '주요 수치: ' + nums.slice(0, 3).join(', ') + '.', 'body'));
      if (dates.length) out.push(apCand(en ? 'Check dates like ' + dates.slice(0, 2).join(', ') + ' in the original.' : dates.slice(0, 2).join(', ') + ' 등 일정은 원문에서 확인하세요.', 'body'));
      out.push(apCand(en ? 'Swipe to the end for the checklist.' : '끝까지 넘겨 확인 목록도 챙겨 보세요.', 'body'));
      out.push(apCand(en ? 'Save this for later.' : '저장해 두고 필요할 때 다시 보세요.', 'body'));
      out.push(apCand(en ? 'Details are in the original source.' : '세부 내용은 원문에서 확인할 수 있어요.', 'body'));
      return out;
    }
    if (type === 'point') {
      nums.forEach(function (n) { out.push(apCand((en ? 'Figure: ' : '수치: ') + n, 'bullet')); });
      dates.forEach(function (d) { out.push(apCand((en ? 'Date: ' : '일정: ') + d, 'bullet')); });
      orgs.forEach(function (o) { out.push(apCand((en ? 'Subject: ' : '주체: ') + o, 'bullet')); });
      quotes.forEach(function (q) { out.push(apCand((en ? 'Quote: ' : '인용어: ') + q, 'bullet')); });
      qk.forEach(function (k) { out.push(apCand((en ? 'Keyword: ' : '핵심어: ') + k, 'bullet')); });
      ART_TODO_KO[cat].forEach(function (line, i) { out.push(apCand(en ? ART_TODO_EN[cat][i % 3] : line, 'bullet')); });
      out.push(apCand(en ? ART_BG_EN[cat][1] : ART_BG_KO[cat][1], 'body'));
      out.push(apCand(en ? ART_OUT_EN[cat][1] : ART_OUT_KO[cat][1], 'body'));
      out.push(apCand(en ? (art ? 'Source: ' + srcName + ' — check the original link for details.' : 'Tip: keep one idea per slide for easier reading.') : (art ? '출처: ' + srcName + ' — 세부 내용은 원문 링크에서 확인하세요.' : '팁: 슬라이드마다 메시지 하나만 두면 읽기 쉬워요.'), 'body'));
      return out;
    }
    if (type === 'checklist') {
      qk.slice(0, 4).forEach(function (k) { out.push(apCand(k + (en ? ': check dates & details' : ' 일정·대상 확인'), 'bullet')); });
      orgs.slice(0, 2).forEach(function (o) { out.push(apCand(o + (en ? ': check the official notice' : ' 공식 안내 확인'), 'bullet')); });
      out.push(apCand(en ? 'Open the original link once more' : '원문 링크 한 번 더 열어 보기', 'bullet'));
      out.push(apCand(en ? 'Confirm figures with the source' : '수치는 원문과 다시 대조', 'bullet'));
      out.push(apCand(en ? 'Keep the source credit and date' : '출처 매체와 날짜 함께 적기', 'bullet'));
      out.push(apCand(en ? 'Double-check names and spellings' : '기관·이름 표기 확인', 'bullet'));
      out.push(apCand(en ? 'Save this before you post' : '게시 전 저장해 두기', 'bullet'));
      return out;
    }
    if (type === 'quote') {
      out.push(apCand(en ? 'The key is to check ' + mk + ' in the original source yourself.' : '핵심은 ' + mk + ' 내용을 원문에서 직접 확인하는 것입니다.', 'body'));
      if (nums.length) out.push(apCand(en ? 'A figure like ' + nums[0] + ' is worth re-checking.' : nums[0] + ' 같은 수치는 한 번 더 확인해 보세요.', 'body'));
      if (dates.length) out.push(apCand(en ? 'Timing like ' + dates[0] + ' can change — check the original.' : dates[0] + ' 일정은 바뀔 수 있으니 원문을 확인하세요.', 'body'));
      if (qk.length) out.push(apCand(en ? 'One keyword to keep in mind: ' + qk[0] + '.' : '기억할 핵심어는 ' + qk[0] + '입니다.', 'body'));
      out.push(apCand(en ? 'Credit the source when you share it.' : '공유할 때 출처를 함께 남기면 신뢰가 더해집니다.', 'body'));
      out.push(apCand(en ? 'Small checks make a big difference.' : '작은 확인이 큰 차이를 만듭니다.', 'body'));
      return out;
    }
    /* outro */
    out.push(apCand(en ? 'Try this today: open the original link and check the details.' : '오늘 바로 해볼 일: 원문 링크를 열어 세부 일정과 대상을 확인해 보세요.', 'body'));
    out.push(apCand(en ? 'Save this and check back when the date gets closer.' : '저장해 두고 일정이 다가오면 다시 확인하세요.', 'body'));
    if (qk.length) out.push(apCand(en ? 'One keyword to remember: ' + qk[0] + '.' : '기억할 핵심어: ' + qk[0] + '.', 'body'));
    if (art) out.push(apCand(en ? 'Credit ' + srcName + ' and link the original when you share.' : '공유할 때 ' + srcName + ' 출처와 원문 링크를 함께 남겨 주세요.', 'body'));
    if (!en) out.push(apCand('댓글로 질문이 오면 원문 링크를 함께 안내해 주세요.', 'body'));
    out.push(apCand(en ? 'Follow for more briefs' : '팔로우하고 다음 편 받기', 'cta'));
    out.push(apCand(en ? 'Save this' : '저장해 두기', 'cta'));
    return out;
  }

  /* Practical fallback tips per slide type, used once the article/project context is exhausted. */
  function apTipPool(lang, type) {
    var en = lang === 'en';
    var bulletTypes = (type === 'point' || type === 'checklist');
    var kind = bulletTypes ? 'bullet' : 'body';
    var pools = {
      ko: {
        cover: ['한 장에 메시지 하나씩, 짧게 읽히도록 구성했어요.', '제목만 봐도 내용이 짐작되도록 다듬어 보세요.', '핵심 독자는 누구인지 떠올리며 읽어 보세요.', '스와이프할 이유를 첫 장에 남겨 보세요.', '사진이나 표지를 바꾸면 분위기가 달라져요.', '저장할 가치가 있는 정보만 담았어요.'],
        point: ['한 슬라이드에는 메시지 하나만 담으면 읽기 쉬워요.', '제목은 20자 안팎으로 짧게 다듬어 보세요.', '불릿은 세 개 이하로 유지하면 눈에 잘 들어와요.', '숫자는 단위와 기준을 함께 적어 주세요.', '어려운 용어는 쉬운 말로 바꿔 보세요.', '사례를 하나 곁들이면 이해가 빨라져요.', '강조색은 한 군데에만 쓰면 시선이 모여요.', '마지막 불릿은 행동으로 이어지게 써 보세요.'],
        quote: ['짧은 문장일수록 오래 기억에 남아요.', '인용 아래에 한 줄 이유를 덧붙이면 설득력이 생겨요.', '출처나 배경을 한 마디 덧붙여 보세요.', '따옴표 안 문장은 30자 안팎이 보기 좋아요.'],
        checklist: ['게시 전에 제목과 첫 문장을 소리 내어 읽어 보세요.', '맞춤법과 띄어쓰기를 한 번 더 확인하세요.', '사진·표의 저작권도 함께 확인하세요.', '댓글에 달릴 질문을 미리 예상해 두세요.', '링크가 열리는지 직접 눌러 확인하세요.', '다음 편에 다룰 주제를 메모해 두세요.'],
        outro: ['저장과 팔로우를 유도하는 한 줄을 넣어 보세요.', '다음 편 예고를 한 줄 덧붙이면 기대감이 생겨요.', '댓글로 의견을 남기도록 부드럽게 권해 보세요.', '저장해 두면 나중에 다시 보기 편해요.', '공유할 때 출처를 함께 남겨 주세요.']
      },
      en: {
        cover: ['One message per slide keeps it easy to read.', 'Make the headline clear at a glance.', 'Think of who will save this and why.', 'Give readers a reason to swipe on the first slide.', 'A new cover image can change the whole mood.', 'Only keep what is worth saving.'],
        point: ['Keep one idea per slide for easy reading.', 'Trim the headline to about 20 characters.', 'Three bullets or fewer catch the eye best.', 'Add units and a reference point to any figure.', 'Swap jargon for plain words.', 'One short example makes it click.', 'Use the accent colour in one place only.', 'End the last bullet with an action.'],
        quote: ['Short lines are remembered longer.', 'Add one line of reason under the quote.', 'Add a short note on the source or context.', 'Keep the quoted line around 30 characters.'],
        checklist: ['Read the headline and first line aloud before posting.', 'Do one more spelling and spacing check.', 'Check image and table rights too.', 'Predict the questions you may get in comments.', 'Click the link to make sure it opens.', 'Note the topic for your next post.'],
        outro: ['Add a short line inviting a save and follow.', 'A one-line teaser for the next post builds anticipation.', 'Gently invite readers to comment.', 'Save this so it is easy to find again.', 'Keep the source credit when you share.']
      }
    };
    var pool = (pools[en ? 'en' : 'ko'][type] || pools[en ? 'en' : 'ko'].point).slice();
    return pool.map(function (t) { return { text: t, kind: (type === 'outro' && /follow|팔로우/.test(t)) ? 'cta' : kind }; });
  }

  function appendSlideOffline(ctx, slide, type, iteration) {
    var base = afFinalizeSlide({ kicker: slide.kicker, headline: slide.headline, body: slide.body, bullets: slide.bullets, cta: slide.cta }, type);
    var ctxCands = apCandidates(ctx, type);
    var tipPool = apTipPool(ctx.lang, type);
    var cands = ctxCands.concat(tipPool);
    var picked = null, exhausted = false;
    for (var i = 0; i < cands.length; i++) {
      var c = cands[i];
      if (!c.text) continue;
      if (type === 'outro' && c.kind === 'cta' && base.cta) continue;
      if (apHas(base, c.text)) continue;
      if (!apSafeText(ctx, c.text, c.kind)) continue;
      picked = c;
      if (i >= ctxCands.length) exhausted = true;
      break;
    }
    if (!picked) {
      exhausted = true;
      var tips = apTipPool(ctx.lang, type);
      for (var k = 0; k < tips.length; k++) {
        var t = tips[(iteration + k) % tips.length];
        if (type === 'outro' && t.kind === 'cta' && base.cta) continue;
        if (!apHas(base, t.text) && apSafeText(ctx, t.text, t.kind)) { picked = t; break; }
      }
    }
    if (!picked) {
      var n = iteration + 1;
      picked = {
        text: ctx.lang === 'en' ? ('Extra tip ' + n + ': double-check the facts in the original before posting.') : ('추가 팁 ' + n + ': 게시 전 원문에서 사실을 한 번 더 확인하세요.'),
        kind: (type === 'point' || type === 'checklist') ? 'bullet' : 'body'
      };
    }
    var next = apApplyAppend(base, type, picked);
    var safe = afEnsureSafe(next, ctx.facts, ctx.lang);
    safe.slide.type = type;
    return { slide: safe.slide, added: picked, exhausted: exhausted, originality: safe.originality };
  }

  /* One-addition JSON prompt for BYOK providers (only the new piece is asked for). */
  function slideAppendPrompt(o) {
    o = o || {};
    var ctx = o.ctx || {};
    var lang = ctx.lang === 'en' ? 'en' : 'ko';
    var en = lang === 'en';
    var type = AF_TYPES.indexOf(o.type) >= 0 ? o.type : 'point';
    var slide = o.slide || {};
    var project = o.project || {};
    var schema = '{"text":"","kind":"bullet|body"}';
    var rules = en ? [
      'You EXTEND one existing social media carousel slide by adding ONE short new piece of content. Never rewrite, replace or remove what is already there.',
      'Output one JSON object only: ' + schema + ' (no markdown, no explanation)',
      'kind: "bullet" for point/checklist slides (short item, <= 60 chars); "body" otherwise (one supporting sentence, <= 140 chars).',
      'Use ONLY the article excerpt / project notes below. Never invent numbers, dates, names or quotes. Do not copy the source — no 8+ identical words or 12+ identical characters in a row.',
      'The new text must not repeat anything already on the slide.',
      'Write everything in English.'
    ].join('\n') : [
      '너는 SNS 카드뉴스 슬라이드 1장에 내용을 "추가"만 한다. 이미 있는 내용은 바꾸거나 지우지 않는다.',
      'JSON 객체 하나만 출력하라: ' + schema + ' (마크다운·설명 금지)',
      'kind: point/checklist 슬라이드면 "bullet"(짧은 불릿 항목, 60자 이내), 그 밖에는 "body"(보충 문장 1줄, 140자 이내).',
      '아래 기사 발췌·프로젝트 메모에 있는 내용만 근거로 쓴다. 없는 숫자·날짜·이름·인용문을 지어내지 않는다. 원문을 그대로 옮기지 말고 8단어(한국어 12자) 이상 연속으로 같게 쓰지 않는다.',
      '이미 슬라이드에 있는 내용과 겹치지 않는 새 내용을 고른다.',
      '전부 한국어로 쓴다.'
    ].join('\n');
    var existing = [slide.kicker, slide.headline, slide.body].concat(Array.isArray(slide.bullets) ? slide.bullets : []).concat([slide.cta]).filter(Boolean).join(' / ') || '—';
    var parts = [];
    parts.push(en ? '[Slide type] ' + type : '[슬라이드 유형] ' + type);
    parts.push((en ? '[Existing slide content — do not repeat]' : '[기존 슬라이드 내용 — 되풀이 금지]') + '\n' + existing);
    parts.push((en ? '[Project title] ' : '[프로젝트 제목] ') + (afText(project.title, 60) || (en ? '(none)' : '(없음)')));
    if (ctx.source === 'article' && ctx.article) {
      var art = ctx.article;
      var excerpt = art.body ? art.body.replace(/\s+/g, ' ').slice(0, 1500) : '';
      parts.push((en ? '[Article excerpt]' : '[기사 발췌]') + '\n' + (art.title ? (en ? 'Title: ' : '제목: ') + art.title + '\n' : '') + (art.sourceName ? (en ? 'Publisher: ' : '매체: ') + art.sourceName + '\n' : '') + (excerpt ? (en ? 'Body: ' : '본문: ') + excerpt : ''));
    } else if (ctx.source === 'project') {
      parts.push((en ? '[Project notes]' : '[프로젝트 메모]') + '\n' + (en ? 'Topic: ' : '주제: ') + (ctx.topic || '') + (ctx.keywords && ctx.keywords.length ? (en ? '\nKeywords: ' : '\n키워드: ') + ctx.keywords.join(', ') : ''));
    } else {
      parts.push(en ? '[No article or notes yet — add a practical, generic tip.]' : '[아직 기사·메모 없음 — 실전 보충 팁을 추가]');
    }
    parts.push(en ? 'Return one JSON object now.' : '지금 JSON 객체 하나만 출력하라.');
    return { system: rules, user: parts.join('\n\n'), version: APPEND_PROMPT_VERSION, type: type, lang: lang };
  }

  /*
   * appendSlideContent({ project, slideIndex, slide, articleContext, iteration, useByok, lang }) → Promise<result>
   *   result = { ok, slide (full updated content), added:{text,kind}, type, lang, iteration, mode:'ai'|'offline',
   *              provider, model?, contextSource, fallback, fallbackReason, exhausted, originality }
   * Keeps the existing slide content and appends one new piece (bullet/sentence/checklist item/tip).
   * BYOK: asks for that one addition first; falls back to the offline rule writer on error, duplicate or originality warning.
   */
  function appendSlideContent(o) {
    o = o || {};
    var slide = o.slide || {};
    var type = AF_TYPES.indexOf(slide.type) >= 0 ? slide.type : 'point';
    var iteration = Math.max(0, parseInt(o.iteration, 10) || 0);
    var ctx = afResolveContext(o);
    var lang = ctx.lang;
    var slideIndex = (typeof o.slideIndex === 'number') ? o.slideIndex : 0;

    function offline(extra) {
      var res = {
        ok: true, slide: null, added: null, type: type, lang: lang, iteration: iteration, mode: 'offline',
        provider: ctx.source === 'article' ? 'article-rule' : 'offline-rules', model: 'offline-rules',
        contextSource: ctx.source, fallback: false, fallbackReason: '', exhausted: false,
        originality: { checked: true, verdict: 'pass', flags: [], jaccard: 0 }, promptVersion: APPEND_PROMPT_VERSION
      };
      var built = appendSlideOffline(ctx, slide, type, iteration);
      res.slide = built.slide; res.added = built.added; res.exhausted = built.exhausted; res.originality = built.originality;
      if (extra) for (var k in extra) res[k] = extra[k];
      return res;
    }

    var keyed = false;
    try { keyed = !!(hasKey && hasKey()); } catch (e) { keyed = false; }
    if (o.useByok === false || !keyed) return Promise.resolve(offline({}));
    var provider = getActive();
    var key = getKey(provider);
    if (!key) return Promise.resolve(offline({}));
    var p = slideAppendPrompt({ type: type, ctx: ctx, project: o.project, slideIndex: slideIndex, slide: slide, iteration: iteration });
    var model = getModel(provider) || pickDefaultModel(provider, null);
    var baseSlide = afFinalizeSlide({ kicker: slide.kicker, headline: slide.headline, body: slide.body, bullets: slide.bullets, cta: slide.cta }, type);
    return request({
      provider: provider, key: key, model: model, system: p.system, user: p.user, json: true,
      temperature: 0.5, maxTokens: 400, timeoutMs: 20000
    }).then(function (r) {
      if (!r || !r.ok) return offline({ fallback: true, fallbackReason: (r && r.error && r.error.code) || 'AI_ERROR' });
      var obj = extractJson(r.text);
      var raw = obj ? (obj.text != null ? obj.text : (obj.sentence != null ? obj.sentence : (obj.line != null ? obj.line : (obj.bullet != null ? obj.bullet : '')))) : '';
      var text = afText(raw, 160);
      if (!text || text.length < 3 || apHas(baseSlide, text)) return offline({ fallback: true, fallbackReason: 'AI_INVALID' });
      var wantKind = obj && (obj.kind === 'bullet' || obj.kind === 'body' || obj.kind === 'cta') ? obj.kind : ((type === 'point' || type === 'checklist') ? 'bullet' : 'body');
      if (type !== 'point' && type !== 'checklist' && !(type === 'outro' && wantKind === 'cta')) wantKind = 'body';
      if (type === 'outro' && wantKind === 'cta' && baseSlide.cta) wantKind = 'body';
      if (!apSafeText(ctx, text, wantKind)) return offline({ fallback: true, fallbackReason: 'ORIGINALITY' });
      var add = { text: text, kind: wantKind };
      var next = apApplyAppend(baseSlide, type, add);
      var safe = afEnsureSafe(next, ctx.facts, ctx.lang);
      safe.slide.type = type;
      return {
        ok: true, slide: safe.slide, added: add, type: type, lang: lang, iteration: iteration, mode: 'ai',
        provider: provider, model: r.model || model, contextSource: ctx.source, fallback: false, fallbackReason: '',
        exhausted: false, originality: safe.originality, promptVersion: APPEND_PROMPT_VERSION
      };
    }, function () {
      return offline({ fallback: true, fallbackReason: 'AI_ERROR' });
    });
  }

  window.CS_AI = {
    enforceThreeLinesInProject: enforceThreeLinesInProject,
    artThreeLineLines: artThreeLineLines,
    PROMPT_VERSION: PROMPT_VERSION,
    AUTOFILL_PROMPT_VERSION: AUTOFILL_PROMPT_VERSION,
    APPEND_PROMPT_VERSION: APPEND_PROMPT_VERSION,
    autofillSlide: autofillSlide,
    slideAutofillPrompt: slideAutofillPrompt,
    appendSlideContent: appendSlideContent,
    slideAppendPrompt: slideAppendPrompt,
    pickArticleSlideCount: pickArticleSlideCount,
    buildFromArticle: buildFromArticle,
    buildFromArticleAi: buildFromArticleAi,
    rebuildArticleCaption: rebuildArticleCaption,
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
