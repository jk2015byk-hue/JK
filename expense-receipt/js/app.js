/* BizExpense Pro — app logic */
(function () {
  'use strict';
  var BE = window.BE;
  var APP_VERSION = '4.0.0';
  var S = {
    receipts: [],
    urls: {},          // imgId -> objectURL
    groups: [],        // 통합 그룹 (전체 영수증 기준)
    groupOf: {},       // receipt id -> group
    tab: 'home',
    bundle: '',        // dashboard bundle filter
    listGroup: 'all',
    q: '',
    listBundle: '',
    edit: null,
    editIsNew: false,
    newBlob: null,
    archives: [],       // 월마감 아카이브 (month → entry)
    override: null,     // 아카이브 재출력용 미리보기 목록 { list, note }
    mfMonth: '',        // 월마감 시트에서 고른 달
    mfConfirm: false    // 전체 Reset 확인 체크
  };
  var ENT_CATS = ['ent-lunch', 'ent-dinner', 'ent-drink'];
  var AR_LSKEY = 'be_archives_index_v1';   /* 아카이브 목록의 localStorage 사본(IndexedDB 장애 대비) */

  function $(id) { return document.getElementById(id); }
  function esc(s) { return BE.esc(s); }
  function t(k) { return BE.t(k); }
  function ko() { return BE.settings.lang === 'ko'; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function toast(msg) {
    var x = $('toast');
    x.textContent = msg;
    x.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { x.classList.remove('on'); }, 3000);
  }
  function cmpAsc(a, b) {
    var k = (a.date || '') + ' ' + (a.time || '') + ' ' + String(a.created || 0).padStart(14, '0');
    var l = (b.date || '') + ' ' + (b.time || '') + ' ' + String(b.created || 0).padStart(14, '0');
    return k < l ? -1 : k > l ? 1 : 0;
  }
  function cmpDesc(a, b) { return -cmpAsc(a, b); }

  /* ───────── 이미지 URL 캐시 ───────── */
  function preloadImages() {
    var ids = {};
    S.receipts.forEach(function (r) { if (r.img) ids[r.img] = 1; });
    return Promise.all(Object.keys(ids).map(function (id) {
      return BE.getImage(id).then(function (b) {
        if (b && !S.urls[id]) { try { S.urls[id] = URL.createObjectURL(b); } catch (e) { } }
      }).catch(function () { });
    }));
  }
  function urlOf(imgId) { return imgId ? (S.urls[imgId] || '') : ''; }

  /* ───────── 통합 그룹 ───────── */
  function refreshGroups() {
    var all = S.receipts.filter(function (r) { return !r.draft; });
    S.groups = BE.groupReceipts(all);
    S.groupOf = {};
    S.groups.forEach(function (g) {
      g.items.forEach(function (r) { S.groupOf[r.id] = g; });
    });
  }
  function groupCatLabel(g) {
    var names = (g.cats || []).map(function (id) { return BE.lab(BE.cat(id)); });
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    return names[0] + (ko() ? ' 외 ' + (names.length - 1) : ' +' + (names.length - 1));
  }
  function groupWhen(g) {
    return BE.dayLabel(g.date) + ' ' + BE.groupTimeLabel(g);
  }

  /* ───────── 부팅 · 잠금 ───────── */
  var PIN_MIN = 6;
  var pinFails = 0;
  var activityAt = Date.now();
  var lockTimer = null;
  var bound = false;

  function lockMode() { return $('lockPin2').style.display === 'block' ? 'setup' : 'unlock'; }
  function lockShow(mode) {
    var sc = $('lockScreen');
    if (!sc) return;
    sc.hidden = false;
    document.body.classList.add('locked');
    $('lockTitle').textContent = mode === 'setup' ? t('lockSetupTtl') : t('lockTtl');
    $('lockLead').textContent = mode === 'setup' ? t('lockSetupLead') : t('lockLead');
    $('lockPin2').style.display = mode === 'setup' ? 'block' : 'none';
    $('lockGo').textContent = mode === 'setup' ? (ko() ? 'PIN 설정하고 시작' : 'Set PIN & start') : t('lockOpen');
    $('lockWipe').classList.toggle('hidden', mode === 'setup');
    $('lockErr').textContent = '';
    $('lockPin').value = ''; $('lockPin2').value = '';
    $('lockPin').setAttribute('autocomplete', mode === 'setup' ? 'new-password' : 'current-password');
    $('lockSub').textContent = mode === 'setup' ? (ko() ? '이 기기에만 저장' : 'Stored on this device only') : (ko() ? 'PIN으로 잠김' : 'Locked with PIN');
    setTimeout(function () { try { $('lockPin').focus(); } catch (e) { } }, 80);
  }
  function lockHide() {
    $('lockScreen').hidden = true;
    document.body.classList.remove('locked');
    $('lockPin').value = ''; $('lockPin2').value = '';
    $('lockErr').textContent = '';
  }
  async function lockSubmit() {
    var pin = String($('lockPin').value || '').trim();
    var mode = lockMode();
    var err = $('lockErr');
    var hold = 0;
    err.textContent = '';
    if (!/^\d{6,}$/.test(pin)) { err.textContent = t('lockPinShort'); return; }
    $('lockGo').disabled = true;
    try {
      if (mode === 'setup') {
        if (pin !== String($('lockPin2').value || '').trim()) { err.textContent = t('lockPinDiff'); return; }
        await BE.setupPIN(pin);
      } else {
        await BE.unlockVault(pin);
      }
      pinFails = 0;
      await afterUnlock();
      lockHide();
    } catch (e) {
      var bad = e && e.message === 'badpin';
      if (bad) pinFails++;
      err.textContent = bad ? t('lockBadPin') + (pinFails > 2 ? ' · ' + t('lockWait') : '') : ((e && e.message) || 'error');
      if (bad) {
        /* 무차별 대입을 늦춘다: 실패할수록 잠시 입력을 막는다(최대 6초) */
        hold = Math.min(6000, 400 * pinFails);
        $('lockGo').disabled = true;
        setTimeout(function () { $('lockGo').disabled = false; }, hold);
      }
    } finally {
      if (!hold) $('lockGo').disabled = false;
      $('lockPin').value = '';
    }
  }
  async function afterUnlock() {
    await BE.loadSettings();
    try { await BE.migratePlaintext(); } catch (e) { }
    await BE.loadSettings();
    if (pendingGroq) {
      BE.settings.api = BE.settings.api || {};
      BE.settings.api.groq = pendingGroq;
      BE.settings.api.provider = 'groq';
      if (BE.settings.api.models) delete BE.settings.api.models['groq:vision'];
      pendingGroq = '';
      BE.saveSettings();
    }
    try { S.receipts = await BE.loadReceipts(); } catch (e) { S.receipts = []; }
    S.receipts.sort(cmpDesc);
    try { S.archives = await BE.loadArchives(); } catch (e) { S.archives = []; }
    S.archives.sort(function (a, b) { return a.month < b.month ? 1 : a.month > b.month ? -1 : 0; });
    await preloadImages();
    applyI18n();
    initSettingsForm();
    initReportRange();
    if (!bound) { bindEvents(); bound = true; }
    refreshGroups();
    renderAll();
    initCloseMonth();
    activityAt = Date.now();
    startAutoLock();
    registerSW();
  }
  async function lockNow() {
    if (!BE.vaultReady()) return;
    try { closeEditor(); } catch (e) { }
    try { closeMf(); } catch (e) { }
    S.edit = null; S.newBlob = null; S.override = null;
    S.receipts = []; S.archives = []; S.groups = []; S.groupOf = {}; S.urls = {};
    ['prevPage', 'listBody', 'kpis', 'catSummary', 'recentList', 'warnList', 'archiveList', 'draftList', 'entMonths', 'groupSummary', 'bundleSummary', 'monthSummary', 'catPick', 'itemFields', 'edImg', 'aiKeyBox', 'tplBox', 'limitTable', 'bundleList', 'archiveSub', 'closeSummary'].forEach(function (id) {
      var el = $(id); if (el) el.innerHTML = '';
    });
    ['setAuthor', 'setCompany', 'setDept', 'fPurpose', 'fAttendees', 'fNote', 'fAmount', 'newBundle', 'newPin', 'aiNoKeyInput', 'search'].forEach(function (id) {
      var el = $(id); if (el && el.value !== undefined) el.value = '';
    });
    try { await BE.flushSettings(); } catch (e) { }
    BE.lockVault();
    hideAIError();
    lockShow('unlock');
  }
  function startAutoLock() {
    if (!lockTimer) {
      ['pointerdown', 'keydown', 'touchstart', 'input', 'change'].forEach(function (ev) {
        document.addEventListener(ev, function () { activityAt = Date.now(); }, { passive: true });
      });
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) return;
        var m = BE.n(BE.settings.autoLockMin);
        if (m > 0 && Date.now() - activityAt > m * 60000) lockNow();
      });
      lockTimer = setInterval(function () {
        if (!BE.vaultReady() || !$('lockScreen').hidden) return;
        var m = BE.n(BE.settings.autoLockMin);
        if (m > 0 && Date.now() - activityAt > m * 60000) lockNow();
      }, 15000);
    }
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; }
      if (reloaded) return;
      reloaded = true;
      try { location.reload(); } catch (e) { }
    });
    var regSW = function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        try { reg.update(); } catch (e) { }
        if (reg.waiting) { try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { } }
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              try { nw.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { }
            }
          });
        });
      }).catch(function () { });
    };
    if (document.readyState === 'complete') regSW();
    else window.addEventListener('load', regSW);
  }

  async function boot() {
    hashKey();
    window.addEventListener('hashchange', hashKey);
    try {
      await BE.openDB();
    } catch (e) {
      toast('저장소를 열 수 없습니다: ' + (e && e.message ? e.message : e));
    }
    var has = false;
    try { has = await BE.hasVault(); } catch (e) { }
    lockShow(has ? 'unlock' : 'setup');
    $('lockGo').addEventListener('click', lockSubmit);
    $('lockPin').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (lockMode() === 'setup') { try { $('lockPin2').focus(); } catch (er) { } } else lockSubmit();
    });
    $('lockPin2').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); lockSubmit(); } });
    $('lockWipe').addEventListener('click', async function () {
      var msg = ko() ? '이 기기의 영수증·엑셀 양식·설정을 모두 지우고 처음부터 시작할까요? 되돌릴 수 없습니다.' : 'Erase every receipt, template and setting on this device? This cannot be undone.';
      if (!window.confirm(msg)) return;
      if (!window.confirm(ko() ? '정말 삭제합니다.' : 'Really erase?')) return;
      await BE.wipeVault();
      S.receipts = []; S.archives = []; S.urls = {};
      lockShow('setup');
    });
  }

  /* ───────── 탭 ───────── */
  function go(tab) {
    S.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab ? 'true' : 'false');
    });
    ['home', 'list', 'add', 'report', 'settings'].forEach(function (k) {
      var s = $('tab-' + k);
      if (s) s.classList.toggle('on', k === tab);
    });
    window.scrollTo(0, 0);
    if (tab === 'report') renderReport();
    if (tab === 'settings') renderSettings();
  }

  function applyI18n() {
    document.documentElement.lang = BE.settings.lang;
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (n) {
      n.textContent = t(n.getAttribute('data-i18n'));
    });
    $('brandSub').textContent = t('brandSub');
    $('langBtn').textContent = ko() ? 'EN' : '한';
    $('search').placeholder = ko() ? '사용목적·항목 검색' : 'Search purpose or category';
    $('fPurpose').placeholder = ko() ? '예: 주하이 OO사 미팅 후 점심 — 구매팀 3명' : 'e.g. Lunch after meeting at ACME, 3 buyers';
    $('fAttendees').placeholder = ko() ? '예: 김철수 부장(OO사), 이영희 과장' : 'e.g. Mr. Kim (ACME), Ms. Lee';
    $('autoHint').textContent = providerKey()
      ? (ko() ? '✨ 사진을 올리면 AI가 영수증을 바로 읽어 일자·시간·통화·금액·항목·사용목적을 자동으로 채웁니다.'
        : '✨ Add a photo and AI reads the receipt, filling date, time, currency, amount, category and purpose.')
      : t('aiNoKeyHint');
    if ($('aboutTxt')) $('aboutTxt').textContent = 'BizExpense Pro v' + APP_VERSION + ' · ' + (ko()
      ? '기업용 영수증·비용처리 정리기 · 설치형 웹앱(PWA)'
      : 'Corporate receipt & expense organizer · PWA');
    $('aiNoKeyMsg').textContent = t('aiNoKeyHint');
    if ($('aiNoKeyInput')) $('aiNoKeyInput').placeholder = ko() ? 'Groq 키(gsk_...) 붙여넣기' : 'Paste a Groq key (gsk_...)';
    $('repHint').textContent = ko()
      ? "출력 기본은 '항목별(" + BE.CATN + "개) 묶음 → 일자별'입니다. 요약서는 항목마다 개별 블록(항목명·건수·소계)으로 묶이고 블록 안은 오래된 날짜순이며, 영수증 사진도 같은 항목끼리 4장/페이지로 인쇄됩니다. '전체 일자별'로 바꾸면 예전처럼 날짜순 한 장 요약서로 나갑니다. iPhone·Android는 인쇄 대화상자에서 'PDF로 저장'을 고르세요."
      : "The default is 'By category (" + BE.CATN + ") → date': each category is its own block (name · count · subtotal), oldest date first, and photos print 4 per page within the same category. Switch to 'All by date' for the previous single-page date-ordered summary. On iPhone/Android choose 'Save as PDF'.";
    $('capHint').textContent = ko()
      ? '사진은 이 기기(IndexedDB)에만 저장되고, 자동으로 최대 1400px·JPEG 78%로 줄여 보관합니다.'
      : 'Photos stay on this device (IndexedDB), auto-resized to max 1400px at JPEG 78%.';
    $('aiHint').textContent = ko()
      ? '키를 넣지 않아도 수동 입력은 그대로 동작합니다. 키는 PIN으로 암호화해 이 기기에만 저장되고, 사진은 선택한 제공자에게만 전송됩니다.'
      : 'Manual entry works without a key. Keys are PIN-encrypted on this device; photos go only to the chosen provider.';
    $('draftSub').textContent = t('draftSub');
  }

  /* ───────── 공통 렌더 ───────── */
  function renderAll() {
    refreshGroups();
    renderHome();
    renderList();
    renderAdd();
    renderEnt();
    renderArchive();
    if (S.tab === 'report') renderReport();
    var hasSample = S.receipts.some(function (r) { return r.sample; });
    if ($('sampleDelBtn')) $('sampleDelBtn').classList.toggle('hidden', !hasSample);
    renderAIState();
    updateAIHint();
  }

  /* #groq_key=... 로 전달된 무료 키를 이 브라우저에만 저장하고 주소창에서 지운다.
     #, #/, ?, ?& 어느 형태로 와도 읽고, 저장이 끝나면 해시를 지워 남지 않게 한다. */
  var pendingGroq = '';   /* 잠금 상태에서 키 링크로 들어온 키 — 해제 후 저장 */
  function hashKey() {
    var h = String(location.hash || '');
    var q = String(location.search || '');
    var src = h.indexOf('groq_key=') >= 0 ? h : (q.indexOf('groq_key=') >= 0 ? q : '');
    if (!src) return;
    var m = src.match(/groq_key=([^&]+)/i);
    if (!m) return;
    var key = '';
    try { key = decodeURIComponent(m[1]).trim(); } catch (e) { key = m[1].trim(); }
    if (key && !BE.vaultReady()) { pendingGroq = key; try { history.replaceState(null, '', location.pathname); } catch (e) { } return; }
    if (key) {
      BE.settings.api = BE.settings.api || {};
      BE.settings.api.groq = key;
      BE.settings.api.provider = 'groq';
      /* 모델 기억을 지워 새 기본 모델부터 다시 시도하게 한다 */
      if (BE.settings.api.models) { delete BE.settings.api.models['groq:vision']; }
      BE.saveSettings();
      if ($('aiProvider')) $('aiProvider').value = 'groq';
      try { renderAIKeys(); } catch (e) { }
      try { renderAIState(); } catch (e) { }
      try { updateAIHint(); } catch (e) { }
      if (S.edit) { try { $('aiNoKey').classList.add('hidden'); } catch (e) { } }
      toast(ko() ? 'Groq 무료 AI 키가 자동 연결되었습니다.' : 'Groq free AI key connected.');
    }
    try {
      var clean = location.pathname + (q.indexOf('groq_key=') >= 0 ? '' : location.search);
      history.replaceState(null, '', clean || location.pathname);
    } catch (e) { try { location.hash = ''; } catch (e2) { } }
  }

  function renderAIState() {
    if (!$('aiGroupState')) return;
    var marked = S.receipts.filter(function (r) { return r.aiGid; });
    var gs = S.groups.filter(function (g) { return g.gid; });
    $('aiGroupUndoBtn').classList.toggle('hidden', !marked.length);
    if (marked.length) {
      $('aiGroupState').textContent = (ko() ? 'AI 그룹 ' + gs.length + '개 · ' + marked.length + '건' : 'AI: ' + gs.length + ' groups · ' + marked.length + ' items');
    } else if (providerKey()) {
      $('aiGroupState').textContent = ko() ? '무료 AI 연결됨' : 'Free AI ready';
    } else {
      $('aiGroupState').textContent = ko() ? '규칙 기반 · 무료 AI 키 없음' : 'Rule-based · no free AI key';
    }
  }

  function scoped() { /* dashboard scope */
    return S.receipts.filter(function (r) {
      if (r.draft) return false;
      if (!S.bundle) return true;
      if (S.bundle === '__none') return !r.bundle;
      return r.bundle === S.bundle;
    }).sort(cmpAsc);
  }

  function totalKRW(list) { return list.reduce(function (a, r) { return a + BE.toKRW(r.amount, r.cur, r.rate); }, 0); }

  function earlyWarnings(r) {
    return BE.chkNo(r, S.receipts.filter(function (x) { return !x.draft; })).filter(function (c) { return c.lv !== 'ok'; });
  }

  /* ───────── 대시보드 ───────── */
  function renderHome() {
    var list = scoped();
    var bundles = [''].concat(BE.settings.bundles).concat(['__none']);
    var counts = {};
    S.receipts.forEach(function (r) {
      if (r.draft) return;
      counts[r.bundle || '__none'] = (counts[r.bundle || '__none'] || 0) + 1;
      counts[''] = (counts[''] || 0) + 1;
    });
    $('homeBundles').innerHTML = bundles.map(function (b) {
      var label = b === '' ? (ko() ? '전체' : 'All') : b === '__none' ? (ko() ? '미지정' : 'No bundle') : b;
      var n = counts[b || '__none'] || 0;
      return '<button class="chip" type="button" data-bundle="' + esc(b) + '" aria-pressed="' + (S.bundle === b) + '">' +
        esc(label) + '<span class="n">' + n + '</span></button>';
    }).join('');

    var total = totalKRW(list);
    var month = BE.monthKey(BE.today());
    var monthTotal = totalKRW(list.filter(function (r) { return BE.monthKey(r.date) === month; }));
    var warnN = list.filter(function (r) { return earlyWarnings(r).length > 0; }).length;
    $('kpis').innerHTML =
      '<div class="kpi"><b class="num">' + list.length + '</b><span>' + t('kCount') + '</span></div>' +
      '<div class="kpi teal"><b class="num">' + BE.money(total) + '</b><span>' + t('kTotal') + '</span></div>' +
      '<div class="kpi"><b class="num">' + BE.money(monthTotal) + '</b><span>' + t('kMonth') + '</span></div>' +
      '<div class="kpi ' + (warnN ? 'red' : '') + '"><b class="num">' + warnN + '</b><span>' + t('kWarn') + '</span></div>';

    $('homePeriod').textContent = list.length
      ? (list[0].date + ' ~ ' + list[list.length - 1].date)
      : '';

    /* 항목별 */
    var byCat = {};
    list.forEach(function (r) {
      var k = r.cat || 'etc';
      byCat[k] = byCat[k] || { n: 0, krw: 0 };
      byCat[k].n++;
      byCat[k].krw += BE.toKRW(r.amount, r.cur, r.rate);
    });
    var rows = BE.CATS.map(function (c) { return { c: c, v: byCat[c.id] }; }).filter(function (x) { return x.v; });
    rows.sort(function (a, b) { return BE.catIndex(a.c.id) - BE.catIndex(b.c.id); });   /* 엑셀 순서 */
    var max = rows.length ? rows[0].v.krw : 1;
    $('catSummary').innerHTML = rows.length ? rows.map(function (x) {
      var pct = Math.max(2, Math.round(x.v.krw / max * 100));
      return '<div class="catrow"><span class="nm">' + x.c.em + ' ' + esc(BE.lab(x.c)) + '</span>' +
        '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="amt">' + BE.money(x.v.krw) + ' <em style="font-style:normal;color:var(--muted2);font-size:10.5px">' + x.v.n + (ko() ? '건' : '') + '</em></span></div>';
    }).join('') : '<div class="empty"><span class="e">🧾</span>' + (ko() ? '아직 영수증이 없습니다. [추가]에서 촬영하거나 직접 입력하세요.' : 'No receipts yet. Add one from the Add tab.') + '</div>';

    /* 통합 그룹 */
    var gs = S.groups.filter(function (g) { return g.n >= 2; });
    var gSum = gs.reduce(function (a, g) { return a + g.total; }, 0);
    $('groupSub').textContent = gs.length ? (gs.length + (ko() ? '개 그룹 · ' : ' groups · ') + BE.money(gSum)) : '';
    $('groupSummary').innerHTML = gs.length ? gs.slice().reverse().slice(0, 8).map(function (g) {
      return '<div class="grow"><span class="badge grp">' + (ko() ? '통합 ' : 'Group ') + g.n + (ko() ? '건' : '') + '</span>' +
        '<span class="gd">' + esc(BE.dayLabel(g.date)) + ' ' + esc(BE.groupTimeLabel(g)) + '</span>' +
        '<span class="gp">' + esc(g.purpose || (ko() ? '목적 미입력' : 'No purpose')) + '</span>' +
        '<span class="gc">' + esc(groupCatLabel(g)) + '</span>' +
        '<span class="ga">' + BE.money(g.total) + '</span></div>';
    }).join('') : '<div class="tiny">' + (ko() ? '통합할 영수증이 아직 없습니다.' : 'Nothing grouped yet.') + '</div>';

    /* 묶음별 */
    var byB = {};
    S.receipts.forEach(function (r) {
      if (r.draft) return;
      var k = r.bundle || '__none';
      byB[k] = byB[k] || { n: 0, krw: 0 };
      byB[k].n++; byB[k].krw += BE.toKRW(r.amount, r.cur, r.rate);
    });
    var bks = Object.keys(byB).sort(function (a, b) { return byB[b].krw - byB[a].krw; });
    $('bundleSummary').innerHTML = bks.length ? '<table><thead><tr><th>' + (ko() ? '묶음' : 'Bundle') + '</th><th class="r">' + (ko() ? '건수' : 'Items') + '</th><th class="r">' + (ko() ? '금액' : 'Amount') + '</th></tr></thead><tbody>' +
      bks.map(function (k) {
        var nm = k === '__none' ? (ko() ? '미지정' : 'No bundle') : k;
        return '<tr><td>' + esc(nm) + '</td><td class="r num">' + byB[k].n + '</td><td class="r num">' + BE.money(byB[k].krw) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<div class="tiny">—</div>';

    /* 월별 */
    var byMonth = {};
    list.forEach(function (r) {
      var k = BE.monthKey(r.date) || '-';
      byMonth[k] = byMonth[k] || { n: 0, krw: 0 };
      byMonth[k].n++; byMonth[k].krw += BE.toKRW(r.amount, r.cur, r.rate);
    });
    var mks = Object.keys(byMonth).sort().reverse().slice(0, 8);
    $('monthSummary').innerHTML = mks.length ? '<table><thead><tr><th>' + (ko() ? '월' : 'Month') + '</th><th class="r">' + (ko() ? '건수' : 'Count') + '</th><th class="r">' + (ko() ? '금액' : 'Amount') + '</th></tr></thead><tbody>' +
      mks.map(function (k) {
        return '<tr><td>' + esc(k) + '</td><td class="r num">' + byMonth[k].n + '</td><td class="r num">' + BE.money(byMonth[k].krw) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<div class="tiny">—</div>';

    /* 점검 */
    var warnRows = [];
    list.forEach(function (r) {
      var ws = earlyWarnings(r);
      if (ws.length) warnRows.push({ r: r, ws: ws });
    });
    warnRows.sort(function (a, b) { return b.ws.length - a.ws.length; });
    $('warnCount').textContent = String(warnRows.length);
    $('warnCount').className = 'badge ' + (warnRows.length ? 'warn' : 'ok');
    $('warnList').innerHTML = warnRows.length ? warnRows.slice(0, 8).map(function (x) {
      return '<button type="button" class="item" data-edit="' + x.r.id + '" style="margin-bottom:6px">' +
        '<span class="thumb">' + (urlOf(x.r.img) ? '<img src="' + esc(urlOf(x.r.img)) + '" alt="">' : (BE.cat(x.r.cat).em)) + '</span>' +
        '<span class="mid"><span class="l1"><b class="mname">' + esc(x.r.purpose || t('noPurpose')) + '</b></span>' +
        '<span class="l2">' + esc(x.ws[0][BE.settings.lang] || x.ws[0].ko) + (x.ws.length > 1 ? ' 외 ' + (x.ws.length - 1) + '건' : '') + '</span></span>' +
        '<span class="amt">' + BE.curMoney(x.r.amount, x.r.cur) + '<small>' + esc(x.r.date || '') + '</small></span></button>';
    }).join('') : '<div class="chk ok"><span class="i">✅</span><span class="t">' + (ko() ? '점검이 필요한 영수증이 없습니다.' : 'Nothing needs attention.') + '</span></div>';

    /* 최근 */
    var recent = S.receipts.filter(function (r) { return !r.draft; }).sort(cmpDesc).slice(0, 5);
    $('recentList').innerHTML = recent.length ? recent.map(function (r) { return itemHTML(r); }).join('') : '<div class="tiny">—</div>';
  }

  /* ───────── 영수증 아이템 ───────── */
  function itemHTML(r, no) {
    var c = BE.cat(r.cat);
    var krw = BE.toKRW(r.amount, r.cur, r.rate);
    var ws = earlyWarnings(r);
    var isF = r.cur !== 'KRW';
    var g = S.groupOf[r.id];
    var gTag = (g && g.n >= 2)
      ? '<span class="badge grp" title="' + esc(groupWhen(g) + ' · ' + groupCatLabel(g)) + '">🔗 ' + t('groupBadge') + ' ' + g.n + (ko() ? '건 · ' : ' · ') + BE.money(g.total) + '</span>'
      : '';
    return '<button type="button" class="item" data-edit="' + esc(r.id) + '">' +
      '<span class="thumb">' + (urlOf(r.img) ? '<img src="' + esc(urlOf(r.img)) + '" alt="" loading="lazy">' : c.em) + '</span>' +
      '<span class="mid"><span class="l1">' +
      (no ? '<span class="no">#' + pad2(no) + '</span>' : '') +
      '<span class="tag ' + c.g + '">' + c.em + ' ' + esc(BE.lab(c)) + '</span>' +
      (ws.length ? '<span class="badge warn">⚠ ' + ws.length + '</span>' : '') +
      gTag +
      (r.bundle ? '<span class="badge">' + esc(r.bundle) + '</span>' : '') +
      '</span>' +
      '<span class="mname" style="display:block">' + esc(r.purpose || t('noPurpose')) + '</span>' +
      '<span class="l2">' + esc([r.attendees, r.note].filter(function (v) { return v; }).join(' · ') || (r.purpose ? '' : (ko() ? '사용목적을 적으면 요약서에 그대로 들어갑니다' : 'Add a purpose for the report'))) + '</span></span>' +
      '<span class="amt">' + (isF ? BE.curMoney(r.amount, r.cur) + '<small>' + BE.money(krw) + '</small>' : BE.money(krw)) +
      '<small>' + esc((r.date || '').slice(5)) + (r.time ? ' ' + esc(r.time) : '') + '</small></span>' +
      '</button>';
  }

  /* ───────── 목록 ───────── */
  function renderList() {
    var groups = [{ id: 'all', ko: '전체', en: 'All' }].concat(BE.GROUPS);
    var base = S.receipts.filter(function (r) {
      if (r.draft) return false;
      if (S.listGroup !== 'all' && BE.cat(r.cat).g !== S.listGroup) return false;
      if (S.listBundle) {
        if (S.listBundle === '__none') { if (r.bundle) return false; }
        else if (r.bundle !== S.listBundle) return false;
      }
      if (S.q) {
        var hay = [r.purpose, r.attendees, r.note, r.bundle, BE.lab(BE.cat(r.cat))].join(' ').toLowerCase();
        if (hay.indexOf(S.q.toLowerCase()) < 0) return false;
      }
      return true;
    }).sort(cmpAsc);

    var nums = {};
    var allSorted = BE.sortBySheet(S.receipts.filter(function (r) { return !r.draft; }));
    allSorted.forEach(function (r, i) { nums[r.id] = i + 1; });

    $('groupChips').innerHTML = groups.map(function (g) {
      var n = g.id === 'all'
        ? S.receipts.filter(function (r) { return !r.draft; }).length
        : S.receipts.filter(function (r) { return !r.draft && BE.cat(r.cat).g === g.id; }).length;
      return '<button class="chip" type="button" data-group="' + g.id + '" aria-pressed="' + (S.listGroup === g.id) + '">' +
        esc(BE.lab(g)) + '<span class="n">' + n + '</span></button>';
    }).join('');

    /* 엑셀 시트·열 순서대로 항목을 먼저 묶고, 그 안에서 일자·시간순 (요구사항 ②) */
    var usedCats = {};
    base.forEach(function (r) { usedCats[r.cat] = 1; });
    var catOrder = BE.CATS.filter(function (c) { return usedCats[c.id]; });
    var byCat = {};
    base.forEach(function (r) { (byCat[r.cat] = byCat[r.cat] || []).push(r); });

    $('listBody').innerHTML = catOrder.length ? catOrder.map(function (c) {
      var rr = byCat[c.id].slice().sort(cmpAsc);
      var sum = totalKRW(rr);
      var seen = {};
      var g = BE.GROUPS.filter(function (x) { return x.id === c.g; })[0];
      var body = rr.map(function (r) {
        var grp = S.groupOf[r.id];
        var head = '';
        if (grp && grp.n >= 2) {
          var gk = BE.groupKeyOf(grp);
          if (!seen[gk]) {
            seen[gk] = 1;
            head = '<div class="grphead"><span class="badge grp">🔗 ' + t('groupBadge') + ' ' + grp.n + (ko() ? '건' : '') + '</span>' +
              '<span class="gtt">' + esc(BE.groupTimeLabel(grp)) + ' · ' + esc(grp.purpose || (ko() ? '목적 미입력' : 'No purpose')) + '</span>' +
              '<span class="gsum">' + BE.money(grp.total) + '</span></div>';
          }
        }
        return head + itemHTML(r, nums[r.id]);
      }).join('');
      return '<div class="daygroup"><div class="dayhead"><span class="dt">' + c.em + ' ' + esc(BE.lab(c)) +
        '<span class="tiny" style="margin-left:6px">' + esc(g ? BE.lab(g) : '') + (c.sheet ? ' · ' + esc(c.sheet) : '') + '</span></span>' +
        '<span class="badge">' + rr.length + '</span><span class="sum">' + BE.money(sum) + '</span></div>' +
        body + '</div>';
    }).join('') : '<div class="card"><div class="empty"><span class="e">🧾</span>' +
      (ko() ? '조건에 맞는 영수증이 없습니다.' : 'No receipts match.') +
      '<div style="margin-top:10px"><button class="btn pri sm" type="button" data-goto="add">➕ ' + t('tabAdd') + '</button></div></div></div>';
  }

  /* ───────── 작성 대기 ───────── */
  function renderAdd() {
    var drafts = S.receipts.filter(function (r) { return r.draft; }).sort(cmpDesc);
    $('draftCount').textContent = String(drafts.length);
    if ($('clearDraftBtn')) $('clearDraftBtn').classList.toggle('hidden', !drafts.length);
    $('draftList').innerHTML = drafts.length ? drafts.map(function (r) {
      var url = urlOf(r.img);
      return '<div class="draft" data-edit="' + esc(r.id) + '" role="button" tabindex="0">' +
        (url ? '<img src="' + esc(url) + '" alt="">' : '<div class="thumb" style="width:46px;height:46px;border-radius:8px;display:grid;place-items:center;background:#0e151e;border:1px solid var(--line)">📝</div>') +
        '<div class="tx"><b>' + esc(r.purpose || (ko() ? '내용 입력 필요' : 'Needs details')) + '</b>' +
        '<span>' + esc(r.date || '') + ' · ' + esc(BE.lab(BE.cat(r.cat))) + (r.amount ? ' · ' + BE.curMoney(r.amount, r.cur) : '') + '</span></div>' +
        '<button class="btn sm gho" type="button" data-edit="' + esc(r.id) + '">' + (ko() ? '입력' : 'Edit') + '</button>' +
        '<button class="btn sm red" type="button" data-deldraft="' + esc(r.id) + '" aria-label="' + t('draftDel') + '" title="' + t('draftDel') + '" style="padding:7px 9px">🗑</button></div>';
    }).join('') : '<div class="tiny">' + t('draftNone') + '</div>';
  }

  /* ───────── 작성대기 삭제 (개별 · 전체) ───────── */
  function dropDraft(rec) {
    var p = BE.delImage(rec.img).catch(function () { });
    if (rec.img && S.urls[rec.img]) { try { URL.revokeObjectURL(S.urls[rec.img]); } catch (e) { } delete S.urls[rec.img]; }
    return p.then(function () { return BE.dbDel('receipts', rec.id); }).then(function () {
      S.receipts = S.receipts.filter(function (x) { return x.id !== rec.id; });
    }).catch(function () {
      S.receipts = S.receipts.filter(function (x) { return x.id !== rec.id; });
    });
  }
  function deleteDraft(id) {
    var rec = S.receipts.filter(function (x) { return x.id === id && x.draft; })[0];
    if (!rec) return;
    var ok = window.confirm(ko() ? '이 작성대기 영수증을 삭제할까요? 사진도 함께 삭제됩니다.' : 'Delete this draft and its photo?');
    if (!ok) return;
    if (S.edit && S.edit.id === rec.id) closeEditor();
    dropDraft(rec).then(function () {
      renderAll();
      toast(ko() ? '작성대기 1건을 삭제했습니다.' : 'Draft deleted.');
    });
  }
  async function clearDrafts() {
    var drafts = S.receipts.filter(function (r) { return r.draft; });
    if (!drafts.length) { toast(t('draftNone')); return; }
    var pics = drafts.filter(function (r) { return r.img; }).length;
    var ok = window.confirm(ko()
      ? '작성대기 ' + drafts.length + '건을 모두 삭제할까요?\n(사진 ' + pics + '장 포함 · 이미 저장한 영수증은 그대로 남습니다)'
      : 'Delete all ' + drafts.length + ' drafts? (' + pics + ' photos included; saved receipts stay.)');
    if (!ok) return;
    if (S.edit && S.edit.draft) closeEditor();
    for (var i = 0; i < drafts.length; i++) await dropDraft(drafts[i]);
    renderAll();
    toast(ko() ? '작성대기 ' + drafts.length + '건을 삭제했습니다.' : drafts.length + ' drafts deleted.');
  }

  /* ───────── 입력 처리(촬영·업로드) ───────── */
  async function ingestFiles(files) {
    var arr = Array.prototype.slice.call(files || []).filter(function (f) { return /^image\//.test(f.type || ''); });
    if (!arr.length) return;
    var made = [];
    for (var i = 0; i < arr.length; i++) {
      toast((ko() ? '사진 처리 중… ' : 'Processing… ') + (i + 1) + '/' + arr.length);
      try {
        var blob = await BE.resizeImage(arr[i], 1400, 0.78);
        var id = BE.uid();
        await BE.putImage(id + '-img', blob);
        try { S.urls[id + '-img'] = URL.createObjectURL(blob); } catch (e) { }
        var rec = {
          id: id, draft: true, date: BE.today(), time: BE.nowHM(), cat: 'lt-lunch',
          amount: '', cur: 'KRW', rate: 1,
          pay: BE.settings.pay, purpose: '', attendees: '', note: '', bundle: '',
          img: id + '-img', created: Date.now(), updated: Date.now()
        };
        await BE.putReceipt(rec);
        S.receipts.push(rec);
        made.push(rec);
      } catch (e) {
        toast(ko() ? '사진을 읽지 못했습니다: ' + e.message : 'Could not read image: ' + e.message);
      }
    }
    renderAdd(); renderHome();
    if (made.length) {
      openEditor(made[0]);
      if (made.length > 1) toast(ko() ? made.length + '장을 추가했습니다. 저장 후 다음 장으로 이어집니다.' : made.length + ' photos added. Save to continue.');
    }
  }

  function newManual() {
    var rec = {
      id: BE.uid(), draft: true, date: BE.today(), time: BE.nowHM(), cat: 'lt-lunch',
      amount: '', cur: 'KRW', rate: 1,
      pay: BE.settings.pay, purpose: '', attendees: '', note: '', bundle: '',
      img: '', created: Date.now(), updated: Date.now()
    };
    S.receipts.push(rec);
    BE.putReceipt(rec);
    openEditor(rec);
  }

  /* ───────── 편집기 ───────── */
  function openEditor(rec) {
    S.edit = rec;
    S.editIsNew = !!rec.draft;
    S.newBlob = null;
    $('editor').hidden = false;
    document.body.style.overflow = 'hidden';
    $('edTitle').textContent = (S.editIsNew ? (ko() ? '영수증 입력' : 'New receipt') : (ko() ? '영수증 수정' : 'Edit receipt'));
    $('fDate').value = rec.date || BE.today();
    $('fTime').value = rec.time || BE.nowHM();

    $('fPay').innerHTML = BE.PAYS.map(function (p) {
      return '<option value="' + p.id + '"' + (rec.pay === p.id ? ' selected' : '') + '>' + p.em + ' ' + esc(BE.lab(p)) + '</option>';
    }).join('');
    var bopts = '<option value="">' + (ko() ? '(없음)' : '(none)') + '</option>' +
      BE.settings.bundles.map(function (b) { return '<option value="' + esc(b) + '"' + (rec.bundle === b ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') +
      '<option value="__new">➕ ' + (ko() ? '새 묶음…' : 'New bundle…') + '</option>';
    $('fBundle').innerHTML = bopts;
    $('fAmount').value = rec.amount === 0 || rec.amount === '' ? '' : rec.amount;
    $('fPurpose').value = rec.purpose || '';
    $('fAttendees').value = rec.attendees || '';
    $('fNote').value = rec.note || '';
    $('delBtn').classList.toggle('hidden', S.editIsNew);
    renderCatPick(rec.cat);
    renderItemFields(rec.cat, rec);
    renderEditorImage();
    updateKRW();
    updateChecks();
    $('aiState').textContent = '';
    aiBusy(false);
    hideAIError();
    setAIBtn(rec.aiRead ? 'retry' : 'idle');
    updateAIHint();
    var sh = $('editor').querySelector('.sheet');
    if (sh) sh.scrollTop = 0;
    var willAuto = rec.draft && rec.img && !rec.aiRead && providerKey() && BE.settings.autoAI !== false;
    if (!willAuto) setTimeout(function () { if (rec.draft) $('fAmount').focus(); }, 120);
    /* 사진을 올렸으면 버튼 없이 바로 AI 자동 읽기 — 키가 있고 자동 읽기가 꺼져 있지 않을 때 */
    if (rec.draft && rec.img && !rec.aiRead && rec.reading !== true) {
      if (providerKey() && BE.settings.autoAI !== false) setTimeout(function () { runAI(); }, 120);
      else setTimeout(showNoKeyHint, 160);
    }
  }

  function setAIBtn(mode) {
    var b = $('aiBtn');
    if (!b) return;
    if (mode === 'reading') b.innerHTML = '⏳ ' + (ko() ? '읽는 중…' : 'Reading…');
    else if (mode === 'retry') b.innerHTML = '🔄 ' + (ko() ? '영수증 다시 읽기' : 'Read receipt again');
    else b.innerHTML = '✨ ' + (ko() ? 'AI 영수증 자동 입력' : 'AI auto-fill');
  }
  function aiBusy(on, msg) {
    var st = $('aiStatus');
    if (!st) return;
    st.classList.toggle('hidden', !on);
    if (msg) $('aiStatusText').textContent = msg;
    if (on && st.scrollIntoView) { try { st.scrollIntoView({ block: 'nearest' }); } catch (e) { } }
  }
  function updateAIHint() {
    var has = !!providerKey();
    if ($('aiNoKey')) $('aiNoKey').classList.toggle('hidden', has);
    if ($('autoHint')) $('autoHint').textContent = has
      ? (ko() ? '✨ 사진을 올리면 AI가 영수증을 바로 읽어 일자·시간·통화·금액·항목·사용목적을 자동으로 채웁니다.'
        : '✨ Add a photo and AI reads the receipt, filling date, time, currency, amount, category and purpose.')
      : t('aiNoKeyHint');
  }
  function showNoKeyHint() {
    updateAIHint();
    $('aiNoKey').classList.remove('hidden');
    toast(t('aiNoKeyHint'));
  }
  /* 편집 화면에서 바로 키를 붙여넣어 저장 — 설정 화면까지 가지 않아도 되게 */
  function saveQuickKey() {
    var inp = $('aiNoKeyInput');
    var v = inp ? String(inp.value || '').trim() : '';
    if (!v) { toast(ko() ? '키를 붙여넣어 주세요.' : 'Paste a key first.'); return; }
    if (v.length < 20 || /\s/.test(v)) { toast(ko() ? '키 형식이 아닙니다. gsk_로 시작하는 Groq 키를 붙여넣어 주세요.' : 'That does not look like a key.'); return; }
    BE.settings.api = BE.settings.api || {};
    BE.settings.api.groq = v;
    BE.settings.api.provider = 'groq';
    if (BE.settings.api.models) { delete BE.settings.api.models['groq:vision']; }
    BE.saveSettings();
    if (inp) inp.value = '';
    if ($('aiProvider')) $('aiProvider').value = 'groq';
    hideAIError();
    try { renderAIKeys(); renderAIState(); updateAIHint(); } catch (e) { }
    $('aiNoKey').classList.add('hidden');
    toast(ko() ? 'Groq 키를 저장했습니다. 영수증을 다시 읽습니다…' : 'Groq key saved — reading the receipt again…');
    if (S.edit) setTimeout(runAI, 150);
  }

  function closeEditor(saved) {
    var r = S.edit;
    if (!saved && r && r.draft && !BE.n(r.amount) && !r.purpose && !S.newBlob) {
      (async function () {
        try {
          if (r.img) { await BE.delImage(r.img); if (S.urls[r.img]) { URL.revokeObjectURL(S.urls[r.img]); delete S.urls[r.img]; } }
          await BE.dbDel('receipts', r.id);
          S.receipts = S.receipts.filter(function (x) { return x.id !== r.id; });
          renderAll();
        } catch (e) { }
      })();
    }
    $('editor').hidden = true;
    document.body.style.overflow = '';
    aiBusy(false);
    hideAIError();
    if ($('aiNoKeyInput')) $('aiNoKeyInput').value = '';
    S.edit = null;
    S.newBlob = null;
  }

  function renderCatPick(sel) {
    var html = '';
    BE.GROUPS.forEach(function (g) {
      var sheet = g.sheet ? ' · ' + g.sheet : '';
      html += '<div class="grp">' + esc(BE.lab(g)) + '<span style="font-weight:600;opacity:.6">' + esc(sheet) + '</span></div>';
      BE.CATS.filter(function (c) { return c.g === g.id; }).forEach(function (c) {
        html += '<button type="button" class="catbtn" data-cat="' + c.id + '" aria-pressed="' + (c.id === sel) + '"><span>' + c.em + ' ' + esc(BE.lab(c)) + '</span></button>';
      });
    });
    $('catPick').innerHTML = html;
  }

  /* 항목별 보조 필드 — 엑셀의 열(마일리지·명단·Share·Host·1a 상세)을 그대로 입력받는다 */
  function renderItemFields(catId, rec) {
    var c = BE.cat(catId);
    rec = rec || {};
    var k = ko();
    var h = '';
    var v = function (x) { return x == null ? '' : String(x); };
    if (c.kind === 'os' || c.kind === 'osent') {
      var cur = rec.cur || 'KRW';
      var rate = BE.n(rec.rate) || BE.rateOf(cur);
      h += '<div class="grid2">' +
        '<label class="field"><span>' + (k ? '통화 (Travel C열)' : 'Currency') + '</span><select id="ifCur">' +
        BE.CUR_ORDER.map(function (x) { return '<option value="' + x + '"' + (x === cur ? ' selected' : '') + '>' + x + ' · ' + esc(BE.lab(BE.CURS[x])) + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="field"><span>' + (k ? '환율 (1 단위 → KRW)' : 'Rate to KRW') + '</span><input id="ifRate" inputmode="decimal" value="' + (rate || '') + '"></label></div>';
      if (c.kind === 'os') h += '<p class="hint">' + (k ? '해외출장 Others에는 회사 규정에 따른 출장수당을 넣습니다.' : 'Overseas Others: per diem per your company policy.') + '</p>';
    }
    if (c.kind === 'mileage') {
      h += '<div class="grid2">' +
        '<label class="field"><span>' + (k ? '출발지 (From)' : 'From') + '</span><input id="ifFrom" value="' + esc(v(rec.mFrom)) + '"></label>' +
        '<label class="field"><span>' + (k ? '도착지 (To)' : 'To') + '</span><input id="ifTo" value="' + esc(v(rec.mTo)) + '"></label></div>' +
        '<div class="grid2">' +
        '<label class="field"><span>' + (k ? '시작 km (Start)' : 'Start km') + '</span><input id="ifKmStart" type="number" inputmode="decimal" value="' + (BE.n(rec.kmStart) || '') + '"></label>' +
        '<label class="field"><span>' + (k ? '종료 km (End)' : 'End km') + '</span><input id="ifKmEnd" type="number" inputmode="decimal" value="' + (BE.n(rec.kmEnd) || '') + '"></label></div>' +
        '<p class="hint" id="ifMileHint">' + (k ? '엑셀 1c.Mileage와 같게 (종료−시작) × 500원으로 자동 계산됩니다.' : '(End − Start) × 500 KRW, same as 1c.Mileage.') + '</p>';
    }
    if (c.kind === 'lunch') {
      var roster = BE.settings.roster || [];
      var picked = {};
      (rec.lunchNames || []).forEach(function (n) { picked[n] = 1; });
      h += '<div class="field"><span>' + (k ? '함께 식사한 직원 (1b.Lunch 명단)' : 'Staff who joined (1b.Lunch)') + '</span>';
      if (!roster.length) {
        h += '<p class="hint">' + (k ? '엑셀 양식의 1b.Lunch 명단을 먼저 등록하면 여기에 이름이 나옵니다 (설정 → 엑셀 양식).' : 'Register your Excel form first to load the staff names.') + '</p>';
      } else {
        h += '<div class="catgrid" id="ifNames">' + roster.map(function (n) {
          return '<button type="button" class="catbtn" data-name="' + esc(n) + '" aria-pressed="' + !!picked[n] + '"><span>' + esc(n) + '</span></button>';
        }).join('') + '</div>';
      }
      h += '<p class="hint" id="ifLunchHint"></p></div>';
    }
    if (c.share) {
      h += '<label class="field"><span>' + (k ? '당사부담분 Share % (기본 100)' : 'Share % (default 100)') + '</span><input id="ifShare" type="number" inputmode="decimal" min="0" max="100" value="' + (BE.n(rec.share) || 100) + '"></label>';
    }
    if (c.golf) {
      h += '<label class="switch"><input type="checkbox" id="ifHost"' + (rec.host ? ' checked' : '') + '><span>' + (k ? 'Host — Host 혹은 홀로 접대 시 Y (엑셀 O열)' : 'Host — Y when hosting alone (col O)') + '</span></label>';
    }
    if (c.g === 'local') {
      h += '<div class="grid2">' +
        '<label class="field"><span>' + (k ? '고객사 (1a Customer)' : 'Customer (1a)') + '</span><input id="ifCustomer" value="' + esc(v(rec.customer)) + '"></label>' +
        '<label class="field"><span>' + (k ? '담당자 (1a Contact Person)' : 'Contact person (1a)') + '</span><input id="ifContact" value="' + esc(v(rec.contact)) + '"></label></div>';
      h += '<label class="switch"><input type="checkbox" id="ifMultiDay"' + (rec.multiDay ? ' checked' : '') + '><span>' + (k ? '1일 초과 출장 Days = Y' : 'Trip over 1 day (Days = Y)') + '</span></label>';
    }
    if (c.g === 'ent' || c.g === 'osent') {
      h += '<div class="grid2">' +
        '<label class="field"><span>' + (k ? '고객사 (1a Customer)' : 'Customer (1a)') + '</span><input id="ifCustomer" value="' + esc(v(rec.customer)) + '"></label>' +
        '<label class="field"><span>' + (k ? '주제 (1a Topic)' : 'Topic (1a)') + '</span><input id="ifTopic" value="' + esc(v(rec.topic)) + '"></label></div>';
    }
    if (c.haveDetail) {
      h += '<label class="field"><span>' + (k ? 'Details 메모 (엑셀 Details 열)' : 'Details memo') + '</span><input id="ifMemo" value="' + esc(v(rec.memo)) + '"></label>';
    }
    if (catId === 'lunch') {
      h += '<label class="field"><span>' + (k ? '총 금액 안에서 1인당' : 'Per person') + '</span><div class="tiny" id="ifPer"></div></label>';
    }
    $('itemFields').innerHTML = h;
    updateItemHint();
  }

  function updateItemHint() {
    var rec = S.edit || {};
    var c = BE.cat(rec.cat);
    try {
      if (c.kind === 'mileage') {
        var km = BE.kmOf({
          kmStart: BE.n($('ifKmStart') && $('ifKmStart').value),
          kmEnd: BE.n($('ifKmEnd') && $('ifKmEnd').value)
        });
        var amt = km * BE.MILEAGE_RATE;
        if ($('fAmount')) $('fAmount').value = amt || '';
        if ($('ifMileHint')) $('ifMileHint').textContent = (ko() ? '주행 ' : 'Distance ') + BE.fmtNum(km, 0) + ' km × 500 = ' + BE.money(amt);
      }
      if (c.kind === 'lunch') {
        var n = document.querySelectorAll('#ifNames [aria-pressed="true"]').length;
        var total = BE.n($('fAmount') && $('fAmount').value);
        var per = n > 0 ? Math.round(total / n) : 0;
        var limp = BE.n(BE.settings.limits['lunch']);
        if ($('ifLunchHint')) $('ifLunchHint').textContent = (ko()
          ? n + '명 · 1인당 ' + BE.money(per) + (limp > 0 ? ' (한도 ' + BE.money(limp) + (per > limp ? ' — 초과' : '') + ')' : '')
          : n + ' people · ' + BE.money(per));
        if ($('ifPer')) $('ifPer').textContent = n ? n + (ko() ? '명 · 1인당 ' : ' people · ') + BE.money(per) : (ko() ? '인원을 체크하면 자동 계산됩니다.' : 'Tick people to compute.');
      }
    } catch (e) { }
  }

  function renderEditorImage() {
    var url = S.newBlob ? URL.createObjectURL(S.newBlob) : urlOf(S.edit && S.edit.img);
    if (S.newBlob) {
      if (S._newUrl) URL.revokeObjectURL(S._newUrl);
      S._newUrl = url;
    }
    $('edImg').innerHTML = url
      ? '<img src="' + esc(url) + '" alt="영수증 사진">'
      : '<div class="ph">' + (ko() ? '사진 없음 — 촬영하거나 업로드하세요' : 'No photo — capture or upload') + '</div>';
  }

  function readEditor() {
    var rec = S.edit;
    if (!rec) return null;
    var sel = document.querySelector('#catPick [aria-pressed="true"]');
    var cat = sel ? sel.getAttribute('data-cat') : rec.cat;
    var c = BE.cat(cat);
    var val = function (id) { var el = $(id); return el ? String(el.value || '') : ''; };
    var chk = function (id) { var el = $(id); return !!(el && el.checked); };
    var foreign = (c.kind === 'os' || c.kind === 'osent');
    var cur = foreign ? (val('ifCur') || 'KRW') : 'KRW';
    var rate = foreign ? (BE.n(val('ifRate')) || BE.rateOf(cur)) : 1;
    var names = [];
    if (c.kind === 'lunch') {
      Array.prototype.forEach.call(document.querySelectorAll('#ifNames [aria-pressed="true"]'), function (b) {
        names.push(b.getAttribute('data-name'));
      });
    }
    var out = {
      id: rec.id,
      draft: rec.draft,
      date: $('fDate').value || '',
      time: $('fTime').value || '',
      cat: cat,
      amount: BE.n($('fAmount').value),
      cur: cur,
      rate: rate,
      pay: $('fPay').value,
      purpose: $('fPurpose').value.trim(),
      attendees: $('fAttendees').value.trim(),
      note: $('fNote').value.trim(),
      bundle: $('fBundle').value === '__new' ? '' : $('fBundle').value,
      img: rec.img || '',
      aiRead: rec.aiRead || false,
      sample: rec.sample || false,
      created: rec.created || Date.now(),
      updated: Date.now(),
      customer: val('ifCustomer').trim(),
      contact: val('ifContact').trim(),
      topic: val('ifTopic').trim(),
      memo: val('ifMemo').trim(),
      share: c.share ? (BE.n(val('ifShare')) || 100) : 0,
      host: c.golf ? chk('ifHost') : false,
      multiDay: c.g === 'local' ? chk('ifMultiDay') : false,
      mFrom: val('ifFrom').trim(),
      mTo: val('ifTo').trim(),
      kmStart: BE.n(val('ifKmStart')),
      kmEnd: BE.n(val('ifKmEnd')),
      lunchNames: names
    };
    if (c.kind === 'mileage') out.amount = BE.kmOf(out) * BE.MILEAGE_RATE;
    return out;
  }

  function updateKRW() {
    var sel = document.querySelector('#catPick [aria-pressed="true"]');
    var catId = sel ? sel.getAttribute('data-cat') : (S.edit && S.edit.cat);
    var c = BE.cat(catId);
    var curEl = $('ifCur');
    var cur = curEl ? curEl.value : 'KRW';
    var amount = BE.n($('fAmount').value);
    var rateEl = $('ifRate');
    var rate = cur === 'KRW' ? 1 : (BE.n(rateEl && rateEl.value) || BE.rateOf(cur));
    var krw = BE.toKRW(amount, cur, rate);
    if (c.kind === 'mileage') {
      $('krwHint').textContent = BE.money(krw) + (ko() ? ' · 마일리지는 자동 계산됩니다' : ' · mileage is computed');
      return;
    }
    $('krwHint').textContent = cur !== 'KRW'
      ? BE.curMoney(amount, cur) + ' × ' + BE.fmtNum(rate, 2) + ' = ' + BE.money(krw)
      : BE.money(krw);
  }

  var chkTimer = null;
  function updateChecks() {
    clearTimeout(chkTimer);
    chkTimer = setTimeout(function () {
      var r = readEditor();
      if (!r) return;
      var all = S.receipts.filter(function (x) { return !x.draft && x.id !== r.id; });
      var list = BE.chkNo(r, all);
      $('checkList').innerHTML = list.map(function (c) {
        var ic = c.lv === 'warn' ? '⚠️' : c.lv === 'info' ? '💡' : '✅';
        return '<div class="chk ' + c.lv + '"><span class="i">' + ic + '</span><span class="t">' + esc(c[BE.settings.lang] || c.ko) + '</span></div>';
      }).join('');

      /* 같은 날짜·비슷한 시간대·같은 목적이면 통합 그룹 안내 */
      var tmp = all.concat([Object.assign({}, r, { draft: false })]);
      var gs = BE.groupReceipts(tmp);
      var mine = null;
      gs.forEach(function (g) {
        g.items.forEach(function (x) { if (x.id === r.id) mine = g; });
      });
      var info = $('grpInfo');
      if (mine && mine.n >= 2) {
        info.classList.remove('hidden');
        info.innerHTML = '<span class="badge grp">🔗 ' + t('groupBadge') + ' ' + mine.n + (ko() ? '건' : '') + '</span>' +
          '<span class="gtt">' + esc(BE.groupTimeLabel(mine)) + ' · ' + esc(groupCatLabel(mine)) + '</span>' +
          '<span class="gsum">' + BE.money(mine.total) + '</span>';
      } else {
        info.classList.add('hidden');
        info.innerHTML = '';
      }
    }, 220);
  }

  async function saveEditor() {
    var r = readEditor();
    if (!r) return;
    if (!r.date) { toast(ko() ? '일자를 입력하세요.' : 'Date is required.'); return; }
    if (!r.amount) { toast(ko() ? '금액을 입력하세요.' : 'Amount is required.'); return; }
    if (r.bundle === '__new' || $('fBundle').value === '__new') { r.bundle = promptBundle(); }
    if (S.newBlob) {
      var imgId = r.id + '-img';
      await BE.putImage(imgId, S.newBlob);
      try { S.urls[imgId] = URL.createObjectURL(S.newBlob); } catch (e) { }
      r.img = imgId;
    }
    r.draft = false;
    await BE.putReceipt(r);
    var i = S.receipts.findIndex(function (x) { return x.id === r.id; });
    if (i >= 0) S.receipts[i] = r; else S.receipts.push(r);
    S.receipts.sort(cmpDesc);
    S.edit = null;
    closeEditor(true);
    renderAll();
    var ws = BE.chkNo(r, S.receipts.filter(function (x) { return !x.draft && x.id !== r.id; })).filter(function (c) { return c.lv !== 'ok'; });
    var g = S.groupOf[r.id];
    toast((ko() ? '저장했습니다' : 'Saved') +
      (g && g.n >= 2 ? ' · ' + (ko() ? '통합 ' + g.n + '건 ' + BE.money(g.total) : 'group of ' + g.n + ' · ' + BE.money(g.total)) : '') +
      (ws.length ? ' · ' + (ko() ? '점검 ' + ws.length + '건' : ws.length + ' checks') : ''));
  }

  function promptBundle() {
    var v = window.prompt(ko() ? '새 묶음 이름 (예: 2026-12 주하이 출장)' : 'New bundle name');
    if (v && v.trim()) {
      v = v.trim();
      if (BE.settings.bundles.indexOf(v) < 0) BE.settings.bundles.push(v);
      BE.saveSettings();
      var op = document.createElement('option');
      op.value = v; op.textContent = v;
      $('fBundle').insertBefore(op, $('fBundle').lastElementChild);
      $('fBundle').value = v;
      return v;
    }
    $('fBundle').value = '';
    return '';
  }

  async function deleteEditor() {
    if (!S.edit) return;
    var ok = window.confirm(ko() ? '이 영수증을 삭제할까요? 사진도 함께 삭제됩니다.' : 'Delete this receipt and its photo?');
    if (!ok) return;
    var id = S.edit.id, img = S.edit.img;
    if (img) { await BE.delImage(img); if (S.urls[img]) { URL.revokeObjectURL(S.urls[img]); delete S.urls[img]; } }
    await BE.dbDel('receipts', id);
    S.receipts = S.receipts.filter(function (x) { return x.id !== id; });
    closeEditor();
    renderAll();
    toast(ko() ? '삭제했습니다.' : 'Deleted.');
  }

  /* ───────── 공용 확인 시트 ───────── */
  function openMf(title, body, foot) {
    $('mfTitle').textContent = title;
    $('mfBody').innerHTML = body;
    $('mfFoot').innerHTML = foot || '';
    $('mf').hidden = false;
    document.body.style.overflow = 'hidden';
    var sh = $('mf').querySelector('.sheet');
    if (sh) sh.scrollTop = 0;
  }
  function closeMf() {
    $('mf').hidden = true;
    if ($('editor').hidden) document.body.style.overflow = '';
  }

  /* ───────── Entertainment 월별 누적 (현재 + 아카이브) ───────── */
  function isEnt(cat) { return ENT_CATS.indexOf(cat) >= 0; }
  function archivedIdSet() {
    var s = {};
    S.archives.forEach(function (a) { (a.receipts || []).forEach(function (r) { s[r.id] = 1; }); });
    return s;
  }
  /* 아카이브에 이미 들어간 건은 현재 목록에서 빼고 한 번만 센다(리셋하지 않고 마감한 경우의 중복 방지) */
  function entData() {
    var ai = archivedIdSet(), byM = {};
    function add(r, arcMonth) {
      if (!r || !isEnt(r.cat)) return;
      var mk = BE.monthKey(r.date);
      if (!mk) return;
      var krw = r.krw != null ? Number(r.krw) : BE.toKRW(r.amount, r.cur, r.rate);
      if (!isFinite(krw)) krw = 0;
      var m = byM[mk] || (byM[mk] = { month: mk, n: 0, krw: 0, cats: {}, arc: false });
      m.n++; m.krw += krw;
      if (arcMonth) m.arc = true;
      var c = m.cats[r.cat] || (m.cats[r.cat] = { n: 0, krw: 0 });
      c.n++; c.krw += krw;
    }
    S.receipts.forEach(function (r) { if (!r.draft && !ai[r.id]) add(r, null); });
    S.archives.forEach(function (a) { (a.receipts || []).forEach(function (r) { add(r, a.month); }); });
    var months = Object.keys(byM).sort().reverse();
    var year = BE.today().slice(0, 4);
    var out = { months: months, byM: byM, year: year, yearKrw: 0, total: 0, n: 0, cats: {} };
    ENT_CATS.forEach(function (id) { out.cats[id] = { n: 0, krw: 0 }; });
    months.forEach(function (mk) {
      var m = byM[mk];
      out.total += m.krw; out.n += m.n;
      if (mk.slice(0, 4) === year) out.yearKrw += m.krw;
      ENT_CATS.forEach(function (id) {
        if (!m.cats[id]) return;
        out.cats[id].n += m.cats[id].n;
        out.cats[id].krw += m.cats[id].krw;
      });
    });
    return out;
  }
  function entCatLabel(id) {
    if (id === 'ent-lunch') return '🥂 ' + t('entLunch');
    if (id === 'ent-dinner') return '🍷 ' + t('entDinner');
    return '🥃 ' + t('entDrink');
  }
  function renderEnt() {
    if (!$('entMonths')) return;
    var d = entData();
    var curM = BE.monthKey(BE.today());
    var cm = d.byM[curM] || { n: 0, krw: 0 };
    $('entSub').textContent = d.months.length
      ? (d.months.length + (ko() ? '개월 · ' : ' months · ') + BE.money(d.total))
      : '';
    $('entKpis').innerHTML =
      '<div class="kpi gold"><b class="num">' + BE.money(d.yearKrw) + '</b><span>' + t('entYear') + ' · ' + d.year + '</span></div>' +
      '<div class="kpi teal"><b class="num">' + BE.money(d.total) + '</b><span>' + t('entAll') + '</span></div>' +
      '<div class="kpi"><b class="num">' + BE.money(cm.krw) + '</b><span>' + t('entThisMonth') + ' · ' + curM + '</span></div>' +
      '<div class="kpi"><b class="num">' + d.n + '</b><span>' + t('entCount') + '</span></div>';

    $('entMonths').innerHTML = d.months.length ? d.months.map(function (mk) {
      var m = d.byM[mk];
      var p = function (id) { return m.cats[id] ? m.cats[id].krw : 0; };
      var pc = function (id) { return m.krw ? (p(id) / m.krw * 100) : 0; };
      var seg = ENT_CATS.map(function (id) {
        return '<i class="' + (id === 'ent-lunch' ? 'l' : id === 'ent-dinner' ? 'd' : 'k') + '" style="width:' + pc(id).toFixed(2) + '%"></i>';
      }).join('');
      return '<div class="emrow">' +
        '<div class="emh"><b>' + esc(mk) + '</b>' +
        (m.arc ? '<span class="badge gold">' + t('entArchBadge') + '</span>' : '') +
        '<span class="badge">' + m.n + (ko() ? '건' : '') + '</span>' +
        '<span class="amt">' + BE.money(m.krw) + '</span></div>' +
        '<div class="ebar">' + seg + '</div>' +
        '<div class="emc">' + ENT_CATS.map(function (id) {
          return '<span>' + entCatLabel(id) + ' <b>' + BE.money(p(id)) + '</b> <span style="color:var(--muted2)">' + Math.round(pc(id)) + '%</span></span>';
        }).join('') + '</div></div>';
    }).join('') : '<div class="tiny">' + t('entNone') + '</div>';

    var tot = d.total || 1;
    $('entShare').innerHTML = d.n ? (
      '<div class="tiny" style="margin-bottom:5px">' + t('entShareTtl') + '</div>' +
      '<div class="ebar" style="height:9px">' + ENT_CATS.map(function (id) {
        return '<i class="' + (id === 'ent-lunch' ? 'l' : id === 'ent-dinner' ? 'd' : 'k') + '" style="width:' + (d.cats[id].krw / tot * 100).toFixed(2) + '%"></i>';
      }).join('') + '</div>' +
      '<div class="emc" style="margin-top:5px">' + ENT_CATS.map(function (id) {
        var c = d.cats[id];
        return '<span>' + entCatLabel(id) + ' <b>' + BE.money(c.krw) + '</b> · ' + c.n + (ko() ? '건' : '') + ' · ' + Math.round(c.krw / tot * 100) + '%</span>';
      }).join('') + '</div>'
    ) : '';
  }

  /* ───────── 월마감 · 아카이브 ───────── */
  function mfAction(el) {
    var kind = el.getAttribute('data-mfact');
    var month = el.getAttribute('data-month') || S.mfMonth;
    if (kind === 'do-close') doCloseMonth();
    else if (kind === 'arch-view') openArchiveSheet(month);
    else if (kind === 'arch-print') printArchive(month);
    else if (kind === 'arch-json') archiveJSON(month);
    else if (kind === 'arch-csv') archiveCSV(month);
    else if (kind === 'arch-del') deleteArchive(month);
    else if (kind === 'reset-do') doReset();
  }
  function monthsWithData() {
    var set = {};
    S.receipts.forEach(function (r) { if (!r.draft && r.date) set[BE.monthKey(r.date)] = 1; });
    S.archives.forEach(function (a) { if (a.month) set[a.month] = 1; });
    return Object.keys(set).sort().reverse();
  }
  function initCloseMonth() {
    var sel = $('closeMonth');
    if (!sel) return;
    var ms = monthsWithData();
    var cur = BE.monthKey(BE.today());
    if (!ms.length) ms = [cur];
    if (ms.indexOf(cur) < 0) ms.unshift(cur);
    sel.innerHTML = ms.map(function (m) { return '<option value="' + esc(m) + '">' + esc(m) + '</option>'; }).join('');
    sel.value = cur;
    updateCloseSummary();
  }
  function monthStats(month) {
    var list = S.receipts.filter(function (r) { return !r.draft && BE.monthKey(r.date) === month; }).sort(cmpAsc);
    var agg = {}, total = 0, ent = 0, entN = 0;
    list.forEach(function (r) {
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      if (!agg[r.cat]) agg[r.cat] = { n: 0, krw: 0 };
      agg[r.cat].n++; agg[r.cat].krw += krw;
      total += krw;
      if (isEnt(r.cat)) { ent += krw; entN++; }
    });
    return { list: list, agg: agg, total: total, n: list.length, ent: ent, entN: entN, drafts: S.receipts.filter(function (r) { return r.draft; }).length };
  }
  function updateCloseSummary() {
    var sel = $('closeMonth');
    if (!sel) return;
    var m = sel.value, st = monthStats(m), ar = S.archives.filter(function (a) { return a.month === m; })[0];
    if (!st.n) {
      $('closeSummary').innerHTML = (ko() ? '<b>' + esc(m) + '</b>에 저장된 영수증이 없습니다.' : 'No saved receipts in <b>' + esc(m) + '</b>.') +
        (ar ? (ko() ? ' (아카이브에 마감본 ' + ar.count + '건 있음)' : ' (archive holds ' + ar.count + ')') : '');
      return;
    }
    $('closeSummary').innerHTML = '<b>' + esc(m) + '</b> · ' + st.n + (ko() ? '건' : ' items') + ' · ' + BE.money(st.total) +
      ' · Entertainment ' + BE.money(st.ent) + (st.drafts ? ' · ' + (ko() ? '작성대기 ' : 'drafts ') + st.drafts : '') +
      (ar ? ' · <span style="color:#ffd994">' + (ko() ? '이미 마감됨(덮어씀)' : 'already closed (overwrite)') + '</span>' : '');
  }
  function catRowsHTML(agg) {
    var rows = BE.CATS.map(function (c) { return { c: c, v: agg[c.id] }; }).filter(function (x) { return x.v; });
    rows.sort(function (a, b) { return BE.catIndex(a.c.id) - BE.catIndex(b.c.id); });   /* 엑셀 순서 */
    return rows.length ? '<div class="tw"><table><thead><tr><th>' + (ko() ? '항목' : 'Category') + '</th><th class="r">' + (ko() ? '건수' : 'Items') + '</th><th class="r">' + (ko() ? '금액' : 'Amount') + '</th></tr></thead><tbody>' +
      rows.map(function (x) {
        return '<tr><td>' + x.c.em + ' ' + esc(BE.lab(x.c)) + '</td><td class="r num">' + x.v.n + '</td><td class="r num">' + BE.money(x.v.krw) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="tiny">—</div>';
  }
  /* 아카이브 목록은 암호화된 IndexedDB에만 둔다 — 예전 버전이 남긴 평문 사본은 지운다 */
  function saveArchiveIndex() {
    try { localStorage.removeItem(AR_LSKEY); } catch (e) { }
  }
  function renderArchive() {
    if (!$('archiveList')) return;
    var n = S.archives.length;
    $('archiveSub').textContent = n ? (n + (ko() ? '개월 마감' : ' closed months')) : '';
    $('archiveList').innerHTML = n ? S.archives.map(function (a) {
      var ent = a.ent ? a.ent.total : 0;
      return '<div class="arow"><div class="ai"><b>' + esc(a.month) + '</b>' +
        '<span>' + (a.count || 0) + (ko() ? '건' : ' items') + ' · Ent ' + BE.money(ent) + ' · ' + esc(String(a.savedAt || '').slice(0, 10)) + '</span></div>' +
        '<span class="am">' + BE.money(a.total || 0) + '</span>' +
        '<button class="btn sm gho" type="button" data-mfact="arch-view" data-month="' + esc(a.month) + '">' + t('arView') + '</button>' +
        '<button class="btn sm red" type="button" data-mfact="arch-del" data-month="' + esc(a.month) + '" aria-label="' + t('arDel') + '" title="' + t('arDel') + '">✕</button></div>';
    }).join('') : '<div class="tiny">' + t('arEmpty') + '</div>';
    updateCloseSummary();
  }
  function openCloseSheet(month) {
    var st = monthStats(month);
    if (!st.n) { toast(ko() ? '이 달에 저장된 영수증이 없습니다.' : 'No saved receipts in that month.'); return; }
    S.mfMonth = month;
    var ar = S.archives.filter(function (a) { return a.month === month; })[0];
    var body = '<div class="danger">📦 <b>' + esc(month) + '</b> ' + (ko()
      ? '마감본을 아카이브에 영구 저장합니다. 전체 영수증·' + BE.CATN + '개 항목 요약·Entertainment 합계가 담기고, 저장 후 이 달 영수증과 작성대기를 비울 수 있습니다.'
      : 'will be stored permanently in the archive (all receipts, ' + BE.CATN + '-category summary, Entertainment total); afterwards this month\'s receipts and drafts can be cleared.') + '</div>' +
      '<div class="mfsum">' +
      '<div class="b"><b>' + st.n + '</b><span>' + (ko() ? '영수증' : 'Receipts') + '</span></div>' +
      '<div class="b"><b>' + BE.money(st.total) + '</b><span>' + (ko() ? '합계' : 'Total') + '</span></div>' +
      '<div class="b"><b>' + BE.money(st.ent) + '</b><span>Entertainment ' + st.entN + (ko() ? '건' : '') + '</span></div>' +
      '<div class="b"><b>' + st.drafts + '</b><span>' + (ko() ? '작성대기' : 'Drafts') + '</span></div></div>' +
      (ar ? '<div class="note">' + (ko() ? '이 달은 이미 마감되어 있습니다(' + ar.count + '건). 저장하면 새 내용으로 덮어씁니다.' : 'Already closed (' + ar.count + '). Saving overwrites it.') + '</div>' : '') +
      catRowsHTML(st.agg) +
      '<label class="switch" style="margin-top:10px"><input type="checkbox" id="mcReset" checked><span>' + (ko()
        ? '저장 후 이 달 영수증과 작성대기를 비우고 다음 달 입력 시작' : 'After saving, clear this month\'s receipts and drafts') + '</span></label>' +
      '<p class="hint">' + (ko()
        ? '비우면 그 달 영수증은 현재 목록과 총 지출 집계에서 빠지고 아카이브에만 남습니다(Entertainment 월별 누적은 아카이브까지 합산). 영수증 사진은 재출력용으로 이 기기에 보관되고, 마감한 달은 대시보드의 📦 아카이브 목록에서 언제든 열람·재출력·JSON/CSV로 내보낼 수 있습니다.'
        : 'If cleared, the month leaves the live list and the running total and stays in the archive only (the Entertainment dashboard still adds archived months). Photos are kept on this device for re-printing; closed months can be opened, re-printed or exported as JSON/CSV from the 📦 archive list.') + '</p>';
    var foot = '<button class="btn pri" type="button" data-mfact="do-close" style="flex:1">📦 ' + esc(month) + ' ' + t('arSaveN') + '</button>' +
      '<button class="btn" type="button" data-mfclose>' + t('cancel') + '</button>';
    openMf((ko() ? '월마감 · ' : 'Close month · ') + month, body, foot);
  }
  async function doCloseMonth() {
    var month = S.mfMonth;
    var st = monthStats(month);
    if (!st.n) { closeMf(); toast(ko() ? '이 달에 저장된 영수증이 없습니다.' : 'Nothing to close.'); return; }
    var alsoReset = $('mcReset') ? $('mcReset').checked : true;
    var byCat = [], entBy = {};
    ENT_CATS.forEach(function (id) { entBy[id] = { n: 0, krw: 0 }; });
    BE.CATS.forEach(function (c) { if (st.agg[c.id]) byCat.push({ id: c.id, n: st.agg[c.id].n, krw: st.agg[c.id].krw }); });
    var snapshot = st.list.map(function (r) {
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      if (isEnt(r.cat)) { entBy[r.cat].n++; entBy[r.cat].krw += krw; }
      return {
        id: r.id, date: r.date, time: r.time, cat: r.cat, cur: r.cur, amount: r.amount,
        rate: r.rate, krw: krw, pay: r.pay, purpose: r.purpose, attendees: r.attendees,
        note: r.note, bundle: r.bundle, img: r.img, created: r.created
      };
    });
    var entry = {
      month: month, savedAt: new Date().toISOString(), count: st.n, total: st.total,
      byCat: byCat, ent: { total: st.ent, n: st.entN, byCat: entBy }, receipts: snapshot,
      settings: { author: BE.settings.author, company: BE.settings.company, dept: BE.settings.dept, lang: BE.settings.lang },
      app: 'BizExpense Pro', v: 3
    };
    try {
      await BE.putArchive(entry);
    } catch (e) {
      toast((ko() ? '아카이브 저장 실패: ' : 'Could not save the archive: ') + (e.message || e));
      return;
    }
    S.archives = S.archives.filter(function (a) { return a.month !== month; });
    S.archives.push(entry);
    S.archives.sort(function (a, b) { return a.month < b.month ? 1 : a.month > b.month ? -1 : 0; });
    saveArchiveIndex();
    var removed = 0;
    if (alsoReset) {
      for (var i = 0; i < st.list.length; i++) {
        try { await BE.dbDel('receipts', st.list[i].id); } catch (e) { }
        removed++;
      }
      var ids = {};
      st.list.forEach(function (r) { ids[r.id] = 1; });
      S.receipts = S.receipts.filter(function (r) { return !ids[r.id]; });
      var drafts = S.receipts.filter(function (r) { return r.draft; });
      for (var j = 0; j < drafts.length; j++) await dropDraft(drafts[j]);
      if (S.edit) closeEditor();
    }
    closeMf();
    initReportRange();
    initCloseMonth();
    refreshGroups();
    renderAll();
    toast((ko() ? month + ' 마감을 저장했습니다 · ' + st.n + '건 ' + BE.money(st.total) : 'Closed ' + month + ' · ' + st.n + ' · ' + BE.money(st.total)) +
      (alsoReset ? (ko() ? ' · 현재 목록을 비웠습니다' : ' · working list cleared') : ''));
    if (alsoReset && S.tab === 'home') go('home');
  }
  async function archiveImages(entry) {
    var rs = entry.receipts || [];
    for (var i = 0; i < rs.length; i++) {
      var id = rs[i].img;
      if (!id || S.urls[id]) continue;
      try {
        var b = await BE.getImage(id);
        if (b) S.urls[id] = URL.createObjectURL(b);
      } catch (e) { }
    }
  }
  function openArchiveSheet(month) {
    var a = S.archives.filter(function (x) { return x.month === month; })[0];
    if (!a) return;
    S.mfMonth = month;
    var agg = {};
    (a.byCat || []).forEach(function (x) { agg[x.id] = { n: x.n, krw: x.krw }; });
    var ent = a.ent || { total: 0, n: 0, byCat: {} };
    var body = '<div class="mfsum">' +
      '<div class="b"><b>' + (a.count || 0) + '</b><span>' + (ko() ? '영수증' : 'Receipts') + '</span></div>' +
      '<div class="b"><b>' + BE.money(a.total || 0) + '</b><span>' + (ko() ? '합계' : 'Total') + '</span></div>' +
      '<div class="b"><b>' + BE.money(ent.total || 0) + '</b><span>Entertainment ' + (ent.n || 0) + (ko() ? '건' : '') + '</span></div>' +
      '<div class="b"><b>' + esc(String(a.savedAt || '').slice(0, 10)) + '</b><span>' + (ko() ? '마감일' : 'Closed on') + '</span></div></div>' +
      '<div class="row" style="margin-bottom:8px">' + ENT_CATS.map(function (id) {
        var c = (ent.byCat || {})[id] || { n: 0, krw: 0 };
        return '<span class="badge gold">' + entCatLabel(id) + ' ' + BE.money(c.krw) + ' · ' + c.n + (ko() ? '건' : '') + '</span>';
      }).join('') + '</div>' +
      catRowsHTML(agg) +
      '<div class="tiny" style="margin:9px 0 4px">' + (ko() ? '영수증 ' + (a.receipts || []).length + '건' : (a.receipts || []).length + ' receipts') + '</div>' +
      '<div class="tw" style="max-height:220px;overflow:auto"><table><thead><tr><th>' + (ko() ? '일자' : 'Date') + '</th><th>' + (ko() ? '항목' : 'Category') + '</th><th>' + (ko() ? '사용목적' : 'Purpose') + '</th><th class="r">' + (ko() ? '금액' : 'Amount') + '</th></tr></thead><tbody>' +
      (a.receipts || []).slice().sort(cmpAsc).map(function (r) {
        return '<tr><td>' + esc(String(r.date || '').slice(5)) + (r.time ? ' ' + esc(r.time) : '') + '</td><td>' + esc(BE.lab(BE.cat(r.cat))) + '</td><td>' + esc(r.purpose || '') + '</td><td class="r num">' + BE.curMoney(r.amount, r.cur) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    var foot = '<button class="btn pri" type="button" data-mfact="arch-print" data-month="' + esc(month) + '" style="flex:1">🖨️ ' + t('arPrint') + '</button>' +
      '<button class="btn" type="button" data-mfact="arch-json" data-month="' + esc(month) + '">JSON</button>' +
      '<button class="btn" type="button" data-mfact="arch-csv" data-month="' + esc(month) + '">CSV</button>' +
      '<button class="btn" type="button" data-mfclose>' + t('close') + '</button>';
    openMf((ko() ? '아카이브 · ' : 'Archive · ') + month, body, foot);
  }
  async function printArchive(month) {
    var a = S.archives.filter(function (x) { return x.month === month; })[0];
    if (!a) return;
    await archiveImages(a);
    closeMf();
    S.override = { list: (a.receipts || []).slice().sort(cmpAsc), note: (ko() ? '아카이브 ' : 'Archive ') + month };
    go('report');
    renderReport();
    setTimeout(function () { doPrint(); }, 160);
  }
  function archiveJSON(month) {
    var a = S.archives.filter(function (x) { return x.month === month; })[0];
    if (!a) return;
    download('bizexpense_month_' + month + '.json', JSON.stringify(a, null, 2), 'application/json');
    toast(ko() ? month + ' 마감본을 JSON으로 내보냈습니다.' : 'Exported ' + month + ' as JSON.');
  }
  function archiveCSV(month) {
    var a = S.archives.filter(function (x) { return x.month === month; })[0];
    if (!a) return;
    download('bizexpense_month_' + month + '.csv', buildCSV((a.receipts || []).slice().sort(cmpAsc)), 'text/csv;charset=utf-8');
    toast(ko() ? month + ' 마감본을 CSV로 내보냈습니다.' : 'Exported ' + month + ' as CSV.');
  }
  async function deleteArchive(month) {
    var a = S.archives.filter(function (x) { return x.month === month; })[0];
    if (!a) return;
    if (!window.confirm(ko()
      ? month + ' 마감본(' + (a.count || 0) + '건 · ' + BE.money(a.total || 0) + ')을 아카이브에서 삭제할까요?\n영수증 사진도 함께 지워지며 되돌릴 수 없습니다. 필요한 자료는 먼저 JSON으로 내보내세요.'
      : 'Delete the ' + month + ' archive (' + (a.count || 0) + ' receipts)? Photos are deleted too and this cannot be undone.')) return;
    try { await BE.dbDel('archives', month); } catch (e) { }
    for (var i = 0; i < (a.receipts || []).length; i++) {
      var id = a.receipts[i].img;
      if (!id || !a.receipts[i].img) continue;
      var other = S.receipts.some(function (r) { return r.img === id; });
      if (!other) { try { await BE.delImage(id); } catch (e) { } if (S.urls[id]) { try { URL.revokeObjectURL(S.urls[id]); } catch (e) { } delete S.urls[id]; } }
    }
    S.archives = S.archives.filter(function (x) { return x.month !== month; });
    saveArchiveIndex();
    closeMf();
    renderAll();
    initCloseMonth();
    toast(ko() ? month + ' 아카이브를 삭제했습니다.' : 'Deleted the ' + month + ' archive.');
  }

  /* ───────── 전체 Reset ───────── */
  function openResetSheet() {
    var n = S.receipts.filter(function (r) { return !r.draft; }).length;
    var d = S.receipts.filter(function (r) { return r.draft; }).length;
    var pics = S.receipts.filter(function (r) { return r.img; }).length;
    S.mfConfirm = false;
    var body = '<div class="danger">⚠️ <b>' + (ko() ? '전체 Reset' : 'Full reset') + '</b> — ' + t('resetWarn') + '</div>' +
      '<div class="mfrow"><span class="k">' + (ko() ? '현재 작업 영수증' : 'Saved receipts') + '</span><span class="v">' + n + (ko() ? '건' : '') + ' · ' + (ko() ? '사진 ' : 'photos ') + pics + (ko() ? '장' : '') + '</span></div>' +
      '<div class="mfrow"><span class="k">' + (ko() ? '작성대기' : 'Drafts') + '</span><span class="v">' + d + (ko() ? '건' : '') + '</span></div>' +
      '<div class="mfrow"><span class="k">' + (ko() ? '월마감 아카이브' : 'Month-close archive') + '</span><span class="v">' + S.archives.length + (ko() ? '개월' : ' months') + '</span></div>' +
      '<div class="mfrow"><span class="k">' + (ko() ? '묶음 · 항목 한도 · 환율 · 작성자 정보' : 'Bundles · limits · rates · author') + '</span><span class="v">' + (ko() ? '설정' : 'Settings') + '</span></div>' +
      '<label class="switch" style="margin-top:10px"><input type="checkbox" id="rsSettings"><span>' + (ko() ? '설정도 초기값으로 되돌리기(묶음·환율·한도·작성자)' : 'Also reset settings to defaults') + '</span></label>' +
      '<label class="switch"><input type="checkbox" id="rsArch"><span>' + (ko() ? '월마감 아카이브도 함께 삭제' : 'Also delete the month-close archive') + '</span></label>' +
      '<label class="switch" style="margin-top:6px;color:#ffb3b8"><input type="checkbox" id="rsOk"><span>' + (ko() ? '위 내용을 확인했고 되돌릴 수 없음을 압니다' : 'I have read the above and understand it cannot be undone') + '</span></label>';
    var foot = '<button class="btn red" id="rsGo" type="button" data-mfact="reset-do" style="flex:1" disabled>⟲ ' + (ko() ? '전체 Reset 실행' : 'Run full reset') + '</button>' +
      '<button class="btn" type="button" data-mfclose>' + t('cancel') + '</button>';
    openMf(t('resetAll'), body, foot);
  }
  async function doReset() {
    if (!$('rsOk') || !$('rsOk').checked) return;
    var withSettings = $('rsSettings') && $('rsSettings').checked;
    var withArch = $('rsArch') && $('rsArch').checked;
    await BE.dbClear('receipts');
    /* 아카이브를 남기는 경우 그 영수증 사진은 재출력용으로 보존한다 */
    var keep = {};
    if (!withArch) S.archives.forEach(function (a) { (a.receipts || []).forEach(function (r) { if (r.img) keep[r.img] = 1; }); });
    var imgs = [];
    try { imgs = await BE.dbAll('images'); } catch (e) { imgs = []; }
    for (var i = 0; i < imgs.length; i++) {
      if (keep[imgs[i].id]) continue;
      try { await BE.dbDel('images', imgs[i].id); } catch (e2) { }
    }
    if (withArch) {
      try { await BE.dbClear('archives'); } catch (e) { }
      S.archives = [];
      try { localStorage.removeItem(AR_LSKEY); } catch (e) { }
    }
    Object.keys(S.urls).forEach(function (k) { try { URL.revokeObjectURL(S.urls[k]); } catch (e) { } });
    S.urls = {}; S.receipts = [];
    S.bundle = ''; S.listGroup = 'all'; S.q = ''; S.listBundle = ''; S.override = null;
    if (withSettings) {
      BE.settings = BE.defaultSettings();
      BE.saveSettings();
      try { initSettingsForm(); } catch (e) { }
      applyI18n();
    }
    if (S.edit) closeEditor();
    closeMf();
    initReportRange();
    initCloseMonth();
    refreshGroups();
    renderAll();
    if (S.tab === 'settings') renderSettings();
    go('home');
    toast(ko() ? '전체 Reset을 마쳤습니다.' : 'Full reset done.');
  }

  /* ───────── 보고서 데이터 ───────── */
  function initReportRange() {
    var withData = S.receipts.filter(function (r) { return !r.draft && r.date; }).sort(cmpAsc);
    var today = BE.today();
    var first = today.slice(0, 8) + '01';
    if (withData.length) {
      /* 엑셀 0.Report A7은 보고서 시작일 = 해당 월 1일로 맞춘다 */
      $('repFrom').value = BE.monthKey(withData[0].date) + '-01';
      var last = withData[withData.length - 1].date;
      $('repTo').value = last > today ? last : today;
    } else {
      $('repFrom').value = first < today ? first : today;
      $('repTo').value = today;
    }
    $('repImgs').checked = !!BE.settings.includeImages;
    if ($('repGroup')) $('repGroup').value = BE.settings.reportMode === 'date' ? 'date' : 'cat';
    renderBundleSelects();
  }

  function renderBundleSelects() {
    var html = '<option value="">' + (ko() ? '전체' : 'All') + '</option>' +
      '<option value="__none">' + (ko() ? '묶음 없음' : 'No bundle') + '</option>' +
      BE.settings.bundles.map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '</option>'; }).join('');
    var curR = $('repBundle').value, curL = $('filterBundle').value;
    $('repBundle').innerHTML = html;
    $('filterBundle').innerHTML = html;
    if (curR) $('repBundle').value = curR;
    if (curL) $('filterBundle').value = curL;
  }

  function reportSet() {
    if (S.override) return S.override.list.slice();   /* 아카이브 재출력 모드 */
    var from = $('repFrom').value, to = $('repTo').value, b = $('repBundle').value;
    return S.receipts.filter(function (r) {
      if (r.draft) return false;
      if (from && r.date < from) return false;
      if (to && r.date > to) return false;
      if (b) { if (b === '__none') { if (r.bundle) return false; } else if (r.bundle !== b) return false; }
      return true;
    }).sort(cmpAsc);
  }

  function reportStats(list) {
    var agg = {}, tot = { n: 0, krw: 0 };
    list.forEach(function (r) {
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      if (!agg[r.cat]) agg[r.cat] = { n: 0, krw: 0 };
      agg[r.cat].n++; agg[r.cat].krw += krw;
      tot.n++; tot.krw += krw;
    });
    return { agg: agg, tot: tot };
  }

  /* ───────── 인쇄 페이지 구성 ───────── */
  /* A4 1장 = 영수증 최대 4개(2×2). 3건 이상 통합 그룹은 그룹 전용 페이지. */
  function pageFoot(pn, total) {
    return '<div class="pgfoot"><span>' + esc('BizExpense Pro · ' + (BE.settings.company || '')) + '</span>' +
      '<span>' + esc(BE.today()) + ' · ' + pn + ' / ' + total + '</span></div>';
  }

  function summaryPageDateHTML(list, st, groups, lang, pn, total) {
    var s = BE.settings;
    var k = lang === 'ko';
    var period = (list[0].date || '') + ' ~ ' + (list[list.length - 1].date || '');
    var h = '<div class="pg"><div class="doc">';
    h += '<h1>' + (k ? '비용처리 요약서' : 'Expense Report Summary') + '<small>' + (k ? 'Expense Report' : '비용처리 요약서') + '</small></h1>';
    h += '<div class="meta">' +
      '<div><b>' + (k ? '작성자' : 'Prepared by') + '</b> ' + esc(s.author || '') + '</div>' +
      '<div><b>' + (k ? '회사' : 'Company') + '</b> ' + esc(s.company || '') + (s.dept ? ' · ' + esc(s.dept) : '') + '</div>' +
      '<div><b>' + (k ? '기간' : 'Period') + '</b> ' + esc(period) + '</div>' +
      '<div><b>' + (k ? '작성일' : 'Date') + '</b> ' + esc(BE.today()) + '</div>' +
      '<div><b>' + (k ? '건수' : 'Items') + '</b> ' + st.tot.n + (k ? '건' : '') + '</div>' +
      '<div><b>' + (k ? '합계' : 'Total') + '</b> ' + BE.money(st.tot.krw) + '</div>' +
      (function () {
        var b = $('repBundle').value;
        if (!b) return '';
        return '<div><b>' + (k ? '묶음' : 'Bundle') + '</b> ' + esc(b === '__none' ? (k ? '묶음 없음' : 'No bundle') : b) + '</div>';
      })() +
      '</div>';

    /* 1) 일자별 내역 (부가세 없음) */
    h += '<h2>' + (k ? '1. 일자별 내역' : '1. Details by date') + '</h2>';
    h += '<table><colgroup><col style="width:5%"><col style="width:11%"><col style="width:8%"><col style="width:17%"><col style="width:35%"><col style="width:7%"><col style="width:17%"></colgroup>' +
      '<thead><tr><th>#</th><th>' + (k ? '일자' : 'Date') + '</th><th>' + (k ? '시간' : 'Time') + '</th><th>' + (k ? '항목' : 'Category') + '</th><th>' + (k ? '사용목적' : 'Purpose') + '</th><th>' + (k ? '결제' : 'Paid') + '</th><th class="r">' + (k ? '금액' : 'Amount') + '</th></tr></thead><tbody>';
    var byDay = {};
    list.forEach(function (r) { (byDay[r.date] = byDay[r.date] || []).push(r); });
    Object.keys(byDay).sort().forEach(function (d) {
      var rr = byDay[d];
      rr.forEach(function (r) {
        var krw = BE.toKRW(r.amount, r.cur, r.rate);
        var amtCell = r.cur === 'KRW' ? BE.fmtNum(krw, 0) : BE.curMoney(r.amount, r.cur) + ' (' + BE.fmtNum(krw, 0) + ')';
        h += '<tr><td class="r" style="width:26px">' + pad2(r._no) + '</td>' +
          '<td>' + esc((r.date || '').slice(5)) + '</td>' +
          '<td>' + esc(r.time || '') + '</td>' +
          '<td>' + esc(BE.lab(BE.cat(r.cat))) + '</td>' +
          '<td>' + esc(r.purpose || '') + (r.attendees ? '<br><span style="color:#555">↳ ' + esc(r.attendees) + '</span>' : '') + '</td>' +
          '<td>' + esc(BE.payShort(r.pay)) + '</td>' +
          '<td class="r">' + amtCell + '</td></tr>';
      });
      if (rr.length > 1) {
        h += '<tr><td></td><td colspan="5" style="text-align:right;color:#555;font-size:9.6px">' +
          esc(BE.dayLabel(d)) + ' ' + (k ? '소계' : 'subtotal') + '</td><td class="r" style="font-weight:800">' + BE.fmtNum(totalKRW(rr), 0) + '</td></tr>';
      }
    });
    h += '</tbody></table>';

    /* 2)+3) 항목별 합산 · 통합 그룹 합산 (나란히 배치해 1페이지 유지) */
    h += '<div class="duo"><div>';
    h += '<h2>' + (k ? '2. 항목별 합산' : '2. Totals by category') + '</h2>';
    h += '<table><colgroup><col style="width:56%"><col style="width:14%"><col style="width:30%"></colgroup>' +
      '<thead><tr><th>' + (k ? '항목' : 'Category') + '</th><th class="r">' + (k ? '건수' : 'Items') + '</th><th class="r">' + (k ? '합산 금액' : 'Total') + '</th></tr></thead><tbody>';
    var catRows = [];
    BE.CATS.forEach(function (c) { if (st.agg[c.id]) catRows.push(c); });
    if (!catRows.length) {
      h += '<tr><td colspan="3" style="color:#666">' + (k ? '내역 없음' : 'None') + '</td></tr>';
    }
    catRows.forEach(function (c) {
      var a = st.agg[c.id];
      h += '<tr><td>' + c.em + ' ' + esc(BE.lab(c)) + '</td><td class="r">' + a.n + '</td><td class="r">' + BE.fmtNum(a.krw, 0) + '</td></tr>';
    });
    h += '<tr class="tot"><td>' + (k ? '합계' : 'Total') + '</td><td class="r">' + st.tot.n + '</td><td class="r">' + BE.fmtNum(st.tot.krw, 0) + '</td></tr>';
    h += '</tbody></table></div><div>';

    var gs = groups.filter(function (g) { return g.n >= 2; });
    var singles = groups.filter(function (g) { return g.n === 1; });
    h += '<h2>' + (k ? '3. 통합 그룹 합산' : '3. Grouped totals') + '</h2>';
    h += '<table><colgroup><col style="width:40%"><col style="width:24%"><col style="width:9%"><col style="width:27%"></colgroup>' +
      '<thead><tr><th>' + (k ? '그룹 (날짜·시간대)' : 'Group (day · time)') + '</th><th>' + (k ? '항목' : 'Category') + '</th><th class="r">' + (k ? '건' : 'No.') + '</th><th class="r">' + (k ? '합산 금액' : 'Total') + '</th></tr></thead><tbody>';
    if (!gs.length) {
      h += '<tr><td colspan="4" style="color:#666">' + (k ? '통합된 그룹이 없습니다.' : 'No groups.') + '</td></tr>';
    }
    gs.forEach(function (g, i) {
      h += '<tr><td><b>' + esc('G' + (i + 1) + ' ' + (g.date || '').slice(5) + ' ' + BE.groupTimeLabel(g)) + '</b><br>' +
        '<span style="color:#444">' + esc((g.purpose || (k ? '목적 미입력' : 'No purpose')).slice(0, 70)) + '</span></td>' +
        '<td>' + esc(groupCatLabel(g)) + '</td><td class="r">' + g.n + '</td><td class="r">' + BE.fmtNum(g.total, 0) + '</td></tr>';
    });
    if (singles.length) {
      var sSum = singles.reduce(function (a, g) { return a + g.total; }, 0);
      h += '<tr><td>' + (k ? '통합 없음 (단일 건)' : 'Ungrouped') + '</td><td>—</td><td class="r">' + singles.length + '</td><td class="r">' + BE.fmtNum(sSum, 0) + '</td></tr>';
    }
    h += '<tr class="tot"><td>' + esc(k ? '총 합계' : 'Grand total') + '</td><td></td><td class="r">' + st.tot.n + '</td><td class="r">' + BE.fmtNum(st.tot.krw, 0) + '</td></tr>';
    h += '</tbody></table></div></div>';

    h += '<div class="sign"><span>' + (k ? '작성자' : 'Prepared by') + ' ' + esc(s.author || '') + '</span><span>' + (k ? '확인' : 'Checked') + '</span><span>' + (k ? '승인' : 'Approved') + '</span></div>';
    h += '<div class="foot">' + (k ? 'BizExpense Pro로 작성 · ' : 'Generated with BizExpense Pro · ') + esc(BE.today()) + ' · ' + st.tot.n + (k ? '건 · ' : ' items · ') + BE.money(st.tot.krw) + '</div>';
    h += pageFoot(pn, total);
    h += '</div></div>';
    return h;
  }

  function shotsGridHTML(items, imgOf, lang) {
    var k = lang === 'ko';
    return '<div class="shots">' + items.map(function (r) {
      var u = imgOf(r);
      var c = BE.cat(r.cat);
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      var amt = r.cur === 'KRW' ? BE.money(krw) : BE.curMoney(r.amount, r.cur) + ' <span style="color:#666">(' + BE.money(krw) + ')</span>';
      return '<div class="shot"><div class="im">' +
        (u ? '<img src="' + esc(u) + '" alt="">' : '<span class="no">' + (k ? '사진 없음' : 'No photo') + '</span>') +
        '</div><div class="lb"><div class="l1"><span>#' + pad2(r._no) + ' · ' + esc((r.date || '').slice(5)) + (r.time ? ' ' + esc(r.time) : '') + '</span><span>' + amt + '</span></div>' +
        '<div class="meta2">' + c.em + ' ' + esc(BE.lab(c)) + '</div>' +
        '<div class="meta2">' + esc((r.purpose || '').slice(0, 64)) + '</div></div></div>';
    }).join('') + '</div>';
  }

  function groupPageHTML(g, part, parts, imgOf, lang, pn, total) {
    var k = lang === 'ko';
    var items = g.items.slice(part * 4, part * 4 + 4);
    var h = '<div class="pg"><div class="doc">';
    h += '<div class="gph"><div class="gt">' + (k ? '통합 그룹 · 같은 날짜·시간대·목적' : 'GROUP · same day, time window, purpose') + '</div>' +
      '<h3>' + esc(BE.dayLabel(g.date)) + ' ' + esc(BE.groupTimeLabel(g)) + ' · ' + esc(g.purpose || (k ? '목적 미입력' : 'No purpose')) + '</h3>' +
      '<div class="gm"><span>' + (k ? '항목' : 'Category') + ' <b>' + esc(groupCatLabel(g)) + '</b></span>' +
      '<span><b>' + g.n + (k ? '건' : ' items') + '</b></span>' +
      '<span>' + (k ? '그룹 합산' : 'Group total') + ' <b>' + BE.money(g.total) + '</b></span>' +
      (parts > 1 ? '<span>' + (k ? '이 그룹 ' : 'pages ') + (part + 1) + '/' + parts + '</span>' : '') +
      '</div></div>';
    h += shotsGridHTML(items, imgOf, lang);
    h += pageFoot(pn, total);
    h += '</div></div>';
    return h;
  }

  function shotsPageHTML(items, part, parts, imgOf, lang, pn, total, allN) {
    var k = lang === 'ko';
    var h = '<div class="pg"><div class="doc">';
    h += '<div class="ph2"><span>' + (k ? '영수증 첨부' : 'Receipt photos') + '</span>' +
      '<span class="sub">' + (k ? '통합 그룹 외 ' + allN + '건' : allN + ' ungrouped items') + (parts > 1 ? ' · ' + part + '/' + parts : '') + ' · ' + (k ? '최대 4개/페이지' : 'max 4 per page') + '</span></div>';
    h += shotsGridHTML(items, imgOf, lang);
    h += pageFoot(pn, total);
    h += '</div></div>';
    return h;
  }

  function buildReportPagesDate(list, opts) {
    opts = opts || {};
    var lang = opts.lang || BE.settings.lang;
    var imgOf = opts.imgOf || function (r) { return urlOf(r.img); };
    var withImg = opts.withImg !== false;
    var st = reportStats(list);
    var groups = BE.groupReceipts(list);
    var gmap = {};
    groups.forEach(function (g) { g.items.forEach(function (r) { gmap[r.id] = g; }); });
    list.forEach(function (r, i) { r._no = i + 1; });

    var big = groups.filter(function (g) { return g.n >= 3; });
    var rest = list.filter(function (r) {
      var g = gmap[r.id];
      return !(g && g.n >= 3);
    });
    var bigPages = big.reduce(function (a, g) { return a + Math.ceil(g.n / 4); }, 0);
    var restPages = Math.ceil(rest.length / 4);
    var total = 1 + (withImg ? bigPages + restPages : 0);
    var pn = 1;
    var pages = [summaryPageDateHTML(list, st, groups, lang, pn, total)];

    if (withImg) {
      big.forEach(function (g) {
        var parts = Math.ceil(g.n / 4);
        for (var part = 0; part < parts; part++) {
          pn++;
          pages.push(groupPageHTML(g, part, parts, imgOf, lang, pn, total));
        }
      });
      for (var i = 0; i < rest.length; i += 4) {
        pn++;
        pages.push(shotsPageHTML(rest.slice(i, i + 4), i / 4 + 1, restPages, imgOf, lang, pn, total, rest.length));
      }
    }
    return pages;
  }

  /* ═════════ 항목별(22개) 묶음 → 일자별 (기본 출력) ═════════
     각 항목을 개별 블록으로 묶고, 블록 안은 오래된 날짜→최신 날짜·시간순으로 정리한다.
     한 장에 다 들어가지 않으면 실제 렌더 높이를 재서 다음 장으로 넘긴다(A4 넘침 방지). */
  var PAGE_CAP = 978;            /* A4 한 장 본문 높이(px, 760px 폭) */
  var CAT_COLGROUP = '<colgroup><col style="width:5%"><col style="width:10%"><col style="width:8%"><col style="width:40%"><col style="width:8%"><col style="width:29%"></colgroup>';

  function reportMode() {
    var el = $('repGroup');
    return (el && el.value) || BE.settings.reportMode || 'cat';
  }

  function measureNodes(builders) {
    var host = document.createElement('div');
    host.className = 'pg';
    host.style.cssText = 'position:absolute;left:-10000px;top:0;width:760px;min-height:0;height:auto;visibility:hidden';
    var doc = document.createElement('div');
    doc.className = 'doc';
    host.appendChild(doc);
    document.body.appendChild(host);
    var out = [];
    builders.forEach(function (b) {
      var wrap = document.createElement('div');
      wrap.style.display = 'flow-root';
      var n = b();
      if (typeof n === 'string') wrap.innerHTML = n; else wrap.appendChild(n);
      doc.appendChild(wrap);
      out.push(wrap.getBoundingClientRect().height);
    });
    document.body.removeChild(host);
    return out;
  }

  function measureRows(rows, colgroup) {
    var host = document.createElement('div');
    host.className = 'pg';
    host.style.cssText = 'position:absolute;left:-10000px;top:0;width:760px;min-height:0;height:auto;visibility:hidden';
    var doc = document.createElement('div');
    doc.className = 'doc';
    host.appendChild(doc);
    var tb = document.createElement('table');
    tb.innerHTML = colgroup + '<tbody></tbody>';
    var body = tb.querySelector('tbody');
    rows.forEach(function (r) { body.appendChild(r); });
    doc.appendChild(tb);
    document.body.appendChild(host);
    var hs = rows.map(function (r) { return r.getBoundingClientRect().height; });
    document.body.removeChild(host);
    return hs;
  }

  function trFromHTML(html) {
    var tb = document.createElement('tbody');
    tb.innerHTML = html;
    return tb.firstElementChild;
  }

  function measureFrags(frags) {
    var live = frags.filter(function (f) { return f.h == null; });
    if (!live.length) return frags;
    var hs = measureNodes(live.map(function (f) { return function () { return f.html; }; }));
    live.forEach(function (f, i) { f.h = hs[i] + 8; });
    return frags;
  }

  function packFrags(frags, cap) {
    var pages = [], cur = [], h = 0;
    frags.forEach(function (f) {
      if (cur.length && h + f.h > cap) { pages.push(cur); cur = []; h = 0; }
      cur.push(f); h += f.h;
    });
    if (cur.length) pages.push(cur);
    return pages.length ? pages : [[]];
  }

  function catTableHeadHTML(k) {
    return '<thead><tr><th>#</th><th>' + (k ? '일자' : 'Date') + '</th><th>' + (k ? '시간' : 'Time') + '</th>' +
      '<th>' + (k ? '사용목적' : 'Purpose') + '</th><th>' + (k ? '결제' : 'Paid') + '</th>' +
      '<th class="r">' + (k ? '금액' : 'Amount') + '</th></tr></thead>';
  }

  function catItemRowHTML(r, k) {
    var krw = BE.toKRW(r.amount, r.cur, r.rate);
    var amtCell = r.cur === 'KRW' ? BE.fmtNum(krw, 0) : BE.curMoney(r.amount, r.cur) + ' (' + BE.fmtNum(krw, 0) + ')';
    return '<tr><td class="r" style="width:26px">' + pad2(r._no) + '</td>' +
      '<td>' + esc((r.date || '').slice(5)) + '</td>' +
      '<td>' + esc(r.time || '') + '</td>' +
      '<td>' + esc(r.purpose || '') + (r.attendees ? '<br><span style="color:#555">↳ ' + esc(r.attendees) + '</span>' : '') + '</td>' +
      '<td>' + esc(BE.payShort(r.pay)) + '</td>' +
      '<td class="r">' + amtCell + '</td></tr>';
  }

  function dayRowHTML(dstr, rr, k) {
    return '<tr class="dsub"><td></td><td colspan="4">' + esc(BE.dayLabel(dstr)) + ' · ' + rr.length +
      (k ? '건 소계' : ' items') + '</td><td class="r">' + BE.fmtNum(totalKRW(rr), 0) + '</td></tr>';
  }

  function catHeadHTML(cat, items, k, cont) {
    return '<div class="cath"><span class="em">' + cat.em + '</span><b>' + esc(BE.lab(cat)) + '</b>' +
      '<span class="cn">' + items.length + (k ? '건' : ' items') + '</span>' +
      '<span class="cs">' + BE.money(totalKRW(items)) + '</span>' +
      (cont ? '<span class="cc">' + (k ? '계속' : 'cont.') + '</span>' : '') + '</div>';
  }

  function catChunkFrags(cat, items, k) {
    var byDay = {}, days = [];
    items.forEach(function (r) {
      var d = r.date || '';
      if (!byDay[d]) { byDay[d] = []; days.push(d); }
      byDay[d].push(r);
    });
    days.sort();
    var multiDay = days.length > 1;
    var rows = [];
    days.forEach(function (d) {
      if (multiDay) rows.push(dayRowHTML(d, byDay[d], k));
      byDay[d].forEach(function (r) { rows.push(catItemRowHTML(r, k)); });
    });
    var nodes = rows.map(trFromHTML);
    var hs = measureRows(nodes, CAT_COLGROUP);
    var cap = PAGE_CAP - 66;   /* 항목 머리말 + 표 머리 높이만큼 남긴다 */
    var chunks = [], cur = [], ch = 0;
    hs.forEach(function (x, i) {
      if (cur.length && ch + x > cap) { chunks.push(cur); cur = []; ch = 0; }
      cur.push(i); ch += x;
    });
    if (cur.length) chunks.push(cur);
    return chunks.map(function (idx, ci) {
      return {
        html: catHeadHTML(cat, items, k, ci > 0) +
          '<table>' + CAT_COLGROUP + catTableHeadHTML(k) + '<tbody>' +
          idx.map(function (i) { return rows[i]; }).join('') + '</tbody></table>'
      };
    });
  }

  function summaryCatPages(list, st, groups, lang) {
    var k = lang === 'ko';
    var s = BE.settings;
    var period = (list[0].date || '') + ' ~ ' + (list[list.length - 1].date || '');
    var bundle = $('repBundle') ? $('repBundle').value : '';
    var frags = [];

    frags.push({
      html: '<h1>' + (k ? '비용처리 요약서' : 'Expense Report Summary') + '<small>' + (k ? 'Expense Report' : '비용처리 요약서') + '</small></h1>' +
        '<div class="meta">' +
        '<div><b>' + (k ? '작성자' : 'Prepared by') + '</b> ' + esc(s.author || '') + '</div>' +
        '<div><b>' + (k ? '회사' : 'Company') + '</b> ' + esc(s.company || '') + (s.dept ? ' · ' + esc(s.dept) : '') + '</div>' +
        '<div><b>' + (k ? '기간' : 'Period') + '</b> ' + esc(period) + '</div>' +
        '<div><b>' + (k ? '작성일' : 'Date') + '</b> ' + esc(BE.today()) + '</div>' +
        '<div><b>' + (k ? '건수' : 'Items') + '</b> ' + st.tot.n + (k ? '건' : '') + '</div>' +
        '<div><b>' + (k ? '합계' : 'Total') + '</b> ' + BE.money(st.tot.krw) + '</div>' +
        (bundle ? '<div><b>' + (k ? '묶음' : 'Bundle') + '</b> ' + esc(bundle === '__none' ? (k ? '묶음 없음' : 'No bundle') : bundle) + '</div>' : '') +
        '<div><b>' + (k ? '정리' : 'Grouping') + '</b> ' + esc(k ? BE.CATN + '개 항목별 묶음 → 일자별' : 'By category (' + BE.CATN + ') → date') + '</div>' +
        '</div>'
    });

    var used = BE.CATS.filter(function (c) { return st.agg[c.id]; });
    var ov = '<h2>' + esc(k ? '1. 항목별 요약 (' + BE.CATN + '개 항목)' : '1. Totals by category (' + BE.CATN + ')') + '</h2>' +
      '<table><colgroup><col style="width:56%"><col style="width:14%"><col style="width:30%"></colgroup>' +
      '<thead><tr><th>' + (k ? '항목' : 'Category') + '</th><th class="r">' + (k ? '건수' : 'Items') + '</th>' +
      '<th class="r">' + (k ? '합산 금액' : 'Total') + '</th></tr></thead><tbody>';
    used.forEach(function (c) {
      var a = st.agg[c.id];
      ov += '<tr><td>' + c.em + ' ' + esc(BE.lab(c)) + '</td><td class="r">' + a.n + '</td><td class="r">' + BE.fmtNum(a.krw, 0) + '</td></tr>';
    });
    ov += '<tr class="tot"><td>' + esc(k ? '합계 · ' + BE.CATN + '개 항목 중 ' + used.length + '개 사용' : 'Total · ' + used.length + ' of ' + BE.CATN + ' categories used') +
      '</td><td class="r">' + st.tot.n + '</td><td class="r">' + BE.fmtNum(st.tot.krw, 0) + '</td></tr></tbody></table>';
    frags.push({ html: ov });


    frags.push({
      html: '<h2>' + esc(k ? '2. 항목별 상세 (일자순)' : '2. Category detail (by date)') + '</h2><div class="catnote">' +
        esc(k ? BE.CATN + '개 항목마다 개별 블록으로 묶고, 블록 안은 오래된 날짜 → 최신 날짜·시간순입니다. 같은 날짜가 2건 이상이면 일자 소계를 표시하며, 영수증이 없는 항목은 표시하지 않습니다.'
          : 'Each of the ' + BE.CATN + ' categories is its own block, oldest date first (time order within a day). Date subtotals appear when a day has 2+ receipts; empty categories are omitted.') +
        '</div>'
    });

    var byCat = {};
    list.forEach(function (r) { (byCat[r.cat] = byCat[r.cat] || []).push(r); });
    used.forEach(function (c) {
      catChunkFrags(c, (byCat[c.id] || []).slice().sort(cmpAsc), k).forEach(function (f) { frags.push(f); });
    });

    var gs = groups.filter(function (g) { return g.n >= 2; });
    var singles = groups.filter(function (g) { return g.n === 1; });
    var gt = '<h2>' + (k ? '3. 통합 그룹 합산' : '3. Grouped totals') + '</h2>' +
      '<table><colgroup><col style="width:40%"><col style="width:24%"><col style="width:9%"><col style="width:27%"></colgroup>' +
      '<thead><tr><th>' + (k ? '그룹 (날짜·시간대)' : 'Group (day · time)') + '</th><th>' + (k ? '항목' : 'Category') + '</th>' +
      '<th class="r">' + (k ? '건' : 'No.') + '</th><th class="r">' + (k ? '합산 금액' : 'Total') + '</th></tr></thead><tbody>';
    if (!gs.length) {
      gt += '<tr><td colspan="4" style="color:#666">' + (k ? '통합된 그룹이 없습니다.' : 'No groups.') + '</td></tr>';
    }
    gs.forEach(function (g, i) {
      gt += '<tr><td><b>' + esc('G' + (i + 1) + ' ' + (g.date || '').slice(5) + ' ' + BE.groupTimeLabel(g)) + '</b><br>' +
        '<span style="color:#444">' + esc((g.purpose || (k ? '목적 미입력' : 'No purpose')).slice(0, 70)) + '</span></td>' +
        '<td>' + esc(groupCatLabel(g)) + '</td><td class="r">' + g.n + '</td><td class="r">' + BE.fmtNum(g.total, 0) + '</td></tr>';
    });
    if (singles.length) {
      var sSum = singles.reduce(function (a, g) { return a + g.total; }, 0);
      gt += '<tr><td>' + (k ? '통합 없음 (단일 건)' : 'Ungrouped') + '</td><td>—</td><td class="r">' + singles.length + '</td><td class="r">' + BE.fmtNum(sSum, 0) + '</td></tr>';
    }
    gt += '<tr class="tot"><td>' + esc(k ? '총 합계' : 'Grand total') + '</td><td></td><td class="r">' + st.tot.n + '</td><td class="r">' + BE.fmtNum(st.tot.krw, 0) + '</td></tr></tbody></table>';
    frags.push({ html: gt });

    frags.push({
      tail: true,
      html: '<div class="sign"><span>' + (k ? '작성자' : 'Prepared by') + ' ' + esc(s.author || '') + '</span>' +
        '<span>' + (k ? '확인' : 'Checked') + '</span><span>' + (k ? '승인' : 'Approved') + '</span></div>' +
        '<div class="foot">' + (k ? 'BizExpense Pro로 작성 · ' : 'Generated with BizExpense Pro · ') + esc(BE.today()) + ' · ' +
        st.tot.n + (k ? '건 · ' : ' items · ') + BE.money(st.tot.krw) + '</div>'
    });

    measureFrags(frags);
    var pages = packFrags(frags, PAGE_CAP - 22);
    return pages.map(function (fp, i) {
      var cont = i > 0 && fp.some(function (f) { return !f.tail; });
      return function (pn, total) {
        return (cont ? '<div class="conth">' + esc(k ? '비용처리 요약서 계속 · 항목별 상세' : 'Expense report continued') + '</div>' : '') +
          fp.map(function (f) { return f.html; }).join('');
      };
    });
  }

  /* 영수증 사진 시트 — 항목(22개) 단위 섹션으로 묶고, 항목 안은 일자순.
     한 장에는 사진 4장까지(섹션은 항목 머리말로 구분) 채우고, 넘치면 다음 장으로 보낸다. */
  var SHEET_SEC_MM = 10, SHEET_ROW_MM = 95, SHEET_PAGE_MM = 254;

  function shotsRowsMM(n) { return Math.ceil(Math.min(n, 4) / 2) * SHEET_ROW_MM; }

  function catSheetSections(list, groups, lang) {
    var byCat = {};
    list.forEach(function (r) { (byCat[r.cat] = byCat[r.cat] || []).push(r); });
    var out = [];
    BE.CATS.forEach(function (c) {
      var items = (byCat[c.id] || []).slice().sort(cmpAsc);
      if (!items.length) return;
      var catSum = totalKRW(items);
      var big = groups.filter(function (g) {
        if (g.n < 3) return false;
        return g.items.every(function (r) { return r.cat === c.id; });
      });
      var inBig = {};
      big.forEach(function (g) { g.items.forEach(function (r) { inBig[r.id] = 1; }); });
      var rest = items.filter(function (r) { return !inBig[r.id]; });
      big.forEach(function (g) {
        var parts = Math.ceil(g.n / 4);
        for (var part = 0; part < parts; part++) {
          var gi = g.items.slice(part * 4, part * 4 + 4);
          out.push({ kind: 'group', cat: c, g: g, items: gi, part: part + 1, parts: parts, catN: items.length, catSum: catSum,
            h: 26 + shotsRowsMM(gi.length) });
        }
      });
      var restParts = Math.ceil(rest.length / 4);
      for (var i = 0; i < rest.length; i += 4) {
        var chunk = rest.slice(i, i + 4);
        out.push({ kind: 'cat', cat: c, items: chunk, part: i / 4 + 1, parts: restParts, catN: items.length, catSum: catSum,
          h: SHEET_SEC_MM + shotsRowsMM(chunk.length) });
      }
    });
    return out;
  }

  function packSheetSections(secs, cap) {
    var pages = [], cur = [], h = 0;
    secs.forEach(function (s) {
      if (cur.length && h + s.h > cap) { pages.push(cur); cur = []; h = 0; }
      cur.push(s); h += s.h;
    });
    if (cur.length) pages.push(cur);
    return pages.length ? pages : [[]];
  }

  function sheetCatPageBuilder(secs, imgOf, lang) {
    return function (pn, total) {
      var k = lang === 'ko';
      var n = 0;
      secs.forEach(function (s) { n += s.items.length; });
      var head = '<div class="ph2"><span>' + (k ? '영수증 첨부' : 'Receipt photos') + '</span>' +
        '<span class="sub">' + (k ? BE.CATN + '개 항목별 묶음 · 일자순' : 'By category · date order') + ' · ' +
        (k ? '이 페이지 ' + n + '건' : n + ' items') + ' · p.' + pn + ' / ' + total + '</span></div>';
      var body = secs.map(function (s) {
        var secHead;
        if (s.kind === 'group') {
          secHead = '<div class="gph"><div class="gt">' + esc(s.cat.em + ' ' + BE.lab(s.cat)) + ' · ' + (k ? '통합 그룹 (같은 날짜·시간대·목적)' : 'GROUP · same day, time window, purpose') + '</div>' +
            '<h3>' + esc(BE.dayLabel(s.g.date)) + ' ' + esc(BE.groupTimeLabel(s.g)) + ' · ' + esc(s.g.purpose || (k ? '목적 미입력' : 'No purpose')) + '</h3>' +
            '<div class="gm"><span>' + (k ? '이 항목 ' : 'Category ') + '<b>' + esc(s.cat.em + ' ' + BE.lab(s.cat)) + '</b></span>' +
            '<span><b>' + s.g.n + (k ? '건' : ' items') + '</b></span>' +
            '<span>' + (k ? '그룹 합산 ' : 'Group total ') + '<b>' + BE.money(s.g.total) + '</b></span>' +
            '<span>' + (k ? '항목 합계 ' : 'Category total ') + BE.money(s.catSum) + '</span>' +
            (s.parts > 1 ? '<span>' + s.part + '/' + s.parts + '</span>' : '') +
            '</div></div>';
        } else {
          var pSum = totalKRW(s.items);
          secHead = '<div class="cath"><span class="em">' + s.cat.em + '</span><b>' + esc(BE.lab(s.cat)) + '</b>' +
            '<span class="cn">' + s.items.length + (k ? '건' : ' items') + '</span>' +
            '<span class="cs">' + BE.money(pSum) + '</span>' +
            (s.parts > 1 ? '<span class="cc">' + s.part + '/' + s.parts + ' · ' + (k ? '항목 ' : 'cat. ') + s.catN + (k ? '건 ' : ' items ') + BE.money(s.catSum) + '</span>' : '') +
            '</div>';
        }
        return '<div class="catsec">' + secHead + shotsGridHTML(s.items, imgOf, lang) + '</div>';
      }).join('');
      return head + body;
    };
  }

  function buildReportPages(list, opts) {
    opts = opts || {};
    if ((opts.mode || reportMode()) !== 'cat') return buildReportPagesDate(list, opts);
    var lang = opts.lang || BE.settings.lang;
    var imgOf = opts.imgOf || function (r) { return urlOf(r.img); };
    var withImg = opts.withImg !== false;
    var st = reportStats(list);
    var groups = BE.groupReceipts(list);
    list.forEach(function (r, i) { r._no = i + 1; });
    var builders = summaryCatPages(list, st, groups, lang);
    if (withImg) {
      var secs = catSheetSections(list, groups, lang);
      packSheetSections(secs, SHEET_PAGE_MM).forEach(function (pageSecs) {
        builders.push(sheetCatPageBuilder(pageSecs, imgOf, lang));
      });
    }
    var total = builders.length;
    return builders.map(function (b, i) {
      return '<div class="pg mode-cat"><div class="doc">' + b(i + 1, total) + pageFoot(i + 1, total) + '</div></div>';
    });
  }

  function renderReport() {
    var list = S.override ? S.override.list : reportSet();
    var lang = BE.settings.lang;
    var withImg = $('repImgs').checked;
    var st = reportStats(list);
    if ($('ovClearBtn')) $('ovClearBtn').classList.toggle('hidden', !S.override);
    if ($('xlNote')) {
      $('xlNote').textContent = BE.settings.template
        ? (ko() ? '엑셀 양식 ' + (BE.settings.template.name || '') + ' · 0.Report A7 = ' + excelStart(list)
          : 'Form ' + (BE.settings.template.name || '') + ' · A7 = ' + excelStart(list))
        : t('excelNoTpl');
    }
    if ($('xlBtn')) $('xlBtn').disabled = !BE.settings.template || !list.length;
    $('prevNote').textContent = list.length
      ? ((S.override ? S.override.note + ' · ' : '') + list.length + (ko() ? '건 · ' : ' items · ') + BE.money(st.tot.krw))
      : '';

    if (!list.length) {
      $('prevPage').innerHTML = '<div class="pg"><div class="doc"><div style="text-align:center;padding:40px 10px;color:#667">' +
        (ko() ? '선택한 기간에 영수증이 없습니다.' : 'No receipts in this range.') + '</div></div></div>';
      requestAnimationFrame(fitPreview);
      return;
    }
    $('prevPage').innerHTML = buildReportPages(list, { withImg: withImg, lang: lang, mode: reportMode() }).join('');
    requestAnimationFrame(fitPreview);
  }

  function fitPreview() {
    var pg = $('prevPage');
    if (!pg) return;
    var wrapEl = pg.parentElement;
    pg.style.transform = '';
    var avail = wrapEl.clientWidth - 20;
    var sc = Math.min(1, avail / 760);
    pg.style.transform = 'scale(' + sc.toFixed(4) + ')';
    pg.style.transformOrigin = 'top left';
    wrapEl.style.height = Math.ceil(pg.offsetHeight * sc + 20) + 'px';
  }

  /* ───────── CSV · HTML · 메일 ───────── */
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function buildCSV(list) {
    var head = ['No', 'Date', 'Time', 'Sheet', 'Category', 'Currency', 'Amount', 'KRW', 'Payment', 'Purpose', 'Customer', 'Contact/Topic', 'Attendees', 'Details', 'Bundle', 'Note'];
    var rows = [head.join(',')];
    var sorted = BE.sortBySheet(list);
    var groups = BE.groupReceipts(sorted);
    var gmap = {};
    groups.forEach(function (g, i) {
      g.items.forEach(function (r) { gmap[r.id] = { id: 'G' + (i + 1), g: g }; });
    });
    sorted.forEach(function (r, i) {
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      var c = BE.cat(r.cat);
      var det = [];
      if (c.kind === 'mileage') det.push((r.mFrom || '') + '→' + (r.mTo || '') + ' ' + BE.n(r.kmStart) + '→' + BE.n(r.kmEnd) + 'km');
      if (r.memo) det.push(r.memo);
      if (c.kind === 'lunch' && (r.lunchNames || []).length) det.push(r.lunchNames.join('/'));
      if (c.share && BE.n(r.share) && BE.n(r.share) !== 100) det.push('Share ' + BE.n(r.share) + '%');
      if (c.golf && r.host) det.push('Host Y');
      rows.push([
        i + 1, r.date || '', r.time || '', c.sheet || '', BE.lab(c), r.cur, r.amount,
        krw, BE.lab(BE.pay(r.pay)), r.purpose || '', r.customer || '', [r.contact, r.topic].filter(function (v) { return v; }).join(' / '), r.attendees || '', det.join(' · '), r.bundle || '', r.note || ''
      ].map(csvCell).join(','));
    });
    var tot = totalKRW(list);
    rows.push(['', '', '', '', '', '', '', tot, '', '', '', '', '', '', '', ''].map(csvCell).join(','));
    return '\uFEFF' + rows.join('\r\n');
  }

  async function buildStandaloneHTML(list, opts) {
    opts = opts || {};
    var withImg = opts.withImg !== false;
    var imgs = {};
    if (withImg) {
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (!r.img) continue;
        try {
          var b = await BE.getImage(r.img);
          if (b) imgs[r.id] = await BE.blobToDataURL(b);
        } catch (e) { }
      }
    }
    var pages = buildReportPages(list, {
      withImg: withImg,
      lang: 'ko',
      mode: opts.mode || reportMode(),
      imgOf: function (r) { return imgs[r.id] || ''; }
    });
    var css = 'body{font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:#111;margin:0;background:#dde4ec;padding:16px}' +
      '.pg{background:#fff;width:760px;min-height:1075px;margin:0 auto 14px;padding:24px;border-radius:4px;box-shadow:0 2px 12px rgba(0,0,0,.16);display:flex;flex-direction:column;box-sizing:border-box}' +
      '.doc{flex:1;display:flex;flex-direction:column;font-size:12px;line-height:1.45}' +
      'h1{font-size:19px;margin:0 0 2px;letter-spacing:-.4px}h1 small{font-size:11px;font-weight:600;color:#666;margin-left:6px}' +
      'h2{font-size:13px;margin:14px 0 6px;padding-bottom:3px;border-bottom:1.5px solid #111}' +
      '.meta{display:grid;grid-template-columns:1fr 1fr;gap:3px 14px;font-size:11.5px;margin:8px 0 2px;color:#333}' +
      'table{width:100%;border-collapse:collapse;font-size:11px;color:#111;table-layout:fixed}' +
      'th,td{border:1px solid #c9d1da;padding:4px 5px;text-align:left;vertical-align:top;word-break:keep-all;overflow-wrap:anywhere}' +
      'th{background:#eef2f6;font-weight:800;font-size:10.5px}td.r,th.r{text-align:right;font-variant-numeric:tabular-nums}' +
      'tr.tot td{background:#f4f7fa;font-weight:900}' +
      '.shots{display:grid;grid-template-columns:1fr 1fr;gap:9px;align-content:start}' +
      '.shot{border:1px solid #c9d1da;border-radius:4px;overflow:hidden;break-inside:avoid;background:#fff;display:flex;flex-direction:column}' +
      '.shot .im{height:82mm;display:grid;place-items:center;background:#fafbfc;overflow:hidden;border-bottom:1px solid #e3e8ee}' +
      '.shot .im img{max-width:100%;max-height:82mm;object-fit:contain;display:block}' +
      '.shot .im .no{font-size:9px;color:#999}' +
      '.shot .lb{font-size:9.6px;line-height:1.38;padding:4px 6px 5px}' +
      '.shot .lb .l1{display:flex;gap:6px;justify-content:space-between;align-items:baseline;font-weight:900}' +
      '.shot .lb .meta2{color:#555;font-size:9px;margin-top:1px}' +
      '.gph{border:1.5px solid #111;border-radius:5px;padding:6px 9px;margin:0 0 9px;background:#f4f7fa}' +
      '.gph .gt{font-size:9.2px;font-weight:900;letter-spacing:.5px;color:#0b6b52}.gph h3{margin:2px 0 3px;font-size:13px;line-height:1.35}' +
      '.gph .gm{font-size:9.8px;color:#333;display:flex;gap:12px;flex-wrap:wrap}.gph .gm b{color:#111}' +
      '.ph2{display:flex;align-items:baseline;gap:8px;border-bottom:1.5px solid #111;padding-bottom:3px;margin:0 0 9px;font-size:12.5px;font-weight:800}' +
      '.ph2 .sub{font-size:9.5px;font-weight:600;color:#666;margin-left:auto}' +
      '.ph2 .cnt{font-size:10.5px;font-weight:800;color:#333}' +
      '.cath{display:flex;align-items:baseline;gap:7px;margin:10px 0 3px;padding:4px 7px;border-left:4px solid #0b6b52;background:#f1f6f9;border-radius:3px;font-size:12px;break-after:avoid;page-break-after:avoid}' +
      '.cath .em{font-size:13px}.cath b{font-size:12.4px;letter-spacing:-.2px}.cath .cn{font-size:10px;color:#444;font-weight:800}' +
      '.cath .cs{margin-left:auto;font-weight:900;font-variant-numeric:tabular-nums}.cath .cc{font-size:9px;font-weight:800;color:#0b6b52;border:1px solid #9fc7bb;border-radius:6px;padding:0 4px}' +
      'tr.dsub td{background:#f6f9fb;color:#333;font-size:10px;font-weight:800}tr.dsub td.r{font-weight:900}' +
      '.catnote{font-size:9.4px;color:#555;margin:2px 0 4px}' +
      '.conth{font-size:9px;color:#0b6b52;font-weight:900;letter-spacing:.4px;border-bottom:1px dashed #b9cdd8;padding-bottom:3px;margin-bottom:2px}' +
      '.catsec{margin:0 0 10px}.catsec:last-child{margin-bottom:0}.catsec .cath{margin-top:0}.catsec .shots{margin-top:2px}' +
      '.pgfoot{margin-top:auto;padding-top:6px;border-top:1px solid #dde3ea;font-size:8.6px;color:#777;display:flex;justify-content:space-between}' +
      '.sign{display:flex;justify-content:flex-end;gap:26px;font-size:11px;margin-top:14px}.sign span{border-top:1px solid #111;padding-top:3px;min-width:110px;text-align:center}' +
      '.foot{font-size:9.5px;color:#777;margin-top:10px;border-top:1px solid #dde3ea;padding-top:5px}' +
      '@page{size:A4;margin:10mm 9mm}@media print{body{background:#fff;padding:0}.pg{width:auto;min-height:0;margin:0;padding:0;box-shadow:none;border-radius:0;break-after:page;page-break-after:always}.pg:last-child{break-after:auto;page-break-after:auto}.shot{break-inside:avoid}' +
      '.drop{display:none}.doc{font-size:8.8px;line-height:1.28}.doc h1{font-size:16px}.doc h2{font-size:10.5px;margin:7px 0 3px}.doc th,.doc td{font-size:8.4px;padding:2px 3px}' +
      '.doc th,.doc thead{display:table-header-group}.cath{margin:4px 0 2px;padding:2px 5px;font-size:9.4px;border-left-width:3px}.cath b{font-size:9.6px}.cath .cn,.cath .cs{font-size:8.2px}' +
      'tr.dsub td{font-size:8px}.conth{font-size:7.6px}.pgfoot{margin-top:6mm}' +
      '.pg.mode-cat .doc{font-size:11.6px;line-height:1.42}.pg.mode-cat .doc h1{font-size:18.5px}.pg.mode-cat .doc h2{font-size:12.6px;margin:11px 0 5px}' +
      '.pg.mode-cat .doc .meta{font-size:11px}.pg.mode-cat .doc th,.pg.mode-cat .doc td{font-size:10.6px;padding:3.5px 4px}' +
      '.pg.mode-cat .cath{font-size:11.6px;margin:6px 0 2px;padding:3px 6px}.pg.mode-cat .cath b{font-size:11.8px}' +
      '.pg.mode-cat .cath .cn,.pg.mode-cat .cath .cs{font-size:9.8px}.pg.mode-cat tr.dsub td{font-size:9.8px}' +
      '.pg.mode-cat .catnote{font-size:8.8px}.pg.mode-cat .conth{font-size:8.4px}.pg.mode-cat .catsec{margin:0 0 4mm}' +
      '.pg.mode-cat .ph2{font-size:11.4px}.pg.mode-cat .ph2 .sub{font-size:9px}.pg.mode-cat .shot .lb{font-size:9px}}';
    return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>' + esc('비용처리 요약서 ' + (list.length ? list[0].date + ' ~ ' + list[list.length - 1].date : '')) + '</title>' +
      '<style>' + css + '</style></head><body>' + pages.join('') + '</body></html>';
  }

  function download(name, blobOrText, type) {
    var blob = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  function fileBase() {
    var list = reportSet();
    var p = $('repBundle').value;
    var nm = 'expense_report_' + (list.length ? list[0].date.replace(/-/g, '') : BE.today().replace(/-/g, ''));
    if (p && p !== '__none') nm += '_' + p.replace(/[\\/:*?"<>|\s]+/g, '_');
    return nm;
  }

  async function doPrint() {
    if (S.tab !== 'report') go('report');
    renderReport();
    try {
      var imgs = Array.prototype.slice.call(document.querySelectorAll('#prevPage img'));
      await Promise.all(imgs.map(function (im) {
        if (im.complete) return Promise.resolve();
        return new Promise(function (res) { im.onload = im.onerror = res; });
      }));
    } catch (e) { }
    window.print();
  }

  async function doShare() {
    var list = reportSet();
    if (!list.length) { toast(ko() ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
    var html = await buildStandaloneHTML(list, { withImg: $('repImgs').checked, mode: reportMode() });
    var csv = buildCSV(list);
    var base = fileBase();
    var files = [
      new File([html], base + '.html', { type: 'text/html' }),
      new File([csv], base + '.csv', { type: 'text/csv' })
    ];
    var mailto = mailLink(list);
    if (navigator.canShare && navigator.canShare({ files: files })) {
      try {
        await navigator.share({
          title: ko() ? '비용처리 요약서' : 'Expense report',
          text: summaryText(list),
          files: files
        });
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    download(base + '.html', html, 'text/html;charset=utf-8');
    setTimeout(function () { download(base + '.csv', csv, 'text/csv;charset=utf-8'); }, 300);
    setTimeout(function () { window.location.href = mailto; }, 700);
    toast(ko() ? '파일 2개를 내려받았습니다. 메일앱에 첨부하세요.' : 'Downloaded 2 files. Attach them to your mail.');
  }

  function summaryText(list) {
    var st = reportStats(list);
    var groups = BE.groupReceipts(list).filter(function (g) { return g.n >= 2; });
    var lines = [];
    lines.push((ko() ? '비용처리 요약' : 'Expense summary') + ' · ' + st.tot.n + (ko() ? '건' : ' items'));
    lines.push((ko() ? '기간' : 'Period') + ': ' + list[0].date + ' ~ ' + list[list.length - 1].date);
    lines.push((ko() ? '합계' : 'Total') + ': ' + BE.money(st.tot.krw));
    BE.CATS.forEach(function (c) {
      if (st.agg[c.id]) lines.push('- ' + BE.lab(c) + ': ' + BE.money(st.agg[c.id].krw) + ' (' + st.agg[c.id].n + ')');
    });
    if (groups.length) {
      lines.push('');
      lines.push(ko() ? '[통합 그룹]' : '[Groups]');
      groups.forEach(function (g, i) {
        lines.push('- G' + (i + 1) + ' ' + g.date + ' ' + BE.groupTimeLabel(g) + ' · ' + g.n + (ko() ? '건 · ' : ' · ') + BE.money(g.total) + ' · ' + (g.purpose || ''));
      });
    }
    lines.push('');
    lines.push(ko() ? '※ 영수증 사진과 상세 내역은 첨부한 HTML 리포트를 참고하세요.' : 'See the attached HTML report for photos and details.');
    return lines.join('\n');
  }

  function mailLink(list) {
    var subject = (ko() ? '[비용처리] ' : '[Expense] ') + (BE.settings.author || '') + ' · ' + (list.length ? list[0].date + '~' + list[list.length - 1].date : '');
    var body = summaryText(list);
    var to = BE.settings.mailTo || '';
    return 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.slice(0, 1800));
  }

  async function doCSV() {
    var list = reportSet();
    if (!list.length) { toast(ko() ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
    download(fileBase() + '.csv', buildCSV(list), 'text/csv;charset=utf-8');
    toast(ko() ? 'CSV를 저장했습니다. (엑셀에서 바로 열림)' : 'CSV saved — opens directly in Excel.');
  }

  async function doHTML() {
    var list = reportSet();
    if (!list.length) { toast(ko() ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
    toast(ko() ? 'HTML 리포트 만드는 중…' : 'Building report…');
    var html = await buildStandaloneHTML(list, { withImg: $('repImgs').checked, mode: reportMode() });
    download(fileBase() + '.html', html, 'text/html;charset=utf-8');
    toast(ko() ? 'HTML 리포트를 저장했습니다. (사진 포함, 메일 첨부용)' : 'HTML report saved with photos.');
  }

  /* ───────── 샘플 데이터 ───────── */
  function sampleRows() {
    var B = '2026-12 주하이 출장';
    var P1 = '주하이 OO사 미팅 후 점심 — 구매팀 3명';
    var P2 = '주하이 OO사 저녁 접대 — 구매팀 3명·영업팀 1명';
    var P3 = '주하이 출장 숙박';
    var A2 = '김철수 부장(OO사), 이영희 과장, 박민수 대리';
    return [
      { date: '2026-11-28', time: '08:20', cat: 'fuel', amount: 72000, cur: 'KRW', purpose: '판교 사무소 출근 주유 — 법인차량', attendees: '', pay: 'corp', bundle: '', note: '샘플' },
      { date: '2026-12-01', time: '12:30', cat: 'lunch', amount: 45000, cur: 'KRW', purpose: '사무실 점심 — 영업팀 3명', attendees: '', pay: 'corp', bundle: '', note: '샘플 · 3명' },
      { date: '2026-12-01', time: '15:10', cat: 'ops1-supplies', amount: 26400, cur: 'KRW', purpose: '프린터 토너·A4용지', memo: '프린터 토너, A4용지 2박스', attendees: '', pay: 'corp', bundle: '', note: '샘플' },
      { date: '2026-12-02', time: '11:55', cat: 'lt-lunch', amount: 28000, cur: 'KRW', purpose: P1, attendees: '구매팀 3명', customer: '주하이 OO사', contact: '리웨이 구매과장', pay: 'corp', bundle: B, note: '샘플 · 팀 3명 각자 결제' },
      { date: '2026-12-02', time: '12:35', cat: 'lt-lunch', amount: 26500, cur: 'KRW', purpose: P1, attendees: '구매팀 3명', customer: '주하이 OO사', contact: '리웨이 구매과장', pay: 'personal', bundle: B, note: '샘플 · 팀 3명 각자 결제' },
      { date: '2026-12-02', time: '13:15', cat: 'lt-lunch', amount: 29000, cur: 'KRW', purpose: P1, attendees: '구매팀 3명', customer: '주하이 OO사', contact: '리웨이 구매과장', pay: 'corp', bundle: B, note: '샘플 · 팀 3명 각자 결제' },
      { date: '2026-12-03', time: '07:40', cat: 'lt-trans', amount: 17000, cur: 'KRW', purpose: '인천공항 → 김포 출장 이동', attendees: '', customer: '주하이 OO사', contact: '리웨이 구매과장', multiDay: true, pay: 'corp', bundle: B, note: '샘플' },
      { date: '2026-12-03', time: '15:20', cat: 'bf', amount: 8500, cur: 'KRW', purpose: '출장 대기 중 커피 — 고객사 미팅 전', attendees: '', pay: 'personal', bundle: B, note: '샘플' },
      { date: '2026-12-03', time: '18:00', cat: 'lt-mileage', amount: 0, cur: 'KRW', purpose: '사무소 → 주하이 고객사 왕복', mFrom: '판교 사무소', mTo: '주하이 OO사', kmStart: 42150, kmEnd: 42185, pay: 'corp', bundle: B, note: '샘플' },
      { date: '2026-12-04', time: '18:10', cat: 'ent-dinner', amount: 168000, cur: 'KRW', purpose: P2, attendees: A2, customer: '주하이 OO사', topic: '2027년 공급 협의', share: 100, pay: 'corp', bundle: B, note: '샘플' },
      { date: '2026-12-04', time: '18:40', cat: 'ent-drink', amount: 62000, cur: 'KRW', purpose: P2, attendees: A2, customer: '주하이 OO사', topic: '2027년 공급 협의', pay: 'corp', bundle: B, note: '샘플' },
      { date: '2026-12-04', time: '19:05', cat: 'golf-caddie', amount: 120000, cur: 'KRW', purpose: P2 + ' — 골프', attendees: A2, customer: '주하이 OO사', topic: '라운드', host: true, pay: 'corp', bundle: B, note: '샘플' },
      { date: '2026-12-04', time: '22:40', cat: 'carwash', amount: 15000, cur: 'KRW', purpose: '출장 복귀 후 세차 — 법인차량', attendees: '', pay: 'corp', bundle: '', note: '샘플' },
      { date: '2026-12-05', time: '09:05', cat: 'os-stay', amount: 780, cur: 'CNY', purpose: P3, attendees: '', pay: 'corp', bundle: B, note: '샘플 · 2박' },
      { date: '2026-12-05', time: '10:05', cat: 'os-breakfast', amount: 88, cur: 'CNY', purpose: P3, attendees: '', pay: 'corp', bundle: B, note: '샘플' },
      { date: '2026-12-05', time: '20:30', cat: 'os-ent', amount: 640, cur: 'CNY', purpose: '주하이 OO사 최종 협의 저녁', attendees: A2, customer: '주하이 OO사', topic: '계약 최종 협의', pay: 'corp', bundle: B, note: '샘플' }
    ];
  }

  function sampleImage(rec) {
    return new Promise(function (res, rej) {
      try {
        var cv = document.createElement('canvas');
        cv.width = 620; cv.height = 840;
        var c = cv.getContext('2d');
        c.fillStyle = '#fff'; c.fillRect(0, 0, 620, 840);
        c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(14, 14, 592, 812);
        c.fillStyle = '#111'; c.textAlign = 'center';
        c.font = 'bold 30px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
        c.fillText(String(BE.lab(BE.cat(rec.cat)) || '').slice(0, 18), 310, 82);
        c.font = '16px sans-serif'; c.fillStyle = '#666';
        c.fillText('SAMPLE RECEIPT · 샘플 영수증', 310, 112);
        function dash(y) {
          c.save(); c.strokeStyle = '#999'; c.setLineDash([5, 5]);
          c.beginPath(); c.moveTo(40, y); c.lineTo(580, y); c.stroke(); c.restore();
        }
        dash(136);
        c.fillStyle = '#111'; c.font = '19px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; c.textAlign = 'left';
        c.fillText('일자', 40, 174); c.textAlign = 'right'; c.fillText(rec.date + ' ' + rec.time, 580, 174);
        c.textAlign = 'left'; c.fillText('결제', 40, 206); c.textAlign = 'right'; c.fillText(BE.lab(BE.pay(rec.pay)), 580, 206);
        c.textAlign = 'left';
        dash(230);
        var names = ['정식 세트', '음료 2잔', '추가 메뉴'];
        var splits = [0.45, 0.3, 0.25];
        var total = BE.n(rec.amount), acc = 0;
        for (var i = 0; i < 3; i++) {
          var v = i === 2 ? total - acc : Math.round(total * splits[i] * 100) / 100;
          acc += v;
          c.font = '19px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; c.fillStyle = '#222';
          c.fillText(names[i], 40, 280 + i * 44);
          c.textAlign = 'right'; c.fillText(BE.curMoney(v, rec.cur), 580, 280 + i * 44); c.textAlign = 'left';
        }
        dash(430);
        c.fillStyle = '#111'; c.font = 'bold 24px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
        c.fillText('합계', 40, 476);
        c.textAlign = 'right'; c.font = 'bold 30px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
        c.fillText(BE.curMoney(total, rec.cur), 580, 476); c.textAlign = 'left';
        c.font = '17px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; c.fillStyle = '#444';
        c.fillText(BE.lab(BE.cat(rec.cat)), 40, 532);
        c.font = '15px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; c.fillStyle = '#666';
        c.fillText('사용목적  ' + String(rec.purpose || '').slice(0, 26), 40, 566);
        c.fillStyle = '#111';
        for (var b = 0; b < 38; b++) {
          var w = 2 + (b * 7 % 5);
          c.fillRect(120 + b * 10, 640, w, 110);
        }
        c.fillStyle = '#333'; c.font = '15px monospace'; c.textAlign = 'center';
        c.fillText('2026-0000-' + String(Math.round(total)).padStart(6, '0'), 310, 790);
        c.textAlign = 'left';
        cv.toBlob(function (bl) { bl ? res(bl) : rej(new Error('canvas encode failed')); }, 'image/jpeg', 0.9);
      } catch (e) { rej(e); }
    });
  }

  async function removeSamples() {
    var s = S.receipts.filter(function (r) { return r.sample; });
    for (var i = 0; i < s.length; i++) {
      try {
        if (s[i].img) { await BE.delImage(s[i].img); if (S.urls[s[i].img]) { URL.revokeObjectURL(S.urls[s[i].img]); delete S.urls[s[i].img]; } }
        await BE.dbDel('receipts', s[i].id);
      } catch (e) { }
    }
    S.receipts = S.receipts.filter(function (r) { return !r.sample; });
  }

  async function fillSample() {
    var ok = window.confirm(ko()
      ? '샘플 영수증 16건을 넣습니다.\n같은 날짜·비슷한 시간대·같은 목적의 그룹 3개(3건·5건·3건)와 일반 영수증 5건이 들어갑니다.\n기존 샘플은 먼저 지우고 다시 넣으며, “샘플만 지우기”로 한 번에 삭제할 수 있습니다.'
      : 'Load 16 sample receipts (3 groups of 3/5/3 plus 5 ordinary receipts). Existing samples are replaced; you can remove them all with “Delete samples”.');
    if (!ok) return;
    $('sampleBtn').disabled = true;
    toast(ko() ? '샘플을 만드는 중…' : 'Building samples…');
    try {
      await removeSamples();
      var rows = sampleRows();
      var bundle = '2026-12 주하이 출장';
      if (BE.settings.bundles.indexOf(bundle) < 0) { BE.settings.bundles.push(bundle); BE.saveSettings(); }
      for (var i = 0; i < rows.length; i++) {
        var d = rows[i];
        var id = BE.uid();
        var rec = {
          id: id, draft: false, date: d.date, time: d.time, cat: d.cat,
          amount: d.amount, cur: d.cur,
          rate: d.cur === 'KRW' ? 1 : BE.rateOf(d.cur),
          pay: d.pay, purpose: d.purpose, attendees: d.attendees, note: d.note,
          bundle: d.bundle, img: '', created: Date.now() + i, updated: Date.now(), sample: true
        };
        ['customer', 'contact', 'topic', 'memo', 'share', 'host', 'multiDay', 'mFrom', 'mTo', 'kmStart', 'kmEnd', 'lunchNames'].forEach(function (k) {
          if (d[k] !== undefined) rec[k] = d[k];
        });
        if (BE.cat(d.cat).kind === 'mileage') rec.amount = BE.kmOf(rec) * BE.MILEAGE_RATE;
        try {
          var blob = await sampleImage(rec);
          rec.img = id + '-img';
          await BE.putImage(rec.img, blob);
          try { S.urls[rec.img] = URL.createObjectURL(blob); } catch (e) { }
        } catch (e) { }
        await BE.putReceipt(rec);
        S.receipts.push(rec);
      }
      S.receipts.sort(cmpDesc);
      refreshGroups();
      $('repFrom').value = '2026-11-28';
      $('repTo').value = BE.today() > '2026-12-05' ? BE.today() : '2026-12-05';
      renderBundleSelects();
      renderAll();
      go('report');
      toast(ko() ? '샘플 16건을 넣었습니다. 인쇄 미리보기를 확인하세요.' : 'Loaded 16 samples — check the print preview.');
    } catch (e) {
      toast((ko() ? '샘플을 넣지 못했습니다: ' : 'Could not load samples: ') + (e.message || e));
    }
    $('sampleBtn').disabled = false;
  }

  /* ───────── 무료 AI (Gemini · Groq · OpenRouter) ───────── */
  function providerKey(id) {
    var a = BE.settings.api || {};
    var p = id || a.provider || 'gemini';
    return String(a[p] || '').trim();
  }
  function maskKey(k) {
    k = String(k || '');
    if (!k) return '';
    if (k.length <= 8) return k.slice(0, 2) + '…' + k.slice(-2);
    return k.slice(0, 4) + '…' + k.slice(-4);
  }

  /* 오류를 화면에 보여줄 수 있게 종류·HTTP 상태·제공자 메시지·재시도 대기를 담는다 */
  function aiErr(kind, status, code, message, extra) {
    var e = new Error(message || kind || 'ai error');
    e.kind = kind || 'unknown';
    e.status = status || 0;
    e.code = code || '';
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) e[k] = extra[k];
    return e;
  }
  /* 제공자 오류 응답 → {종류, 상태, 코드, 메시지, 재시도 대기} */
  function providerError(status, txt) {
    var code = '', msg = '';
    try {
      var j = JSON.parse(txt);
      if (j && j.error) {
        code = j.error.code || j.error.type || '';
        msg = j.error.message || j.error.error || '';
        if (typeof msg === 'object') msg = JSON.stringify(msg);
      } else if (j && j.message) msg = j.message;
    } catch (e) { }
    if (!msg) msg = String(txt || '').replace(/\s+/g, ' ').slice(0, 240);
    var all = String(code) + ' ' + msg;
    var kind = (status === 401 || status === 403) ? 'key'
      : (status === 404 || /model_not_found|does not exist|decommission|not supported/i.test(all)) ? 'model'
        : status === 429 ? 'quota'
          : status === 413 ? 'image'
            : status >= 500 ? 'server' : 'http';
    var wait = 0;
    var m = msg.match(/try again in ([\d.]+)\s*s/i);
    if (m) wait = Math.min(30, Math.ceil(parseFloat(m[1])));
    return aiErr(kind, status, code, msg, { retryAfter: wait });
  }

  async function fetchJSON(url, opts, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 45000);
    var res = null, txt = '';
    try {
      try {
        res = await fetch(url, Object.assign({}, opts, ctl ? { signal: ctl.signal } : {}));
      } catch (e) {
        if (e && e.name === 'AbortError') throw aiErr('timeout', 0, '', 'request timed out');
        /* 사파리는 CORS·네트워크 실패를 "Load failed"로만 알려 준다 */
        throw aiErr('network', 0, '', (e && e.message) || 'network error');
      }
      txt = await res.text();
    } finally { clearTimeout(timer); }
    if (!res.ok) throw providerError(res.status, txt);
    try { return JSON.parse(txt); } catch (e) { throw aiErr('parse', res.status, '', 'JSON parse: ' + txt.slice(0, 160)); }
  }

  /* 모델 후보 목록 — 마지막으로 성공한 모델을 앞에 둔다 */
  function modelCandidates(p, text) {
    var list = ((text ? p.textList : p.visionList) || []).slice();
    var def = text ? p.text : p.vision;
    if (def && list.indexOf(def) < 0) list.unshift(def);
    var mem = ((BE.settings.api || {}).models || {})[p.id + (text ? ':text' : ':vision')];
    if (mem) list = [mem].concat(list.filter(function (x) { return x !== mem; }));
    return list.filter(function (x, i) { return !!x && list.indexOf(x) === i; });
  }
  function rememberModel(p, text, model) {
    var a = BE.settings.api = BE.settings.api || {};
    a.models = a.models || {};
    var slot = p.id + (text ? ':text' : ':vision');
    if (a.models[slot] === model) return;
    a.models[slot] = model;
    BE.saveSettings();
  }
  function currentModel(id) {
    var p = BE.aiProvider(id || (BE.settings.api || {}).provider || 'gemini');
    var list = modelCandidates(p, false);
    return list[0] || p.vision;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* parts: [{text:'...'}, {image:'<base64 jpeg>'}] — 제공자별 요청 형식으로 변환.
     응답이 JSON이면 response_format을 붙이고, 제공자가 거부하면 그것만 빼고 재시도한다.
     모델이 없어졌으면(404·model_not_found) 목록의 다음 모델로 자동 폴백한다. */
  async function aiGenerate(parts, opts) {
    opts = opts || {};
    var a = BE.settings.api || {};
    var id = a.provider || 'gemini';
    var key = providerKey(id);
    if (!key) throw aiErr('nokey', 0, '', ko() ? 'no key' : 'no key');
    var p = BE.aiProvider(id);
    var text = !!opts.text;
    var models = modelCandidates(p, text);
    var lastErr = null;
    for (var mi = 0; mi < models.length; mi++) {
      var model = models[mi];
      try {
        var out = await aiCallOnce(id, key, model, parts, { text: text, json: opts.json !== false, maxTokens: opts.maxTokens });
        rememberModel(p, text, model);
        return out;
      } catch (e) {
        lastErr = e;
        if (e && !e.model) e.model = model;
        if (e && e.kind === 'model' && mi < models.length - 1) continue;   /* 모델이 없어짐 → 다음 후보 */
        if (e && e.kind === 'quota' && e.retryAfter && e.retryAfter <= 25) {
          await sleep((e.retryAfter + 1) * 1000);                 /* 분당 한도 → 안내된 시간만큼 기다렸다 한 번 더 */
          try {
            var out2 = await aiCallOnce(id, key, model, parts, { text: text, json: opts.json !== false, maxTokens: opts.maxTokens });
            rememberModel(p, text, model);
            return out2;
          } catch (e2) { lastErr = e2; }
        }
        throw lastErr;
      }
    }
    throw lastErr || aiErr('unknown', 0, '', 'all models failed');
  }

  async function aiCallOnce(id, key, model, parts, o) {
    if (id === 'gemini') {
      var gparts = parts.map(function (x) {
        if (x.image) return { inline_data: { mime_type: x.mime || 'image/jpeg', data: x.image } };
        return { text: x.text || '' };
      });
      var gen = { temperature: 0 };
      if (o.json) gen.responseMimeType = 'application/json';
      var gj = await fetchJSON('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: gparts }], generationConfig: gen })
      }, o.text ? 45000 : 60000);
      var cand = (gj.candidates || [])[0] || {};
      return (((cand.content || {}).parts) || []).map(function (x) { return x.text || ''; }).join('');
    }
    var url = id === 'openai' ? 'https://api.openai.com/v1/chat/completions'
      : id === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions'
        : 'https://openrouter.ai/api/v1/chat/completions';
    var content = parts.map(function (x) {
      if (x.image) return { type: 'image_url', image_url: { url: 'data:' + (x.mime || 'image/jpeg') + ';base64,' + x.image } };
      return { type: 'text', text: x.text || '' };
    });
    var headers = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key };
    if (id === 'openrouter') { headers['HTTP-Referer'] = location.origin; headers['X-Title'] = 'BizExpense Pro'; }
    var body = {
      model: model, temperature: 0,
      max_tokens: o.maxTokens || (o.text ? 4000 : 1600),
      messages: [{ role: 'user', content: content }]
    };
    if (o.json) body.response_format = { type: 'json_object' };
    if (id === 'groq' && /gpt-oss/i.test(model)) body.reasoning_effort = 'low';
    var send = function (b) {
      return fetchJSON(url, { method: 'POST', headers: headers, body: JSON.stringify(b) }, o.text ? 50000 : 65000);
    };
    var j2;
    try {
      j2 = await send(body);
    } catch (e) {
      var msg = String((e && e.message) || '');
      var retry = null;
      if (e && e.status === 400 && body.response_format && /response_format|json/i.test(msg)) {
        retry = Object.assign({}, body); delete retry.response_format;
      } else if (e && e.status === 400 && body.reasoning_effort && /reasoning_effort|reasoning/i.test(msg)) {
        retry = Object.assign({}, body); delete retry.reasoning_effort;
      } else if (e && e.status === 400 && /max_tokens|max_completion_tokens/i.test(msg)) {
        retry = Object.assign({}, body); delete retry.max_tokens;
      }
      if (!retry) throw e;
      j2 = await send(retry);
    }
    var choice = (j2.choices || [])[0] || {};
    var msgObj = choice.message || {};
    var txt = msgObj.content || '';
    if (!txt && choice.finish_reason === 'length') throw aiErr('parse', 0, '', 'reply truncated');
    return txt;
  }

  function parseJSONLoose(txt) {
    var s = String(txt || '').replace(/```json/gi, '```').replace(/```/g, '');
    var m = s.match(/\{[\s\S]*\}/);
    if (!m) throw new Error(ko() ? 'AI 응답을 읽지 못했습니다.' : 'Could not parse the AI reply.');
    return JSON.parse(m[0]);
  }

  async function aiRead(blob) {
    /* 보낼 사진 정규화: JPEG가 아니거나 2.5MB가 넘으면 한 번 더 줄인다(아이폰 HEIC·고화질 원본 대응) */
    var send = blob;
    if (!/^image\/jpe?g$/i.test(blob.type || '') || blob.size > 2.5 * 1024 * 1024) {
      try { send = await BE.resizeImage(blob, 1400, 0.8); } catch (e) { send = blob; }
    }
    var dataUrl = await BE.blobToDataURL(send);
    var b64 = dataUrl.split(',')[1] || '';
    var mm = /^data:([^;]+);base64,/i.exec(dataUrl) || [];
    var mime = String(mm[1] || 'image/jpeg').toLowerCase();
    if (!b64) throw aiErr('image', 413, 'empty_image', 'empty image data');
    if (/heic|heif/.test(mime)) throw aiErr('image', 415, 'heic', 'HEIC/HEIF image could not be converted to JPEG');
    if (b64.length > 6.5 * 1024 * 1024) {
      throw aiErr('image', 413, 'too_large', 'image ' + (b64.length / 1048576).toFixed(1) + 'MB too large');
    }
    var catIds = BE.CATS.map(function (c) { return c.id; }).join(',');
    var catGuide = BE.CATS.map(function (c) { return c.id + '=' + c.en + (c.sheet ? ' [' + c.sheet + ']' : ''); }).join('; ');
    var prompt = 'Read this company expense receipt. Reply with JSON only: ' +
      '{"date":"YYYY-MM-DD","time":"HH:MM","total":12345.67,"currency":"KRW|USD|CNY|EUR|JPY|SGD|THB|MYR|IDR|VND|PHP|GBP|HKD|TWD","category":"one of ' + catIds + '",' +
      '"purpose":"short Korean purpose: client/venue + reason + with whom","customer":"client company if printed, else \"\"","attendees":"names of client people if printed, else \"\""}. ' +
      'total is the final amount paid (tax included). time is 24h HH:MM, use "" if not printed. Use KRW if the currency is unclear or the receipt is Korean. ' +
      'Pick category from what was bought and the time of day: domestic trip meals = lt-breakfast/lt-lunch/lt-dinner, entertainment meals = ent-*, staff lunch = lunch, fuel/toll/parking etc. = their own item, and a receipt paid in a foreign currency on a business trip abroad is an os-* item (os-ent for client entertainment). ' +
      'Category guide: ' + catGuide + '. ' +
      'Write purpose as a short Korean phrase a manager can read in an expense report (where, why, with whom). If a field is unreadable use "" or 0.';
    var txt = await aiGenerate([{ text: prompt }, { image: b64, mime: mime }]);
    return parseJSONLoose(txt);
  }

  function hideAIError() {
    if ($('aiError')) $('aiError').classList.add('hidden');
  }
  function errTitle(e) {
    var k = e && e.kind;
    var st = e && e.status ? ' (HTTP ' + e.status + ')' : '';
    if (k === 'nokey') return ko() ? 'AI 키가 없습니다' : 'No AI key';
    if (k === 'key') return ko() ? 'AI 키가 거부되었습니다' + st : 'AI key rejected' + st;
    if (k === 'model') return ko() ? 'AI 모델을 찾을 수 없습니다' + st : 'AI model not available' + st;
    if (k === 'quota') return ko() ? 'AI 무료 사용량 초과' + st : 'AI free-tier limit reached' + st;
    if (k === 'image') return ko() ? '사진을 처리하지 못했습니다' + st : 'Photo could not be processed' + st;
    if (k === 'network') return ko() ? '네트워크 오류' + st : 'Network error' + st;
    if (k === 'timeout') return ko() ? 'AI 응답 시간 초과' + st : 'AI timed out' + st;
    if (k === 'parse') return ko() ? 'AI 응답을 읽지 못했습니다' + st : 'Could not read the AI reply' + st;
    if (k === 'server') return ko() ? 'AI 서버 오류' + st : 'AI server error' + st;
    return ko() ? 'AI 영수증 읽기 실패' + st : 'AI receipt reading failed' + st;
  }
  function errHint(e) {
    var k = e && e.kind;
    if (k === 'key') return t('aiErrHintKey');
    if (k === 'model') return t('aiErrHintModel');
    if (k === 'quota') return t('aiErrHintQuota');
    if (k === 'image') return t('aiErrHintImg');
    if (k === 'network' || k === 'timeout' || k === 'server') return t('aiErrHintNet');
    return ko() ? '아래 「다시 읽기」를 누르거나 일자·금액을 직접 입력하세요.' : 'Press “Retry” below or enter the date and amount manually.';
  }
  function showAIError(e) {
    var box = $('aiError');
    if (!box) return;
    var id = (BE.settings.api || {}).provider || 'gemini';
    var p = BE.aiProvider(id);
    var model = (e && e.model) || currentModel(id);
    var detail = [
      (ko() ? '제공자: ' : 'Provider: ') + (ko() ? p.ko : p.en),
      (ko() ? '모델: ' : 'Model: ') + model,
      'HTTP: ' + ((e && e.status) || '-') + (e && e.code ? ' / ' + e.code : ''),
      (ko() ? '메시지: ' : 'Message: ') + ((e && e.message) || e)
    ].join('\n');
    $('aiErrTitle').textContent = errTitle(e);
    $('aiErrHint').textContent = errHint(e);
    $('aiErrMsg').textContent = (e && e.kind === 'quota')
      ? t('aiRateInfo')
      : ((e && e.message) ? String(e.message).slice(0, 180) : '');
    $('aiErrDetail').textContent = detail;
    box.classList.remove('hidden');
    $('aiState').textContent = errTitle(e);
  }

  async function runAI() {
    if (!S.edit) return;
    if (!providerKey()) { showNoKeyHint(); return; }
    var blob = S.newBlob;
    if (!blob && S.edit.img) blob = await BE.getImage(S.edit.img);
    if (!blob) { toast(ko() ? '먼저 사진을 촬영하거나 업로드하세요.' : 'Add a photo first.'); return; }
    var rec = S.edit;
    rec.reading = true;
    hideAIError();
    aiBusy(true, t('aiReading'));
    $('aiState').textContent = '';
    setAIBtn('reading');
    $('aiBtn').disabled = true;
    try {
      var o = await aiRead(blob);
      if (S.edit !== rec) return;   /* 읽는 동안 창을 닫았으면 폼을 건드리지 않는다 */
      if (o.date) $('fDate').value = o.date;
      if (o.time && /^\d{1,2}:\d{2}/.test(String(o.time))) {
        var hm = String(o.time).match(/^(\d{1,2}):(\d{2})/);
        $('fTime').value = pad2(+hm[1]) + ':' + hm[2];
      }
      if (o.total) $('fAmount').value = o.total;
      var cid = o.category ? String(o.category).toLowerCase() : '';
      if (!cid || !document.querySelector('#catPick [data-cat="' + cid + '"]')) cid = 'lt-lunch';
      renderCatPick(cid);
      renderItemFields(cid, S.edit || {});
      var ac = BE.cat(cid);
      if (ac.kind === 'os' || ac.kind === 'osent') {
        var cur = (o.currency && BE.CURS[o.currency]) ? o.currency : 'KRW';
        if ($('ifCur')) $('ifCur').value = cur;
        if ($('ifRate')) $('ifRate').value = BE.rateOf(cur);
      }
      if (o.purpose && !$('fPurpose').value.trim()) $('fPurpose').value = o.purpose;
      if (o.customer && $('ifCustomer') && !$('ifCustomer').value) $('ifCustomer').value = o.customer;
      if (o.attendees && !$('fAttendees').value.trim()) $('fAttendees').value = o.attendees;
      if (o.purpose && ac.haveDetail && $('ifMemo') && !$('ifMemo').value) $('ifMemo').value = o.purpose;
      updateItemHint();
      updateKRW(); updateChecks();
      rec.aiRead = true;
      rec.reading = false;
      $('aiState').textContent = ko() ? 'AI 입력 완료 — 내용을 확인하세요' : 'Filled by AI — please check';
      toast('✅ ' + t('aiReadDone'));
    } catch (e) {
      rec.reading = false;
      showAIError(e);
      var shortMsg = (e && e.kind === 'quota')
        ? (ko() ? 'AI 무료 사용량 초과 — 1분 뒤 다시 읽어 주세요.' : 'AI free limit reached — retry in a minute.')
        : (ko() ? 'AI가 영수증을 읽지 못했습니다 — ' + errTitle(e) : 'AI could not read the receipt — ' + errTitle(e));
      toast(shortMsg);
    } finally {
      $('aiBtn').disabled = false;
      aiBusy(false);
      setAIBtn('retry');
    }
  }

  /* ───────── AI 자동 정리·묶음 (실패 시 규칙 기반 유지) ───────── */
  async function aiOrganize() {
    var list = S.receipts.filter(function (r) { return !r.draft && r.date; }).sort(cmpAsc);
    if (list.length < 2) { toast(ko() ? '영수증이 2건 이상 있어야 묶을 수 있습니다.' : 'Need at least two receipts.'); return; }
    if (!providerKey()) {
      refreshGroups(); renderAll();
      toast(t('aiNeedKey'));
      return;
    }
    var work = list.slice(-80);
    $('aiGroupBtn').disabled = true;
    $('aiGroupState').textContent = t('aiWorking');
    try {
      var digest = work.map(function (r) {
        return {
          id: r.id, date: r.date, time: r.time || '',
          amount: BE.toKRW(r.amount, r.cur, r.rate), category: BE.lab(BE.cat(r.cat)),
          purpose: r.purpose || '', attendees: r.attendees || ''
        };
      });
      var catList = BE.CATS.map(function (c) { return c.id; }).join(', ');
      var prompt = 'You organize a company expense report. Group the receipts below into real-world occasions.\n' +
        'Rules: only group receipts with the SAME date and times within about 3 hours, whose purpose is the same occasion even when the wording differs (for example "울산 출장 점심" and "울산 고객사 미팅 식사" are the same lunch). ' +
        'Give each group a short normalized Korean purpose and unify its category. Every group must contain at least 2 ids. Never invent ids. Omit receipts that do not belong to a group.\n' +
        'category must be one of: ' + catList + '.\n' +
        'Reply with JSON only: {"groups":[{"purpose":"...","category":"...","ids":["..."]}]}\n' +
        'Receipts: ' + JSON.stringify(digest);
      var txt = await aiGenerate([{ text: prompt }], { text: true });
      var out = parseJSONLoose(txt);
      var groups = Array.isArray(out.groups) ? out.groups : [];
      var byId = {};
      work.forEach(function (r) { byId[r.id] = r; });
      var planned = [], catChanges = 0, used = {};
      groups.forEach(function (g, gi) {
        var ids = (g.ids || []).filter(function (id) { return byId[id] && !used[id]; });
        if (ids.length < 2) return;
        var byDate = {};
        ids.forEach(function (id) { var d = byId[id].date; (byDate[d] = byDate[d] || []).push(id); });
        Object.keys(byDate).sort().forEach(function (d, di) {
          var dayIds = byDate[d];
          if (dayIds.length < 2) return;
          /* 시간대가 6시간을 넘게 벌어진 묶음은 같은 자리로 보지 않는다 */
          var mins = dayIds.map(function (id) { return BE.minOf(byId[id].time); }).filter(function (m) { return m != null; });
          if (mins.length > 1 && Math.max.apply(null, mins) - Math.min.apply(null, mins) > 360) return;
          var purpose = String(g.purpose || '').trim().slice(0, 120);
          var cat = g.category && BE.CATS.some(function (c) { return c.id === g.category; }) ? g.category : '';
          dayIds.forEach(function (id) { used[id] = 1; if (cat && byId[id].cat !== cat) catChanges++; });
          planned.push({ gid: 'ai' + Date.now().toString(36) + '-' + gi + '-' + di, ids: dayIds, purpose: purpose, cat: cat });
        });
      });
      if (!planned.length) {
        renderAll();
        toast(ko() ? 'AI가 새로 묶을 영수증을 찾지 못했습니다. 규칙 기반 묶음을 유지합니다.' : 'AI found nothing new to group — keeping rule-based groups.');
        return;
      }
      var nItems = planned.reduce(function (a, g) { return a + g.ids.length; }, 0);
      var ok = window.confirm(ko()
        ? 'AI가 ' + planned.length + '개 그룹(' + nItems + '건)으로 정리합니다.' +
        (catChanges ? '\n항목이 다른 ' + catChanges + '건은 그룹 항목으로 통일됩니다.' : '') +
        '\n적용할까요? (AI 정리 해제로 되돌릴 수 있습니다.)'
        : 'AI will create ' + planned.length + ' groups (' + nItems + ' items).' +
        (catChanges ? '\n' + catChanges + ' categories will be unified.' : '') + '\nApply? (reversible)');
      if (!ok) { renderAll(); return; }
      var pend = [];
      /* 다시 정리할 때는 이전 AI 그룹 중 새 결과에 없는 건은 원래대로 되돌린다 */
      var plannedIds = {};
      planned.forEach(function (g) { g.ids.forEach(function (id) { plannedIds[id] = 1; }); });
      work.forEach(function (r) {
        if (plannedIds[r.id] || !r.aiGid) return;
        delete r.aiGid; delete r.aiPurpose;
        if (r.aiCatBefore) { r.cat = r.aiCatBefore; delete r.aiCatBefore; }
        pend.push(r);
      });
      planned.forEach(function (g) {
        g.ids.forEach(function (id) {
          var r = byId[id];
          r.aiGid = g.gid;
          r.aiPurpose = g.purpose || r.purpose;
          if (g.cat && r.cat !== g.cat) {
            if (!r.aiCatBefore) r.aiCatBefore = r.cat;
            r.cat = g.cat;
          }
          pend.push(r);
        });
      });
      for (var i = 0; i < pend.length; i++) await BE.putReceipt(pend[i]);
      refreshGroups(); renderAll();
      toast(ko() ? 'AI가 ' + planned.length + '개 그룹(' + nItems + '건)으로 묶었습니다.' : 'AI grouped ' + nItems + ' items into ' + planned.length + ' groups.');
    } catch (e) {
      refreshGroups(); renderAll();
      toast(t('aiFail') + ': ' + ((e && e.kind === 'quota') ? (ko() ? '무료 사용량 초과' : 'free limit') : (e.message || e)));
    }
    $('aiGroupBtn').disabled = false;
    renderAIState();
  }

  async function aiUndo() {
    var marked = S.receipts.filter(function (r) { return r.aiGid; });
    if (!marked.length) return;
    if (!window.confirm(ko() ? 'AI가 묶은 그룹을 모두 해제하고 항목도 원래대로 되돌릴까요?' : 'Remove all AI groups and restore the original categories?')) return;
    for (var i = 0; i < marked.length; i++) {
      var r = marked[i];
      delete r.aiGid; delete r.aiPurpose;
      if (r.aiCatBefore) { r.cat = r.aiCatBefore; delete r.aiCatBefore; }
      try { await BE.putReceipt(r); } catch (e) { }
    }
    renderAll();
    toast(t('aiUndone'));
  }

  /* ───────── 설정 ───────── */
  function initSettingsForm() {
    var s = BE.settings;
    $('setAuthor').value = s.author || '';
    $('setCompany').value = s.company || '';
    $('setDept').value = s.dept || '';
    $('setPay').innerHTML = BE.PAYS.map(function (p) { return '<option value="' + p.id + '">' + p.em + ' ' + esc(BE.lab(p)) + '</option>'; }).join('');
    $('setPay').value = s.pay || 'corp';
    $('setCurrency').innerHTML = BE.CUR_ORDER.map(function (c) { return '<option value="' + c + '">' + c + ' · ' + esc(BE.lab(BE.CURS[c])) + '</option>'; }).join('');
    $('setCurrency').value = s.currency || 'KRW';
    $('aiProvider').innerHTML = BE.AI_PROVIDERS.map(function (p) {
      return '<option value="' + p.id + '">' + esc(ko() ? p.ko : p.en) + '</option>';
    }).join('');
    $('aiProvider').value = s.api.provider || 'gemini';
    $('aiAuto').checked = !!s.autoAI;
    renderAIKeys();
    renderRates();
    try { renderTemplate(); renderSecurity(); } catch (e) { }
  }

  function renderAIKeys() {
    var box = $('aiKeyBox');
    if (!box) return;
    box.innerHTML = BE.AI_PROVIDERS.map(function (p) {
      var k = (BE.settings.api || {})[p.id] || '';
      return '<label class="field" style="margin-bottom:9px"><span>' + esc(ko() ? p.ko : p.en) + ' · ' + esc(p.keyLabel) + '</span>' +
        '<input type="password" data-aikey="' + p.id + '" autocomplete="off" spellcheck="false" placeholder="' +
        (k ? esc((ko() ? '저장됨 ' : 'saved ') + maskKey(k) + (ko() ? ' — 바꾸려면 새 키를 붙여넣기' : ' — paste a new key to replace')) : (ko() ? 'API 키를 붙여넣기' : 'Paste API key')) + '">' +
        '<span class="tiny" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:3px">' +
        '<a href="' + p.keyUrl + '" target="_blank" rel="noopener">🔑 ' + t('aiGetKey') + ' ↗</a>' +
        (k ? '<span>· ' + t('aiSaved') + ' <b class="num">' + esc(maskKey(k)) + '</b></span>' +
          '<button type="button" class="btn sm gho" data-keydel="' + p.id + '" style="padding:1px 6px;font-size:10.5px">' + (ko() ? '삭제' : 'Remove') + '</button>'
          : '<span>· ' + t('aiNoKey') + '</span>') +
        '</span></label>';
    }).join('');
    var pid = (BE.settings.api || {}).provider || 'gemini';
    var cur = BE.aiProvider(pid);
    if ($('aiKeysState')) {
      $('aiKeysState').textContent = (ko() ? '사용 중: ' : 'Using: ') + (ko() ? cur.ko : cur.en) +
        ' · ' + t('aiModelLabel') + ' ' + (currentModel(pid) || '-') +
        ' · ' + (providerKey(pid) ? ((ko() ? '키 ' : 'key ') + maskKey(providerKey(pid))) : t('aiNoKey')) +
        ' · v' + APP_VERSION;
    }
  }

  function renderRates() {
    var s = BE.settings;
    $('ratesBox').innerHTML = BE.CUR_ORDER.filter(function (c) { return c !== 'KRW'; }).map(function (c) {
      return '<label class="field" style="margin-bottom:0"><span>' + c + ' → KRW</span>' +
        '<input type="number" inputmode="decimal" step="0.01" data-rate="' + c + '" value="' + (BE.n(s.rates[c]) || '') + '"></label>';
    }).join('') + '<label class="field" style="margin-bottom:0"><span>KRW</span><input value="1" disabled></label>';
    $('ratesAt').textContent = s.ratesAt ? ((ko() ? '기준 ' : 'as of ') + s.ratesAt) : '';
    $('ratesNote').textContent = s.ratesAt ? '' : (ko() ? '기본값입니다. 새로고침하면 실시간 환율로 바뀝니다.' : 'Defaults — refresh for live rates.');
  }

  async function refreshRates() {
    var out = null;
    try {
      var r = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' });
      var j = await r.json();
      if (j && j.result === 'success' && j.rates && j.rates.KRW) {
        var K = j.rates.KRW;
        out = { USD: K, CNY: K / j.rates.CNY, EUR: K / j.rates.EUR, JPY: K / j.rates.JPY };
      }
    } catch (e) { }
    if (!out) {
      try {
        var r2 = await fetch('https://api.frankfurter.app/latest?from=USD&to=KRW,CNY,EUR,JPY', { cache: 'no-store' });
        var j2 = await r2.json();
        if (j2 && j2.rates && j2.rates.KRW) {
          var K2 = j2.rates.KRW;
          out = { USD: K2, CNY: K2 / j2.rates.CNY, EUR: K2 / j2.rates.EUR, JPY: K2 / j2.rates.JPY };
        }
      } catch (e) { }
    }
    if (!out) { toast(ko() ? '환율을 가져오지 못했습니다. 직접 입력하세요.' : 'Could not fetch rates — enter manually.'); return; }
    Object.keys(out).forEach(function (k) { BE.settings.rates[k] = BE.round(out[k], k === 'JPY' ? 3 : 2); });
    BE.settings.rates.KRW = 1;
    BE.settings.ratesAt = BE.today();
    BE.saveSettings();
    renderRates();
    toast(ko() ? '환율을 갱신했습니다.' : 'Rates updated.');
  }

  function renderSettings() {
    var s = BE.settings;
    $('ratesAt').textContent = s.ratesAt ? ((ko() ? '기준 ' : 'as of ') + s.ratesAt) : '';
    var rows = '<thead><tr><th>' + (ko() ? '항목' : 'Category') + '</th><th class="r">' + (ko() ? '1건 한도(원)' : 'Limit (KRW)') + '</th></tr></thead><tbody>';
    rows += BE.CATS.map(function (c) {
      return '<tr><td>' + c.em + ' ' + esc(BE.lab(c)) + '</td><td class="r"><input type="number" inputmode="numeric" step="1000" data-limit="' + c.id + '" value="' + (BE.n(s.limits[c.id]) || 0) + '" style="width:110px;text-align:right;border:1px solid var(--line);border-radius:8px;background:#0f1720;padding:6px 8px"></td></tr>';
    }).join('') + '</tbody>';
    $('limitTable').innerHTML = rows;

    $('bundleList').innerHTML = s.bundles.length ? s.bundles.map(function (b) {
      var n = S.receipts.filter(function (r) { return !r.draft && r.bundle === b; }).length;
      return '<div class="row" style="padding:5px 0;border-bottom:1px solid rgba(34,48,63,.6)"><span style="flex:1;font-size:12.5px">' + esc(b) + ' <span class="tiny">' + n + '</span></span><button class="btn sm red" type="button" data-delbundle="' + esc(b) + '">✕</button></div>';
    }).join('') : '<div class="tiny">' + (ko() ? '묶음이 없습니다.' : 'No bundles.') + '</div>';

    $('sampleDelBtn').classList.toggle('hidden', !S.receipts.some(function (r) { return r.sample; }));
    renderTemplate();
    renderSecurity();
  }

  /* ───────── 엑셀 양식 (사용자 파일 — 기기에만 암호화 저장) ───────── */
  function fmtSize(n) {
    n = BE.n(n);
    if (!n) return '—';
    if (n > 1048576) return (n / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(n / 1024)) + ' KB';
  }
  function renderTemplate() {
    var s = BE.settings, tp = s.template;
    var box = $('tplBox');
    if (!box) return;
    if (!tp) {
      box.innerHTML = '<div class="tiny">' + esc(t('tplNone')) + '</div>';
    } else {
      var roster = s.roster || [];
      var h = '<div class="mfrow"><span class="k">' + (ko() ? '파일' : 'File') + '</span><span class="v">' + esc(tp.name || '—') + '</span></div>' +
        '<div class="mfrow"><span class="k">' + (ko() ? '시트' : 'Sheets') + '</span><span class="v">' + (tp.sheets || []).length + '</span></div>' +
        '<div class="mfrow"><span class="k">' + esc(t('tplStaff')) + '</span><span class="v">' + roster.length + (ko() ? '명' : '') + '</span></div>' +
        '<div class="mfrow"><span class="k">' + (ko() ? '등록일' : 'Registered') + '</span><span class="v">' + esc(tp.savedAt || '') + '</span></div>';
      if (roster.length) {
        h += '<details style="margin-top:6px"><summary class="tiny">' + esc(t('tplStaff')) + ' (' + roster.length + ')</summary>' +
          '<div class="tiny" style="margin-top:4px;line-height:1.6;word-break:keep-all">' + roster.map(esc).join(' · ') + '</div></details>';
      }
      box.innerHTML = h;
    }
    if ($('tplDel')) $('tplDel').classList.toggle('hidden', !tp);
    if ($('tplPick')) $('tplPick').innerHTML = '📂 ' + (tp ? esc(t('tplReplace')) : esc(t('tplPick')));
    if ($('tplState')) $('tplState').textContent = tp ? t('tplLoaded') : '';
  }
  async function importTemplate(file) {
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name || '')) { toast(ko() ? '.xlsx 파일만 등록할 수 있습니다.' : 'Only .xlsx files.'); return; }
    toast(ko() ? '엑셀 양식을 읽는 중…' : 'Reading the workbook…');
    try {
      var buf = await file.arrayBuffer();
      var meta = await BE.xlsx.parseMeta(buf);
      if (!meta || (meta.missing && meta.missing.length)) {
        toast(t('tplBad') + (meta && meta.missing && meta.missing.length ? ' (' + meta.missing.join(', ') + ')' : ''));
        return;
      }
      await BE.saveTemplate(file.name, buf, meta);
      renderTemplate(); renderSettings();
      toast(ko() ? '양식을 등록했습니다. 직원 명단 ' + meta.roster.length + '명을 읽었습니다.' : 'Form registered (' + meta.roster.length + ' staff names).');
    } catch (e) {
      toast((ko() ? '양식을 읽지 못했습니다: ' : 'Could not read the form: ') + ((e && e.message) || e));
    }
  }

  /* ───────── 보안 (PIN · 자동 잠금) ───────── */
  function renderSecurity() {
    var sel = $('lockAuto');
    if (sel) {
      var cur = BE.n(BE.settings.autoLockMin);
      var opts = [0, 1, 3, 5, 10, 30, 60];
      sel.innerHTML = opts.map(function (m) {
        return '<option value="' + m + '"' + (m === cur ? ' selected' : '') + '>' + (m === 0 ? esc(t('secAutoOff')) : m + (ko() ? '분' : ' min')) + '</option>';
      }).join('');
    }
  }

  /* ───────── 엑셀(.xlsx) 내려받기 ───────── */
  function excelStart(list) {
    var from = $('repFrom') ? $('repFrom').value : '';
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) return from;
    var d = (list && list.length && list[0].date) ? list[0].date : BE.today();
    return BE.monthKey(d) + '-01';
  }
  async function doExcel() {
    var list = BE.sortBySheet(reportSet());
    if (!list.length) { toast(ko() ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
    if (!BE.settings.template) { toast(t('tplNeed')); go('settings'); return; }
    var btn = $('xlBtn');
    if (btn) btn.disabled = true;
    try {
      var tpl = await BE.getTemplateBytes();
      if (!tpl) { toast(t('tplNeed')); return; }
      var start = excelStart(list);
      var opts = { startDate: start, author: BE.settings.author, dept: BE.settings.dept, roster: BE.settings.roster || [] };
      var plan = BE.xlsx.plan(list, opts);
      var blob = await BE.xlsx.build(tpl, list, opts);
      var nm = 'expense_report_' + start.replace(/-/g, '') + '_' + BE.today().replace(/-/g, '') + '.xlsx';
      download(nm, blob);
      var warn = (plan.warnings || []);
      var msg = ko() ? '엑셀 파일을 내려받았습니다. 0.Report A7 = ' + start + ' · 해외 ' + plan.counts.osT + '건/' + plan.counts.osE + '건'
        : 'Excel downloaded. A7 = ' + start;
      if (warn.length) {
        msg += ko() ? ' · 확인 ' + warn.length + '건' : ' · ' + warn.length + ' warnings';
        var w1 = warn[0];
        if (w1.why === 'out-of-range') msg += ko() ? ' (A7부터 40일 밖: ' + w1.date + ')' : ' (outside 40 days: ' + w1.date + ')';
        else if (w1.why === 'staff-not-in-form') msg += ko() ? ' (양식 명단에 없음: ' + w1.name + ')' : ' (staff not in form: ' + w1.name + ')';
        else if (w1.why === 'travel-overflow' || w1.why === 'ent-overflow') msg += ko() ? ' (해외 행 초과)' : ' (overseas rows overflow)';
      }
      toast(msg);
      if ($('xlNote')) $('xlNote').textContent = ko() ? '원본 수식·서식을 유지한 채 값만 채웁니다.' : 'Fills values only; formulas and formatting are kept.';
    } catch (e) {
      toast((ko() ? '엑셀 생성 실패: ' : 'Excel failed: ') + ((e && e.message) || e));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ───────── 백업/복원 ───────── */
  async function backup() {
    toast(ko() ? '백업 만드는 중…' : 'Preparing backup…');
    var images = [];
    for (var i = 0; i < S.receipts.length; i++) {
      var r = S.receipts[i];
      if (!r.img) continue;
      try {
        var b = await BE.getImage(r.img);
        if (b) images.push({ id: r.img, data: await BE.blobToDataURL(b) });
      } catch (e) { }
    }
    /* 아카이브 영수증 사진도 백업에 넣는다 */
    var archImgIds = {};
    S.archives.forEach(function (a) { (a.receipts || []).forEach(function (r) { if (r.img) archImgIds[r.img] = 1; }); });
    var extra = Object.keys(archImgIds).filter(function (id) { return !images.some(function (x) { return x.id === id; }); });
    for (var k = 0; k < extra.length; k++) {
      try {
        var ab = await BE.getImage(extra[k]);
        if (ab) images.push({ id: extra[k], data: await BE.blobToDataURL(ab) });
      } catch (e) { }
    }
    var safeSettings = JSON.parse(JSON.stringify(BE.settings));
    if (safeSettings.api) { safeSettings.api.gemini = ''; safeSettings.api.groq = ''; safeSettings.api.openrouter = ''; safeSettings.api.openai = ''; }
    var data = { app: 'BizExpense Pro', v: 3, exportedAt: new Date().toISOString(), settings: safeSettings, receipts: S.receipts, archives: S.archives, images: images };   /* API 키는 백업에 넣지 않는다 */
    download('bizexpense_backup_' + BE.today() + '.json', JSON.stringify(data), 'application/json');
  }

  function dataURLtoBlob(du) {
    var parts = String(du).split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
    var bin = atob(parts[1] || '');
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  async function restore(file) {
    try {
      var txt = await file.text();
      var o = JSON.parse(txt);
      if (!o || !Array.isArray(o.receipts)) throw new Error('형식이 올바르지 않습니다');
      var ok = window.confirm(ko() ? '백업의 영수증 ' + o.receipts.length + '건으로 복원할까요? 지금 자료에 추가됩니다.' : 'Restore ' + o.receipts.length + ' receipts? They are added to current data.');
      if (!ok) return;
      if (o.settings) { BE.settings = BE.ensureLimits(Object.assign(BE.defaultSettings(), o.settings)); BE.saveSettings(); initSettingsForm(); }
      for (var i = 0; i < (o.images || []).length; i++) {
        try { await BE.putImage(o.images[i].id, dataURLtoBlob(o.images[i].data)); } catch (e) { }
      }
      var ids = {};
      S.receipts.forEach(function (r) { ids[r.id] = 1; });
      for (var j = 0; j < o.receipts.length; j++) {
        var r = o.receipts[j];
        if (!r.id || ids[r.id]) r.id = BE.uid() + j;
        delete r.vat;
        await BE.putReceipt(r);
      }
      if (Array.isArray(o.archives)) {
        for (var a = 0; a < o.archives.length; a++) {
          try { await BE.putArchive(o.archives[a]); } catch (e) { }
        }
        S.archives = await BE.loadArchives();
        S.archives.sort(function (x, y) { return x.month < y.month ? 1 : x.month > y.month ? -1 : 0; });
        saveArchiveIndex();
        initCloseMonth();
      }
      S.receipts = await BE.loadReceipts();
      S.receipts.sort(cmpDesc);
      await preloadImages();
      renderAll(); applyI18n();
      toast(ko() ? '복원했습니다.' : 'Restored.');
    } catch (e) {
      toast((ko() ? '복원 실패: ' : 'Restore failed: ') + (e.message || e));
    }
  }

  /* ───────── 이벤트 ───────── */
  function bindEvents() {
    document.addEventListener('click', function (ev) {
      var tab = ev.target.closest('#tabs button');
      if (tab) { go(tab.getAttribute('data-tab')); return; }
      var gob = ev.target.closest('[data-goto]');
      if (gob) { go(gob.getAttribute('data-goto')); return; }
      var bch = ev.target.closest('[data-bundle]');
      if (bch) { S.bundle = bch.getAttribute('data-bundle'); renderHome(); return; }
      var gc = ev.target.closest('[data-group]');
      if (gc) { S.listGroup = gc.getAttribute('data-group'); renderList(); return; }
      var dp = ev.target.closest('[data-deldraft]');
      if (dp) { ev.stopPropagation(); deleteDraft(dp.getAttribute('data-deldraft')); return; }
      var mfa = ev.target.closest('[data-mfact]');
      if (mfa && !$('mf').contains(mfa)) { mfAction(mfa); return; }
      var ed = ev.target.closest('[data-edit]');
      if (ed) {
        var rid = ed.getAttribute('data-edit');
        var rec = S.receipts.filter(function (x) { return x.id === rid; })[0];
        if (rec) openEditor(rec);
        return;
      }
      var cb = ev.target.closest('[data-close]');
      if (cb) { closeEditor(); return; }
      var cpick = ev.target.closest('[data-cat]');
      if (cpick) {
        var cid = cpick.getAttribute('data-cat');
        renderCatPick(cid);
        renderItemFields(cid, S.edit || {});
        updateKRW();
        updateChecks();
        return;
      }
      var nmBtn = ev.target.closest('#ifNames [data-name]');
      if (nmBtn) {
        nmBtn.setAttribute('aria-pressed', nmBtn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        updateItemHint();
        updateChecks();
        return;
      }
      var db = ev.target.closest('[data-delbundle]');
      if (db) {
        var b = db.getAttribute('data-delbundle');
        if (!window.confirm(ko() ? '"' + b + '" 묶음을 목록에서 지울까요? (영수증의 묶음 표기는 유지)' : 'Remove bundle "' + b + '" from the list?')) return;
        BE.settings.bundles = BE.settings.bundles.filter(function (x) { return x !== b; });
        BE.saveSettings();
        renderSettings(); renderBundleSelects(); renderHome();
        return;
      }
    });

    $('langBtn').addEventListener('click', function () {
      BE.settings.lang = BE.settings.lang === 'ko' ? 'en' : 'ko';
      BE.saveSettings();
      applyI18n(); renderAll();
      if (!$('editor').hidden && S.edit) openEditor(S.edit);
    });
    $('setBtn').addEventListener('click', function () { go('settings'); });

    $('camInput').addEventListener('change', function (e) { ingestFiles(e.target.files); e.target.value = ''; });
    $('fileInput').addEventListener('change', function (e) { ingestFiles(e.target.files); e.target.value = ''; });
    $('manualBtn').addEventListener('click', newManual);

    $('camBtn').addEventListener('click', function () { $('edCamInput').click(); });
    $('edCamInput').addEventListener('change', function (e) { setEditorFile(e.target.files && e.target.files[0]); e.target.value = ''; });
    $('edFileInput').addEventListener('change', function (e) { setEditorFile(e.target.files && e.target.files[0]); e.target.value = ''; });
    $('aiBtn').addEventListener('click', runAI);
    if ($('aiErrRetry')) $('aiErrRetry').addEventListener('click', function () { runAI(); });
    if ($('aiErrSet')) $('aiErrSet').addEventListener('click', function () { hideAIError(); go('settings'); });
    if ($('aiErrClose')) $('aiErrClose').addEventListener('click', hideAIError);
    if ($('aiNoKeySave')) $('aiNoKeySave').addEventListener('click', saveQuickKey);
    if ($('aiNoKeyInput')) $('aiNoKeyInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); saveQuickKey(); } });
    $('saveBtn').addEventListener('click', saveEditor);
    $('delBtn').addEventListener('click', deleteEditor);
    ['fDate', 'fTime', 'fAmount', 'fPurpose', 'fAttendees', 'fNote'].forEach(function (id) {
      $(id).addEventListener('input', function () { updateKRW(); updateChecks(); });
      $(id).addEventListener('change', function () { updateChecks(); });
    });
    $('fPay').addEventListener('change', updateChecks);

    $('search').addEventListener('input', function (e) { S.q = e.target.value; renderList(); });
    $('filterBundle').addEventListener('change', function (e) { S.listBundle = e.target.value; renderList(); });

    ['repFrom', 'repTo', 'repBundle'].forEach(function (id) {
      $(id).addEventListener('change', function () { S.override = null; renderReport(); });
    });
    if ($('repGroup')) $('repGroup').addEventListener('change', function () {
      BE.settings.reportMode = $('repGroup').value === 'date' ? 'date' : 'cat';
      BE.saveSettings();
      renderReport();
    });
    $('repImgs').addEventListener('change', function () { BE.settings.includeImages = $('repImgs').checked; BE.saveSettings(); renderReport(); });
    if ($('ovClearBtn')) $('ovClearBtn').addEventListener('click', function () {
      S.override = null;
      $('repFrom').value = ''; $('repTo').value = '';
      initReportRange();
      renderReport();
    });

    /* 작성대기 개별/전체 삭제 */
    if ($('clearDraftBtn')) $('clearDraftBtn').addEventListener('click', clearDrafts);

    /* 월마감 · 아카이브 */
    if ($('closeBtn')) $('closeBtn').addEventListener('click', function () { openCloseSheet($('closeMonth').value); });
    if ($('closeMonth')) $('closeMonth').addEventListener('change', updateCloseSummary);
    if ($('resetBtn')) $('resetBtn').addEventListener('click', openResetSheet);
    if ($('resetBtn2')) $('resetBtn2').addEventListener('click', openResetSheet);

    /* 공용 확인 시트 */
    $('mf').addEventListener('click', function (ev) {
      var close = ev.target.closest('[data-mfclose]');
      if (close) { closeMf(); return; }
      var act = ev.target.closest('[data-mfact]');
      if (act) mfAction(act);
    });
    $('mf').addEventListener('change', function (ev) {
      if (ev.target && ev.target.id === 'rsOk') {
        var b = $('rsGo');
        if (b) b.disabled = !ev.target.checked;
      }
    });
    $('printBtn').addEventListener('click', doPrint);
    if ($('xlBtn')) $('xlBtn').addEventListener('click', doExcel);
    if ($('tplPick')) $('tplPick').addEventListener('click', function () { $('tplFile').click(); });
    if ($('tplFile')) $('tplFile').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) importTemplate(f);
    });
    if ($('tplDel')) $('tplDel').addEventListener('click', async function () {
      if (!BE.settings.template) return;
      if (!window.confirm(ko() ? '등록한 엑셀 양식을 이 기기에서 지울까요? (영수증 데이터는 그대로)' : 'Remove the registered Excel form from this device?')) return;
      await BE.deleteTemplate();
      renderTemplate(); renderSettings(); renderReport();
      toast(ko() ? '양식을 지웠습니다.' : 'Form removed.');
    });
    if ($('lockAuto')) $('lockAuto').addEventListener('change', function () {
      BE.settings.autoLockMin = BE.n(this.value);
      BE.saveSettings();
      activityAt = Date.now();
    });
    if ($('lockNowBtn')) $('lockNowBtn').addEventListener('click', lockNow);
    if ($('pinChangeBtn')) $('pinChangeBtn').addEventListener('click', async function () {
      var np = window.prompt(ko() ? '새 PIN (숫자 6자리 이상)을 입력하세요.' : 'New PIN (6+ digits):');
      if (!np) return;
      if (!/^\d{6,}$/.test(String(np).trim())) { toast(t('lockPinShort')); return; }
      var np2 = window.prompt(ko() ? '새 PIN을 한 번 더 입력하세요.' : 'Repeat the new PIN:');
      if (String(np).trim() !== String(np2 || '').trim()) { toast(t('lockPinDiff')); return; }
      try {
        await BE.rekey(String(np).trim());
        toast(ko() ? 'PIN을 바꿨습니다. (모든 자료를 새 키로 다시 암호화)' : 'PIN changed and data re-encrypted.');
      } catch (e) {
        toast((ko() ? 'PIN 변경 실패: ' : 'PIN change failed: ') + ((e && e.message) || e));
      }
    });
    if ($('itemFields')) $('itemFields').addEventListener('input', function (e) {
      var id = e.target && e.target.id;
      if (id === 'ifKmStart' || id === 'ifKmEnd') { updateItemHint(); updateKRW(); updateChecks(); return; }
      if (id === 'ifRate') { updateKRW(); updateChecks(); return; }
      if (e.target && e.target.closest && e.target.closest('#ifNames')) { updateItemHint(); return; }
    });
    if ($('itemFields')) $('itemFields').addEventListener('change', function (e) {
      var id = e.target && e.target.id;
      if (id === 'ifCur') {
        var cur = e.target.value;
        if ($('ifRate')) $('ifRate').value = BE.rateOf(cur);
        updateKRW(); updateChecks();
        return;
      }
      if (id === 'ifShare' || id === 'ifHost' || id === 'ifMultiDay') updateChecks();
    });
    $('shareBtn').addEventListener('click', doShare);
    $('mailtoBtn').addEventListener('click', function () {
      var list = reportSet();
      if (!list.length) { toast(ko() ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
      window.location.href = mailLink(list);
    });
    $('csvBtn').addEventListener('click', doCSV);
    $('htmlBtn').addEventListener('click', doHTML);

    function bindSet(id, fn) { $(id).addEventListener('change', function () { fn(this); BE.saveSettings(); }); }
    bindSet('setAuthor', function (n) { BE.settings.author = n.value.trim(); });
    bindSet('setCompany', function (n) { BE.settings.company = n.value.trim(); });
    bindSet('setDept', function (n) { BE.settings.dept = n.value.trim(); });
    bindSet('setPay', function (n) { BE.settings.pay = n.value; });
    bindSet('setCurrency', function (n) { BE.settings.currency = n.value; });
    bindSet('aiProvider', function (n) { BE.settings.api.provider = n.value; renderAIKeys(); renderAIState(); });
    $('aiAuto').addEventListener('change', function () {
      BE.settings.autoAI = $('aiAuto').checked;
      BE.settings.autoAIV = 1;
      BE.saveSettings();
      updateAIHint();
    });
    $('aiKeyBox').addEventListener('change', function (e) {
      var inp = e.target.closest('input[data-aikey]');
      if (!inp) return;
      var v = inp.value.trim();
      if (!v) return;
      BE.settings.api[inp.getAttribute('data-aikey')] = v;
      BE.saveSettings();
      inp.value = '';
      renderAIKeys(); renderAIState(); updateAIHint();
      toast(ko() ? '키를 저장했습니다 (이 브라우저에 마스킹 보관).' : 'Key saved in this browser.');
    });
    $('aiKeyBox').addEventListener('click', function (e) {
      var d = e.target.closest('[data-keydel]');
      if (!d) return;
      BE.settings.api[d.getAttribute('data-keydel')] = '';
      BE.saveSettings();
      renderAIKeys(); renderAIState(); updateAIHint();
    });
    $('aiGroupBtn').addEventListener('click', aiOrganize);
    $('aiGroupUndoBtn').addEventListener('click', aiUndo);

    $('ratesBox').addEventListener('change', function (e) {
      var i = e.target.closest('[data-rate]');
      if (!i) return;
      BE.settings.rates[i.getAttribute('data-rate')] = BE.n(i.value) || 1;
      BE.settings.ratesAt = BE.today();
      BE.saveSettings();
      renderRates();
    });
    $('ratesRefresh').addEventListener('click', refreshRates);

    $('limitTable').addEventListener('change', function (e) {
      var i = e.target.closest('[data-limit]');
      if (!i) return;
      BE.settings.limits[i.getAttribute('data-limit')] = BE.n(i.value);
      BE.saveSettings();
    });

    $('addBundle').addEventListener('click', function () {
      var v = $('newBundle').value.trim();
      if (!v) return;
      if (BE.settings.bundles.indexOf(v) < 0) BE.settings.bundles.push(v);
      BE.saveSettings();
      $('newBundle').value = '';
      renderSettings(); renderBundleSelects(); renderHome();
      toast(ko() ? '묶음을 추가했습니다.' : 'Bundle added.');
    });

    $('backupBtn').addEventListener('click', backup);
    $('restoreBtn').addEventListener('click', function () { $('restoreInput').click(); });
    $('restoreInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) restore(e.target.files[0]);
      e.target.value = '';
    });
    $('sampleBtn').addEventListener('click', fillSample);
    $('sampleDelBtn').addEventListener('click', async function () {
      if (!S.receipts.some(function (r) { return r.sample; })) { toast(ko() ? '샘플 데이터가 없습니다.' : 'No sample data.'); return; }
      if (!window.confirm(ko() ? '샘플 영수증만 삭제할까요? 직접 입력한 영수증은 그대로 남습니다.' : 'Delete only the sample receipts?')) return;
      await removeSamples();
      renderAll();
      toast(ko() ? '샘플을 삭제했습니다.' : 'Samples deleted.');
    });
    $('wipeBtn').addEventListener('click', async function () {
      if (!window.confirm(ko() ? '모든 영수증과 사진을 삭제할까요? 되돌릴 수 없습니다.' : 'Delete every receipt and photo? This cannot be undone.')) return;
      if (!window.confirm(ko() ? '정말 삭제합니다. 백업(JSON)을 먼저 받아 두셨나요?' : 'Really delete? Did you back up first?')) return;
      await BE.dbClear('receipts'); await BE.dbClear('images');
      Object.keys(S.urls).forEach(function (k) { try { URL.revokeObjectURL(S.urls[k]); } catch (e) { } });
      S.urls = {}; S.receipts = [];
      renderAll();
      toast(ko() ? '모두 삭제했습니다.' : 'All deleted.');
    });

    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('editor').hidden) closeEditor();
      else if (!$('mf').hidden) closeMf();
    });
    window.addEventListener('resize', function () { if (S.tab === 'report') fitPreview(); });
  }

  async function setEditorFile(file) {
    if (!file) return;
    try {
      toast(ko() ? '사진 처리 중…' : 'Processing…');
      var blob = await BE.resizeImage(file, 1400, 0.78);
      S.newBlob = blob;
      if (S.edit) S.edit.aiRead = false;
      renderEditorImage();
      toast(ko() ? '사진을 넣었습니다. 저장을 눌러 반영하세요.' : 'Photo added — press Save.');
      if (providerKey() && BE.settings.autoAI !== false) setTimeout(runAI, 120);
      else setTimeout(showNoKeyHint, 150);
    } catch (e) { toast('이미지를 읽지 못했습니다: ' + e.message); }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
