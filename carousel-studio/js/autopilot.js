/* CarouselStudio v2 — autopilot settings, daily quota, 7-day plan, IndexedDB queue store, .ics export */
(function () {
  'use strict';

  var SETTINGS_KEY = 'carouselstudio.autopilot.v2';
  var DB_NAME = 'carouselstudio.v2';
  var DB_VER = 1;
  var STATUSES = ['pending', 'scheduled', 'generating', 'review', 'ready', 'published', 'error', 'canceled'];
  var STATUS_LABEL = {
    pending: { ko: '대기', en: 'Pending' },
    scheduled: { ko: '예약', en: 'Scheduled' },
    generating: { ko: '제작 중', en: 'Generating' },
    review: { ko: '검토 대기', en: 'Needs review' },
    ready: { ko: '게시 준비', en: 'Ready to post' },
    published: { ko: '게시됨', en: 'Published' },
    error: { ko: '실패', en: 'Failed' },
    canceled: { ko: '취소', en: 'Canceled' }
  };

  var DEFAULTS = {
    version: 1, enabled: false, daily: 3, hour: 7, timezone: 'Asia/Seoul',
    sourceMode: 'auto', topics: [], lastRunDay: null, paused: false, recentTopicUse: {}
  };

  function clampDaily(v) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return DEFAULTS.daily;
    return Math.max(1, Math.min(10, n));
  }
  function clampHour(v) {
    var n = parseInt(v, 10);
    if (isNaN(n)) return DEFAULTS.hour;
    return Math.max(0, Math.min(23, n));
  }
  function cleanTopics(input) {
    var arr = Array.isArray(input) ? input : String(input || '').split('\n');
    var out = [], seen = {};
    arr.forEach(function (line) {
      var t = String(line || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!t || seen[t]) return;
      seen[t] = 1;
      if (out.length < 50) out.push(t);
    });
    return out;
  }

  function sanitize(s) {
    s = s && typeof s === 'object' ? s : {};
    var recent = {};
    if (s.recentTopicUse && typeof s.recentTopicUse === 'object') {
      Object.keys(s.recentTopicUse).slice(0, 60).forEach(function (k) {
        if (typeof s.recentTopicUse[k] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.recentTopicUse[k])) recent[k.slice(0, 120)] = s.recentTopicUse[k];
      });
    }
    return {
      version: 1,
      enabled: !!s.enabled,
      daily: clampDaily(s.daily),
      hour: clampHour(s.hour),
      timezone: 'Asia/Seoul',
      sourceMode: ['auto', 'byok', 'manual'].indexOf(s.sourceMode) >= 0 ? s.sourceMode : 'auto',
      topics: cleanTopics(s.topics),
      lastRunDay: (typeof s.lastRunDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.lastRunDay)) ? s.lastRunDay : null,
      paused: !!s.paused,
      recentTopicUse: recent
    };
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return sanitize(DEFAULTS);
      return sanitize(JSON.parse(raw));
    } catch (e) { return sanitize(DEFAULTS); }
  }
  function saveSettings(s) {
    var clean = sanitize(s);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean)); } catch (e) { }
    return clean;
  }

  /* ───────────── KST clock ───────────── */
  function dayKeyKST(date) {
    var d = date || new Date();
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    } catch (e) {
      var t = new Date(d.getTime() + 9 * 3600000);
      return t.toISOString().slice(0, 10);
    }
  }
  function hourKST(date) {
    var d = date || new Date();
    try {
      var s = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false }).format(d);
      var n = parseInt(s, 10);
      return n === 24 ? 0 : n;
    } catch (e) {
      return new Date(d.getTime() + 9 * 3600000).getUTCHours();
    }
  }
  function addDays(dayKey, n) {
    var d = new Date(dayKey + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  /* ───────────── quota & planning (pure — shared by autopilot and Simulation) ───────────── */
  function todayUsed(queue, day) {
    return (queue || []).filter(function (q) { return q && q.day === day && q.status !== 'canceled'; }).length;
  }
  function remainingToday(settings, queue, day) {
    day = day || dayKeyKST();
    return Math.max(0, clampDaily(settings.daily) - todayUsed(queue, day));
  }

  /* Deterministic 7-day plan: N per day, rotating the topic pool, never repeating a topic within a day. */
  function planBatch(opts) {
    opts = opts || {};
    var daily = clampDaily(opts.daily);
    var topics = cleanTopics(opts.topics || []);
    var startDay = opts.startDay || dayKeyKST();
    var days = Math.max(1, Math.min(30, opts.days || 7));
    var usedToday = Math.max(0, Number(opts.usedToday) || 0);
    var weeklyCap = (typeof opts.weeklyCap === 'number' && opts.weeklyCap >= 0) ? opts.weeklyCap : null;
    var perDayMax = topics.length ? Math.min(daily, topics.length) : 0;
    var requested = daily * days;
    var generated = 0;
    var outDays = [];
    var cursor = 0;
    for (var i = 0; i < days; i++) {
      var day = addDays(startDay, i);
      var slots = perDayMax;
      if (i === 0) slots = Math.max(0, Math.min(perDayMax, perDayMax - usedToday));
      if (weeklyCap !== null) slots = Math.min(slots, Math.max(0, weeklyCap - generated));
      var list = [];
      for (var j = 0; j < slots; j++) {
        list.push({ topic: topics[(cursor + j) % Math.max(1, topics.length)] || '', carried: false });
      }
      if (topics.length) cursor = (cursor + perDayMax) % topics.length;
      generated += slots;
      outDays.push({ day: day, planned: slots, topics: list });
    }
    var carryOver = Math.max(0, requested - generated);
    return {
      daily: daily, days: days, topicCount: topics.length, startDay: startDay,
      requested: requested, totalPlanned: generated, carryOver: carryOver,
      perDayMax: perDayMax, daysList: outDays
    };
  }

  /* Pick the next topic: unused today first, recent (14d) pushed back, cycle oldest when all used today. */
  function pickNextTopic(settings, queue, day, now) {
    var topics = cleanTopics(settings.topics || []);
    if (!topics.length) return '';
    day = day || dayKeyKST();
    var used = {};
    (queue || []).forEach(function (q) {
      if (q && q.day === day && q.status !== 'canceled' && q.topic) used[q.topic] = 1;
    });
    var recent = settings.recentTopicUse || {};
    var todayMs = new Date(day + 'T00:00:00Z').getTime();
    function score(tp) {
      var u = used[tp] ? 100000 : 0;
      var r = recent[tp] ? Math.max(0, 14 - Math.floor((todayMs - new Date(recent[tp] + 'T00:00:00Z').getTime()) / 86400000)) : 0;
      return u + r * 1000 + topics.indexOf(tp);
    }
    var sorted = topics.slice().sort(function (a, b) { return score(a) - score(b); });
    return sorted[0];
  }
  function rememberTopicUse(settings, topic, day) {
    settings.recentTopicUse = settings.recentTopicUse || {};
    settings.recentTopicUse[topic.slice(0, 120)] = day;
    return settings;
  }

  /* ───────────── queue item helpers ───────────── */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function makeItemId(day, seq) { return 'q_' + day.replace(/-/g, '') + '_' + pad2(seq || 1); }
  function nextItem(day, seq, topic, provider, model) {
    var now = new Date().toISOString();
    return {
      id: makeItemId(day, seq), day: day, seq: seq, topic: topic,
      status: 'pending', provider: provider || '', model: model || '',
      projectKey: makeItemId(day, seq),
      createdAt: now, updatedAt: now, attempts: 0, error: null, publishedAt: null, exportedAt: null, sharedAt: null
    };
  }
  function canExport(item) { return !!item && (item.status === 'ready' || item.status === 'published'); }
  function canApprove(item) { return !!item && item.status === 'review'; }
  function touch(item) { item.updatedAt = new Date().toISOString(); return item; }

  function pruneQueue(queue) {
    var sorted = (queue || []).slice().sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
    var out = [], kept = 0;
    sorted.forEach(function (q) {
      if (!q) return;
      if (q.status === 'published' || q.status === 'canceled') { out.push(q); return; }
      if (kept < 30) { out.push(q); kept++; }
      else out.push(Object.assign({}, q, { pruned: true, status: q.status === 'generating' ? 'error' : q.status }));
    });
    return out;
  }

  /* ───────────── IndexedDB store (memory fallback for privacy modes / tests) ───────────── */
  var mem = { queue: {}, projects: {} };
  var dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      var req;
      try { req = indexedDB.open(DB_NAME, DB_VER); } catch (e) { resolve(null); return; }
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
    });
    return dbPromise;
  }

  function tx(storeName, mode, fn) {
    return openDb().then(function (db) {
      if (!db) return fn(null);
      return new Promise(function (resolve, reject) {
        var t;
        try { t = db.transaction(storeName, mode); } catch (e) { resolve(fn(null)); return; }
        var st = t.objectStore(storeName);
        var req = fn(st);
        var result;
        if (req && typeof req === 'object' && 'onsuccess' in req) {
          req.onsuccess = function () { result = req.result; };
          req.onerror = function () { result = undefined; };
        } else { result = req; }
        t.oncomplete = function () { resolve(result); };
        t.onerror = function () { resolve(result); };
        t.onabort = function () { resolve(result); };
      });
    });
  }

  function queueAll() {
    return openDb().then(function (db) {
      if (!db) return Promise.resolve(Object.keys(mem.queue).map(function (k) { return mem.queue[k]; }));
      return new Promise(function (resolve) {
        try {
          var out = [];
          var t = db.transaction('queue', 'readonly');
          var req = t.objectStore('queue').getAll();
          req.onsuccess = function () { out = req.result || []; };
          t.oncomplete = function () { resolve(out); };
          t.onerror = function () { resolve(out); };
          t.onabort = function () { resolve(out); };
        } catch (e) { resolve([]); }
      });
    }).then(function (list) {
      return list.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    });
  }
  function queuePut(item) {
    mem.queue[item.id] = item;
    return tx('queue', 'readwrite', function (st) { return st.put(item); }).then(function () { return item; });
  }
  function queueDel(id) {
    delete mem.queue[id];
    delete mem.projects[id];
    return tx('queue', 'readwrite', function (st) { return st.delete(id); }).then(function () {
      return tx('projects', 'readwrite', function (st) { return st.delete(id); });
    }).then(function () { return true; });
  }
  function queueClear() {
    mem.queue = {}; mem.projects = {};
    return tx('queue', 'readwrite', function (st) { return st.clear(); }).then(function () {
      return tx('projects', 'readwrite', function (st) { return st.clear(); });
    }).then(function () { return true; });
  }
  function projectPut(id, project) {
    mem.projects[id] = { id: id, project: project };
    return tx('projects', 'readwrite', function (st) { return st.put({ id: id, project: project }); }).then(function () { return project; });
  }
  function projectGet(id) {
    if (mem.projects[id]) return Promise.resolve(mem.projects[id].project);
    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var t = db.transaction('projects', 'readonly');
          var req = t.objectStore('projects').get(id);
          req.onsuccess = function () { resolve(req.result ? req.result.project : null); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }

  /* ───────────── .ics export (KST slots) ───────────── */
  function icsEscape(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, ' ').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
  function icsForPlan(plan, hour) {
    var h = clampHour(hour);
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CarouselStudio//Autopilot//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:CarouselStudio 발행 예정'];
    var seq = 0;
    (plan.daysList || []).forEach(function (d) {
      d.topics.forEach(function (t, i) {
        seq++;
        var day = d.day.replace(/-/g, '');
        var startHour = (h + i) % 24;
        var start = day + 'T' + pad2(startHour) + '0000';
        var end = day + 'T' + pad2(startHour) + '3000';
        var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
        lines.push('BEGIN:VEVENT');
        lines.push('UID:cs-' + plan.startDay.replace(/-/g, '') + '-' + seq + '@carouselstudio.local');
        lines.push('DTSTAMP:' + stamp);
        lines.push('DTSTART;TZID=Asia/Seoul:' + start);
        lines.push('DTEND;TZID=Asia/Seoul:' + end);
        lines.push('SUMMARY:' + icsEscape('CarouselStudio 발행 준비 #' + seq + ' — ' + (t.topic || '주제')));
        lines.push('DESCRIPTION:' + icsEscape('앱을 열고 자동 탭에서 한 바퀴 실행한 뒤 검토·내보내기 하세요. (로컬 미리보기 일정)'));
        lines.push('END:VEVENT');
      });
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  window.CS_AUTOPILOT = {
    SETTINGS_KEY: SETTINGS_KEY,
    STATUSES: STATUSES,
    STATUS_LABEL: STATUS_LABEL,
    DEFAULTS: DEFAULTS,
    clampDaily: clampDaily,
    clampHour: clampHour,
    cleanTopics: cleanTopics,
    sanitize: sanitize,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    dayKeyKST: dayKeyKST,
    hourKST: hourKST,
    addDays: addDays,
    todayUsed: todayUsed,
    remainingToday: remainingToday,
    planBatch: planBatch,
    pickNextTopic: pickNextTopic,
    rememberTopicUse: rememberTopicUse,
    makeItemId: makeItemId,
    nextItem: nextItem,
    canExport: canExport,
    canApprove: canApprove,
    touch: touch,
    pruneQueue: pruneQueue,
    queueAll: queueAll,
    queuePut: queuePut,
    queueDel: queueDel,
    queueClear: queueClear,
    projectPut: projectPut,
    projectGet: projectGet,
    icsForPlan: icsForPlan
  };
})();
