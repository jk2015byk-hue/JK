/* AI 사무실 — 📊 전사 대시보드 (dashboard.html)
   data/office.json 을 읽어 7개 부서 현황을 한 화면에 그리고, 실행용 지시문을 클립보드로 복사한다.
   모든 출력은 textContent 로만 그리고, 링크는 https:// 또는 같은 폴더(./) 상대경로만 허용한다. */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var LS_THEME = 'aioffice.theme';
  var NOTION_MBS_URL = 'https://app.notion.com/p/f5130ee9db148230a7b1811c84303cfd';
  var STATUS_LABEL = { done: '완료', doing: '진행중', wait: '확인대기', hold: '보류' };
  var STATUS_CLASS = { done: 'badge-ok', doing: 'badge-info', wait: 'badge-warn', hold: 'badge-hold' };
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var ATTN_MAX = 5;

  var S = {
    depts: [],
    deptMap: {},
    tasks: [],
    meta: {},
    latest: '',
    loaded: false,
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

  function safeHttps(u) {
    if (typeof u !== 'string') return null;
    var t = u.trim();
    if (!/^https:\/\//i.test(t)) return null;
    try {
      var url = new URL(t);
      return url.protocol === 'https:' ? url.href : null;
    } catch (e) { return null; }
  }

  function parseDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    var d = new Date(s + 'T12:00:00');
    return isNaN(d.getTime()) ? null : d;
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

  function timeFromIso(iso) {
    if (typeof iso !== 'string') return '';
    var m = iso.match(/T(\d{2}:\d{2})/);
    return m ? m[1] : '';
  }

  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  /* ───────── 클립보드 복사 ───────── */
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.className = 'copy-temp';
      ta.value = text;
      ta.setAttribute('readonly', '');
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    } catch (e) { /* 무시 */ }
  }

  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || '복사했습니다'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  /* ───────── 지시문 ───────── */
  function deptInstruction(dept, st) {
    var head = '[' + dept.name + '] 오늘 현황(완료 ' + st.done + ' · 진행중 ' + st.doing + ' · 확인대기 ' + st.wait + ')을 확인하고, ';
    var tail = ' 진행해 줘. 완료되면 노션 MBS에 기록하고, 완료 보고에 "✅ 최종점검(Fact-Check·앱 오류·링크·보안)" 결과를 포함해 줘.';
    if (dept.id === 'qa') {
      return head + '모든 자료 Fact-Check·앱 오류 검증·제휴 판매 링크 정상 작동 확인·저작권·보안 게이트를 통과시킨 뒤 매번 보고' + tail;
    }
    var focus = dept.deskNote ? ' 중점: ' + dept.deskNote + '.' : '';
    return head + (dept.role || '맡은 업무') + ' 기준으로 남은 업무를 우선순위대로' + focus + tail;
  }

  function taskInstruction(t) {
    var d = S.deptMap[t.dept] || { name: t.dept };
    var st = STATUS_LABEL[t.status] || t.status;
    return '[' + d.name + '] "' + t.title + '" 건(' + st + ', ID: ' + t.id + ')을 지금 바로 처리해 줘. '
      + '결과는 노션 MBS에 상태·요약으로 남기고, 완료 보고에 "✅ 최종점검(Fact-Check·앱 오류·링크·보안)" 결과를 포함해 줘.';
  }

  function goDept(deptId) {
    window.location.href = './index.html?dept=' + encodeURIComponent(deptId);
  }

  /* ───────── 데이터 ───────── */
  function latestDate() {
    var max = (S.meta && parseDate(S.meta.latestDate)) ? S.meta.latestDate : '';
    for (var i = 0; i < S.tasks.length; i++) {
      if (S.tasks[i].date && S.tasks[i].date > max) max = S.tasks[i].date;
    }
    return max || '2026-12-24';
  }

  function deptStats(dept) {
    var mine = S.tasks.filter(function (t) { return t.dept === dept.id; });
    var done = 0, doing = 0, wait = 0, hold = 0;
    for (var i = 0; i < mine.length; i++) {
      var st = mine[i].status;
      if (st === 'done') done++;
      else if (st === 'doing') doing++;
      else if (st === 'wait') wait++;
      else if (st === 'hold') hold++;
    }
    var total = mine.length;
    var rate = total ? Math.round(done / total * 100) : 0;
    var sig;
    if (wait > 0) sig = { cls: 'is-warn', light: '🟡', label: '확인대기' };
    else if (total === 0 || (typeof dept.status === 'string' && dept.status.indexOf('대기') >= 0)) sig = { cls: 'is-off', light: '⚪', label: '대기' };
    else sig = { cls: 'is-ok', light: '🟢', label: '정상' };
    return { mine: mine, total: total, done: done, doing: doing, wait: wait, hold: hold, rate: rate, signal: sig };
  }

  function latestTaskOf(mine) {
    var best = null;
    for (var i = 0; i < mine.length; i++) {
      var t = mine[i];
      if (!best) { best = t; continue; }
      if ((t.date || '') > (best.date || '')) { best = t; continue; }
      if ((t.date || '') === (best.date || '')) {
        if ((t.time || '') > (best.time || '')) best = t;
      }
    }
    return best;
  }

  /* ───────── SVG 막대 ───────── */
  function svgTrack(cls, pct, opts) {
    opts = opts || {};
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 ' + (opts.h || 8));
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    if (cls) svg.setAttribute('class', cls);
    var H = opts.h || 8;
    var R = opts.rx !== undefined ? opts.rx : Math.min(4, H / 2);
    if (opts.bg) {
      var bg = document.createElementNS(SVGNS, 'rect');
      bg.setAttribute('class', 'bg');
      bg.setAttribute('x', '0'); bg.setAttribute('y', '0');
      bg.setAttribute('width', '100'); bg.setAttribute('height', String(H));
      bg.setAttribute('rx', String(R));
      svg.appendChild(bg);
    }
    var v = Math.max(0, Math.min(100, pct));
    if (pct > 0 && v < 2) v = 2;
    var fg = document.createElementNS(SVGNS, 'rect');
    fg.setAttribute('class', 'fg');
    fg.setAttribute('x', '0'); fg.setAttribute('y', '0');
    fg.setAttribute('width', v.toFixed(1)); fg.setAttribute('height', String(H));
    fg.setAttribute('rx', String(R));
    svg.appendChild(fg);
    return svg;
  }

  /* ───────── 1. KPI ───────── */
  function buildKpis() {
    var box = $('dashKpis');
    clear(box);
    var total = S.tasks.length;
    var latest = S.latest;
    var done = 0, wait = 0, hold = 0, todayDone = 0, todayAll = 0;
    for (var i = 0; i < S.tasks.length; i++) {
      var t = S.tasks[i];
      if (t.status === 'done') done++;
      if (t.status === 'wait') wait++;
      if (t.status === 'hold') hold++;
      if (t.date === latest) {
        todayAll++;
        if (t.status === 'done') todayDone++;
      }
    }
    var rate = total ? Math.round(done / total * 100) : 0;
    var routines = (S.meta && S.meta.routines) || { active: 0, paused: 0 };

    function card(o) {
      var tag = o.href ? 'a' : 'div';
      var c = el(tag, 'kpi ' + o.cls + (o.href ? ' kpi-btn' : ''));
      if (o.href) c.href = o.href;
      if (o.id) c.id = o.id;
      c.appendChild(el('div', 'k-ic', o.ic));
      c.appendChild(el('p', 'k-label', o.label));
      var v = el('p', 'k-val', String(o.val));
      v.appendChild(el('small', null, o.unit));
      c.appendChild(v);
      if (o.prog !== undefined) c.appendChild(svgTrack('kpi-prog', o.prog, { h: 6, bg: true, rx: 3 }));
      c.appendChild(el('p', 'k-sub', o.sub));
      if (o.go) c.appendChild(el('span', 'k-go', o.go));
      box.appendChild(c);
    }

    card({ cls: 'k-brand', ic: '📈', label: '전체 완료율', val: rate, unit: '%', sub: '완료 ' + done + '건 / 전체 ' + total + '건', prog: rate, id: 'kpiRate' });
    card({ cls: 'k-info', ic: '🗂️', label: '누적 업무', val: total, unit: '건', sub: '오늘 완료 ' + todayDone + '건 · 오늘 기록 ' + todayAll + '건', href: './index.html', id: 'kpiTotal' });
    card({ cls: 'k-warn', ic: '⏳', label: '확인 대기', val: wait, unit: '건', sub: '보류 ' + hold + '건 · 누르면 MBS 확인대기 필터로 이동', href: './index.html?status=wait', go: '확인대기 바로 보기 →', id: 'kpiWait' });
    card({ cls: 'k-ok', ic: '🏢', label: '운영 부서', val: S.depts.length, unit: '개', sub: '활성 루틴 ' + routines.active + '개 · 일시정지 ' + routines.paused + '개', id: 'kpiDepts' });
  }

  /* ───────── 2. 7개 팀 매트릭스 ───────── */
  function buildMatrix() {
    var box = $('dashMatrix');
    clear(box);
    for (var i = 0; i < S.depts.length; i++) {
      (function (dept) {
        var st = deptStats(dept);
        var row = el('div', 'dm-row dept-' + dept.id);
        row.setAttribute('role', 'row');
        row.setAttribute('data-dept', dept.id);
        row.tabIndex = 0;
        row.setAttribute('aria-label', dept.name + ' MBS 기록 보기');

        var name = el('div', 'dm-name');
        name.appendChild(el('span', 'dm-ava', dept.emoji || '🏢'));
        var nm = el('span', 'dm-nm');
        nm.appendChild(el('b', null, dept.name));
        nm.appendChild(el('small', null, dept.agent || 'AI 직원'));
        name.appendChild(nm);
        row.appendChild(name);

        var sig = el('span', 'dm-signal ' + st.signal.cls);
        sig.appendChild(el('span', 'dm-light', st.signal.light));
        sig.appendChild(document.createTextNode(st.signal.label));
        row.appendChild(sig);

        var counts = el('div', 'dm-counts');
        var c1 = el('span', 'c-done'); c1.appendChild(el('b', null, st.done)); c1.appendChild(document.createTextNode(' 완료'));
        var c2 = el('span', 'c-doing'); c2.appendChild(el('b', null, st.doing)); c2.appendChild(document.createTextNode(' 진행'));
        var c3 = el('span', 'c-wait'); c3.appendChild(el('b', null, st.wait)); c3.appendChild(document.createTextNode(' 대기'));
        counts.appendChild(c1); counts.appendChild(c2); counts.appendChild(c3);
        row.appendChild(counts);

        var mini = el('div', 'dm-mini');
        mini.appendChild(svgTrack(null, st.rate, { h: 8, bg: true, rx: 4 }));
        mini.appendChild(el('b', null, st.rate + '%'));
        mini.setAttribute('title', dept.name + ' 완료율 ' + st.rate + '% (' + st.done + '/' + st.total + ')');
        row.appendChild(mini);

        var latest = el('div', 'dm-latest');
        var lt = latestTaskOf(st.mine);
        if (lt) {
          latest.appendChild(el('b', null, '[' + fmtShortDate(lt.date) + '] ' + lt.title));
          var sub = (STATUS_LABEL[lt.status] || lt.status) + (lt.summary ? ' · ' + lt.summary : '');
          latest.appendChild(el('span', null, sub));
        } else {
          latest.classList.add('none');
          latest.appendChild(el('b', null, '아직 기록이 없습니다'));
          latest.appendChild(el('span', null, (dept.deskNote || dept.role || '')));
        }
        row.appendChild(latest);

        var act = el('div', 'dm-actions');
        var cp = el('button', 'btn btn-pri dm-copy', '📋 지시 복사');
        cp.type = 'button';
        cp.setAttribute('data-copy-dept', dept.id);
        cp.setAttribute('aria-label', dept.name + ' 실행 지시문 복사');
        cp.addEventListener('click', function (ev) {
          ev.stopPropagation();
          copyText(deptInstruction(dept, st), '✅ ' + dept.name + ' 지시문을 복사했습니다');
        });
        act.appendChild(cp);
        var go = el('a', 'dm-go', '기록 보기 →');
        go.href = './index.html?dept=' + encodeURIComponent(dept.id);
        go.addEventListener('click', function (ev) { ev.stopPropagation(); });
        act.appendChild(go);
        row.appendChild(act);

        row.addEventListener('click', function (ev) {
          if (ev.target && ev.target.closest && ev.target.closest('button,a')) return;
          goDept(dept.id);
        });
        row.addEventListener('keydown', function (ev) {
          if (ev.target !== row) return;
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); goDept(dept.id); }
        });
        box.appendChild(row);
      })(S.depts[i]);
    }
  }

  /* ───────── 3. 부서별 업무 비중 막대 ───────── */
  function buildBars() {
    var box = $('dashBars');
    clear(box);
    var total = S.tasks.length;
    var stats = S.depts.map(function (d) { return { dept: d, st: deptStats(d) }; });
    var maxCount = 0;
    for (var i = 0; i < stats.length; i++) if (stats[i].st.total > maxCount) maxCount = stats[i].st.total;

    for (var k = 0; k < stats.length; k++) {
      var d = stats[k].dept;
      var st = stats[k].st;
      var share = total ? Math.round(st.total / total * 100) : 0;
      var width = maxCount ? (st.total / maxCount * 100) : 0;
      var row = el('div', 'db-row dept-' + d.id);
      row.setAttribute('data-bar-dept', d.id);
      row.setAttribute('title', d.emoji + ' ' + d.name + ' — ' + st.total + '건 · 전체의 ' + share + '% (완료 ' + st.done + ' · 진행 ' + st.doing + ' · 대기 ' + st.wait + ')');
      var nm = el('span', 'db-name', d.emoji + ' ' + d.name);
      row.appendChild(nm);
      var track = el('div', 'db-track');
      track.appendChild(svgTrack('db-svg', width, { h: 18, bg: false, rx: 9 }));
      row.appendChild(track);
      var val = el('span', 'db-val');
      val.appendChild(el('b', null, st.total));
      val.appendChild(document.createTextNode('건 · ' + share + '%'));
      row.appendChild(val);
      box.appendChild(row);
    }
    var note = $('dashBarsNote');
    if (note) note.textContent = '전체 ' + total + '건 · 막대 = 최다 부서 대비 · % = 전체 대비 비중';
  }

  /* ───────── 4. 바로 처리할 일 ───────── */
  function buildAttn() {
    var box = $('dashAttn');
    clear(box);
    var waits = S.tasks.filter(function (t) { return t.status === 'wait'; });
    var holds = S.tasks.filter(function (t) { return t.status === 'hold'; });
    var items = waits.concat(holds).slice(0, ATTN_MAX);
    var note = $('dashAttnNote');
    if (note) note.textContent = '확인대기 ' + waits.length + ' · 보류 ' + holds.length + ' · 상위 ' + items.length + '건';

    if (!items.length) {
      var emp = el('div', 'empty');
      emp.appendChild(el('b', null, '바로 처리할 확인대기·보류 항목이 없습니다'));
      emp.appendChild(el('span', null, '모든 부서가 정상 진행 중입니다.'));
      box.appendChild(emp);
      return;
    }

    for (var i = 0; i < items.length; i++) {
      (function (t) {
        var dept = S.deptMap[t.dept] || { emoji: '🏢', name: '사무실' };
        var item = el('article', 'da-item');
        item.setAttribute('data-task-id', t.id);
        var top = el('div', 'da-top');
        top.appendChild(el('span', 'dept-chip dept-' + t.dept, dept.emoji + ' ' + dept.name));
        top.appendChild(el('span', 'badge ' + (STATUS_CLASS[t.status] || 'badge-muted'), STATUS_LABEL[t.status] || t.status));
        if (t.owner) top.appendChild(el('span', 'owner', t.owner));
        top.appendChild(el('time', null, fmtShortDate(t.date) + (t.time ? ' ' + t.time : '')));
        item.appendChild(top);
        item.appendChild(el('h4', null, t.title));
        if (t.summary) item.appendChild(el('p', null, t.summary));

        var act = el('div', 'da-actions');
        var cp = el('button', 'btn btn-pri da-copy', '📋 처리 지시 복사');
        cp.type = 'button';
        cp.setAttribute('data-copy-task', t.id);
        cp.setAttribute('aria-label', t.title + ' 처리 지시문 복사');
        cp.addEventListener('click', function () {
          copyText(taskInstruction(t), '✅ 처리 지시문을 복사했습니다');
        });
        act.appendChild(cp);

        var link = null;
        var label = '노션 MBS 열기';
        if (t.links && t.links.length) {
          var href = safeHttps(t.links[0].url);
          if (href) { link = href; label = (t.links[0].label || '연결 링크') + ' 열기'; }
        }
        if (!link) link = NOTION_MBS_URL;
        var a = el('a', 'btn btn-sm', label + ' ↗');
        a.href = link;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        act.appendChild(a);

        var rec = el('a', 'btn btn-sm btn-ghost', '기록 보기 →');
        rec.href = './index.html?dept=' + encodeURIComponent(t.dept) + (t.status === 'wait' ? '&status=wait' : '');
        act.appendChild(rec);
        item.appendChild(act);
        box.appendChild(item);
      })(items[i]);
    }
  }

  function renderAll() {
    S.latest = latestDate();
    var routines = (S.meta && S.meta.routines) || { active: 0, paused: 0 };
    var today = $('dashToday');
    if (today) today.textContent = fmtLongDate(S.latest);
    var sub = $('dashSub');
    if (sub) sub.textContent = (S.meta && S.meta.tagline ? S.meta.tagline : 'JK의 1인 AI 회사') + ' · ' + S.depts.length + '개 부서 · 활성 루틴 ' + routines.active + '개';
    var upd = $('dashUpdated');
    if (upd) upd.textContent = '마지막 기록 ' + fmtShortDate(S.latest) + ' ' + timeFromIso(S.meta && S.meta.updatedAt);
    var foot = $('dashFoot');
    if (foot) foot.textContent = '서버비 0원 · 데이터는 office.json · 외부 CDN 0 · 마지막 업데이트 ' + fmtShortDate(S.latest) + ' ' + timeFromIso(S.meta && S.meta.updatedAt);
    buildKpis();
    buildMatrix();
    buildBars();
    buildAttn();
  }

  function apply(d) {
    S.meta = (d && d.meta) || {};
    S.depts = Array.isArray(d && d.departments) ? d.departments : [];
    S.deptMap = {};
    for (var i = 0; i < S.depts.length; i++) S.deptMap[S.depts[i].id] = S.depts[i];
    S.tasks = (Array.isArray(d && d.tasks) ? d.tasks : []).filter(function (t) {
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
        links: Array.isArray(t.links) ? t.links : []
      };
    });
    S.loaded = true;
    var err = $('dashError');
    if (err) err.hidden = true;
    renderAll();
  }

  function fetchData(showToast) {
    return fetch('data/office.json', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        apply(d);
        if (showToast) toast('🔄 최신 데이터로 새로고침했습니다');
      })
      .catch(function () {
        var err = $('dashError');
        if (err) err.hidden = false;
        if (showToast) toast('⚠️ 데이터를 불러오지 못했습니다');
      });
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
    } catch (e) { /* 무시 */ }
    applyTheme(saved);
    var btn = $('themeBtn');
    if (btn) {
      btn.addEventListener('click', function () {
        var now = document.documentElement.getAttribute('data-theme');
        var next = now === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        try { localStorage.setItem(LS_THEME, next); } catch (e) { /* 무시 */ }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initTheme();
    var rf = $('dashRefresh');
    if (rf) rf.addEventListener('click', function () { fetchData(true); });
    var rt = $('dashRetry');
    if (rt) rt.addEventListener('click', function () { fetchData(false); });
    fetchData(false);
  });
})();
