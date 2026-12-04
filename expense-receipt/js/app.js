/* BizExpense Pro — app logic */
(function () {
  'use strict';
  var BE = window.BE;
  var S = {
    receipts: [],
    urls: {},          // imgId -> objectURL
    tab: 'home',
    bundle: '',        // dashboard bundle filter
    listGroup: 'all',
    q: '',
    listBundle: '',
    edit: null,
    editIsNew: false,
    newBlob: null,
    dirty: false
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) { return BE.esc(s); }
  function t(k) { return BE.t(k); }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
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

  /* ───────── 부팅 ───────── */
  async function boot() {
    try {
      await BE.openDB();
      S.receipts = await BE.dbAll('receipts');
      S.receipts.sort(cmpDesc);
    } catch (e) {
      toast('저장소를 열 수 없습니다: ' + (e && e.message ? e.message : e));
    }
    await preloadImages();
    applyI18n();
    initSettingsForm();
    initReportRange();
    bindEvents();
    renderAll();
    if ('serviceWorker' in navigator) {
      var regSW = function () { navigator.serviceWorker.register('sw.js').catch(function () { }); };
      if (document.readyState === 'complete') regSW();
      else window.addEventListener('load', regSW);
    }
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
    if (tab === 'report') { S.dirty = true; renderReport(); }
    if (tab === 'settings') renderSettings();
  }

  function applyI18n() {
    document.documentElement.lang = BE.settings.lang;
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (n) {
      n.textContent = t(n.getAttribute('data-i18n'));
    });
    $('brandSub').textContent = t('brandSub');
    $('langBtn').textContent = BE.settings.lang === 'ko' ? 'EN' : '한';
    $('search').placeholder = BE.settings.lang === 'ko' ? '가맹점·사용목적 검색' : 'Search merchant or purpose';
    $('fPurpose').placeholder = BE.settings.lang === 'ko' ? '예: 주하이 OO사 미팅 후 점심 — 구매팀 3명' : 'e.g. Lunch after meeting at ACME, 3 buyers';
    $('fMerchant').placeholder = BE.settings.lang === 'ko' ? '예: 광저우 뉴파워 호텔' : 'e.g. Guangzhou New Power Hotel';
    $('fAttendees').placeholder = BE.settings.lang === 'ko' ? '예: 김철수 부장(OO사), 이영희 과장' : 'e.g. Mr. Kim (ACME), Ms. Lee';
    $('repHint').textContent = BE.settings.lang === 'ko'
      ? "출력은 A4 기준입니다. iPhone·Android는 인쇄 대화상자에서 'PDF로 저장'을 고르면 그대로 첨부할 수 있습니다."
      : 'Printing is A4. On iPhone/Android choose "Save as PDF" in the print sheet to attach it.';
    $('capHint').textContent = BE.settings.lang === 'ko'
      ? '사진은 이 기기(IndexedDB)에만 저장되고, 자동으로 최대 1200px·JPEG 78%로 줄여 보관합니다.'
      : 'Photos stay on this device (IndexedDB), auto-resized to max 1200px at JPEG 78%.';
    $('aiHint').textContent = BE.settings.lang === 'ko'
      ? '키를 넣지 않아도 수동 입력은 그대로 동작합니다. 키는 이 브라우저(localStorage)에만 저장되고, 사진은 선택한 제공자에게만 전송됩니다.'
      : 'Manual entry works without a key. Keys are stored only in this browser (localStorage) and photos go only to the chosen provider.';
    $('draftSub').textContent = t('draftSub');
  }

  /* ───────── 공통 렌더 ───────── */
  function renderAll() {
    renderHome();
    renderList();
    renderAdd();
    if (S.tab === 'report') renderReport();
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
      var label = b === '' ? (BE.settings.lang === 'ko' ? '전체' : 'All') : b === '__none' ? (BE.settings.lang === 'ko' ? '미지정' : 'No bundle') : b;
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
      byCat[k] = byCat[k] || { n: 0, krw: 0, amount: 0 };
      byCat[k].n++;
      byCat[k].krw += BE.toKRW(r.amount, r.cur, r.rate);
    });
    var rows = BE.CATS.map(function (c) { return { c: c, v: byCat[c.id] }; }).filter(function (x) { return x.v; });
    rows.sort(function (a, b) { return b.v.krw - a.v.krw; });
    var max = rows.length ? rows[0].v.krw : 1;
    $('catSummary').innerHTML = rows.length ? rows.map(function (x) {
      var pct = Math.max(2, Math.round(x.v.krw / max * 100));
      return '<div class="catrow"><span class="nm">' + x.c.em + ' ' + esc(BE.lab(x.c)) + '</span>' +
        '<span class="bar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="amt">' + BE.money(x.v.krw) + ' <em style="font-style:normal;color:var(--muted2);font-size:10.5px">' + x.v.n + '건</em></span></div>';
    }).join('') : '<div class="empty"><span class="e">🧾</span>' + (BE.settings.lang === 'ko' ? '아직 영수증이 없습니다. [추가]에서 촬영하거나 직접 입력하세요.' : 'No receipts yet. Add one from the Add tab.') + '</div>';

    /* 묶음별 */
    var byB = {};
    S.receipts.forEach(function (r) {
      if (r.draft) return;
      var k = r.bundle || '__none';
      byB[k] = byB[k] || { n: 0, krw: 0 };
      byB[k].n++; byB[k].krw += BE.toKRW(r.amount, r.cur, r.rate);
    });
    var bks = Object.keys(byB).sort(function (a, b) { return byB[b].krw - byB[a].krw; });
    $('bundleSummary').innerHTML = bks.length ? '<table><thead><tr><th>' + (BE.settings.lang === 'ko' ? '묶음' : 'Bundle') + '</th><th class="r">' + (BE.settings.lang === 'ko' ? '건수' : 'Items') + '</th><th class="r">' + (BE.settings.lang === 'ko' ? '금액' : 'Amount') + '</th></tr></thead><tbody>' +
      bks.map(function (k) {
        var nm = k === '__none' ? (BE.settings.lang === 'ko' ? '미지정' : 'No bundle') : k;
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
    $('monthSummary').innerHTML = mks.length ? '<table><thead><tr><th>' + (BE.settings.lang === 'ko' ? '월' : 'Month') + '</th><th class="r">' + (BE.settings.lang === 'ko' ? '건수' : 'Count') + '</th><th class="r">' + (BE.settings.lang === 'ko' ? '금액' : 'Amount') + '</th></tr></thead><tbody>' +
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
        '<span class="mid"><span class="l1"><b class="mname">' + esc(x.r.merchant || '(가맹점 없음)') + '</b></span>' +
        '<span class="l2">' + esc(x.ws[0][BE.settings.lang] || x.ws[0].ko) + (x.ws.length > 1 ? ' 외 ' + (x.ws.length - 1) + '건' : '') + '</span></span>' +
        '<span class="amt">' + BE.curMoney(x.r.amount, x.r.cur) + '<small>' + esc(x.r.date || '') + '</small></span></button>';
    }).join('') : '<div class="chk ok"><span class="i">✅</span><span class="t">' + (BE.settings.lang === 'ko' ? '점검이 필요한 영수증이 없습니다.' : 'Nothing needs attention.') + '</span></div>';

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
    return '<button type="button" class="item" data-edit="' + esc(r.id) + '">' +
      '<span class="thumb">' + (urlOf(r.img) ? '<img src="' + esc(urlOf(r.img)) + '" alt="" loading="lazy">' : c.em) + '</span>' +
      '<span class="mid"><span class="l1">' +
      (no ? '<span class="no">#' + String(no).padStart(2, '0') + '</span>' : '') +
      '<span class="tag ' + c.g + '">' + c.em + ' ' + esc(BE.lab(c)) + '</span>' +
      (ws.length ? '<span class="badge warn">⚠ ' + ws.length + '</span>' : '') +
      (r.bundle ? '<span class="badge">' + esc(r.bundle) + '</span>' : '') +
      '</span>' +
      '<span class="mname" style="display:block">' + esc(r.merchant || '(가맹점 없음)') + '</span>' +
      '<span class="l2">' + esc(r.purpose || (BE.settings.lang === 'ko' ? '사용목적 미입력' : 'No purpose yet')) + '</span></span>' +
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
        var hay = [r.merchant, r.purpose, r.attendees, r.note, r.bundle, BE.lab(BE.cat(r.cat))].join(' ').toLowerCase();
        if (hay.indexOf(S.q.toLowerCase()) < 0) return false;
      }
      return true;
    }).sort(cmpAsc);

    var nums = {};
    var allSorted = S.receipts.filter(function (r) { return !r.draft; }).sort(cmpAsc);
    allSorted.forEach(function (r, i) { nums[r.id] = i + 1; });

    $('groupChips').innerHTML = groups.map(function (g) {
      var n = g.id === 'all'
        ? S.receipts.filter(function (r) { return !r.draft; }).length
        : S.receipts.filter(function (r) { return !r.draft && BE.cat(r.cat).g === g.id; }).length;
      return '<button class="chip" type="button" data-group="' + g.id + '" aria-pressed="' + (S.listGroup === g.id) + '">' +
        esc(BE.lab(g)) + '<span class="n">' + n + '</span></button>';
    }).join('');

    var byDay = {};
    base.forEach(function (r) {
      var k = r.date || '-';
      (byDay[k] = byDay[k] || []).push(r);
    });
    var days = Object.keys(byDay).sort().reverse();

    $('listBody').innerHTML = days.length ? days.map(function (d) {
      var rr = byDay[d];
      var sum = totalKRW(rr);
      return '<div class="daygroup"><div class="dayhead"><span class="dt">' + esc(BE.dayLabel(d)) + '</span>' +
        '<span class="badge">' + rr.length + '</span><span class="sum">' + BE.money(sum) + '</span></div>' +
        rr.sort(cmpAsc).map(function (r) { return itemHTML(r, nums[r.id]); }).join('') + '</div>';
    }).join('') : '<div class="card"><div class="empty"><span class="e">🧾</span>' +
      (BE.settings.lang === 'ko' ? '조건에 맞는 영수증이 없습니다.' : 'No receipts match.') +
      '<div style="margin-top:10px"><button class="btn pri sm" type="button" data-goto="add">➕ ' + t('tabAdd') + '</button></div></div></div>';
  }

  /* ───────── 작성 대기 ───────── */
  function renderAdd() {
    var drafts = S.receipts.filter(function (r) { return r.draft; }).sort(cmpDesc);
    $('draftCount').textContent = String(drafts.length);
    $('draftList').innerHTML = drafts.length ? drafts.map(function (r) {
      var url = urlOf(r.img);
      return '<div class="draft" data-edit="' + esc(r.id) + '" role="button" tabindex="0">' +
        (url ? '<img src="' + esc(url) + '" alt="">' : '<div class="thumb" style="width:46px;height:46px;border-radius:8px;display:grid;place-items:center;background:#0e151e;border:1px solid var(--line)">📝</div>') +
        '<div class="tx"><b>' + esc(r.merchant || (BE.settings.lang === 'ko' ? '내용 입력 필요' : 'Needs details')) + '</b>' +
        '<span>' + esc(r.date || '') + ' · ' + esc(BE.lab(BE.cat(r.cat))) + (r.amount ? ' · ' + BE.curMoney(r.amount, r.cur) : '') + '</span></div>' +
        '<button class="btn sm gho" type="button" data-edit="' + esc(r.id) + '">' + (BE.settings.lang === 'ko' ? '입력' : 'Edit') + '</button></div>';
    }).join('') : '<div class="tiny">' + (BE.settings.lang === 'ko' ? '대기 중인 영수증이 없습니다.' : 'No drafts.') + '</div>';
  }

  /* ───────── 입력 처리(촬영·업로드) ───────── */
  async function ingestFiles(files) {
    var arr = Array.prototype.slice.call(files || []).filter(function (f) { return /^image\//.test(f.type || ''); });
    if (!arr.length) return;
    var made = [];
    for (var i = 0; i < arr.length; i++) {
      toast((BE.settings.lang === 'ko' ? '사진 처리 중… ' : 'Processing… ') + (i + 1) + '/' + arr.length);
      try {
        var blob = await BE.resizeImage(arr[i], 1200, 0.78);
        var id = BE.uid();
        await BE.putImage(id + '-img', blob);
        try { S.urls[id + '-img'] = URL.createObjectURL(blob); } catch (e) { }
        var rec = {
          id: id, draft: true, date: BE.today(), time: BE.nowHM(), cat: 'trip-lunch',
          merchant: '', amount: '', cur: BE.settings.currency, rate: BE.rateOf(BE.settings.currency),
          pay: BE.settings.pay, purpose: '', attendees: '', note: '', bundle: '',
          vat: 'included', img: id + '-img', created: Date.now(), updated: Date.now()
        };
        await BE.dbPut('receipts', rec);
        S.receipts.push(rec);
        made.push(rec);
      } catch (e) {
        toast(BE.settings.lang === 'ko' ? '사진을 읽지 못했습니다: ' + e.message : 'Could not read image: ' + e.message);
      }
    }
    renderAdd(); renderHome();
    if (made.length) {
      openEditor(made[0]);
      if (made.length > 1) toast((BE.settings.lang === 'ko' ? made.length + '장을 추가했습니다. 저장 후 다음 장으로 이어집니다.' : made.length + ' photos added. Save to continue.'));
    }
  }

  function newManual() {
    var rec = {
      id: BE.uid(), draft: true, date: BE.today(), time: BE.nowHM(), cat: 'trip-lunch',
      merchant: '', amount: '', cur: BE.settings.currency, rate: BE.rateOf(BE.settings.currency),
      pay: BE.settings.pay, purpose: '', attendees: '', note: '', bundle: '',
      vat: 'included', img: '', created: Date.now(), updated: Date.now()
    };
    S.receipts.push(rec);
    BE.dbPut('receipts', rec);
    openEditor(rec);
  }

  /* ───────── 편집기 ───────── */
  function openEditor(rec) {
    S.edit = rec;
    S.editIsNew = !!rec.draft;
    S.newBlob = null;
    $('editor').hidden = false;
    document.body.style.overflow = 'hidden';
    $('edTitle').textContent = (S.editIsNew ? (BE.settings.lang === 'ko' ? '영수증 입력' : 'New receipt') : (BE.settings.lang === 'ko' ? '영수증 수정' : 'Edit receipt'));
    $('fDate').value = rec.date || BE.today();
    $('fTime').value = rec.time || BE.nowHM();

    /* 통화·결제·묶음 옵션 */
    $('fCur').innerHTML = BE.CUR_ORDER.map(function (c) {
      return '<option value="' + c + '"' + (rec.cur === c ? ' selected' : '') + '>' + c + '</option>';
    }).join('');
    $('fPay').innerHTML = BE.PAYS.map(function (p) {
      return '<option value="' + p.id + '"' + (rec.pay === p.id ? ' selected' : '') + '>' + p.em + ' ' + esc(BE.lab(p)) + '</option>';
    }).join('');
    var bopts = '<option value="">' + (BE.settings.lang === 'ko' ? '(없음)' : '(none)') + '</option>' +
      BE.settings.bundles.map(function (b) { return '<option value="' + esc(b) + '"' + (rec.bundle === b ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') +
      '<option value="__new">➕ ' + (BE.settings.lang === 'ko' ? '새 묶음…' : 'New bundle…') + '</option>';
    $('fBundle').innerHTML = bopts;
    $('fVat').value = rec.vat || 'included';
    $('fMerchant').value = rec.merchant || '';
    $('fAmount').value = rec.amount === 0 || rec.amount === '' ? '' : rec.amount;
    $('fPurpose').value = rec.purpose || '';
    $('fAttendees').value = rec.attendees || '';
    $('fNote').value = rec.note || '';
    $('delBtn').classList.toggle('hidden', S.editIsNew);
    renderCatPick(rec.cat);
    renderEditorImage();
    updateKRW();
    updateChecks();
    $('aiState').textContent = '';
    setTimeout(function () { if (BE.settings.lang === 'ko') $('fMerchant').focus(); }, 120);
  }

  function closeEditor(saved) {
    /* 아무것도 입력하지 않은 새 초안은 남기지 않는다 (저장 직후는 제외) */
    var r = S.edit;
    if (!saved && r && r.draft && !r.merchant && !BE.n(r.amount) && !r.purpose && !S.newBlob) {
      (async function () {
        try {
          if (r.img) { await BE.delImage(r.img); if (S.urls[r.img]) { URL.revokeObjectURL(S.urls[r.img]); delete S.urls[r.img]; } }
          await BE.dbDel('receipts', r.id);
          S.receipts = S.receipts.filter(function (x) { return x.id !== r.id; });
          renderAdd(); renderHome();
        } catch (e) { }
      })();
    }
    $('editor').hidden = true;
    document.body.style.overflow = '';
    S.edit = null;
    S.newBlob = null;
  }

  function renderCatPick(sel) {
    var html = '';
    BE.GROUPS.forEach(function (g) {
      html += '<div class="grp">' + esc(BE.lab(g)) + '</div>';
      BE.CATS.filter(function (c) { return c.g === g.id; }).forEach(function (c) {
        html += '<button type="button" class="catbtn" data-cat="' + c.id + '" aria-pressed="' + (c.id === sel) + '"><span>' + c.em + ' ' + esc(BE.lab(c)) + '</span></button>';
      });
    });
    $('catPick').innerHTML = html;
  }

  function renderEditorImage() {
    var url = S.newBlob ? URL.createObjectURL(S.newBlob) : urlOf(S.edit && S.edit.img);
    if (S.newBlob) {
      if (S._newUrl) URL.revokeObjectURL(S._newUrl);
      S._newUrl = url;
    }
    $('edImg').innerHTML = url
      ? '<img src="' + esc(url) + '" alt="영수증 사진">'
      : '<div class="ph">' + (BE.settings.lang === 'ko' ? '사진 없음 — 촬영하거나 업로드하세요' : 'No photo — capture or upload') + '</div>';
  }

  function readEditor() {
    var rec = S.edit;
    if (!rec) return null;
    var cur = $('fCur').value || 'KRW';
    var amount = BE.n($('fAmount').value);
    return {
      id: rec.id,
      draft: rec.draft,
      date: $('fDate').value || '',
      time: $('fTime').value || '',
      cat: (document.querySelector('#catPick [aria-pressed="true"]') || {}).getAttribute ? document.querySelector('#catPick [aria-pressed="true"]').getAttribute('data-cat') : rec.cat,
      merchant: $('fMerchant').value.trim(),
      amount: amount,
      cur: cur,
      rate: cur === 'KRW' ? 1 : BE.rateOf(cur),
      pay: $('fPay').value,
      purpose: $('fPurpose').value.trim(),
      attendees: $('fAttendees').value.trim(),
      note: $('fNote').value.trim(),
      bundle: $('fBundle').value === '__new' ? '' : $('fBundle').value,
      vat: $('fVat').value,
      img: rec.img || '',
      created: rec.created || Date.now(),
      updated: Date.now()
    };
  }

  function updateKRW() {
    var cur = $('fCur').value;
    var amount = BE.n($('fAmount').value);
    var rate = cur === 'KRW' ? 1 : BE.rateOf(cur);
    var krw = BE.toKRW(amount, cur, rate);
    var v = BE.vatOf(amount, cur, $('fVat').value);
    var vk = BE.toKRW(v.vat, cur, rate);
    var sk = BE.toKRW(v.supply, cur, rate);
    $('krwHint').textContent = (cur !== 'KRW'
      ? BE.curMoney(amount, cur) + ' × ' + BE.fmtNum(rate, 2) + ' = ' + BE.money(krw)
      : BE.money(krw)) + ' · ' + (BE.settings.lang === 'ko' ? '공급가액 ' : 'net ') + BE.money(sk) + ' · ' + (BE.settings.lang === 'ko' ? '부가세 ' : 'VAT ') + BE.money(vk);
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
    }, 220);
  }

  async function saveEditor() {
    var r = readEditor();
    if (!r) return;
    if (!r.date) { toast(BE.settings.lang === 'ko' ? '일자를 입력하세요.' : 'Date is required.'); return; }
    if (!r.amount) { toast(BE.settings.lang === 'ko' ? '금액을 입력하세요.' : 'Amount is required.'); return; }
    if (r.bundle === '__new' || $('fBundle').value === '__new') { r.bundle = promptBundle(); }
    if (S.newBlob) {
      var imgId = r.id + '-img';
      await BE.putImage(imgId, S.newBlob);
      try { S.urls[imgId] = URL.createObjectURL(S.newBlob); } catch (e) { }
      r.img = imgId;
    }
    r.draft = false;
    if (!r.purpose) r.draft = false;
    await BE.dbPut('receipts', r);
    var i = S.receipts.findIndex(function (x) { return x.id === r.id; });
    if (i >= 0) S.receipts[i] = r; else S.receipts.push(r);
    S.receipts.sort(cmpDesc);
    S.edit = null;
    closeEditor(true);
    renderAll();
    var ws = BE.chkNo(r, S.receipts.filter(function (x) { return !x.draft && x.id !== r.id; })).filter(function (c) { return c.lv !== 'ok'; });
    toast((BE.settings.lang === 'ko' ? '저장했습니다' : 'Saved') + (ws.length ? ' · ' + (BE.settings.lang === 'ko' ? '점검 ' + ws.length + '건' : ws.length + ' checks') : ''));
  }

  function promptBundle() {
    var v = window.prompt(BE.settings.lang === 'ko' ? '새 묶음 이름 (예: 2026-12 주하이 출장)' : 'New bundle name');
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
    var ok = window.confirm(BE.settings.lang === 'ko' ? '이 영수증을 삭제할까요? 사진도 함께 삭제됩니다.' : 'Delete this receipt and its photo?');
    if (!ok) return;
    var id = S.edit.id, img = S.edit.img;
    if (img) { await BE.delImage(img); if (S.urls[img]) { URL.revokeObjectURL(S.urls[img]); delete S.urls[img]; } }
    await BE.dbDel('receipts', id);
    S.receipts = S.receipts.filter(function (x) { return x.id !== id; });
    closeEditor();
    renderAll();
    toast(BE.settings.lang === 'ko' ? '삭제했습니다.' : 'Deleted.');
  }

  /* ───────── 보고서 ───────── */
  function initReportRange() {
    var withData = S.receipts.filter(function (r) { return !r.draft && r.date; }).sort(cmpAsc);
    var today = BE.today();
    var first = today.slice(0, 8) + '01';
    $('repFrom').value = withData.length ? withData[0].date : (first < today ? first : today);
    $('repTo').value = withData.length ? withData[withData.length - 1].date : today;
    if (withData.length && withData[withData.length - 1].date < today) $('repTo').value = today;
    $('repImgs').checked = !!BE.settings.includeImages;
    renderBundleSelects();
  }

  function renderBundleSelects() {
    var html = '<option value="">' + (BE.settings.lang === 'ko' ? '전체' : 'All') + '</option>' +
      '<option value="__none">' + (BE.settings.lang === 'ko' ? '묶음 없음' : 'No bundle') + '</option>' +
      BE.settings.bundles.map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '</option>'; }).join('');
    var curR = $('repBundle').value, curL = $('filterBundle').value;
    $('repBundle').innerHTML = html;
    $('filterBundle').innerHTML = html;
    if (curR) $('repBundle').value = curR;
    if (curL) $('filterBundle').value = curL;
  }

  function reportSet() {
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
    var agg = {};
    var tot = { n: 0, krw: 0, supply: 0, vat: 0 };
    list.forEach(function (r) {
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      var v = BE.vatOf(r.amount, r.cur, r.vat);
      var sup = BE.toKRW(v.supply, r.cur, r.rate), vt = krw - sup;
      if (!agg[r.cat]) agg[r.cat] = { n: 0, krw: 0, supply: 0, vat: 0 };
      agg[r.cat].n++; agg[r.cat].krw += krw; agg[r.cat].supply += sup; agg[r.cat].vat += vt;
      tot.n++; tot.krw += krw; tot.supply += sup; tot.vat += vt;
    });
    return { agg: agg, tot: tot };
  }

  function renderReport() {
    var list = reportSet();
    var st = reportStats(list);
    var lang = BE.settings.lang;
    var withImg = $('repImgs').checked;
    $('prevNote').textContent = list.length + (lang === 'ko' ? '건 · ' : ' items · ') + BE.money(st.tot.krw);
    $('prevPage').classList.toggle('hideimg', !withImg);

    if (!list.length) {
      $('printArea').innerHTML = '<div style="text-align:center;padding:40px 10px;color:#667">' +
        (lang === 'ko' ? '선택한 기간에 영수증이 없습니다.' : 'No receipts in this range.') + '</div>';
      $('prevPage').classList.remove('hideimg');
      return;
    }

    var s = BE.settings;
    var period = (list[0].date || '') + ' ~ ' + (list[list.length - 1].date || '');
    var h = '';
    h += '<h1>' + (lang === 'ko' ? '비용처리 요약서' : 'Expense Report Summary') + '<small>' + (lang === 'ko' ? 'Expense Report' : '비용처리 요약서') + '</small></h1>';
    h += '<div class="meta">' +
      '<div><b>' + (lang === 'ko' ? '작성자' : 'Prepared by') + '</b> ' + esc(s.author || '') + '</div>' +
      '<div><b>' + (lang === 'ko' ? '회사' : 'Company') + '</b> ' + esc(s.company || '') + (s.dept ? ' · ' + esc(s.dept) : '') + '</div>' +
      '<div><b>' + (lang === 'ko' ? '기간' : 'Period') + '</b> ' + esc(period) + '</div>' +
      '<div><b>' + (lang === 'ko' ? '작성일' : 'Date') + '</b> ' + esc(BE.today()) + '</div>' +
      '<div><b>' + (lang === 'ko' ? '건수' : 'Items') + '</b> ' + st.tot.n + (lang === 'ko' ? '건' : '') + '</div>' +
      '<div><b>' + (lang === 'ko' ? '합계' : 'Total') + '</b> ' + BE.money(st.tot.krw) + '</div>' +
      (function () {
        var b = $('repBundle').value;
        if (!b) return '';
        return '<div><b>' + (lang === 'ko' ? '묶음' : 'Bundle') + '</b> ' + esc(b === '__none' ? (lang === 'ko' ? '묶음 없음' : 'No bundle') : b) + '</div>';
      })() +
      '</div>';

    /* 1) 항목별 집계 */
    h += '<h2>' + (lang === 'ko' ? '1. 항목별 집계' : '1. Totals by category') + '</h2>';
    h += '<table><colgroup><col style="width:34%"><col style="width:12%"><col style="width:18%"><col style="width:18%"><col style="width:18%"></colgroup><thead><tr><th>' + (lang === 'ko' ? '항목' : 'Category') + '</th><th class="r">' + (lang === 'ko' ? '건수' : 'Items') + '</th><th class="r">' + (lang === 'ko' ? '공급가액' : 'Net') + '</th><th class="r">' + (lang === 'ko' ? '부가세' : 'VAT') + '</th><th class="r">' + (lang === 'ko' ? '합계' : 'Total') + '</th></tr></thead><tbody>';
    BE.GROUPS.forEach(function (g) {
      var rows = BE.CATS.filter(function (c) { return c.g === g.id && st.agg[c.id]; });
      if (!rows.length) return;
      h += '<tr><td colspan="5" style="background:#f7f9fb;font-weight:800">' + esc(BE.lab(g)) + '</td></tr>';
      rows.forEach(function (c) {
        var a = st.agg[c.id];
        h += '<tr><td>' + esc(BE.lab(c)) + '</td><td class="r">' + a.n + '</td><td class="r">' + BE.fmtNum(a.supply, 0) + '</td><td class="r">' + BE.fmtNum(a.vat, 0) + '</td><td class="r">' + BE.fmtNum(a.krw, 0) + '</td></tr>';
      });
    });
    h += '<tr class="tot"><td>' + (lang === 'ko' ? '합계' : 'Total') + '</td><td class="r">' + st.tot.n + '</td><td class="r">' + BE.fmtNum(st.tot.supply, 0) + '</td><td class="r">' + BE.fmtNum(st.tot.vat, 0) + '</td><td class="r">' + BE.fmtNum(st.tot.krw, 0) + '</td></tr>';
    h += '</tbody></table>';

    /* 2) 일자별 상세 */
    h += '<h2>' + (lang === 'ko' ? '2. 일자별 상세 내역' : '2. Details by date') + '</h2>';
    h += '<table><colgroup><col style="width:5%"><col style="width:12%"><col style="width:14%"><col style="width:17%"><col style="width:29%"><col style="width:8%"><col style="width:15%"></colgroup><thead><tr><th>#</th><th>' + (lang === 'ko' ? '일자' : 'Date') + '</th><th>' + (lang === 'ko' ? '항목' : 'Category') + '</th><th>' + (lang === 'ko' ? '가맹점' : 'Merchant') + '</th><th>' + (lang === 'ko' ? '사용목적' : 'Purpose') + '</th><th>' + (lang === 'ko' ? '결제' : 'Paid') + '</th><th class="r">' + (lang === 'ko' ? '금액' : 'Amount') + '</th></tr></thead><tbody>';
    var byDay = {};
    list.forEach(function (r, i) { r._no = i + 1; (byDay[r.date] = byDay[r.date] || []).push(r); });
    Object.keys(byDay).sort().forEach(function (d) {
      var rr = byDay[d];
      var sub = totalKRW(rr);
      rr.forEach(function (r) {
        var cur = BE.curMoney(r.amount, r.cur);
        var krw = BE.toKRW(r.amount, r.cur, r.rate);
        var amtCell = r.cur === 'KRW' ? BE.fmtNum(krw, 0) : cur + ' (' + BE.fmtNum(krw, 0) + ')';
        h += '<tr><td class="r" style="width:26px">' + String(r._no).padStart(2, '0') + '</td>' +
          '<td>' + esc((r.date || '').slice(5)) + (r.time ? '<br>' + esc(r.time) : '') + '</td>' +
          '<td>' + esc(BE.lab(BE.cat(r.cat))) + '</td>' +
          '<td>' + esc(r.merchant || '') + '</td>' +
          '<td>' + esc(r.purpose || '') + (r.attendees ? '<br><span style="color:#555">↳ ' + esc(r.attendees) + '</span>' : '') + '</td>' +
          '<td>' + esc(BE.payShort(r.pay)) + '</td>' +
          '<td class="r">' + amtCell + '</td></tr>';
      });
      if (rr.length > 1) h += '<tr><td></td><td colspan="5" style="text-align:right;color:#555;font-size:10px">' + esc(BE.dayLabel(d)) + ' ' + (lang === 'ko' ? '소계' : 'subtotal') + '</td><td class="r" style="font-weight:800">' + BE.fmtNum(sub, 0) + '</td></tr>';
    });
    h += '</tbody></table>';

    h += '<div class="sign"><span>' + (lang === 'ko' ? '작성자' : 'Prepared by') + ' ' + esc(s.author || '') + '</span><span>' + (lang === 'ko' ? '확인' : 'Checked') + '</span><span>' + (lang === 'ko' ? '승인' : 'Approved') + '</span></div>';
    h += '<div class="foot">' + (lang === 'ko' ? 'BizExpense Pro로 작성 · ' : 'Generated with BizExpense Pro · ') + esc(BE.today()) + ' · ' + st.tot.n + (lang === 'ko' ? '건 · ' : ' items · ') + BE.money(st.tot.krw) + '</div>';

    /* 3) 영수증 사진 시트 */
    if (withImg) {
      h += '<div class="rsec"><h2>' + (lang === 'ko' ? '첨부 — 영수증 사진' : 'Attachment — receipt photos') + ' (' + list.length + ')</h2><div class="rcards">';
      list.forEach(function (r) {
        var u = urlOf(r.img);
        h += '<div class="rc"><div class="lb"><b>#' + String(r._no).padStart(2, '0') + '</b> · ' + esc(r.date || '') +
          ' · ' + esc(BE.lab(BE.cat(r.cat))) + ' · ' + esc(r.merchant || '') + ' · <b>' + BE.curMoney(r.amount, r.cur) + '</b>' +
          '<br>' + esc((r.purpose || '').slice(0, 70)) + '</div>' +
          '<div class="im">' + (u ? '<img src="' + esc(u) + '" alt="">' : '<span class="no">' + (lang === 'ko' ? '사진 없음' : 'No photo') + '</span>') + '</div></div>';
      });
      h += '</div></div>';
    }
    $('printArea').innerHTML = h;
    requestAnimationFrame(fitPreview);
  }

  function fitPreview() {
    var pg = $('prevPage');
    if (!pg) return;
    var wrap = pg.parentElement;
    pg.style.transform = '';
    pg.style.width = '760px';
    wrap.style.height = '';
    var avail = wrap.clientWidth - 24;
    if (avail >= 740) { pg.style.width = ''; return; }
    var sc = Math.max(0.38, avail / 760);
    pg.style.transform = 'scale(' + sc.toFixed(4) + ')';
    wrap.style.height = Math.ceil(pg.offsetHeight * sc) + 'px';
  }

  /* ───────── CSV · HTML · 메일 ───────── */
  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function buildCSV(list) {
    var lang = BE.settings.lang;
    var head = ['No', 'Date', 'Time', 'Category', 'Merchant', 'Currency', 'Amount', 'KRW', 'Supply(KRW)', 'VAT(KRW)', 'Payment', 'Purpose', 'Attendees', 'Bundle', 'Note'];
    var rows = [head.join(',')];
    list.forEach(function (r, i) {
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      var v = BE.vatOf(r.amount, r.cur, r.vat);
      var sup = BE.toKRW(v.supply, r.cur, r.rate);
      rows.push([
        i + 1, r.date || '', r.time || '', BE.lab(BE.cat(r.cat)), r.merchant || '', r.cur, r.amount,
        krw, sup, krw - sup, BE.lab(BE.pay(r.pay)), r.purpose || '', r.attendees || '', r.bundle || '', r.note || ''
      ].map(csvCell).join(','));
    });
    var tot = totalKRW(list);
    rows.push(['', '', '', '', '', '', '', tot, '', '', '', '', '', '', ''].map(csvCell).join(','));
    return '\uFEFF' + rows.join('\r\n');
  }

  async function buildStandaloneHTML(list, opts) {
    opts = opts || {};
    var withImg = opts.withImg !== false;
    var st = reportStats(list);
    var s = BE.settings;
    var lang = 'ko';
    var period = list.length ? list[0].date + ' ~ ' + list[list.length - 1].date : '';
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
    var css = 'body{font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:#111;margin:0;background:#eef2f6;padding:18px}' +
      '.pg{background:#fff;max-width:780px;margin:0 auto 16px;padding:26px 24px;border-radius:6px;box-shadow:0 2px 12px rgba(0,0,0,.12)}' +
      'h1{font-size:22px;margin:0 0 2px}h1 small{font-size:12px;font-weight:600;color:#666;margin-left:6px}' +
      'h2{font-size:14px;margin:18px 0 6px;padding-bottom:3px;border-bottom:1.5px solid #111}' +
      '.meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;font-size:12px;margin:10px 0 4px;color:#333}' +
      'table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:4px}' +
      'th,td{border:1px solid #c9d1da;padding:5px 6px;text-align:left;vertical-align:top}' +
      'th{background:#eef2f6;font-size:11px}td.r,th.r{text-align:right;font-variant-numeric:tabular-nums}' +
      'tr.tot td{background:#f4f7fa;font-weight:800}' +
      '.rcards{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}' +
      '.rc{border:1px solid #c9d1da;border-radius:4px;overflow:hidden;break-inside:avoid}' +
      '.lb{font-size:10px;line-height:1.4;padding:5px 6px;background:#f4f7fa;border-bottom:1px solid #c9d1da}' +
      '.im{height:150px;display:grid;place-items:center;background:#fafbfc}.im img{max-width:100%;max-height:150px;object-fit:contain}' +
      '.sign{display:flex;justify-content:flex-end;gap:30px;font-size:12px;margin-top:24px}.sign span{border-top:1px solid #111;padding-top:4px;min-width:130px;text-align:center}' +
      '.foot{font-size:10px;color:#777;margin-top:16px;border-top:1px solid #dde3ea;padding-top:6px}' +
      '@media print{body{background:#fff;padding:0}.pg{box-shadow:none;margin:0;max-width:none;padding:0}.rc{break-inside:avoid}.rsec{break-before:page}}';
    var h = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      esc('비용처리 요약서 ' + period) + '</title><style>' + css + '</style></head><body><div class="pg">';
    h += '<h1>비용처리 요약서<small>Expense Report</small></h1><div class="meta">' +
      '<div><b>작성자</b> ' + esc(s.author) + '</div><div><b>회사</b> ' + esc(s.company) + (s.dept ? ' · ' + esc(s.dept) : '') + '</div>' +
      '<div><b>기간</b> ' + esc(period) + '</div><div><b>작성일</b> ' + esc(BE.today()) + '</div>' +
      '<div><b>건수</b> ' + st.tot.n + '건</div><div><b>합계</b> ' + BE.money(st.tot.krw) + '</div></div>';
    h += '<h2>1. 항목별 집계</h2><table><thead><tr><th>항목</th><th class="r">건수</th><th class="r">공급가액</th><th class="r">부가세</th><th class="r">합계</th></tr></thead><tbody>';
    BE.GROUPS.forEach(function (g) {
      var cs = BE.CATS.filter(function (c) { return c.g === g.id && st.agg[c.id]; });
      if (!cs.length) return;
      h += '<tr><td colspan="5" style="background:#f7f9fb;font-weight:700">' + esc(BE.lab(g)) + '</td></tr>';
      cs.forEach(function (c) {
        var a = st.agg[c.id];
        h += '<tr><td>' + esc(BE.lab(c)) + '</td><td class="r">' + a.n + '</td><td class="r">' + BE.fmtNum(a.supply, 0) + '</td><td class="r">' + BE.fmtNum(a.vat, 0) + '</td><td class="r">' + BE.fmtNum(a.krw, 0) + '</td></tr>';
      });
    });
    h += '<tr class="tot"><td>합계</td><td class="r">' + st.tot.n + '</td><td class="r">' + BE.fmtNum(st.tot.supply, 0) + '</td><td class="r">' + BE.fmtNum(st.tot.vat, 0) + '</td><td class="r">' + BE.fmtNum(st.tot.krw, 0) + '</td></tr></tbody></table>';
    h += '<h2>2. 일자별 상세 내역</h2><table><thead><tr><th>#</th><th>일자</th><th>항목</th><th>가맹점</th><th>사용목적</th><th>결제</th><th class="r">금액</th></tr></thead><tbody>';
    list.forEach(function (r, i) {
      var krw = BE.toKRW(r.amount, r.cur, r.rate);
      h += '<tr><td>' + String(i + 1).padStart(2, '0') + '</td><td>' + esc(r.date) + (r.time ? ' ' + esc(r.time) : '') + '</td><td>' + esc(BE.lab(BE.cat(r.cat))) + '</td><td>' + esc(r.merchant || '') + '</td><td>' + esc(r.purpose || '') + (r.attendees ? '<br><span style="color:#555">↳ ' + esc(r.attendees) + '</span>' : '') + '</td><td>' + esc(BE.lab(BE.pay(r.pay))) + '</td><td class="r">' + (r.cur === 'KRW' ? BE.fmtNum(krw, 0) : BE.curMoney(r.amount, r.cur) + ' (' + BE.fmtNum(krw, 0) + ')') + '</td></tr>';
    });
    h += '</tbody></table><div class="sign"><span>작성자 ' + esc(s.author) + '</span><span>확인</span><span>승인</span></div>';
    h += '<div class="foot">BizExpense Pro · ' + esc(BE.today()) + ' · ' + st.tot.n + '건 · ' + BE.money(st.tot.krw) + '</div></div>';

    if (withImg) {
      h += '<div class="pg rsec"><h2>첨부 — 영수증 사진 (' + list.length + ')</h2><div class="rcards">';
      list.forEach(function (r, i) {
        h += '<div class="rc"><div class="lb"><b>#' + String(i + 1).padStart(2, '0') + '</b> · ' + esc(r.date) + ' · ' + esc(BE.lab(BE.cat(r.cat))) + ' · ' + esc(r.merchant || '') + ' · <b>' + BE.curMoney(r.amount, r.cur) + '</b><br>' + esc((r.purpose || '').slice(0, 70)) + '</div>' +
          '<div class="im">' + (imgs[r.id] ? '<img src="' + imgs[r.id] + '" alt="">' : '<span style="font-size:10px;color:#999">사진 없음</span>') + '</div></div>';
      });
      h += '</div></div>';
    }
    h += '</body></html>';
    return h;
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
    S.dirty = true;
    renderReport();
    if (!$('repImgs').checked) $('prevPage').classList.add('hideimg');
    try {
      var imgs = Array.prototype.slice.call(document.querySelectorAll('#printArea img'));
      await Promise.all(imgs.map(function (im) {
        if (im.complete) return Promise.resolve();
        return new Promise(function (res) { im.onload = im.onerror = res; });
      }));
    } catch (e) { }
    window.print();
  }

  async function doShare() {
    var list = reportSet();
    if (!list.length) { toast(BE.settings.lang === 'ko' ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
    var html = await buildStandaloneHTML(list, { withImg: $('repImgs').checked });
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
          title: BE.settings.lang === 'ko' ? '비용처리 요약서' : 'Expense report',
          text: summaryText(list),
          files: files
        });
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    /* 폴백: 파일 내려받기 + 메일앱 열기 */
    download(base + '.html', html, 'text/html;charset=utf-8');
    setTimeout(function () { download(base + '.csv', csv, 'text/csv;charset=utf-8'); }, 300);
    setTimeout(function () { window.location.href = mailto; }, 700);
    toast(BE.settings.lang === 'ko' ? '파일 2개를 내려받았습니다. 메일앱에 첨부하세요.' : 'Downloaded 2 files. Attach them to your mail.');
  }

  function summaryText(list) {
    var st = reportStats(list);
    var lines = [];
    lines.push((BE.settings.lang === 'ko' ? '비용처리 요약' : 'Expense summary') + ' · ' + st.tot.n + (BE.settings.lang === 'ko' ? '건' : ' items'));
    lines.push((BE.settings.lang === 'ko' ? '기간' : 'Period') + ': ' + list[0].date + ' ~ ' + list[list.length - 1].date);
    lines.push((BE.settings.lang === 'ko' ? '합계' : 'Total') + ': ' + BE.money(st.tot.krw) + ((BE.settings.lang === 'ko' ? ' (공급가액 ' : ' (net ') + BE.money(st.tot.supply) + ', VAT ' + BE.money(st.tot.vat) + ')'));
    BE.CATS.forEach(function (c) {
      if (st.agg[c.id]) lines.push('- ' + BE.lab(c) + ': ' + BE.money(st.agg[c.id].krw) + ' (' + st.agg[c.id].n + ')');
    });
    lines.push('');
    lines.push(BE.settings.lang === 'ko' ? '※ 영수증 사진과 상세 내역은 첨부한 HTML 리포트를 참고하세요.' : 'See the attached HTML report for photos and details.');
    return lines.join('\n');
  }

  function mailLink(list) {
    var subject = (BE.settings.lang === 'ko' ? '[비용처리] ' : '[Expense] ') + (BE.settings.author || '') + ' · ' + (list.length ? list[0].date + '~' + list[list.length - 1].date : '');
    var body = summaryText(list);
    var to = '';
    try {
      var last = localStorage.getItem('be_mail_to');
      if (last) to = last;
    } catch (e) { }
    return 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.slice(0, 1800));
  }

  async function doCSV() {
    var list = reportSet();
    if (!list.length) { toast(BE.settings.lang === 'ko' ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
    download(fileBase() + '.csv', buildCSV(list), 'text/csv;charset=utf-8');
    toast(BE.settings.lang === 'ko' ? 'CSV를 저장했습니다. (엑셀에서 바로 열림)' : 'CSV saved — opens directly in Excel.');
  }

  async function doHTML() {
    var list = reportSet();
    if (!list.length) { toast(BE.settings.lang === 'ko' ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
    toast(BE.settings.lang === 'ko' ? 'HTML 리포트 만드는 중…' : 'Building report…');
    var html = await buildStandaloneHTML(list, { withImg: $('repImgs').checked });
    download(fileBase() + '.html', html, 'text/html;charset=utf-8');
    toast(BE.settings.lang === 'ko' ? 'HTML 리포트를 저장했습니다. (사진 포함, 메일 첨부용)' : 'HTML report saved with photos.');
  }

  /* ───────── AI 영수증 인식 ───────── */
  function providerKey() {
    var a = BE.settings.api || {};
    if (a.provider === 'openai') return a.openai || '';
    if (a.provider === 'groq') return a.groq || '';
    return a.gemini || '';
  }

  async function aiRead(blob) {
    var key = providerKey();
    if (!key) throw new Error(BE.settings.lang === 'ko' ? '설정에서 API 키를 먼저 넣어 주세요.' : 'Add an API key in Settings first.');
    var dataUrl = await BE.blobToDataURL(blob);
    var b64 = dataUrl.split(',')[1];
    var prompt = 'Read this receipt photo. Reply with JSON only: {"date":"YYYY-MM-DD","merchant":"store name","total":12345.67,"currency":"KRW|USD|CNY|EUR|JPY","category":"one of trip-breakfast,trip-lunch,trip-dinner,trip-drink,trip-stay,trip-transport,ent-lunch,ent-dinner,ent-drink,company-lunch,bf,fuel,daeri,carwash,parking,golf,etc"}. Use KRW if the currency is unclear or the receipt is Korean. If a field is unreadable use "" or 0.';
    var p = BE.settings.api.provider;
    var txt = '';
    if (p === 'gemini') {
      var r1 = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: b64 } }] }],
          generationConfig: { temperature: 0, responseMimeType: 'application/json' }
        })
      });
      if (!r1.ok) throw new Error('Gemini ' + r1.status);
      var j1 = await r1.json();
      txt = (((j1.candidates || [])[0] || {}).content || {}).parts ? j1.candidates[0].content.parts.map(function (x) { return x.text || ''; }).join('') : '';
    } else {
      var url = p === 'openai' ? 'https://api.openai.com/v1/chat/completions' : 'https://api.groq.com/openai/v1/chat/completions';
      var model = p === 'openai' ? 'gpt-4o-mini' : 'meta-llama/llama-4-scout-17b-16e-instruct';
      var r2 = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
        body: JSON.stringify({
          model: model, temperature: 0, max_tokens: 400,
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: dataUrl } }] }]
        })
      });
      if (!r2.ok) throw new Error((p === 'openai' ? 'OpenAI ' : 'Groq ') + r2.status);
      var j2 = await r2.json();
      txt = ((((j2.choices || [])[0] || {}).message || {}).content) || '';
    }
    var m = String(txt).match(/\{[\s\S]*\}/);
    if (!m) throw new Error(BE.settings.lang === 'ko' ? '인식 결과를 읽지 못했습니다.' : 'Could not parse the result.');
    return JSON.parse(m[0]);
  }

  async function runAI() {
    if (!S.edit) return;
    var blob = S.newBlob;
    if (!blob && S.edit.img) blob = await BE.getImage(S.edit.img);
    if (!blob) { toast(BE.settings.lang === 'ko' ? '먼저 사진을 촬영하거나 업로드하세요.' : 'Add a photo first.'); return; }
    $('aiState').textContent = BE.settings.lang === 'ko' ? '인식 중…' : 'Reading…';
    $('aiBtn').disabled = true;
    try {
      var o = await aiRead(blob);
      if (o.date) $('fDate').value = o.date;
      if (o.merchant) $('fMerchant').value = o.merchant;
      if (o.total) $('fAmount').value = o.total;
      if (o.currency && BE.CURS[o.currency]) { $('fCur').value = o.currency; }
      if (o.category) {
        var cid = String(o.category).toLowerCase();
        if (!document.querySelector('#catPick [data-cat="' + cid + '"]')) cid = 'etc';
        renderCatPick(cid);
      }
      updateKRW(); updateChecks();
      $('aiState').textContent = BE.settings.lang === 'ko' ? '인식 완료 — 내용을 확인하세요' : 'Read — please check';
    } catch (e) {
      $('aiState').textContent = '';
      toast((BE.settings.lang === 'ko' ? 'AI 인식 실패: ' : 'AI read failed: ') + (e.message || e));
    }
    $('aiBtn').disabled = false;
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
    $('aiProvider').value = s.api.provider || 'gemini';
    $('keyGemini').value = s.api.gemini || '';
    $('keyOpenai').value = s.api.openai || '';
    $('keyGroq').value = s.api.groq || '';
    renderRates();
  }

  function renderRates() {
    var s = BE.settings;
    $('ratesBox').innerHTML = BE.CUR_ORDER.filter(function (c) { return c !== 'KRW'; }).map(function (c) {
      return '<label class="field" style="margin-bottom:0"><span>' + c + ' → KRW</span>' +
        '<input type="number" inputmode="decimal" step="0.01" data-rate="' + c + '" value="' + (BE.n(s.rates[c]) || '') + '"></label>';
    }).join('') + '<label class="field" style="margin-bottom:0"><span>KRW</span><input value="1" disabled></label>';
    $('ratesAt').textContent = s.ratesAt ? ((BE.settings.lang === 'ko' ? '기준 ' : 'as of ') + s.ratesAt) : '';
    $('ratesNote').textContent = s.ratesAt ? '' : (BE.settings.lang === 'ko' ? '기본값입니다. 새로고침하면 실시간 환율로 바뀝니다.' : 'Defaults — refresh for live rates.');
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
    if (!out) { toast(BE.settings.lang === 'ko' ? '환율을 가져오지 못했습니다. 직접 입력하세요.' : 'Could not fetch rates — enter manually.'); return; }
    Object.keys(out).forEach(function (k) { BE.settings.rates[k] = BE.round(out[k], k === 'JPY' ? 3 : 2); });
    BE.settings.rates.KRW = 1;
    BE.settings.ratesAt = BE.today();
    BE.saveSettings();
    renderRates();
    toast(BE.settings.lang === 'ko' ? '환율을 갱신했습니다.' : 'Rates updated.');
  }

  function renderSettings() {
    var s = BE.settings;
    $('ratesAt').textContent = s.ratesAt ? ((BE.settings.lang === 'ko' ? '기준 ' : 'as of ') + s.ratesAt) : '';
    /* 한도 표 */
    var rows = '<thead><tr><th>' + (BE.settings.lang === 'ko' ? '항목' : 'Category') + '</th><th class="r">' + (BE.settings.lang === 'ko' ? '1건 한도(원)' : 'Limit (KRW)') + '</th></tr></thead><tbody>';
    rows += BE.CATS.map(function (c) {
      return '<tr><td>' + c.em + ' ' + esc(BE.lab(c)) + '</td><td class="r"><input type="number" inputmode="numeric" step="1000" data-limit="' + c.id + '" value="' + (BE.n(s.limits[c.id]) || 0) + '" style="width:110px;text-align:right;border:1px solid var(--line);border-radius:8px;background:#0f1720;padding:6px 8px"></td></tr>';
    }).join('') + '</tbody>';
    $('limitTable').innerHTML = rows;

    $('bundleList').innerHTML = s.bundles.length ? s.bundles.map(function (b) {
      var n = S.receipts.filter(function (r) { return !r.draft && r.bundle === b; }).length;
      return '<div class="row" style="padding:5px 0;border-bottom:1px solid rgba(34,48,63,.6)"><span style="flex:1;font-size:12.5px">' + esc(b) + ' <span class="tiny">' + n + '</span></span><button class="btn sm red" type="button" data-delbundle="' + esc(b) + '">✕</button></div>';
    }).join('') : '<div class="tiny">' + (BE.settings.lang === 'ko' ? '묶음이 없습니다.' : 'No bundles.') + '</div>';
  }

  /* ───────── 백업/복원 ───────── */
  async function backup() {
    toast(BE.settings.lang === 'ko' ? '백업 만드는 중…' : 'Preparing backup…');
    var images = [];
    for (var i = 0; i < S.receipts.length; i++) {
      var r = S.receipts[i];
      if (!r.img) continue;
      try {
        var b = await BE.getImage(r.img);
        if (b) images.push({ id: r.img, data: await BE.blobToDataURL(b) });
      } catch (e) { }
    }
    var data = { app: 'BizExpense Pro', v: 1, exportedAt: new Date().toISOString(), settings: BE.settings, receipts: S.receipts, images: images };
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
      var ok = window.confirm(BE.settings.lang === 'ko' ? '백업의 영수증 ' + o.receipts.length + '건으로 복원할까요? 지금 자료에 추가됩니다.' : 'Restore ' + o.receipts.length + ' receipts? They are added to current data.');
      if (!ok) return;
      if (o.settings) { BE.settings = Object.assign(BE.defaultSettings(), o.settings); BE.saveSettings(); initSettingsForm(); }
      for (var i = 0; i < (o.images || []).length; i++) {
        try { await BE.putImage(o.images[i].id, dataURLtoBlob(o.images[i].data)); } catch (e) { }
      }
      var ids = {};
      S.receipts.forEach(function (r) { ids[r.id] = 1; });
      for (var j = 0; j < o.receipts.length; j++) {
        var r = o.receipts[j];
        if (!r.id || ids[r.id]) r.id = BE.uid() + j;
        await BE.dbPut('receipts', r);
      }
      S.receipts = await BE.dbAll('receipts');
      S.receipts.sort(cmpDesc);
      await preloadImages();
      renderAll(); applyI18n();
      toast(BE.settings.lang === 'ko' ? '복원했습니다.' : 'Restored.');
    } catch (e) {
      toast((BE.settings.lang === 'ko' ? '복원 실패: ' : 'Restore failed: ') + (e.message || e));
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
        renderCatPick(cpick.getAttribute('data-cat'));
        updateChecks();
        return;
      }
      var db = ev.target.closest('[data-delbundle]');
      if (db) {
        var b = db.getAttribute('data-delbundle');
        if (!window.confirm(BE.settings.lang === 'ko' ? '"' + b + '" 묶음을 목록에서 지울까요? (영수증의 묶음 표기는 유지)' : 'Remove bundle "' + b + '" from the list?')) return;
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
    $('saveBtn').addEventListener('click', saveEditor);
    $('delBtn').addEventListener('click', deleteEditor);
    ['fDate', 'fTime', 'fMerchant', 'fAmount', 'fPurpose', 'fAttendees', 'fNote'].forEach(function (id) {
      $(id).addEventListener('input', function () { updateKRW(); updateChecks(); });
      $(id).addEventListener('change', function () { updateChecks(); });
    });
    $('fCur').addEventListener('change', function () { updateKRW(); updateChecks(); });
    $('fVat').addEventListener('change', function () { updateKRW(); updateChecks(); });
    $('fPay').addEventListener('change', updateChecks);

    $('search').addEventListener('input', function (e) { S.q = e.target.value; renderList(); });
    $('filterBundle').addEventListener('change', function (e) { S.listBundle = e.target.value; renderList(); });

    ['repFrom', 'repTo', 'repBundle'].forEach(function (id) {
      $(id).addEventListener('change', function () { S.dirty = true; renderReport(); });
    });
    $('repImgs').addEventListener('change', function () { BE.settings.includeImages = $('repImgs').checked; BE.saveSettings(); renderReport(); });
    $('printBtn').addEventListener('click', doPrint);
    $('shareBtn').addEventListener('click', doShare);
    $('mailtoBtn').addEventListener('click', function () {
      var list = reportSet();
      if (!list.length) { toast(BE.settings.lang === 'ko' ? '내보낼 영수증이 없습니다.' : 'Nothing to export.'); return; }
      window.location.href = mailLink(list);
    });
    $('csvBtn').addEventListener('click', doCSV);
    $('htmlBtn').addEventListener('click', doHTML);

    /* 설정 저장 */
    function bindSet(id, fn) { $(id).addEventListener('change', function () { fn(this); BE.saveSettings(); }); }
    bindSet('setAuthor', function (n) { BE.settings.author = n.value.trim(); });
    bindSet('setCompany', function (n) { BE.settings.company = n.value.trim(); });
    bindSet('setDept', function (n) { BE.settings.dept = n.value.trim(); });
    bindSet('setPay', function (n) { BE.settings.pay = n.value; });
    bindSet('setCurrency', function (n) { BE.settings.currency = n.value; });
    bindSet('aiProvider', function (n) { BE.settings.api.provider = n.value; });
    bindSet('keyGemini', function (n) { BE.settings.api.gemini = n.value.trim(); });
    bindSet('keyOpenai', function (n) { BE.settings.api.openai = n.value.trim(); });
    bindSet('keyGroq', function (n) { BE.settings.api.groq = n.value.trim(); });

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
      toast(BE.settings.lang === 'ko' ? '묶음을 추가했습니다.' : 'Bundle added.');
    });

    $('backupBtn').addEventListener('click', backup);
    $('restoreBtn').addEventListener('click', function () { $('restoreInput').click(); });
    $('restoreInput').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) restore(e.target.files[0]);
      e.target.value = '';
    });
    $('wipeBtn').addEventListener('click', async function () {
      if (!window.confirm(BE.settings.lang === 'ko' ? '모든 영수증과 사진을 삭제할까요? 되돌릴 수 없습니다.' : 'Delete every receipt and photo? This cannot be undone.')) return;
      if (!window.confirm(BE.settings.lang === 'ko' ? '정말 삭제합니다. 백업(JSON)을 먼저 받아 두셨나요?' : 'Really delete? Did you back up first?')) return;
      await BE.dbClear('receipts'); await BE.dbClear('images');
      Object.keys(S.urls).forEach(function (k) { try { URL.revokeObjectURL(S.urls[k]); } catch (e) { } });
      S.urls = {}; S.receipts = [];
      renderAll();
      toast(BE.settings.lang === 'ko' ? '모두 삭제했습니다.' : 'All deleted.');
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('editor').hidden) closeEditor();
    });
    window.addEventListener('resize', function () { if (S.tab === 'report') fitPreview(); });
  }

  async function setEditorFile(file) {
    if (!file) return;
    try {
      toast(BE.settings.lang === 'ko' ? '사진 처리 중…' : 'Processing…');
      var blob = await BE.resizeImage(file, 1200, 0.78);
      S.newBlob = blob;
      renderEditorImage();
      toast(BE.settings.lang === 'ko' ? '사진을 넣었습니다. 저장을 눌러 반영하세요.' : 'Photo added — press Save.');
    } catch (e) { toast('이미지를 읽지 못했습니다: ' + e.message); }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
