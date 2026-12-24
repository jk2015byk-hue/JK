/* CarouselStudio v2 — static feed client + optional GitHub Actions dispatch (Phase 3 relay) */
(function () {
  'use strict';

  var RELAY_KEY = 'carouselstudio.relay.session.v2';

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

  /* Same-origin static feed written by the Phase 3 GitHub Actions relay (may not exist yet). */
  function loadFeedIndex() {
    return fetchJson('./feed/index.json', null, 8000).then(function (r) {
      if (!r.ok || !r.data || !Array.isArray(r.data.items)) return { ok: false, status: r.status, items: [], updatedAt: null };
      var items = r.data.items.filter(function (it) { return it && typeof it.id === 'string'; }).slice(0, 30);
      return { ok: true, status: r.status, items: items, updatedAt: r.data.updatedAt || null };
    });
  }

  function loadFeedItem(pathOrId) {
    var p = String(pathOrId || '');
    if (!/^[A-Za-z0-9_\-./]+$/.test(p)) return Promise.resolve({ ok: false, data: null });
    var url = p.indexOf('/') >= 0 ? './' + p.replace(/^\.\//, '') : './feed/' + p + '.json';
    if (url.indexOf('./feed/') !== 0) url = './feed/' + p.replace(/^feed\//, '');
    return fetchJson(url, null, 10000).then(function (r) { return { ok: r.ok, status: r.status, data: r.data }; });
  }

  /* Optional: trigger the relay workflow in the user's own fork (needs a fine-grained PAT, session-only). */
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
    try { sessionStorage.setItem(RELAY_KEY, JSON.stringify({ pat: o.pat || '', owner: o.owner || '', repo: o.repo || '' })); } catch (e) { }
  }
  function clearSession() { try { sessionStorage.removeItem(RELAY_KEY); } catch (e) { } }

  function dispatch(topic, count) {
    var s = loadSession();
    if (!s || !s.pat || !s.owner || !s.repo) return Promise.resolve({ ok: false, status: 0, message: 'RELAY_NOT_CONFIGURED' });
    if (!/^[A-Za-z0-9_.-]+$/.test(s.owner) || !/^[A-Za-z0-9_.-]+$/.test(s.repo)) return Promise.resolve({ ok: false, status: 0, message: 'BAD_REPO' });
    var url = 'https://api.github.com/repos/' + s.owner + '/' + s.repo + '/actions/workflows/carousel-relay.yml/dispatches';
    return fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + s.pat,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ref: 'gh-pages', inputs: { topic: String(topic || '').slice(0, 120), count: String(Math.max(1, Math.min(5, count || 1))) } })
    }).then(function (res) { return { ok: res.status === 204, status: res.status }; })
      .catch(function (e) { return { ok: false, status: 0, message: String(e && e.message || e) }; });
  }

  window.CS_RELAY = {
    loadFeedIndex: loadFeedIndex,
    loadFeedItem: loadFeedItem,
    loadSession: loadSession,
    saveSession: saveSession,
    clearSession: clearSession,
    dispatch: dispatch
  };
})();
