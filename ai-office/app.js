/* AI 사무실 — JK의 1인 AI 회사 · MBS/MTS/매뉴얼 대시보드
   모든 출력은 textContent 로만 그리고, 링크는 https:// 주소만 허용한다. */
(function () {
  'use strict';

  var LS_USER = 'aioffice.user.v1';
  var LS_THEME = 'aioffice.theme';
  var STATUS_LIST = [
    { id: 'all', label: '전체' },
    { id: 'done', label: '완료' },
    { id: 'doing', label: '진행중' },
    { id: 'wait', label: '확인대기' },
    { id: 'hold', label: '보류' }
  ];
  var STATUS_LABEL = { done: '완료', doing: '진행중', wait: '확인대기', hold: '보류' };
  var STATUS_CLASS = { done: 'badge-ok', doing: 'badge-info', wait: 'badge-warn', hold: 'badge-hold' };
  var AREAS = ['수익화', '콘텐츠', '앱', '운영규칙'];
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var JK_SCOPES = [
    { id: 'jk', label: '전체(JK+공동)', sub: 'JK 님 전담과 공동 항목' },
    { id: 'jkonly', label: 'JK 전담만', sub: 'AI 직원이 직접 한 일' },
    { id: 'je', label: 'JE 측만', sub: 'JE 님 측 담당 항목' }
  ];
  var OWNER_FILTERS = [
    { id: 'all', label: '전체' },
    { id: 'jk', label: 'JK 전담' },
    { id: 'joint', label: '공동' },
    { id: 'je', label: 'JE 측' },
    { id: 'muse', label: 'Muse' }
  ];
  var MTS_OWNERS = [
    { id: 'all', label: '전체' },
    { id: 'jk', label: 'JK·공동' },
    { id: 'je', label: 'JE 측' },
    { id: 'muse', label: 'Muse' }
  ];

  /* 담당 구분: je = JE 측, joint = 공동, muse = 뮤즈팀(별도 팀), jk = JK 전담(AI 직원 포함) */
  function ownerGroup(t) {
    var o = (t && t.owner) || '';
    if (o === 'JE 측') return 'je';
    if (o === '공동') return 'joint';
    if (o === 'Muse') return 'muse';
    return 'jk';
  }
  function inJkScope(t, scope) {
    var g = ownerGroup(t);
    if (scope === 'jkonly') return g === 'jk';
    if (scope === 'je') return g === 'je';
    return g === 'jk' || g === 'joint';
  }
  function ownerTagText(t) {
    var g = ownerGroup(t);
    if (g === 'je') return 'JE 측';
    if (g === 'joint') return '공동';
    if (g === 'muse') return 'Muse · 별도 팀';
    return '';
  }
  function ownerTagClass(g) {
    if (g === 'je') return 'owner-je';
    if (g === 'joint') return 'owner-joint';
    if (g === 'muse') return 'owner-muse';
    return '';
  }
  function deptAgentLine(dept) {
    var a = (dept && dept.agent) || 'AI 직원';
    return a.indexOf('·') >= 0 ? a : a + ' · AI 직원';
  }
  function matchesOwnerFilter(d, filterId) {
    var g = ownerGroup(d);
    if (filterId === 'all') return true;
    if (filterId === 'jk') return g === 'jk' || g === 'joint';
    return g === filterId;
  }

  var S = {
    base: null,
    depts: [],
    deptMap: {},
    goals: [],
    tasks: [],
    decisions: [],
    manuals: [],
    meta: null,
    userTasks: [],
    userDecisions: [],
    tab: 'home',
    dept: 'all',
    status: 'all',
    owner: 'all',
    q: '',
    jkScope: 'jk',
    mtsArea: 'all',
    mtsOwner: 'all',
    manualIdx: 0,
    lastFocus: null,
    toastTimer: 0
  };

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function safeUrl(u) {
    if (typeof u !== 'string') return null;
    var t = u.trim();
    if (!/^https:\/\//i.test(t)) return null;
    try {
      var url = new URL(t);
      if (url.protocol !== 'https:') return null;
      return url.href;
    } catch (e) {
      return null;
    }
  }

  function makeLink(label, url, cls) {
    var href = safeUrl(url);
    if (!href) return null;
    var a = el('a', cls || 'link-chip');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = (label || '열기') + ' ↗';
    a.addEventListener('click', function (ev) { ev.stopPropagation(); });
    return a;
  }

  function parseDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var d = new Date(s + 'T12:00:00');
    if (isNaN(d.getTime())) return null;
    return d;
  }

  function fmtLongDate(s) {
    var d = parseDate(s);
    if (!d) return s || '';
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEKDAYS[d.getDay()] + '요일';
  }

  function fmtShortDate(s) {
    var d = parseDate(s);
    if (!d) return s || '';
    return (d.getMonth() + 1) + '.' + d.getDate();
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ───────── 저장(localStorage) ───────── */
  function cleanLinks(arr) {
    var out = [];
    if (!Array.isArray(arr)) return out;
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it || typeof it !== 'object') continue;
      var href = safeUrl(it.url);
      if (!href) continue;
      out.push({ label: typeof it.label === 'string' && it.label ? it.label : '결과물', url: href });
    }
    return out;
  }

  function loadUser() {
    try {
      var raw = localStorage.getItem(LS_USER);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (o && Array.isArray(o.tasks)) {
        S.userTasks = o.tasks.filter(function (t) {
          return t && typeof t === 'object' && typeof t.title === 'string' && t.title.trim();
        }).map(function (t) {
          return {
            id: typeof t.id === 'string' ? t.id : 'mbs-local-' + Math.random().toString(36).slice(2),
            date: parseDate(t.date) ? t.date : null,
            time: typeof t.time === 'string' ? t.time : '',
            title: t.title.trim().slice(0, 200),
            dept: S.deptMap[t.dept] ? t.dept : 'content',
            owner: typeof t.owner === 'string' && t.owner ? t.owner.slice(0, 60) : (S.deptMap[t.dept] ? S.deptMap[t.dept].agent : '직접 추가'),
            status: STATUS_LABEL[t.status] ? t.status : 'done',
            summary: typeof t.summary === 'string' ? t.summary.slice(0, 600) : '',
            links: cleanLinks(t.links),
            local: true
          };
        });
      }
      if (o && Array.isArray(o.decisions)) {
        S.userDecisions = o.decisions.filter(function (d) {
          return d && typeof d === 'object' && typeof d.title === 'string' && d.title.trim();
        }).map(function (d) {
          return {
            id: typeof d.id === 'string' ? d.id : 'mts-local-' + Math.random().toString(36).slice(2),
            date: parseDate(d.date) ? d.date : null,
            area: AREAS.indexOf(d.area) >= 0 ? d.area : '운영규칙',
            title: d.title.trim().slice(0, 200),
            decision: typeof d.decision === 'string' ? d.decision.slice(0, 800) : '',
            reason: typeof d.reason === 'string' ? d.reason.slice(0, 800) : '',
            next: typeof d.next === 'string' ? d.next.slice(0, 400) : '',
            owner: typeof d.owner === 'string' ? d.owner : '',
            local: true
          };
        });
      }
    } catch (e) { /* 저장값이 깨졌으면 무시하고 기본 데이터만 표시 */ }
  }

  function saveUser() {
    try {
      localStorage.setItem(LS_USER, JSON.stringify({ tasks: S.userTasks, decisions: S.userDecisions }));
    } catch (e) {
      toast('이 기기에 저장하지 못했습니다');
    }
  }

  function allTasks() {
    var out = S.tasks.concat(S.userTasks).filter(function (t) { return t && t.id; });
    out.sort(function (a, b) {
      if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
      if (!!a.local !== !!b.local) return a.local ? -1 : 1;
      var at = a.time || '', bt = b.time || '';
      if (at !== bt) {
        if (!at) return 1;
        if (!bt) return -1;
        return bt.localeCompare(at);
      }
      return 0;
    });
    return out;
  }

  function allDecisions() {
    var out = S.userDecisions.concat(S.decisions);
    out.sort(function (a, b) {
      var d = (b.date || '').localeCompare(a.date || '');
      if (d !== 0) return d;
      if (!!a.local !== !!b.local) return a.local ? -1 : 1;
      return 0;
    });
    return out;
  }

  function latestDate() {
    var all = allTasks();
    var max = (S.meta && parseDate(S.meta.latestDate)) ? S.meta.latestDate : '';
    for (var i = 0; i < all.length; i++) {
      if (all[i].date && all[i].date > max) max = all[i].date;
    }
    return max || '2026-12-24';
  }

  /* ───────── 상단 · 탭 ───────── */
  function renderBrand() {
    var sub = $('brandSub');
    if (sub && S.depts.length) {
      sub.textContent = (S.meta && S.meta.tagline ? S.meta.tagline : 'JK의 1인 AI 회사') +
        ' · ' + S.depts.length + '개 부서 · 운영 루틴 ' + (S.meta && S.meta.routines ? S.meta.routines.active : 0) + '개';
    }
    var foot = $('footNote');
    if (foot && S.meta) {
      foot.textContent = '서버비 0원 · 데이터는 이 파일에만 저장 · 마지막 업데이트 ' + fmtShortDate(latestDate()) + ' ' + timeFromIso(S.meta.updatedAt);
    }
  }

  function timeFromIso(iso) {
    if (typeof iso !== 'string') return '';
    var m = iso.match(/T(\d{2}:\d{2})/);
    return m ? m[1] : '';
  }

  function switchTab(name, keepScroll) {
    S.tab = name;
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-tab') === name;
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[i].tabIndex = on ? 0 : -1;
    }
    var views = document.querySelectorAll('.view');
    for (var k = 0; k < views.length; k++) {
      views[k].hidden = views[k].id !== 'view-' + name;
    }
    if (name === 'mbs') renderMbs();
    if (name === 'mts') renderMts();
    if (name === 'manuals') renderManuals();
    if (name === 'home') renderHome();
    if (name === 'jk') renderJk();
    if (!keepScroll) {
      try { window.scrollTo(0, 0); } catch (e) {}
    }
  }

  function goDept(deptId) {
    S.dept = deptId;
    S.status = 'all';
    S.owner = 'all';
    S.q = '';
    var input = $('mbsSearch');
    if (input) input.value = '';
    switchTab('mbs', true);
    renderMbs();
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  /* ───────── 홈 ───────── */
  function renderHome() {
    var latest = latestDate();
    var all = allTasks();
    var today = all.filter(function (t) { return t.date === latest; });
    var todayDone = today.filter(function (t) { return t.status === 'done'; }).length;
    var waitAll = all.filter(function (t) { return t.status === 'wait'; }).length;
    var routines = (S.meta && S.meta.routines) || { active: 0, paused: 0 };

    $('todayLabel').textContent = fmtLongDate(latest);
    $('heroSub').textContent = S.depts.length + '개 부서 · 운영 루틴 ' + routines.active + '개가 함께 일했습니다. ' +
      '부서 카드를 누르면 그 부서의 MBS 기록만 골라서 볼 수 있어요.';
    $('updatedLabel').textContent = '마지막 기록 ' + fmtShortDate(latest) + ' ' + timeFromIso(S.meta && S.meta.updatedAt);

    /* KPI */
    var kpis = $('kpis');
    clear(kpis);
    var kpiData = [
      { cls: 'k-brand', ic: '🗂️', label: '누적 기록 건수', val: all.length, unit: '건', sub: 'MBS 업무기록 전체' },
      { cls: 'k-ok', ic: '✅', label: '오늘 완료', val: todayDone, unit: '건', sub: fmtShortDate(latest) + ' 기준' },
      { cls: 'k-warn', ic: '⏳', label: '확인 대기', val: waitAll, unit: '건', sub: '승인 · 본인 확인 필요' },
      { cls: 'k-info', ic: '🔁', label: '운영 루틴', val: routines.active, unit: '개', sub: '일시정지 ' + routines.paused + '개' }
    ];
    for (var i = 0; i < kpiData.length; i++) {
      var k = kpiData[i];
      var card = el('div', 'kpi ' + k.cls);
      card.appendChild(el('div', 'k-ic', k.ic));
      card.appendChild(el('p', 'k-label', k.label));
      var v = el('p', 'k-val', String(k.val));
      v.appendChild(el('small', null, k.unit));
      card.appendChild(v);
      card.appendChild(el('p', 'k-sub', k.sub));
      kpis.appendChild(card);
    }

    /* 부서 책상 */
    var desks = $('desks');
    clear(desks);
    for (var d = 0; d < S.depts.length; d++) {
      desks.appendChild(buildDesk(S.depts[d], latest, all));
    }

    /* 오늘의 타임라인 */
    var tl = $('timeline');
    clear(tl);
    var ordered = today.slice().sort(function (a, b) {
      var at = a.time || '99:99', bt = b.time || '99:99';
      if (at !== bt) return at.localeCompare(bt);
      return 0;
    });
    $('timelineCount').textContent = ordered.length + '건 · ' + fmtShortDate(latest);
    if (!ordered.length) {
      var emp = el('div', 'empty');
      emp.appendChild(el('b', null, '오늘 기록이 아직 없습니다'));
      emp.appendChild(el('span', null, '밤 23:55 자동 기록이 오늘의 업무를 여기에 쌓습니다.'));
      tl.appendChild(emp);
    }
    for (var j = 0; j < ordered.length; j++) {
      tl.appendChild(buildTimelineItem(ordered[j]));
    }
  }

  function buildDesk(dept, latest, all) {
    var card = el('article', 'desk dept-' + dept.id);
    card.setAttribute('data-dept', dept.id);
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', dept.name + ' MBS 업무기록 보기');

    var mine = all.filter(function (t) { return t.dept === dept.id; });
    var todayDone = mine.filter(function (t) { return t.date === latest && t.status === 'done'; }).length;
    var wait = mine.filter(function (t) { return t.status === 'wait'; }).length;
    var doing = mine.filter(function (t) { return t.status === 'doing'; }).length;

    var top = el('div', 'desk-top');
    top.appendChild(el('div', 'desk-ava', dept.emoji));
    var id = el('div', 'desk-id');
    id.appendChild(el('h4', null, dept.name));
    id.appendChild(el('p', null, deptAgentLine(dept)));
    top.appendChild(id);
    card.appendChild(top);

    card.appendChild(el('p', 'desk-role', dept.role || ''));

    var stat = el('div', 'desk-stat');
    stat.appendChild(el('span', null, '오늘 완료'));
    stat.appendChild(el('b', null, String(todayDone)));
    stat.appendChild(el('span', null, '건'));
    var badge;
    if (wait > 0) badge = el('span', 'badge badge-warn', '확인 대기 ' + wait);
    else if (doing > 0) badge = el('span', 'badge badge-info', '진행 중 ' + doing);
    else badge = el('span', 'badge badge-ok', dept.status && dept.status.indexOf('대기') < 0 ? (dept.status || '가동 중') : '가동 중');
    stat.appendChild(badge);
    card.appendChild(stat);

    card.appendChild(el('p', 'desk-note', dept.deskNote || ''));

    var links = el('div', 'desk-links');
    var dl = Array.isArray(dept.links) ? dept.links : [];
    for (var l = 0; l < dl.length; l++) {
      var a = makeLink(dl[l].label, dl[l].url, 'link-chip');
      if (a) links.appendChild(a);
    }
    if (links.firstChild) card.appendChild(links);

    var go = el('button', 'desk-go', 'MBS 업무기록 보기 →');
    go.type = 'button';
    go.setAttribute('data-go', dept.id);
    go.addEventListener('click', function (ev) {
      ev.stopPropagation();
      goDept(dept.id);
    });
    card.appendChild(go);

    card.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.closest && t.closest('a')) return;
      goDept(dept.id);
    });
    card.addEventListener('keydown', function (ev) {
      if (ev.target !== card) return;
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        goDept(dept.id);
      }
    });
    return card;
  }

  function buildTimelineItem(task) {
    var dept = S.deptMap[task.dept] || { emoji: '🏢', name: '사무실' };
    var item = el('div', 'tl-item dept-' + task.dept);
    item.appendChild(el('span', 'tl-time', task.time || '—'));
    var rail = el('div', 'tl-rail');
    rail.appendChild(el('span', 'tl-dot'));
    item.appendChild(rail);
    var body = el('div', 'tl-body');
    body.appendChild(el('p', 'tl-title', task.title));
    var meta = el('div', 'tl-meta');
    meta.appendChild(el('span', 'dept-chip', dept.emoji + ' ' + dept.name));
    meta.appendChild(el('span', 'badge ' + (STATUS_CLASS[task.status] || 'badge-muted'), STATUS_LABEL[task.status] || task.status));
    var ot = ownerTagText(task);
    if (ot) meta.appendChild(el('span', 'owner-tag ' + ownerTagClass(ownerGroup(task)), ot));
    if (task.links && task.links.length) {
      var a = makeLink('결과물', task.links[0].url, 'badge badge-muted');
      if (a) meta.appendChild(a);
    }
    body.appendChild(meta);
    if (task.summary) body.appendChild(el('p', 'tl-sum', task.summary));
    item.appendChild(body);
    return item;
  }

  /* ───────── JK 사무실 ───────── */
  function renderJkScopeChips() {
    var box = $('jkScopeChips');
    if (!box) return;
    clear(box);
    var all = allTasks();
    for (var i = 0; i < JK_SCOPES.length; i++) {
      (function (sc) {
        var n = all.filter(function (t) { return inJkScope(t, sc.id); }).length;
        var b = el('button', 'chip');
        b.type = 'button';
        b.setAttribute('data-scope', sc.id);
        b.setAttribute('aria-pressed', S.jkScope === sc.id ? 'true' : 'false');
        b.appendChild(el('span', null, sc.label));
        b.appendChild(el('span', 'n', String(n)));
        b.addEventListener('click', function () {
          S.jkScope = sc.id;
          renderJk();
        });
        box.appendChild(b);
      })(JK_SCOPES[i]);
    }
  }

  function renderJk() {
    renderJkScopeChips();
    var latest = latestDate();
    var all = allTasks();
    var scope = S.jkScope;
    var mine = all.filter(function (t) { return inJkScope(t, scope); });
    var today = mine.filter(function (t) { return t.date === latest; });
    var todayDone = today.filter(function (t) { return t.status === 'done'; }).length;
    var waitAll = mine.filter(function (t) { return t.status === 'wait'; }).length;
    var routines = (S.meta && S.meta.routines) || { active: 0, paused: 0 };
    var scDef = null;
    for (var s = 0; s < JK_SCOPES.length; s++) if (JK_SCOPES[s].id === scope) scDef = JK_SCOPES[s];
    var scopeLabel = scDef ? scDef.label : '전체(JK+공동)';

    var kpis = $('jkKpis');
    clear(kpis);
    var kpiData = [
      { cls: 'k-brand', ic: '🗂️', label: '누적 기록', val: mine.length, unit: '건', sub: scopeLabel },
      { cls: 'k-ok', ic: '✅', label: '오늘 완료', val: todayDone, unit: '건', sub: fmtShortDate(latest) + ' 기준' },
      { cls: 'k-warn', ic: '⏳', label: '확인 대기', val: waitAll, unit: '건', sub: '승인 · 본인 확인 필요' },
      { cls: 'k-info', ic: '🔁', label: '운영 루틴', val: routines.active, unit: '개', sub: '일시정지 ' + routines.paused + '개' }
    ];
    for (var i = 0; i < kpiData.length; i++) {
      var k = kpiData[i];
      var card = el('div', 'kpi ' + k.cls);
      card.appendChild(el('div', 'k-ic', k.ic));
      card.appendChild(el('p', 'k-label', k.label));
      var v = el('p', 'k-val', String(k.val));
      v.appendChild(el('small', null, k.unit));
      card.appendChild(v);
      card.appendChild(el('p', 'k-sub', k.sub));
      kpis.appendChild(card);
    }

    var desks = $('jkDesks');
    clear(desks);
    for (var d = 0; d < S.depts.length; d++) {
      var dk = S.depts[d];
      if (dk.id === 'muse') continue; /* 🪄 뮤즈팀은 별도 팀 — JK 사무실 집계에서 제외 */
      desks.appendChild(buildJkDesk(dk, mine, latest));
    }
    var museNote = $('jkMuseNote');
    if (museNote) museNote.hidden = !S.deptMap.muse;

    var tl = $('jkTimeline');
    clear(tl);
    var ordered = today.slice().sort(function (a, b) {
      var at = a.time || '99:99', bt = b.time || '99:99';
      if (at !== bt) return at.localeCompare(bt);
      return 0;
    });
    var tc = $('jkTimelineCount');
    if (tc) tc.textContent = ordered.length + '건 · ' + fmtShortDate(latest) + ' · ' + scopeLabel;
    if (!ordered.length) {
      var emp = el('div', 'empty');
      emp.appendChild(el('b', null, '이 범위의 오늘 기록이 없습니다'));
      emp.appendChild(el('span', null, '범위 칩을 바꿔 보면 다른 담당의 기록도 볼 수 있어요.'));
      tl.appendChild(emp);
    }
    for (var j = 0; j < ordered.length; j++) tl.appendChild(buildTimelineItem(ordered[j]));
  }

  function buildJkDesk(dept, mine, latest) {
    var rows = mine.filter(function (t) { return t.dept === dept.id; });
    var joint = rows.filter(function (t) { return ownerGroup(t) === 'joint'; }).length;
    var jeOnly = rows.filter(function (t) { return ownerGroup(t) === 'je'; }).length;
    var todayDone = rows.filter(function (t) { return t.date === latest && t.status === 'done'; }).length;
    var wait = rows.filter(function (t) { return t.status === 'wait'; }).length;

    var card = el('article', 'desk dept-' + dept.id);
    card.setAttribute('data-dept', dept.id);
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', dept.name + ' MBS 업무기록 보기');

    var top = el('div', 'desk-top');
    top.appendChild(el('div', 'desk-ava', dept.emoji));
    var id = el('div', 'desk-id');
    id.appendChild(el('h4', null, dept.name));
    id.appendChild(el('p', null, deptAgentLine(dept)));
    top.appendChild(id);
    card.appendChild(top);

    var stat = el('div', 'desk-stat');
    stat.appendChild(el('span', null, 'JK·공동'));
    stat.appendChild(el('b', null, String(rows.length)));
    stat.appendChild(el('span', null, '건'));
    if (joint > 0) stat.appendChild(el('span', 'badge badge-ok', '공동 ' + joint));
    else if (jeOnly > 0) stat.appendChild(el('span', 'badge badge-warn', 'JE 측 ' + jeOnly));
    else stat.appendChild(el('span', 'badge badge-muted', 'JK 전담'));
    card.appendChild(stat);

    card.appendChild(el('p', 'desk-note', '오늘 완료 ' + todayDone + '건 · 확인 대기 ' + wait + '건'));

    var go = el('button', 'desk-go', 'MBS 업무기록 보기 →');
    go.type = 'button';
    go.addEventListener('click', function (ev) {
      ev.stopPropagation();
      goDept(dept.id);
    });
    card.appendChild(go);

    card.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.closest && t.closest('a')) return;
      goDept(dept.id);
    });
    card.addEventListener('keydown', function (ev) {
      if (ev.target !== card) return;
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        goDept(dept.id);
      }
    });
    return card;
  }

  /* ───────── MBS ───────── */
  function renderDeptChips() {
    var box = $('deptChips');
    clear(box);
    var all = allTasks();
    var opts = [{ id: 'all', emoji: '🏢', name: '전체' }].concat(S.depts.map(function (d) {
      return { id: d.id, emoji: d.emoji, name: d.name };
    }));
    for (var i = 0; i < opts.length; i++) {
      (function (o) {
        var n = o.id === 'all' ? all.length : all.filter(function (t) { return t.dept === o.id; }).length;
        var b = el('button', 'chip');
        b.type = 'button';
        b.setAttribute('data-dept', o.id);
        b.setAttribute('aria-pressed', S.dept === o.id ? 'true' : 'false');
        b.appendChild(el('span', null, o.emoji + ' ' + o.name));
        b.appendChild(el('span', 'n', String(n)));
        b.addEventListener('click', function () {
          S.dept = o.id;
          renderMbs();
        });
        box.appendChild(b);
      })(opts[i]);
    }
  }

  function renderStatusChips() {
    var box = $('statusChips');
    clear(box);
    var all = allTasks();
    for (var i = 0; i < STATUS_LIST.length; i++) {
      (function (s) {
        var n = s.id === 'all' ? all.length : all.filter(function (t) { return t.status === s.id; }).length;
        var b = el('button', 'chip');
        b.type = 'button';
        b.setAttribute('data-status', s.id);
        b.setAttribute('aria-pressed', S.status === s.id ? 'true' : 'false');
        b.appendChild(el('span', null, s.label));
        b.appendChild(el('span', 'n', String(n)));
        b.addEventListener('click', function () {
          S.status = s.id;
          renderMbs();
        });
        box.appendChild(b);
      })(STATUS_LIST[i]);
    }
  }

  function renderOwnerChips() {
    var box = $('ownerChips');
    if (!box) return;
    clear(box);
    var all = allTasks();
    for (var i = 0; i < OWNER_FILTERS.length; i++) {
      (function (o) {
        var n = o.id === 'all' ? all.length : all.filter(function (t) { return ownerGroup(t) === o.id; }).length;
        var b = el('button', 'chip');
        b.type = 'button';
        b.setAttribute('data-owner', o.id);
        b.setAttribute('aria-pressed', S.owner === o.id ? 'true' : 'false');
        b.appendChild(el('span', null, o.label));
        b.appendChild(el('span', 'n', String(n)));
        b.addEventListener('click', function () {
          S.owner = o.id;
          renderMbs();
        });
        box.appendChild(b);
      })(OWNER_FILTERS[i]);
    }
  }

  function filteredTasks() {
    var all = allTasks();
    var q = S.q.trim().toLowerCase();
    return all.filter(function (t) {
      if (S.dept !== 'all' && t.dept !== S.dept) return false;
      if (S.status !== 'all' && t.status !== S.status) return false;
      if (S.owner !== 'all' && ownerGroup(t) !== S.owner) return false;
      if (q) {
        var dept = S.deptMap[t.dept];
        var hay = [t.date || '', t.time || '', t.title, t.summary, t.owner, dept ? dept.name : '', STATUS_LABEL[t.status] || ''].join(' ').toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function renderMbs() {
    renderDeptChips();
    renderStatusChips();
    renderOwnerChips();
    var all = allTasks();
    var list = filteredTasks();
    var meta = $('mbsCount');
    var filterOn = S.dept !== 'all' || S.status !== 'all' || S.owner !== 'all' || S.q.trim() !== '';
    meta.textContent = filterOn ? ('전체 ' + all.length + '건 중 ' + list.length + '건 표시') : ('전체 ' + all.length + '건');

    if (S.dept !== 'all' || S.status !== 'all' || S.owner !== 'all' || S.q.trim() !== '') {
      var reset = el('button', 'btn btn-sm btn-ghost', '필터 초기화');
      reset.type = 'button';
      reset.addEventListener('click', function () {
        S.dept = 'all'; S.status = 'all'; S.owner = 'all'; S.q = '';
        var inp = $('mbsSearch'); if (inp) inp.value = '';
        var clr = $('mbsClear'); if (clr) clr.hidden = true;
        renderMbs();
      });
      meta.appendChild(document.createTextNode('  '));
      meta.appendChild(reset);
    }

    var box = $('mbsList');
    clear(box);
    if (!list.length) {
      var emp = el('div', 'card empty');
      emp.appendChild(el('b', null, '조건에 맞는 업무 기록이 없습니다'));
      emp.appendChild(el('span', null, '검색어나 필터를 바꿔 보거나, 새 업무를 추가해 보세요.'));
      box.appendChild(emp);
      return;
    }
    for (var i = 0; i < list.length; i++) box.appendChild(buildTaskCard(list[i]));
  }

  function buildTaskCard(t) {
    var dept = S.deptMap[t.dept] || { emoji: '🏢', name: '사무실' };
    var card = el('article', 'mbs-card');
    card.setAttribute('data-id', t.id);
    card.setAttribute('data-dept', t.dept);
    card.setAttribute('data-status', t.status);

    var date = el('div', 'mbs-date');
    date.appendChild(el('b', null, fmtShortDate(t.date)));
    date.appendChild(el('span', null, t.time || '—'));
    card.appendChild(date);

    var main = el('div', 'mbs-main');
    var top = el('div', 'mbs-top');
    var h = el('h4', null, t.title);
    top.appendChild(h);
    main.appendChild(top);
    if (t.summary) main.appendChild(el('p', 'mbs-sum', t.summary));

    var meta = el('div', 'mbs-meta');
    meta.appendChild(el('span', 'dept-chip dept-' + t.dept, dept.emoji + ' ' + dept.name));
    if (t.owner) {
      var og = ownerGroup(t);
      var ocls = ownerTagClass(og);
      meta.appendChild(el('span', 'owner' + (ocls ? ' ' + ocls : ''), t.owner));
    }
    if (t.local) meta.appendChild(el('span', 'local-tag', '내가 추가'));
    main.appendChild(meta);

    if (t.links && t.links.length) {
      var links = el('div', 'mbs-links');
      for (var i = 0; i < t.links.length; i++) {
        var a = makeLink(t.links[i].label, t.links[i].url, null);
        if (a) links.appendChild(a);
      }
      if (links.firstChild) main.appendChild(links);
    }
    card.appendChild(main);

    var side = el('div', 'mbs-side');
    side.appendChild(el('span', 'badge ' + (STATUS_CLASS[t.status] || 'badge-muted'), STATUS_LABEL[t.status] || t.status));
    if (t.local) {
      var del = el('button', 'del-btn', '삭제');
      del.type = 'button';
      del.setAttribute('aria-label', t.title + ' 삭제');
      del.addEventListener('click', function () {
        S.userTasks = S.userTasks.filter(function (x) { return x.id !== t.id; });
        saveUser();
        renderMbs();
        renderHome();
        toast('추가한 업무를 삭제했습니다');
      });
      side.appendChild(del);
    }
    card.appendChild(side);
    return card;
  }

  /* ───────── MTS ───────── */
  function renderMtsFilters() {
    var abox = $('mtsAreaChips');
    if (abox) {
      clear(abox);
      var areas = [{ id: 'all', label: '전체' }].concat(AREAS.map(function (a) { return { id: a, label: a }; }));
      var all = allDecisions();
      for (var i = 0; i < areas.length; i++) {
        (function (a) {
          var n = a.id === 'all' ? all.length : all.filter(function (d) { return d.area === a.id; }).length;
          var b = el('button', 'chip');
          b.type = 'button';
          b.setAttribute('data-area', a.id);
          b.setAttribute('aria-pressed', S.mtsArea === a.id ? 'true' : 'false');
          b.appendChild(el('span', null, a.label));
          b.appendChild(el('span', 'n', String(n)));
          b.addEventListener('click', function () {
            S.mtsArea = a.id;
            renderMts();
          });
          abox.appendChild(b);
        })(areas[i]);
      }
    }
    var obox = $('mtsOwnerChips');
    if (obox) {
      clear(obox);
      var allD = allDecisions();
      for (var k = 0; k < MTS_OWNERS.length; k++) {
        (function (o) {
          var n = allD.filter(function (d) { return matchesOwnerFilter(d, o.id); }).length;
          var b = el('button', 'chip');
          b.type = 'button';
          b.setAttribute('data-mowner', o.id);
          b.setAttribute('aria-pressed', S.mtsOwner === o.id ? 'true' : 'false');
          b.appendChild(el('span', null, o.label));
          b.appendChild(el('span', 'n', String(n)));
          b.addEventListener('click', function () {
            S.mtsOwner = o.id;
            renderMts();
          });
          obox.appendChild(b);
        })(MTS_OWNERS[k]);
      }
    }
  }

  function filteredDecisions() {
    return allDecisions().filter(function (d) {
      if (S.mtsArea !== 'all' && d.area !== S.mtsArea) return false;
      return matchesOwnerFilter(d, S.mtsOwner);
    });
  }

  function renderMts() {
    renderMtsFilters();
    var goals = $('goals');
    clear(goals);
    for (var i = 0; i < S.goals.length; i++) {
      var g = S.goals[i];
      var card = el('article', 'goal tone-' + (g.tone || 'content'));
      card.appendChild(el('div', 'g-emoji', g.emoji || '🎯'));
      card.appendChild(el('h4', null, g.title || ''));
      card.appendChild(el('p', null, g.detail || ''));
      if (g.metric) card.appendChild(el('div', 'g-metric', g.metric));
      goals.appendChild(card);
    }

    var box = $('decisionList');
    clear(box);
    var all = allDecisions();
    var list = filteredDecisions();
    var cnt = $('mtsCount');
    if (cnt) {
      var on = S.mtsArea !== 'all' || S.mtsOwner !== 'all';
      cnt.textContent = on ? ('전체 ' + all.length + '건 중 ' + list.length + '건 표시') : ('결정 ' + all.length + '건 · 목표 ' + S.goals.length + '건');
    }
    if (!list.length) {
      var emp = el('div', 'card empty');
      emp.appendChild(el('b', null, '조건에 맞는 목표·결정이 없습니다'));
      emp.appendChild(el('span', null, '영역·담당 필터를 바꿔 보세요.'));
      box.appendChild(emp);
      return;
    }
    for (var k = 0; k < list.length; k++) box.appendChild(buildDecision(list[k]));
  }

  function buildDecision(d) {
    var card = el('article', 'decision');
    card.setAttribute('data-id', d.id);
    var top = el('div', 'decision-top');
    top.appendChild(el('time', null, (d.date || '').replace(/-/g, '.')));
    top.appendChild(el('span', 'area-chip', d.area || '운영규칙'));
    var ot = ownerTagText(d);
    if (ot) top.appendChild(el('span', 'owner-tag ' + ownerTagClass(ownerGroup(d)), ot));
    if (d.local) top.appendChild(el('span', 'local-tag', '내가 추가'));
    card.appendChild(top);
    card.appendChild(el('h4', null, d.title));

    var grid = el('div', 'd-grid');
    var blocks = [
      { cls: 'd-block', label: '무엇을 결정', text: d.decision },
      { cls: 'd-block', label: '왜 이렇게 정했나', text: d.reason },
      { cls: 'd-block next', label: '다음 액션', text: d.next }
    ];
    for (var i = 0; i < blocks.length; i++) {
      var b = el('div', blocks[i].cls);
      b.appendChild(el('b', null, blocks[i].label));
      b.appendChild(el('p', null, blocks[i].text || '—'));
      grid.appendChild(b);
    }
    card.appendChild(grid);

    if (d.local) {
      var del = el('button', 'del-btn', '삭제');
      del.type = 'button';
      del.addEventListener('click', function () {
        S.userDecisions = S.userDecisions.filter(function (x) { return x.id !== d.id; });
        saveUser();
        renderMts();
        toast('추가한 결정을 삭제했습니다');
      });
      card.appendChild(del);
    }
    return card;
  }

  /* ───────── 매뉴얼 ───────── */
  function renderManuals() {
    var box = $('manuals');
    clear(box);
    for (var i = 0; i < S.manuals.length; i++) {
      (function (m, idx) {
        var card = el('button', 'manual');
        card.type = 'button';
        card.setAttribute('data-manual', m.id);
        var top = el('div', 'manual-top');
        top.appendChild(el('div', 'manual-ava', m.emoji || '📘'));
        top.appendChild(el('span', 'manual-tag', m.tag || '매뉴얼'));
        card.appendChild(top);
        card.appendChild(el('h4', null, m.title));
        card.appendChild(el('p', null, m.goal || ''));
        card.appendChild(el('div', 'manual-go', '매뉴얼 카드 열기 →'));
        card.addEventListener('click', function () { openManual(idx); });
        box.appendChild(card);
      })(S.manuals[i], i);
    }
  }

  function openManual(idx) {
    if (!S.manuals.length) return;
    var n = S.manuals.length;
    S.manualIdx = ((idx % n) + n) % n;
    var m = S.manuals[S.manualIdx];
    $('mm-emoji').textContent = m.emoji || '📘';
    $('mm-title').textContent = m.title || '매뉴얼';
    $('mm-tag').textContent = (m.tag || '매뉴얼') + (m.updated ? ' · ' + (m.updated || '').replace(/-/g, '.') + ' 업데이트' : '');

    var goal = $('mm-goal');
    clear(goal);
    goal.appendChild(el('p', null, m.goal || '—'));

    var steps = $('mm-steps');
    clear(steps);
    (Array.isArray(m.steps) ? m.steps : []).forEach(function (s) { steps.appendChild(el('li', null, s)); });

    var donts = $('mm-donts');
    clear(donts);
    (Array.isArray(m.donts) ? m.donts : []).forEach(function (s) { donts.appendChild(el('li', null, s)); });

    $('mm-pos').textContent = (S.manualIdx + 1) + ' / ' + n + ' 카드';
    var modal = $('manualModal');
    if (modal.hidden) openModal(modal);
    else $('mm-close').focus();
  }

  /* ───────── 모달 ───────── */
  function openModal(m) {
    S.lastFocus = document.activeElement;
    m.hidden = false;
    var btn = m.querySelector('.modal-close');
    if (btn) btn.focus();
  }

  function closeModal(m) {
    m.hidden = true;
    if (S.lastFocus && typeof S.lastFocus.focus === 'function') {
      try { S.lastFocus.focus(); } catch (e) {}
    }
    S.lastFocus = null;
  }

  function closeAnyModal() {
    var mods = document.querySelectorAll('.modal');
    var closed = false;
    for (var i = 0; i < mods.length; i++) {
      if (!mods[i].hidden) { closeModal(mods[i]); closed = true; }
    }
    return closed;
  }

  /* ───────── 폼: 새 업무 / 새 결정 ───────── */
  function openTaskForm() {
    var f = $('taskForm');
    f.hidden = false;
    $('tf-date').value = latestDate();
    $('tf-err').hidden = true;
    $('tf-title').focus();
  }

  function closeTaskForm() {
    var f = $('taskForm');
    f.hidden = true;
    f.reset();
    $('tf-err').hidden = true;
  }

  function submitTask(ev) {
    ev.preventDefault();
    var title = $('tf-title').value.trim();
    var err = $('tf-err');
    if (!title) {
      err.textContent = '업무명을 입력해 주세요.';
      err.hidden = false;
      $('tf-title').focus();
      return;
    }
    var dateVal = $('tf-date').value;
    var urlVal = $('tf-url').value.trim();
    var links = [];
    if (urlVal) {
      var href = safeUrl(urlVal);
      if (!href) {
        err.textContent = '결과물 링크는 https:// 주소만 넣을 수 있어요.';
        err.hidden = false;
        $('tf-url').focus();
        return;
      }
      links.push({ label: '결과물', url: href });
    }
    var deptId = $('tf-dept').value;
    var dept = S.deptMap[deptId] || { agent: '직접 추가' };
    var item = {
      id: 'mbs-local-' + Date.now(),
      date: parseDate(dateVal) ? dateVal : latestDate(),
      time: '',
      title: title.slice(0, 200),
      dept: S.deptMap[deptId] ? deptId : 'content',
      owner: $('tf-owner').value.trim().slice(0, 60) || dept.agent,
      status: STATUS_LABEL[$('tf-status').value] ? $('tf-status').value : 'done',
      summary: $('tf-summary').value.trim().slice(0, 600),
      links: links,
      local: true
    };
    S.userTasks.unshift(item);
    saveUser();
    err.hidden = true;
    closeTaskForm();
    renderMbs();
    renderHome();
    toast('새 업무를 저장했습니다 — 이 기기에 유지됩니다');
  }

  function openDecisionForm() {
    var f = $('decisionForm');
    f.hidden = false;
    $('df-date').value = latestDate();
    $('df-err').hidden = true;
    $('df-title').focus();
  }

  function closeDecisionForm() {
    var f = $('decisionForm');
    f.hidden = true;
    f.reset();
    $('df-err').hidden = true;
  }

  function submitDecision(ev) {
    ev.preventDefault();
    var title = $('df-title').value.trim();
    var err = $('df-err');
    if (!title) {
      err.textContent = '결정 제목을 입력해 주세요.';
      err.hidden = false;
      $('df-title').focus();
      return;
    }
    var item = {
      id: 'mts-local-' + Date.now(),
      date: parseDate($('df-date').value) ? $('df-date').value : latestDate(),
      area: AREAS.indexOf($('df-area').value) >= 0 ? $('df-area').value : '운영규칙',
      title: title.slice(0, 200),
      decision: $('df-decision').value.trim().slice(0, 800),
      reason: $('df-reason').value.trim().slice(0, 800),
      next: $('df-next').value.trim().slice(0, 400),
      owner: '',
      local: true
    };
    S.userDecisions.unshift(item);
    saveUser();
    err.hidden = true;
    closeDecisionForm();
    renderMts();
    toast('새 결정을 기록했습니다 — 이 기기에 유지됩니다');
  }

  /* ───────── JSON 내보내기 ───────── */
  function exportJson() {
    var payload = {
      app: 'AI 사무실',
      exportedAt: new Date().toISOString(),
      latestDate: latestDate(),
      tasks: allTasks(),
      decisions: allDecisions(),
      manuals: S.manuals
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'ai-office-mbs-mts-' + latestDate() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    toast('JSON 파일을 내보냈습니다 (' + payload.tasks.length + '건 업무 · ' + payload.decisions.length + '건 결정)');
  }

  /* ───────── 테마 ───────── */
  function applyTheme(t) {
    var theme = t === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    var btn = $('themeBtn');
    if (btn) {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#070c18' : '#eef1f8');
  }

  function initTheme() {
    var saved = 'light';
    try {
      var t = localStorage.getItem(LS_THEME);
      if (t === 'dark' || t === 'light') saved = t;
    } catch (e) {}
    applyTheme(saved);
    var btn = $('themeBtn');
    if (btn) {
      btn.addEventListener('click', function () {
        var now = document.documentElement.getAttribute('data-theme');
        var next = now === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try { localStorage.setItem(LS_THEME, next); } catch (e) {}
      });
    }
  }

  /* ───────── 데이터 로드 ───────── */
  function setup(d) {
    S.base = d;
    S.meta = (d && d.meta) || {};
    S.goals = Array.isArray(d.goals) ? d.goals : [];
    S.depts = Array.isArray(d.departments) ? d.departments : [];
    S.deptMap = {};
    for (var i = 0; i < S.depts.length; i++) S.deptMap[S.depts[i].id] = S.depts[i];

    S.tasks = (Array.isArray(d.tasks) ? d.tasks : []).filter(function (t) {
      return t && t.id && t.title && t.dept;
    }).map(function (t) {
      return {
        id: String(t.id),
        date: parseDate(t.date) ? t.date : null,
        time: typeof t.time === 'string' ? t.time : '',
        title: String(t.title),
        dept: String(t.dept),
        owner: typeof t.owner === 'string' ? t.owner : '',
        status: STATUS_LABEL[t.status] ? t.status : 'done',
        summary: typeof t.summary === 'string' ? t.summary : '',
        links: cleanLinks(t.links),
        local: false
      };
    });
    S.decisions = (Array.isArray(d.decisions) ? d.decisions : []).filter(function (x) {
      return x && x.id && x.title;
    }).map(function (x) {
      return {
        id: String(x.id),
        date: parseDate(x.date) ? x.date : null,
        area: typeof x.area === 'string' ? x.area : '운영규칙',
        title: String(x.title),
        decision: typeof x.decision === 'string' ? x.decision : '',
        reason: typeof x.reason === 'string' ? x.reason : '',
        next: typeof x.next === 'string' ? x.next : '',
        owner: typeof x.owner === 'string' ? x.owner : '',
        local: false
      };
    });
    S.manuals = (Array.isArray(d.manuals) ? d.manuals : []).map(function (m) {
      return {
        id: String(m.id || ('manual-' + Math.random().toString(36).slice(2))),
        emoji: typeof m.emoji === 'string' ? m.emoji : '📘',
        title: String(m.title || '매뉴얼'),
        tag: typeof m.tag === 'string' ? m.tag : '매뉴얼',
        updated: typeof m.updated === 'string' ? m.updated : '',
        goal: typeof m.goal === 'string' ? m.goal : '',
        steps: Array.isArray(m.steps) ? m.steps.map(String) : [],
        donts: Array.isArray(m.donts) ? m.donts.map(String) : []
      };
    });

    /* 부서 선택·담당 선택 옵션 채우기 */
    var sel = $('tf-dept');
    clear(sel);
    for (var k = 0; k < S.depts.length; k++) {
      var o = document.createElement('option');
      o.value = S.depts[k].id;
      o.textContent = S.depts[k].emoji + ' ' + S.depts[k].name;
      sel.appendChild(o);
    }
    $('taskForm').hidden = true;
    $('decisionForm').hidden = true;
    $('loadError').hidden = true;

    loadUser();
    renderBrand();
    renderHome();
    switchTab('home');
  }

  function loadError() {
    var box = $('loadError');
    if (box) box.hidden = false;
  }

  function fetchData() {
    return fetch('data/office.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) { setup(d); })
      .catch(function () { loadError(); });
  }

  /* ───────── 정적 이벤트 연결 ───────── */
  function bindStatic() {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-tab')); });
        btn.addEventListener('keydown', function (ev) {
          if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
          ev.preventDefault();
          var list = [];
          for (var n = 0; n < tabs.length; n++) list.push(tabs[n]);
          var idx = list.indexOf(btn);
          var next = ev.key === 'ArrowRight' ? (idx + 1) % list.length : (idx - 1 + list.length) % list.length;
          list[next].focus();
          switchTab(list[next].getAttribute('data-tab'));
        });
      })(tabs[i]);
    }

    $('notionBtn').addEventListener('click', function () { openModal($('notionModal')); });
    $('notionClose').addEventListener('click', function () { closeModal($('notionModal')); });
    $('notionOk').addEventListener('click', function () { closeModal($('notionModal')); });

    $('mm-close').addEventListener('click', function () { closeModal($('manualModal')); });
    $('mm-prev').addEventListener('click', function () { openManual(S.manualIdx - 1); });
    $('mm-next').addEventListener('click', function () { openManual(S.manualIdx + 1); });

    var closers = document.querySelectorAll('[data-close]');
    for (var c = 0; c < closers.length; c++) {
      (function (node) {
        node.addEventListener('click', function () {
          var modal = node.closest('.modal');
          if (modal) closeModal(modal);
        });
      })(closers[c]);
    }

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeAnyModal();
    });

    var search = $('mbsSearch');
    var clearBtn = $('mbsClear');
    search.addEventListener('input', function () {
      S.q = search.value;
      clearBtn.hidden = !search.value;
      renderMbs();
    });
    clearBtn.addEventListener('click', function () {
      search.value = '';
      S.q = '';
      clearBtn.hidden = true;
      renderMbs();
      search.focus();
    });

    $('btnAddTask').addEventListener('click', function () {
      if ($('taskForm').hidden) openTaskForm(); else closeTaskForm();
    });
    $('tf-cancel').addEventListener('click', closeTaskForm);
    $('taskForm').addEventListener('submit', submitTask);
    $('btnExport').addEventListener('click', exportJson);

    $('btnAddDecision').addEventListener('click', function () {
      if ($('decisionForm').hidden) openDecisionForm(); else closeDecisionForm();
    });
    $('df-cancel').addEventListener('click', closeDecisionForm);
    $('decisionForm').addEventListener('submit', submitDecision);

    $('retryBtn').addEventListener('click', function () {
      $('loadError').hidden = true;
      fetchData();
    });

    initTheme();
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadUser();
    bindStatic();
    fetchData();
  });
})();
