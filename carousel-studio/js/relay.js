/* CarouselStudio v2 — static feed client + optional GitHub Actions dispatch (Phase 3 relay) */
(function () {
  'use strict';

  var RELAY_KEY = 'carouselstudio.relay.session.v2';
  var RELAY_WORKFLOW = 'carousel-relay.yml';
  var RELAY_REF = 'main';

  function fetchJson(url, opts, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = null;
    var o = Object.assign({ cache: 'no-store', credentials: 'omit' }, opts || {});
    if (ctrl) {
      o.signal = ctrl.signal;
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, timeoutMs || 10000);
    }
    return fetch(url, o).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) return { ok: false, status: res.status, data: null };
      return res.json().then(function (data) { return { ok: true, status: res.status, data: data }; })
        .catch(function () { return { ok: false, status: res.status, data: null }; });
    }).catch(function (e) {
      if (timer) clearTimeout(timer);
      return { ok: false, status: 0, data: null, error: String(e && e.message || e) };
    });
  }

  /* Same-origin static feed written by the GitHub Actions relay. */
  function loadFeedIndex() {
    return fetchJson('./feed/index.json', null, 8000).then(function (r) {
      if (!r.ok || !r.data || !Array.isArray(r.data.items)) return { ok: false, status: r.status, items: [], updatedAt: null };
      var items = r.data.items.filter(function (it) { return it && typeof it.id === 'string'; }).slice(0, 40);
      return { ok: true, status: r.status, items: items, updatedAt: r.data.updatedAt || null };
    });
  }

  /* Daily Top 5 (ko + en) — 3-line fact summary + source link + AI rework notice. */
  function loadTop5(lang) {
    return fetchJson('./feed/top5.json', null, 8000).then(function (r) {
      if (!r.ok || !r.data) return { ok: false, status: r.status, ko: [], en: [], updatedAt: null };
      var pick = function (arr) { return Array.isArray(arr) ? arr.filter(function (it) { return it && typeof it.id === 'string'; }).slice(0, 5) : []; };
      return { ok: true, status: r.status, ko: pick(r.data.ko), en: pick(r.data.en), updatedAt: r.data.updatedAt || null };
    });
  }

  function loadFeedItem(pathOrId) {
    var p = String(pathOrId || '');
    if (!/^[A-Za-z0-9_\-./]+$/.test(p) || p.indexOf('..') >= 0) return Promise.resolve({ ok: false, data: null });
    var url = p.indexOf('/') >= 0 ? './' + p.replace(/^\.\//, '') : './feed/' + p + '.json';
    if (url.indexOf('./feed/') !== 0) url = './feed/' + p.replace(/^feed\//, '');
    return fetchJson(url, null, 10000).then(function (r) { return { ok: r.ok, status: r.status, data: r.data }; });
  }

  /* Optional: trigger the relay workflow in the user's own repository/fork.
     A fine-grained PAT is kept in sessionStorage only; never in localStorage, exports or code. */
  function loadSession() {
    try {
      var raw = sessionStorage.getItem(RELAY_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o.pat !== 'string') return null;
      return o;
    } catch (e) { return null; }
  }
  function saveSession(o) {
    try {
      var pat = String(o && o.pat || '').trim().slice(0, 200);
      var owner = String(o && o.owner || '').trim().slice(0, 60);
      var repo = String(o && o.repo || '').trim().slice(0, 60);
      if (!pat || !/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) return false;
      sessionStorage.setItem(RELAY_KEY, JSON.stringify({ pat: pat, owner: owner, repo: repo }));
      return true;
    } catch (e) { return false; }
  }
  function clearSession() { try { sessionStorage.removeItem(RELAY_KEY); } catch (e) { } }

  /* Mask a token for display: prefix (if known) + … + last 4 characters. */
  function maskPat(pat) {
    var s = String(pat || '');
    if (!s) return '';
    if (s.length <= 8) return '••••';
    var tail = s.slice(-4);
    if (s.indexOf('github_pat_') === 0) return 'github_pat_••••' + tail;
    if (s.indexOf('ghp_') === 0) return 'ghp_••••' + tail;
    return s.slice(0, 4) + '…' + tail;
  }

  function dispatch(arg1, arg2) {
    var inputs = {};
    if (arg1 && typeof arg1 === 'object') { inputs = arg1; }
    else { inputs = { topic: arg1 || '', count: arg2 || 1 }; }
    var s = loadSession();
    if (!s || !s.pat || !s.owner || !s.repo) return Promise.resolve({ ok: false, status: 0, message: 'RELAY_NOT_CONFIGURED' });
    if (!/^[A-Za-z0-9_.-]+$/.test(s.owner) || !/^[A-Za-z0-9_.-]+$/.test(s.repo)) return Promise.resolve({ ok: false, status: 0, message: 'BAD_REPO' });
    var url = 'https://api.github.com/repos/' + s.owner + '/' + s.repo + '/actions/workflows/' + RELAY_WORKFLOW + '/dispatches';
    var body = {
      ref: RELAY_REF,
      inputs: {
        keyword: String(inputs.keyword || '').trim().slice(0, 80),
        topic: String(inputs.topic || '').trim().slice(0, 120),
        count: String(Math.max(1, Math.min(5, parseInt(inputs.count, 10) || 1)))
      }
    };
    return fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + s.pat,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      var out = { ok: res.status === 204, status: res.status };
      if (!out.ok) out.message = res.status === 401 || res.status === 403 ? 'AUTH' : (res.status === 404 ? 'NOT_FOUND' : (res.status === 422 ? 'BAD_INPUT' : 'HTTP_' + res.status));
      return out;
    }).catch(function (e) { return { ok: false, status: 0, message: String(e && e.message || e).slice(0, 80) }; });
  }

  window.CS_RELAY = {
    loadFeedIndex: loadFeedIndex,
    loadTop5: loadTop5,
    loadFeedItem: loadFeedItem,
    loadSession: loadSession,
    saveSession: saveSession,
    clearSession: clearSession,
    maskPat: maskPat,
    dispatch: dispatch
  };
})();
