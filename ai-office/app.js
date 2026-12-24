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
    toastTimer: 0,
    aiAnswerText: '',
    aiQuestion: '',
    aiAnswerKind: '',
    aiAnswerProvider: '',
    aiAsking: false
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
    var heroEm = document.querySelector('.hero h2 em');
    if (heroEm && S.depts.length) heroEm.textContent = S.depts.length + '개 부서';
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
      var dcard = buildDesk(S.depts[d], latest, all);
      /* ✅ 최종점검팀은 전사 최종 게이트 — 3×2 그리드 아래 전체 폭 와이드 배너 */
      if (S.depts[d].id === 'qa') dcard.classList.add('desk-featured');
      desks.appendChild(dcard);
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

    if (dept.description) {
      var roleP = el('p', 'desk-role');
      if (dept.role) roleP.appendChild(el('span', 'desk-kicker', dept.role + ' · '));
      roleP.appendChild(document.createTextNode(dept.description));
      card.appendChild(roleP);
    } else {
      card.appendChild(el('p', 'desk-role', dept.role || ''));
    }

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

  /* ───────── 🔑 AI 연결(BYOK) · AI 비서 ───────── */
  var AI_SESSION_KEY = 'aioffice.ai.session.v1';
  var AI_LOCAL_KEY = 'aioffice.ai.v1';
  var AI_PROVIDER_ORDER = ['gemini', 'groq', 'openai', 'anthropic'];
  var AI_TOKEN_PATTERNS = [
    /gsk_[A-Za-z0-9_-]{16,}/g,
    /AIza[0-9A-Za-z_-]{20,}/g,
    /sk-ant-[A-Za-z0-9_-]{16,}/g,
    /sk-[A-Za-z0-9_-]{16,}/g,
    /Bearer\s+[A-Za-z0-9._-]{16,}/g
  ];
  var AI_PROVIDERS = {
    gemini: {
      id: 'gemini', name: 'Google Gemini', short: 'Gemini', tag: '무료 추천', free: true,
      base: 'https://generativelanguage.googleapis.com/v1beta',
      docsUrl: 'https://aistudio.google.com/apikey', docsLabel: 'aistudio.google.com/apikey — 무료 키 발급',
      desc: 'Google AI Studio에서 무료 티어로 시작할 수 있어요. 무료 한도 안에서는 0원, 넘으면 API 과금 — 웹 구독과 API 과금은 별도입니다.',
      hint: 'AIza로 시작하는 키', placeholder: 'AIza… 로 시작하는 키 붙여넣기',
      fallbackModels: ['gemini-2.5-flash', 'gemini-2.0-flash']
    },
    groq: {
      id: 'groq', name: 'Groq', short: 'Groq', tag: '무료 추천', free: true,
      base: 'https://api.groq.com/openai/v1',
      docsUrl: 'https://console.groq.com/keys', docsLabel: 'console.groq.com/keys — 무료 키 발급',
      desc: 'Groq Cloud 무료 티어가 넉넉하고 응답이 빨라요. 무료 한도를 넘으면 429가 날 수 있고, 웹 구독과 API 과금은 별도입니다.',
      hint: 'gsk_로 시작하는 키', placeholder: 'gsk_… 로 시작하는 키 붙여넣기',
      fallbackModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant']
    },
    openai: {
      id: 'openai', name: 'OpenAI (ChatGPT API)', short: 'OpenAI', tag: 'ChatGPT API', free: false,
      base: 'https://api.openai.com/v1',
      docsUrl: 'https://platform.openai.com/api-keys', docsLabel: 'platform.openai.com/api-keys — 키 발급',
      desc: 'ChatGPT Plus 구독과 API는 별도 과금입니다. API 키는 종량제라 사용한 토큰만큼 결제됩니다.',
      hint: 'sk-로 시작하는 키', placeholder: 'sk-… 로 시작하는 키 붙여넣기',
      fallbackModels: ['gpt-4o-mini', 'gpt-4.1-mini']
    },
    anthropic: {
      id: 'anthropic', name: 'Claude (Anthropic API)', short: 'Claude', tag: 'Anthropic API', free: false,
      base: 'https://api.anthropic.com/v1',
      docsUrl: 'https://console.anthropic.com/settings/keys', docsLabel: 'console.anthropic.com — 키 발급',
      desc: 'Claude Pro 구독과 API는 별도 과금입니다. 브라우저 직접 호출용 헤더(anthropic-dangerous-direct-browser-access)를 함께 보냅니다.',
      hint: 'sk-ant-로 시작하는 키', placeholder: 'sk-ant-… 로 시작하는 키 붙여넣기',
      fallbackModels: ['claude-sonnet-4-5', 'claude-3-5-haiku-latest']
    }
  };
  var aiStore = { active: 'gemini', keys: {}, models: {}, remember: false, loaded: false };

  function aiSafeParse(raw) {
    if (!raw) return null;
    try { var o = JSON.parse(raw); return (o && typeof o === 'object') ? o : null; } catch (e) { return null; }
  }
  function aiReadSession() { try { return aiSafeParse(sessionStorage.getItem(AI_SESSION_KEY)); } catch (e) { return null; } }
  function aiReadLocal() { try { return aiSafeParse(localStorage.getItem(AI_LOCAL_KEY)); } catch (e) { return null; } }

  function aiHydrate() {
    aiStore = { active: 'gemini', keys: {}, models: {}, remember: false, loaded: true };
    var loc = aiReadLocal();
    if (loc) {
      aiStore.remember = true;
      if (loc.active && AI_PROVIDERS[loc.active]) aiStore.active = loc.active;
      if (loc.keys && typeof loc.keys === 'object') {
        AI_PROVIDER_ORDER.forEach(function (p) { if (typeof loc.keys[p] === 'string' && loc.keys[p]) aiStore.keys[p] = loc.keys[p]; });
      }
      if (loc.models && typeof loc.models === 'object') {
        AI_PROVIDER_ORDER.forEach(function (p) { if (typeof loc.models[p] === 'string' && loc.models[p]) aiStore.models[p] = loc.models[p]; });
      }
    }
    var ses = aiReadSession();
    if (ses) {
      if (ses.active && AI_PROVIDERS[ses.active]) aiStore.active = ses.active;
      if (ses.keys && typeof ses.keys === 'object') {
        AI_PROVIDER_ORDER.forEach(function (p) { if (typeof ses.keys[p] === 'string' && ses.keys[p]) aiStore.keys[p] = ses.keys[p]; });
      }
      if (ses.models && typeof ses.models === 'object') {
        AI_PROVIDER_ORDER.forEach(function (p) { if (typeof ses.models[p] === 'string' && ses.models[p]) aiStore.models[p] = ses.models[p]; });
      }
    }
    return aiStore;
  }
  function aiEnsure() { if (!aiStore.loaded) aiHydrate(); return aiStore; }

  function aiWriteStores() {
    var payload = { active: aiStore.active, keys: {}, models: {}, savedAt: new Date().toISOString(), v: 1 };
    AI_PROVIDER_ORDER.forEach(function (p) {
      if (aiStore.keys[p]) payload.keys[p] = aiStore.keys[p];
      if (aiStore.models[p]) payload.models[p] = aiStore.models[p];
    });
    try { sessionStorage.setItem(AI_SESSION_KEY, JSON.stringify(payload)); } catch (e) {}
    try {
      if (aiStore.remember) localStorage.setItem(AI_LOCAL_KEY, JSON.stringify(payload));
      else localStorage.removeItem(AI_LOCAL_KEY);
    } catch (e) {}
  }

  function aiGetKey(provider) { aiEnsure(); return aiStore.keys[provider || aiStore.active] || ''; }
  function aiHasAnyKey() {
    aiEnsure();
    for (var i = 0; i < AI_PROVIDER_ORDER.length; i++) if (aiStore.keys[AI_PROVIDER_ORDER[i]]) return true;
    return false;
  }
  function aiSetActive(provider) {
    aiEnsure();
    if (!AI_PROVIDERS[provider]) return;
    aiStore.active = provider;
    aiWriteStores();
  }
  function aiMaskKey(k) {
    k = String(k || '');
    if (!k) return '';
    if (k.length < 12) return '••••';
    return k.slice(0, 4) + '…' + k.slice(-4);
  }
  function aiRedact(text, key) {
    var s = String(text == null ? '' : text);
    if (key) s = s.split(String(key)).join('[key]');
    s = s.replace(/([?&]key=)[^&\s"']+/gi, '$1[key]');
    s = s.replace(/(x-goog-api-key["':\s=]+)[^\s"',}]+/gi, '$1[key]');
    s = s.replace(/(authorization["':\s=]+bearer\s+)[^\s"',}]+/gi, '$1[key]');
    AI_TOKEN_PATTERNS.forEach(function (re) { s = s.replace(re, '[key]'); });
    return s;
  }

  function aiHeaders(provider, key) {
    if (provider === 'gemini') return { 'x-goog-api-key': key, 'Content-Type': 'application/json' };
    if (provider === 'anthropic') {
      return {
        'x-api-key': key, 'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true', 'Content-Type': 'application/json'
      };
    }
    return { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' };
  }

  function aiFetch(url, opts, timeoutMs) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = null;
    if (ctrl) {
      opts.signal = ctrl.signal;
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 45000);
    }
    return fetch(url, opts).then(function (res) {
      if (timer) clearTimeout(timer);
      return res;
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }

  function aiErrInfo(status, body, key) {
    var raw = String(body || '').slice(0, 500);
    var msg = aiRedact(raw, key);
    if (status === 400 && /API key not valid|API_KEY_INVALID|invalid api key|api key expired|incorrect api key/i.test(raw)) {
      return { code: 'AUTH', status: status, message: msg };
    }
    if (status === 401 || status === 403) return { code: 'AUTH', status: status, message: msg };
    if (status === 429) return { code: 'RATE_LIMIT', status: status, message: msg };
    if (status === 404) return { code: 'MODEL', status: status, message: msg };
    if (status === 400) return { code: 'BAD_REQUEST', status: status, message: msg };
    if (status >= 500) return { code: 'SERVER', status: status, message: msg };
    return { code: 'HTTP', status: status, message: msg };
  }

  function aiFriendlyError(err, status) {
    var code = err && err.code;
    var msg = (err && err.message) ? String(err.message).slice(0, 200) : '';
    if (code === 'AUTH') return '키가 올바르지 않거나 권한이 없습니다 — 키를 다시 확인해 주세요.';
    if (code === 'RATE_LIMIT') return '무료 한도 초과이거나 요청이 잠시 몰렸습니다 — 잠시 후 다시 시도해 주세요.';
    if (code === 'MODEL') return '모델을 찾지 못했습니다 — 연결 테스트를 다시 실행해 사용 모델을 갱신해 주세요.';
    if (code === 'BAD_REQUEST') return '요청이 거부되었습니다' + (msg ? ' — ' + msg : '');
    if (code === 'SERVER') return '제공사 서버 오류입니다 — 잠시 후 다시 시도해 주세요.';
    if (code === 'TIMEOUT') return '응답이 없어 요청을 취소했습니다 — 네트워크를 확인하고 다시 시도해 주세요.';
    if (code === 'CORS') return '브라우저에서 직접 호출이 막혔습니다(네트워크·CORS). 네트워크를 확인하거나 다른 제공사 키로 시도해 주세요.';
    if (code === 'PARSE') return '응답을 해석하지 못했습니다 — 다시 시도해 주세요.';
    return '연결하지 못했습니다' + (msg ? ' — ' + msg : '');
  }

  function aiListModels(provider, key) {
    var p = AI_PROVIDERS[provider];
    if (!p) return Promise.resolve({ ok: false, status: 0, models: [], error: { code: 'PROVIDER', message: '알 수 없는 제공사' } });
    return aiFetch(p.base + '/models', { method: 'GET', headers: aiHeaders(provider, key), cache: 'no-store' }, 15000).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          return { ok: false, status: res.status, models: [], error: aiErrInfo(res.status, t, key) };
        });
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
        } else if (provider === 'openai') {
          (data.data || []).forEach(function (m) {
            var id = String(m.id || '');
            if (!id) return;
            if (/embed|tts|whisper|audio|image|dall|moderation|realtime|transcribe|search|davinci|babbage/i.test(id)) return;
            if (!/^(gpt-|o[1-9]|chatgpt)/i.test(id)) return;
            list.push(id);
          });
        } else if (provider === 'anthropic') {
          (data.data || []).forEach(function (m) {
            var id = String(m.id || '');
            if (id) list.push(id);
          });
        }
        return { ok: true, status: res.status, models: list.slice(0, 80) };
      }).catch(function () {
        return { ok: false, status: res.status, models: [], error: { code: 'PARSE', message: '모델 목록 응답을 해석하지 못했습니다' } };
      });
    }).catch(function (e) {
      var aborted = e && (e.name === 'AbortError' || /aborted/i.test(String(e.message || '')));
      return {
        ok: false, status: 0, models: [],
        error: { code: aborted ? 'TIMEOUT' : 'CORS', message: aiRedact(String(e && e.message || e), key) }
      };
    });
  }

  function aiPickModel(provider, models) {
    var list = (models && models.length) ? models : (AI_PROVIDERS[provider] ? AI_PROVIDERS[provider].fallbackModels : []);
    if (!list.length) return '';
    var i;
    if (provider === 'gemini') {
      for (i = 0; i < list.length; i++) if (/2\.5-flash(?!.*lite)/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/flash/i.test(list[i])) return list[i];
    } else if (provider === 'groq') {
      for (i = 0; i < list.length; i++) if (/70b/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/8b/i.test(list[i])) return list[i];
    } else if (provider === 'openai') {
      for (i = 0; i < list.length; i++) if (/^gpt-4o-mini/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/^gpt-4\.1-mini/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/^gpt-4o/i.test(list[i])) return list[i];
    } else if (provider === 'anthropic') {
      for (i = 0; i < list.length; i++) if (/sonnet-4-5|sonnet-4\.5/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/sonnet/i.test(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (/haiku/i.test(list[i])) return list[i];
    }
    return list[0];
  }

  /* ── 사무실 현황 컨텍스트 (공개 요약만) ── */
  function aiBuildContext() {
    var latest = latestDate();
    var all = allTasks();
    var today = all.filter(function (t) { return t.date === latest; });
    var todayDone = today.filter(function (t) { return t.status === 'done'; });
    var waits = all.filter(function (t) { return t.status === 'wait'; });
    var doing = all.filter(function (t) { return t.status === 'doing'; });
    var routines = (S.meta && S.meta.routines) || { active: 0, paused: 0 };
    var L = [];
    L.push('[기준일] ' + fmtLongDate(latest) + ' (' + latest + ')');
    L.push('[회사] ' + ((S.meta && S.meta.tagline) || 'JK의 1인 AI 회사') + ' · 부서 ' + S.depts.length + '개 · 운영 루틴 ' + routines.active + '개 (일시정지 ' + routines.paused + '개)');
    if (S.goals.length) {
      L.push('[핵심 목표]');
      S.goals.forEach(function (g) {
        L.push('- ' + (g.title || '') + ' — ' + (g.detail || '') + (g.metric ? ' (지표: ' + g.metric + ')' : ''));
      });
    }
    L.push('[부서별 현황]');
    S.depts.forEach(function (d) {
      var mine = all.filter(function (t) { return t.dept === d.id; });
      var td = mine.filter(function (t) { return t.date === latest && t.status === 'done'; }).length;
      var w = mine.filter(function (t) { return t.status === 'wait'; }).length;
      var dg = mine.filter(function (t) { return t.status === 'doing'; }).length;
      L.push('- ' + d.emoji + ' ' + d.name + ' (' + d.agent + '): 오늘 완료 ' + td + '건 · 확인 대기 ' + w + '건 · 진행중 ' + dg + '건 · 누적 ' + mine.length + '건 | ' + (d.role || ''));
    });
    L.push('[오늘 완료] ' + todayDone.length + '건');
    todayDone.slice(0, 30).forEach(function (t) {
      var d = S.deptMap[t.dept] || {};
      L.push('- [' + (d.name || t.dept) + '] ' + t.title + (t.summary ? ' — ' + String(t.summary).slice(0, 90) : ''));
    });
    L.push('[확인 대기] ' + waits.length + '건');
    waits.forEach(function (t) {
      var d = S.deptMap[t.dept] || {};
      L.push('- [' + (t.date || '') + '][' + (d.name || t.dept) + ']' + (t.owner ? '[' + t.owner + ']' : '') + ' ' + t.title + (t.summary ? ' — ' + String(t.summary).slice(0, 90) : ''));
    });
    if (doing.length) {
      L.push('[진행 중] ' + doing.length + '건');
      doing.slice(0, 15).forEach(function (t) {
        var d = S.deptMap[t.dept] || {};
        L.push('- [' + (t.date || '') + '][' + (d.name || t.dept) + ']' + (t.owner ? '[' + t.owner + ']' : '') + ' ' + t.title);
      });
    }
    L.push('[최근 결정]');
    allDecisions().slice(0, 8).forEach(function (x) {
      L.push('- [' + (x.date || '') + '][' + (x.area || '') + '] ' + x.title + ' → 다음: ' + (x.next || '—'));
    });
    var out = L.join('\n');
    if (out.length > 6000) out = out.slice(0, 6000) + '\n…(이하 생략)';
    return out;
  }

  function aiSystemPrompt() {
    return [
      '너는 JK 님의 1인 AI 회사 「AI 사무실」의 비서다.',
      '아래 [AI 사무실 현황]에 있는 내용만 근거로 한국어로 간결하게 답한다. 없는 사실은 지어내지 말고 "기록에 없다"고 말한다.',
      '답변 형식:',
      '① 핵심 결론 (3줄 이내)',
      '② 실행 순서·작업 목록 (각 줄은 "- "로 시작)',
      '③ 마지막에 "## 노션 MBS 티켓 초안" 섹션을 아래 6줄 형식으로 붙인다.',
      '제목: ...',
      '부서: ... (콘텐츠팀·영상팀·수익화·상품팀·앱개발팀·보안·일정팀·뮤즈팀·최종점검팀 중 하나)',
      '담당: ...',
      '상태: 확인대기',
      '요약: ...',
      '다음 액션: ...',
      '외부 메일 발송·결제·최종 게시는 JK 님 승인이 필요하다고 적는다.'
    ].join('\n');
  }
  function aiUserPrompt(question) {
    return '[질문]\n' + question + '\n\n[AI 사무실 현황]\n' + aiBuildContext();
  }

  function aiChat(provider, key, question, modelOverride) {
    var p = AI_PROVIDERS[provider];
    if (!p) return Promise.resolve({ ok: false, status: 0, error: { code: 'PROVIDER', message: '알 수 없는 제공사' } });
    var model = modelOverride || aiStore.models[provider] || aiPickModel(provider, null);
    var sys = aiSystemPrompt();
    var usr = aiUserPrompt(question);
    var url, body;
    if (provider === 'gemini') {
      url = p.base + '/models/' + encodeURIComponent(model) + ':generateContent';
      body = {
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: usr }] }],
        generationConfig: { temperature: 0.35, maxOutputTokens: 1400 }
      };
    } else if (provider === 'anthropic') {
      url = p.base + '/messages';
      body = { model: model, max_tokens: 1400, temperature: 0.35, system: sys, messages: [{ role: 'user', content: usr }] };
    } else {
      url = p.base + '/chat/completions';
      body = {
        model: model,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }],
        temperature: 0.35, max_tokens: 1400
      };
    }
    return aiFetch(url, { method: 'POST', headers: aiHeaders(provider, key), body: JSON.stringify(body), cache: 'no-store' }, 60000).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          return { ok: false, status: res.status, error: aiErrInfo(res.status, t, key), model: model };
        });
      }
      return res.json().then(function (data) {
        var text = '';
        if (provider === 'gemini') {
          var cand = (data.candidates && data.candidates[0]) || {};
          var parts = (cand.content && cand.content.parts) || [];
          text = parts.map(function (x) { return (x && x.text) || ''; }).join('');
        } else if (provider === 'anthropic') {
          text = (Array.isArray(data.content) ? data.content : []).map(function (x) { return (x && x.text) || ''; }).join('');
        } else {
          var ch = (data.choices && data.choices[0]) || {};
          text = (ch.message && ch.message.content) || ch.text || '';
        }
        return { ok: true, status: res.status, text: String(text || '').trim(), model: model };
      }).catch(function () {
        return { ok: false, status: res.status, error: { code: 'PARSE', message: '응답을 해석하지 못했습니다' }, model: model };
      });
    }).catch(function (e) {
      var aborted = e && (e.name === 'AbortError' || /aborted/i.test(String(e.message || '')));
      return {
        ok: false, status: 0,
        error: { code: aborted ? 'TIMEOUT' : 'CORS', message: aiRedact(String(e && e.message || e), key) },
        model: model
      };
    });
  }

  function aiChatWithFallback(provider, key, question) {
    var fbs = AI_PROVIDERS[provider].fallbackModels || [];
    var stored = aiStore.models[provider];
    var list = stored ? [stored].concat(fbs.filter(function (m) { return m !== stored; })) : fbs.slice();
    if (!list.length) list = [aiPickModel(provider, null)];
    var idx = 0;
    function attempt() {
      return aiChat(provider, key, question, list[idx]).then(function (r) {
        if (!r.ok && r.error && r.error.code === 'MODEL' && idx + 1 < list.length) {
          idx += 1;
          return attempt();
        }
        return r;
      });
    }
    return attempt();
  }

  /* ── 오프라인 요약 프리뷰 ── */
  function aiOfficeStats() {
    var latest = latestDate();
    var all = allTasks();
    var today = all.filter(function (t) { return t.date === latest; });
    return {
      latest: latest, all: all, total: all.length, today: today,
      doneToday: today.filter(function (t) { return t.status === 'done'; }).length,
      wait: all.filter(function (t) { return t.status === 'wait'; }),
      doing: all.filter(function (t) { return t.status === 'doing'; }),
      hold: all.filter(function (t) { return t.status === 'hold'; })
    };
  }
  function aiWaitSorted() {
    return allTasks().filter(function (t) { return t.status === 'wait'; }).slice().sort(function (a, b) {
      var ag = (ownerGroup(a) === 'je' || /^\[JE\]/.test(a.title || '')) ? 1 : 0;
      var bg = (ownerGroup(b) === 'je' || /^\[JE\]/.test(b.title || '')) ? 1 : 0;
      if (ag !== bg) return ag - bg;
      return (b.date || '').localeCompare(a.date || '');
    });
  }
  function aiTaskLine(t, withDate) {
    var d = S.deptMap[t.dept] || { emoji: '🏢', name: '사무실' };
    return (withDate && t.date ? '[' + fmtShortDate(t.date) + '] ' : '') + '[' + d.emoji + ' ' + d.name + '] ' + t.title + (t.owner ? ' (' + t.owner + ')' : '');
  }
  function aiMuseCandidates() {
    var pool = allTasks().filter(function (t) {
      if (ownerGroup(t) === 'muse') return false;
      if (ownerGroup(t) === 'je') return false;
      if (/뮤즈팀/.test(t.title || '')) return false;
      return true;
    });
    var out = [];
    pool.forEach(function (t) {
      var hay = (t.title || '') + ' ' + (t.summary || '');
      var score = 0, why = '';
      if (/조사|리서치|팩트체크|분석|리포트/i.test(hay)) { score += 3; why = '조사·리서치·검증 반복 업무'; }
      else if (/초안|블로그|카드뉴스|Top\s?\d|기획/i.test(hay)) { score += 2; why = '대량 글·카드뉴스 초안 제작'; }
      else if (/정리|번역|발행/i.test(hay)) { score += 1; why = '보조 콘텐츠 정리·번역·발행'; }
      if (score > 0) out.push({ task: t, score: score, why: why });
    });
    out.sort(function (a, b) {
      var d = (b.task.date || '').localeCompare(a.task.date || '');
      if (a.score !== b.score) return b.score - a.score;
      return d;
    });
    return out.slice(0, 4);
  }
  function aiLatestDecision() {
    var all = allDecisions();
    return all.length ? all[0] : null;
  }
  function aiOfflinePreview(question) {
    var q = String(question || '').trim();
    var ql = q.toLowerCase();
    var st = aiOfficeStats();
    var waits = aiWaitSorted();
    var dec = aiLatestDecision();
    var lines = [];
    lines.push('📋 오프라인 요약 프리뷰 — data/office.json 기준 자동 정리 (키 연결 전)');
    lines.push('');
    lines.push('기준일 ' + fmtLongDate(st.latest) + ' · 누적 ' + st.total + '건 · 오늘 완료 ' + st.doneToday + '건 · 확인 대기 ' + st.wait.length + '건 · 진행중 ' + st.doing.length + '건');
    lines.push('');

    if (ql.indexOf('우선순위') >= 0) {
      lines.push('오늘 우선순위 3가지 (제안)');
      var picks = [];
      waits.slice(0, 3).forEach(function (t) { picks.push('⏳ 확인 대기 — ' + aiTaskLine(t, true)); });
      var doingToday = st.today.filter(function (t) { return t.status === 'doing'; });
      doingToday.slice(0, 3).forEach(function (t) { picks.push('▶️ 진행 중 — ' + aiTaskLine(t, true)); });
      if (dec && dec.next) picks.push('🧭 다음 액션 — ' + dec.next);
      if (S.goals.length) picks.push('🎯 목표 — ' + S.goals[0].title + (S.goals[0].metric ? ' (' + S.goals[0].metric + ')' : ''));
      picks = picks.slice(0, 3);
      for (var i = 0; i < picks.length; i++) lines.push((i + 1) + '. ' + picks[i]);
      lines.push('');
      lines.push('다음 할 일');
      lines.push('- 확인 대기 ' + st.wait.length + '건 중 JK 님 승인이 필요한 건부터 확인하세요.');
      if (dec) lines.push('- 최신 결정: [' + (dec.area || '') + '] ' + dec.title + (dec.next ? ' → ' + dec.next : ''));
      lines.push('');
      lines.push('🔑 키를 연결하면 AI가 이 데이터를 읽고 더 구체적으로 제안합니다.');
      return lines.join('\n');
    }

    if (ql.indexOf('확인') >= 0 && ql.indexOf('대기') >= 0) {
      lines.push('확인 대기 ' + waits.length + '건 — 부서별 정리 (제안 순서)');
      lines.push('');
      S.depts.forEach(function (d) {
        var mine = waits.filter(function (t) { return t.dept === d.id; });
        if (!mine.length) return;
        lines.push(d.emoji + ' ' + d.name + ' — ' + mine.length + '건');
        mine.forEach(function (t) { lines.push('  · [' + fmtShortDate(t.date) + '] ' + t.title + (t.owner ? ' (' + t.owner + ')' : '')); });
      });
      var other = waits.filter(function (t) { return !S.deptMap[t.dept]; });
      if (other.length) {
        lines.push('🏢 기타 — ' + other.length + '건');
        other.forEach(function (t) { lines.push('  · [' + fmtShortDate(t.date) + '] ' + t.title); });
      }
      lines.push('');
      lines.push('먼저 볼 순서 (제안)');
      waits.slice(0, 5).forEach(function (t, idx) { lines.push((idx + 1) + '. ' + aiTaskLine(t, true)); });
      lines.push('');
      lines.push('🔑 키를 연결하면 AI가 확인 대기 건을 읽고 승인·보류·위임을 정리해 답합니다.');
      return lines.join('\n');
    }

    if (ql.indexOf('뮤즈') >= 0) {
      lines.push('🪄 뮤즈팀에 넘길 후보 (오프라인 요약 프리뷰)');
      lines.push('');
      lines.push('뮤즈팀 = 사용량(크레딧)을 아끼기 위해 대량 리서치·긴 초안·보조 제작을 노션 MBS 티켓(담당: Muse)으로 맡기는 별도 팀');
      lines.push('');
      var cands = aiMuseCandidates();
      lines.push('후보 ' + cands.length + '건 (최근 기록에서 조사·초안·대량 작업 키워드로 추림)');
      if (!cands.length) lines.push('- 키워드에 맞는 후보가 기록에 없습니다.');
      cands.forEach(function (c, idx) { lines.push((idx + 1) + '. ' + aiTaskLine(c.task, true) + ' — ' + c.why); });
      lines.push('');
      var museDec = null;
      var dcs = allDecisions();
      for (var k = 0; k < dcs.length; k++) { if (ownerGroup(dcs[k]) === 'muse' || /뮤즈/.test(dcs[k].title || '')) { museDec = dcs[k]; break; } }
      if (museDec && museDec.next) lines.push('운영규칙: ' + museDec.next);
      lines.push('');
      lines.push('티켓 예시 (노션 MBS에 붙여넣기)');
      lines.push('제목: [뮤즈팀 위임] ' + (cands[0] ? cands[0].task.title : '대량 리서치·긴 초안'));
      lines.push('부서: 뮤즈팀 · 담당: Muse · 상태: 확인대기');
      lines.push('요약: ' + (cands[0] ? cands[0].why + ' — ' + cands[0].task.title : '토큰이 큰 작업을 뮤즈팀에 위임'));
      lines.push('다음 액션: 노션 MBS에 부서: 뮤즈팀 · 담당: Muse 티켓으로 배정 (외부 메일·결제·최종 게시는 JK 님 승인 후)');
      lines.push('');
      lines.push('🔑 키를 연결하면 AI가 어떤 작업을 왜 넘겨야 하는지 근거와 함께 골라 줍니다.');
      return lines.join('\n');
    }

    /* 자유 질문 — 사무실 요약 */
    lines.push('질문: "' + (q || '사무실 현황') + '"');
    lines.push('');
    lines.push('[부서별 현황]');
    S.depts.forEach(function (d) {
      var mine = st.all.filter(function (t) { return t.dept === d.id; });
      var td = mine.filter(function (t) { return t.date === st.latest && t.status === 'done'; }).length;
      var w = mine.filter(function (t) { return t.status === 'wait'; }).length;
      var dg = mine.filter(function (t) { return t.status === 'doing'; }).length;
      lines.push('- ' + d.emoji + ' ' + d.name + ': 오늘 완료 ' + td + '건 · 확인 대기 ' + w + '건 · 진행중 ' + dg + '건 (누적 ' + mine.length + '건)');
    });
    lines.push('');
    lines.push('[확인 대기 ' + waits.length + '건]');
    waits.slice(0, 5).forEach(function (t) { lines.push('- ' + aiTaskLine(t, true)); });
    if (waits.length > 5) lines.push('- … 외 ' + (waits.length - 5) + '건');
    lines.push('');
    if (dec) lines.push('최신 결정: [' + (dec.area || '') + '] ' + dec.title + (dec.next ? ' → ' + dec.next : ''));
    lines.push('');
    lines.push('🔑 키를 연결하면 AI가 이 데이터를 근거로 질문에 직접 답하고, 노션 MBS 티켓 초안까지 만들어 줍니다.');
    return lines.join('\n');
  }

  function aiTicketDraft(answer, question) {
    var s = String(answer || '').replace(/\r/g, '');
    var lines = s.split('\n');
    var start = -1;
    for (var i = 0; i < lines.length; i++) {
      if (/노션\s*MBS\s*티켓\s*초안/.test(lines[i])) { start = i + 1; break; }
    }
    if (start >= 0) {
      var chunk = lines.slice(start).join('\n').trim();
      chunk = chunk.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
      chunk = chunk.replace(/^#+\s*/, '').replace(/^[-•]\s*/, '').trim();
      if (/제목\s*:/.test(chunk)) return chunk;
    }
    var bullets = lines.filter(function (l) { return /^\s*[-•]/.test(l) || /^\s*\d+[.)]\s/.test(l); })
      .slice(0, 4)
      .map(function (l) { return l.replace(/^\s*[-•]\s*/, '').replace(/^\s*\d+[.)]\s*/, '').trim(); })
      .filter(Boolean);
    var plain = lines.filter(function (l) { return l.trim() && !/^#/.test(l.trim()) && !/노션\s*MBS\s*티켓\s*초안/.test(l); });
    var summary = plain.slice(0, 2).join(' ').replace(/\s+/g, ' ').trim().slice(0, 220);
    return [
      '제목: [AI 비서] ' + String(question || '사무실 정리').slice(0, 80),
      '부서: 운영',
      '담당: AI 직원',
      '상태: 확인대기',
      '요약: ' + (summary || String(answer || '').slice(0, 160)),
      '다음 액션: ' + (bullets.length ? bullets.join(' / ') : '원본 응답 확인')
    ].join('\n');
  }

  function aiCopy(text, okMsg) {
    if (!text) { toast('복사할 내용이 없습니다'); return; }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.className = 'sr-only';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        toast(ok ? okMsg : '복사하지 못했습니다 — 길게 눌러 선택해 복사해 주세요');
      } catch (e) { toast('복사하지 못했습니다'); }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else fallback();
  }

  /* ── AI 모달 UI ── */
  function setAiTest(cls, text) {
    var st = $('aiTestStatus');
    if (!st) return;
    st.className = 'ai-test-status' + (cls ? ' ' + cls : '');
    st.textContent = text || '';
    st.setAttribute('data-state', cls || '');
  }

  function aiRenderProviderDesc() {
    var p = AI_PROVIDERS[aiStore.active];
    var box = $('aiProvDesc');
    if (!box || !p) return;
    clear(box);
    var line = el('div', 'ai-desc-line');
    line.appendChild(el('b', null, p.name));
    line.appendChild(el('span', 'ai-prov-tag ' + (p.free ? 'is-free' : 'is-pay'), p.tag));
    box.appendChild(line);
    box.appendChild(el('p', null, p.desc));
    var links = el('p', 'ai-desc-links');
    var a = makeLink(p.docsLabel, p.docsUrl, 'ai-doc-link');
    if (a) links.appendChild(a);
    box.appendChild(links);
    box.appendChild(el('p', 'ai-key-hint', '키 형식: ' + p.hint));
  }

  function syncAiCta() {
    var s = $('aiCtaState');
    if (!s) return;
    aiEnsure();
    var active = aiStore.active;
    if (aiStore.keys[active]) {
      s.textContent = '🔑 ' + AI_PROVIDERS[active].short + ' 키 저장됨';
      s.className = 'ai-cta-state is-on';
    } else {
      s.textContent = '🔑 키 연결하기';
      s.className = 'ai-cta-state';
    }
  }

  function renderAiKeyState() {
    aiEnsure();
    var p = AI_PROVIDERS[aiStore.active];
    var key = aiStore.keys[aiStore.active] || '';
    var input = $('aiKeyInput');
    if (input) {
      input.placeholder = p.placeholder || 'API 키 붙여넣기';
      input.value = key;
      input.type = 'password';
    }
    var toggle = $('aiKeyToggle');
    if (toggle) {
      toggle.setAttribute('aria-pressed', 'false');
      toggle.setAttribute('aria-label', '입력한 키 표시');
      toggle.textContent = '👁️';
    }
    var mask = $('aiKeyMask');
    if (mask) {
      if (key) {
        mask.textContent = '저장된 키: ' + aiMaskKey(key) + ' · ' + p.short + (aiStore.remember ? ' · 이 브라우저에 기억(localStorage)' : ' · 이 탭에서만(sessionStorage)');
        mask.className = 'ai-key-mask is-on';
      } else {
        mask.textContent = '저장된 키 없음';
        mask.className = 'ai-key-mask';
      }
    }
    var note = $('aiStoreNote');
    if (note) note.textContent = aiStore.remember ? '저장 위치: localStorage + 이 탭 — 체크를 끄면 이 탭에만 유지' : '기본: 이 탭에서만 유지 — 탭을 닫으면 자동 삭제';
    var rem = $('aiRemember');
    if (rem) rem.checked = !!aiStore.remember;
    var del = $('aiKeyDelete');
    if (del) del.disabled = !key;
    syncAiCta();
  }

  function renderAiProvider() {
    aiEnsure();
    var tabs = document.querySelectorAll('#aiProvTabs .ai-prov-btn');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-prov') === aiStore.active;
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      tabs[i].tabIndex = on ? 0 : -1;
    }
    aiRenderProviderDesc();
    setAiTest('', '');
    renderAiKeyState();
  }

  function renderAiAnswer(text, kind, provider, question) {
    var box = $('aiAnswerBox');
    var badge = $('aiAnswerBadge');
    var out = $('aiAnswer');
    box.hidden = false;
    badge.className = 'ai-answer-badge kind-' + (kind || 'ai');
    if (kind === 'ai') {
      badge.textContent = '🤖 ' + (AI_PROVIDERS[provider] ? AI_PROVIDERS[provider].name : 'AI') + ' 답변';
    } else if (kind === 'offline') {
      badge.textContent = '📋 오프라인 요약 프리뷰';
    } else if (kind === 'error') {
      badge.textContent = '⚠️ 호출 실패 — 오프라인 프리뷰 포함';
    } else {
      badge.textContent = '응답';
    }
    out.textContent = String(text || '');
    S.aiAnswerText = String(text || '');
    S.aiQuestion = question || '';
    S.aiAnswerKind = kind || 'ai';
    S.aiAnswerProvider = provider || '';
    $('aiCopyBtn').disabled = !S.aiAnswerText;
    $('aiTicketBtn').disabled = !S.aiAnswerText;
    try { out.scrollTop = 0; } catch (e) {}
    try { box.scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }

  function openAiModal(focusAsk) {
    aiEnsure();
    renderAiProvider();
    var modal = $('aiModal');
    if (modal.hidden) openModal(modal);
    if (!aiGetKey(aiStore.active) && $('aiAnswerBox').hidden) {
      var q0 = '오늘 우선순위 3가지 추천';
      renderAiAnswer(aiOfflinePreview(q0), 'offline', null, q0);
    }
    if (focusAsk) {
      setTimeout(function () {
        var sec = $('aiAskSec');
        if (sec && sec.scrollIntoView) { try { sec.scrollIntoView({ block: 'start' }); } catch (e) {} }
        var qi = $('aiQuestion');
        if (qi) { try { qi.focus(); } catch (e) {} }
      }, 30);
    }
  }

  function aiSetAsking(busy) {
    S.aiAsking = !!busy;
    var b = $('aiAskBtn');
    if (b) {
      b.disabled = !!busy;
      b.textContent = busy ? '⏳ 생각 중…' : 'AI에게 묻기';
    }
    var c = $('aiChips');
    if (c) {
      var chips = c.querySelectorAll('button');
      for (var i = 0; i < chips.length; i++) chips[i].disabled = !!busy;
    }
  }

  function aiAsk(question) {
    aiEnsure();
    if (S.aiAsking) return;
    var q = String(question || '').trim();
    if (!q) { toast('질문을 먼저 입력해 주세요'); var qi = $('aiQuestion'); if (qi) qi.focus(); return; }
    var provider = aiStore.active;
    var key = aiGetKey(provider);
    if (!key) {
      renderAiAnswer(aiOfflinePreview(q), 'offline', null, q);
      return;
    }
    aiSetAsking(true);
    $('aiAnswerBox').hidden = false;
    $('aiAnswerBadge').className = 'ai-answer-badge kind-busy';
    $('aiAnswerBadge').textContent = '⏳ ' + AI_PROVIDERS[provider].name + ' 호출 중…';
    $('aiAnswer').textContent = '사무실 현황을 정리해 AI에게 묻고 있습니다…';
    $('aiCopyBtn').disabled = true;
    $('aiTicketBtn').disabled = true;
    aiChatWithFallback(provider, key, q).then(function (r) {
      aiSetAsking(false);
      if (r.ok && r.text) {
        renderAiAnswer(r.text, 'ai', provider, q);
      } else if (r.ok) {
        var empty = 'AI가 빈 응답을 보냈습니다. 다시 시도해 주세요.\n\n' + aiOfflinePreview(q);
        renderAiAnswer(empty, 'error', provider, q);
      } else {
        var msg = '⚠️ ' + aiFriendlyError(r.error, r.status) + '\n\n' + aiOfflinePreview(q);
        renderAiAnswer(msg, 'error', provider, q);
      }
    });
  }

  function saveAiKey() {
    aiEnsure();
    var provider = aiStore.active;
    var val = $('aiKeyInput').value.trim();
    if (!val) { toast('API 키를 입력해 주세요'); $('aiKeyInput').focus(); return; }
    aiStore.keys[provider] = val.slice(0, 200);
    aiWriteStores();
    setAiTest('', '');
    renderAiKeyState();
    toast(AI_PROVIDERS[provider].short + ' 키를 ' + (aiStore.remember ? '이 브라우저(localStorage)에' : '이 탭(sessionStorage)에') + ' 저장했습니다');
  }

  function aiRunTest() {
    aiEnsure();
    var provider = aiStore.active;
    var typed = $('aiKeyInput').value.trim();
    var stored = aiStore.keys[provider] || '';
    var key = typed || stored;
    if (!key) {
      setAiTest('is-err', '❌ 키를 먼저 입력해 주세요.');
      $('aiKeyInput').focus();
      return;
    }
    var btn = $('aiTestBtn');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ 확인 중…'; }
    setAiTest('is-busy', '⏳ ' + AI_PROVIDERS[provider].name + '에 가볍게 물어보는 중…');
    aiListModels(provider, key).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = '🔌 연결 테스트'; }
      if (aiStore.active !== provider) return;
      if (r.ok) {
        var models = r.models || [];
        var picked = aiPickModel(provider, models);
        if (picked) {
          aiStore.models[provider] = picked;
          if (stored) aiWriteStores();
        }
        var suffix = (typed && typed !== stored) ? ' · 저장 버튼을 눌러야 유지됩니다.' : '';
        setAiTest('is-ok', '✅ 연결됨 · HTTP ' + r.status + ' · 모델 ' + models.length + '개 확인' + (picked ? ' · 사용 모델: ' + picked : '') + suffix);
      } else {
        var f = aiFriendlyError(r.error, r.status);
        setAiTest('is-err', '❌ ' + f + (r.status ? ' (HTTP ' + r.status + ')' : ''));
      }
    });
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

    /* 딥링크: ?dept=qa · ?status=wait · ?owner=muse → MBS 필터로 바로 이동 */
    var qs = null;
    try { qs = new URLSearchParams(window.location.search); } catch (e) { qs = null; }
    var qDept = qs ? qs.get('dept') : null;
    var qStatus = qs ? qs.get('status') : null;
    var qOwner = qs ? qs.get('owner') : null;
    var deep = false;
    if (qDept && S.deptMap[qDept]) { S.dept = qDept; deep = true; }
    if (qStatus && STATUS_LABEL[qStatus]) { S.status = qStatus; deep = true; }
    if (qOwner) {
      for (var oi = 0; oi < OWNER_FILTERS.length; oi++) if (OWNER_FILTERS[oi].id === qOwner) { S.owner = qOwner; deep = true; }
    }
    if (deep) switchTab('mbs'); else switchTab('home');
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

    /* 🔑 AI 연결 모달 · AI 비서 */
    $('aiBtn').addEventListener('click', function () { openAiModal(false); });
    $('aiCta').addEventListener('click', function () { openAiModal(true); });
    $('aiClose').addEventListener('click', function () { closeModal($('aiModal')); });
    $('aiOk').addEventListener('click', function () { closeModal($('aiModal')); });

    var provTabs = document.querySelectorAll('#aiProvTabs .ai-prov-btn');
    for (var pt = 0; pt < provTabs.length; pt++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          aiSetActive(btn.getAttribute('data-prov'));
          renderAiProvider();
        });
        btn.addEventListener('keydown', function (ev) {
          if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
          ev.preventDefault();
          var list = [];
          for (var n = 0; n < provTabs.length; n++) list.push(provTabs[n]);
          var idx = list.indexOf(btn);
          var next = ev.key === 'ArrowRight' ? (idx + 1) % list.length : (idx - 1 + list.length) % list.length;
          list[next].focus();
          aiSetActive(list[next].getAttribute('data-prov'));
          renderAiProvider();
        });
      })(provTabs[pt]);
    }

    $('aiKeyToggle').addEventListener('click', function () {
      var inp = $('aiKeyInput');
      var show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      this.setAttribute('aria-pressed', show ? 'true' : 'false');
      this.setAttribute('aria-label', show ? '입력한 키 숨기기' : '입력한 키 표시');
      this.textContent = show ? '🙈' : '👁️';
    });
    $('aiKeySave').addEventListener('click', saveAiKey);
    $('aiKeyInput').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); saveAiKey(); }
    });
    $('aiKeyDelete').addEventListener('click', function () {
      aiEnsure();
      var provider = aiStore.active;
      delete aiStore.keys[provider];
      delete aiStore.models[provider];
      aiWriteStores();
      var inp = $('aiKeyInput');
      if (inp) inp.value = '';
      setAiTest('', '');
      renderAiKeyState();
      toast(AI_PROVIDERS[provider].short + ' 키를 삭제했습니다');
    });
    $('aiRemember').addEventListener('change', function () {
      aiEnsure();
      aiStore.remember = !!this.checked;
      aiWriteStores();
      renderAiKeyState();
      toast(aiStore.remember ? '이 브라우저에만 기억합니다(localStorage)' : '이 탭에서만 유지합니다(탭 닫으면 삭제)');
    });
    $('aiTestBtn').addEventListener('click', aiRunTest);
    var aiChips = document.querySelectorAll('#aiChips .ai-chip');
    for (var ac = 0; ac < aiChips.length; ac++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var q = btn.getAttribute('data-q') || '';
          $('aiQuestion').value = q;
          aiAsk(q);
        });
      })(aiChips[ac]);
    }
    $('aiAskBtn').addEventListener('click', function () { aiAsk($('aiQuestion').value); });
    $('aiQuestion').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); aiAsk($('aiQuestion').value); }
    });
    $('aiCopyBtn').addEventListener('click', function () { aiCopy(S.aiAnswerText, '응답을 복사했습니다'); });
    $('aiTicketBtn').addEventListener('click', function () { aiCopy(aiTicketDraft(S.aiAnswerText, S.aiQuestion), '노션 MBS 티켓 초안을 복사했습니다'); });
    aiEnsure();
    syncAiCta();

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
