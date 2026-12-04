/* BizExpense Pro — core: constants, i18n, settings, IndexedDB */
(function () {
  'use strict';
  var BE = (window.BE = window.BE || {});

  /* ───────── 항목 17종 ───────── */
  BE.GROUPS = [
    { id: 'trip', ko: '출장', en: 'Business trip' },
    { id: 'ent', ko: '엔터테인먼트(접대비)', en: 'Entertainment' },
    { id: 'office', ko: '사내·업무', en: 'Office' },
    { id: 'car', ko: '차량·이동', en: 'Vehicle' },
    { id: 'etc', ko: '별도·기타', en: 'Other' }
  ];

  BE.CATS = [
    { id: 'trip-breakfast', g: 'trip', ko: '출장-아침', en: 'Trip-Breakfast', em: '🍳', limit: 20000 },
    { id: 'trip-lunch', g: 'trip', ko: '출장-점심', en: 'Trip-Lunch', em: '🍜', limit: 30000 },
    { id: 'trip-dinner', g: 'trip', ko: '출장-저녁', en: 'Trip-Dinner', em: '🍲', limit: 50000 },
    { id: 'trip-drink', g: 'trip', ko: '출장-드링크', en: 'Trip-Drink', em: '🍺', limit: 50000, needPurpose: true },
    { id: 'trip-stay', g: 'trip', ko: '출장-숙박', en: 'Trip-Stay', em: '🏨', limit: 250000 },
    { id: 'trip-transport', g: 'trip', ko: '출장-교통비', en: 'Trip-Transport', em: '🚕', limit: 100000 },
    { id: 'ent-lunch', g: 'ent', ko: '엔터테인먼트-점심', en: 'Ent-Lunch', em: '🥂', limit: 100000, needAttendee: true },
    { id: 'ent-dinner', g: 'ent', ko: '엔터테인먼트-저녁', en: 'Ent-Dinner', em: '🍷', limit: 300000, needAttendee: true },
    { id: 'ent-drink', g: 'ent', ko: '엔터테인먼트-Drink', en: 'Ent-Drink', em: '🥃', limit: 150000, needAttendee: true },
    { id: 'company-lunch', g: 'office', ko: '회사점심', en: 'Company lunch', em: '🍱', limit: 20000 },
    { id: 'bf', g: 'office', ko: 'BF', en: 'BF (breakfast)', em: '☕', limit: 15000 },
    { id: 'fuel', g: 'car', ko: '주유', en: 'Fuel', em: '⛽', limit: 150000 },
    { id: 'daeri', g: 'car', ko: '대리운전', en: 'Designated driver', em: '🚗', limit: 50000 },
    { id: 'carwash', g: 'car', ko: '세차', en: 'Car wash', em: '🧼', limit: 30000 },
    { id: 'parking', g: 'car', ko: '주차', en: 'Parking', em: '🅿️', limit: 30000 },
    { id: 'golf', g: 'etc', ko: 'Golf', en: 'Golf', em: '⛳', limit: 500000, needAttendee: true },
    { id: 'etc', g: 'etc', ko: '기타항목', en: 'Other', em: '📌', limit: 100000 }
  ];
  BE.cat = function (id) {
    for (var i = 0; i < BE.CATS.length; i++) if (BE.CATS[i].id === id) return BE.CATS[i];
    return BE.CATS[BE.CATS.length - 1];
  };

  BE.PAYS = [
    { id: 'corp', ko: '법인카드', en: 'Corporate card', sko: '법인', sen: 'Corp.', em: '💳' },
    { id: 'personal', ko: '개인카드', en: 'Personal card', sko: '개인', sen: 'Personal', em: '💠' },
    { id: 'cash', ko: '현금', en: 'Cash', sko: '현금', sen: 'Cash', em: '💵' },
    { id: 'transfer', ko: '계좌이체', en: 'Bank transfer', sko: '이체', sen: 'Transfer', em: '🏦' }
  ];
  BE.payShort = function (id) {
    var p = BE.pay(id);
    return BE.settings.lang === 'en' ? p.sen : p.sko;
  };
  BE.pay = function (id) {
    for (var i = 0; i < BE.PAYS.length; i++) if (BE.PAYS[i].id === id) return BE.PAYS[i];
    return BE.PAYS[0];
  };

  BE.CURS = {
    KRW: { sym: '₩', dec: 0, ko: '대한민국 원', en: 'Korean won' },
    USD: { sym: '$', dec: 2, ko: '미국 달러', en: 'US dollar' },
    CNY: { sym: '¥', dec: 2, ko: '중국 위안', en: 'Chinese yuan' },
    EUR: { sym: '€', dec: 2, ko: '유로', en: 'Euro' },
    JPY: { sym: '¥', dec: 0, ko: '일본 엔', en: 'Japanese yen' }
  };
  BE.CUR_ORDER = ['KRW', 'USD', 'CNY', 'EUR', 'JPY'];

  /* ───────── i18n ───────── */
  BE.I18N = {
    ko: {
      tabHome: '대시보드', tabList: '영수증', tabAdd: '추가', tabReport: '출력', tabSet: '설정',
      brandSub: '기업용 영수증·비용처리 정리',
      bundleTtl: '묶음', bundleSub: '카드를 눌러 묶음별로 보기',
      catTtl: '항목별 집계', bundleSumTtl: '묶음별 합계 (출장·프로젝트)', monthTtl: '월별 집계', warnTtl: '점검 필요', recentTtl: '최근 영수증',
      kCount: '영수증', kTotal: '총 지출(원화)', kMonth: '이번 달', kWarn: '점검 필요',
      capTtl: '영수증 촬영·업로드', capCam: '카메라 촬영', capCamS: '영수증을 바로 찍기',
      capUp: '사진 업로드', capUpS: '여러 장 한 번에', capMan: '직접 입력', capManS: '사진 없이 기록',
      draftTtl: '작성 대기', draftSub: '눌러서 내용 입력',
      repTtl: '보고서 범위', from: '시작일', to: '종료일', bundleF: '묶음',
      repImgsL: '영수증 사진 시트 포함 (A4 2단)', btnPrint: '출력 / PDF 저장',
      btnShare: '메일·공유 (HTML+CSV)', btnMailto: '메일앱 열기', btnHtml: 'HTML 리포트',
      previewTtl: '미리보기',
      setProfile: '작성자 정보', setName: '이름', setComp: '회사', setDept: '부서·직함', setPay: '기본 결제수단', setCur: '기본 통화',
      setRates: '환율 (원화 환산)', ratesRefresh: '환율 새로고침', setAI: 'AI 영수증 자동 인식 (선택)', aiProv: '제공자',
      setLimits: '항목별 1건 한도 (규정 점검)', setBundles: '묶음 관리', setData: '데이터', setAbout: '정보',
      add: '추가', backup: '백업(JSON)', restore: '복원', wipe: '전체 삭제',
      fDate: '일자', fTime: '시간', fCat: '항목 (17종)', fMerchant: '가맹점 · 사용처', fCur: '통화', fAmount: '금액',
      fVat: '부가세', fPurpose: '사용목적 (방문처·참석자·사유) *', fAttendees: '참석자 (외부 인원)',
      fPay: '결제수단', fBundle: '묶음', fNote: '비고', checkTtl: '자동 점검',
      save: '저장', del: '삭제', cancel: '취소', close: '닫기'
    },
    en: {
      tabHome: 'Dashboard', tabList: 'Receipts', tabAdd: 'Add', tabReport: 'Print', tabSet: 'Settings',
      brandSub: 'Corporate receipt & expense organizer',
      bundleTtl: 'Bundles', bundleSub: 'Tap a chip to filter',
      catTtl: 'By category', bundleSumTtl: 'By bundle (trip / project)', monthTtl: 'By month', warnTtl: 'Needs attention', recentTtl: 'Recent receipts',
      kCount: 'Receipts', kTotal: 'Total (KRW)', kMonth: 'This month', kWarn: 'Checks',
      capTtl: 'Capture / upload receipts', capCam: 'Camera', capCamS: 'Photograph a receipt',
      capUp: 'Upload photos', capUpS: 'Several at once', capMan: 'Manual entry', capManS: 'No photo needed',
      draftTtl: 'Drafts', draftSub: 'Tap to fill in',
      repTtl: 'Report range', from: 'From', to: 'To', bundleF: 'Bundle',
      repImgsL: 'Include receipt photo sheet (A4, 2 columns)', btnPrint: 'Print / Save PDF',
      btnShare: 'Mail · share (HTML+CSV)', btnMailto: 'Open mail app', btnHtml: 'HTML report',
      previewTtl: 'Preview',
      setProfile: 'Author', setName: 'Name', setComp: 'Company', setDept: 'Department/Title', setPay: 'Default payment', setCur: 'Default currency',
      setRates: 'Exchange rates (to KRW)', ratesRefresh: 'Refresh rates', setAI: 'AI receipt reading (optional)', aiProv: 'Provider',
      setLimits: 'Per-receipt limit (policy check)', setBundles: 'Bundles', setData: 'Data', setAbout: 'About',
      add: 'Add', backup: 'Backup (JSON)', restore: 'Restore', wipe: 'Delete all',
      fDate: 'Date', fTime: 'Time', fCat: 'Category (17)', fMerchant: 'Merchant', fCur: 'Currency', fAmount: 'Amount',
      fVat: 'VAT', fPurpose: 'Purpose (client · attendees · reason) *', fAttendees: 'Attendees (external)',
      fPay: 'Payment', fBundle: 'Bundle', fNote: 'Note', checkTtl: 'Automatic checks',
      save: 'Save', del: 'Delete', cancel: 'Cancel', close: 'Close'
    }
  };

  /* ───────── 설정 ───────── */
  BE.SKEY = 'be_settings_v1';
  BE.DEFAULT_LIMITS = (function () {
    var o = {};
    BE.CATS.forEach(function (c) { o[c.id] = c.limit; });
    return o;
  })();

  BE.defaultSettings = function () {
    return {
      lang: 'ko',
      author: 'Chongkook Jung',
      company: 'BYK Additives',
      dept: '',
      pay: 'corp',
      currency: 'KRW',
      rates: { KRW: 1, USD: 1380, CNY: 190, EUR: 1490, JPY: 9.3 },
      ratesAt: '',
      limits: JSON.parse(JSON.stringify(BE.DEFAULT_LIMITS)),
      bundles: ['2026-12 주하이 출장'],
      api: { provider: 'gemini', gemini: '', openai: '', groq: '' },
      includeImages: true
    };
  };
  BE.settings = BE.defaultSettings();

  BE.loadSettings = function () {
    try {
      var raw = localStorage.getItem(BE.SKEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      var s = BE.defaultSettings();
      Object.keys(s).forEach(function (k) { if (o[k] !== undefined) s[k] = o[k]; });
      if (!s.rates || typeof s.rates !== 'object') s.rates = BE.defaultSettings().rates;
      if (!s.limits || typeof s.limits !== 'object') s.limits = BE.defaultSettings().limits;
      if (!Array.isArray(s.bundles)) s.bundles = [];
      if (!s.api) s.api = { provider: 'gemini', gemini: '', openai: '', groq: '' };
      BE.settings = s;
    } catch (e) { /* ignore */ }
  };
  BE.saveSettings = function () {
    try { localStorage.setItem(BE.SKEY, JSON.stringify(BE.settings)); } catch (e) { }
  };
  BE.t = function (k) {
    var L = BE.I18N[BE.settings.lang] || BE.I18N.ko;
    return L[k] || BE.I18N.ko[k] || k;
  };
  BE.lab = function (obj) { return (obj && obj[BE.settings.lang]) || (obj && obj.ko) || ''; };

  /* ───────── 숫자·날짜 ───────── */
  BE.n = function (v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  };
  BE.round = function (v, d) {
    var m = Math.pow(10, d);
    return Math.round(v * m) / m;
  };
  BE.fmtNum = function (v, d) {
    var n = Number(v) || 0;
    return n.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  BE.money = function (krw) {
    return '₩' + BE.fmtNum(Math.round(Number(krw) || 0), 0);
  };
  BE.curMoney = function (amount, cur) {
    var c = BE.CURS[cur] || BE.CURS.KRW;
    return c.sym + BE.fmtNum(Number(amount) || 0, c.dec);
  };
  BE.today = function () {
    var d = new Date();
    return BE.ymd(d);
  };
  BE.ymd = function (d) {
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  BE.nowHM = function () {
    var d = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  };
  BE.monthKey = function (dstr) { return String(dstr || '').slice(0, 7); };
  BE.dayLabel = function (dstr) {
    if (!dstr) return '';
    var p = dstr.split('-');
    if (p.length !== 3) return dstr;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var wk = ['일', '월', '화', '수', '목', '금', '토'];
    if (BE.settings.lang === 'en') {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });
    }
    return p[0] + '.' + p[1] + '.' + p[2] + ' (' + wk[d.getDay()] + ')';
  };
  BE.isWeekend = function (dstr) {
    var p = String(dstr || '').split('-');
    if (p.length !== 3) return false;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var w = d.getDay();
    return w === 0 || w === 6;
  };
  BE.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };

  /* ───────── 계산 ───────── */
  BE.rateOf = function (cur) {
    var r = BE.settings.rates[cur];
    return cur === 'KRW' ? 1 : (BE.n(r) || (BE.defaultSettings().rates[cur] || 1));
  };
  BE.toKRW = function (amount, cur, rate) {
    if (cur === 'KRW') return BE.n(amount);
    var r = rate != null && BE.n(rate) > 0 ? BE.n(rate) : BE.rateOf(cur);
    return BE.round(BE.n(amount) * r, 0);
  };
  BE.vatOf = function (amount, cur, mode) {
    var a = BE.n(amount);
    if (mode === 'none') return { supply: a, vat: 0 };
    var supply = BE.round(a / 1.1, 2);
    return { supply: supply, vat: BE.round(a - supply, 2) };
  };
  BE.chkNo = function (r, all) {
    var list = [];
    var amount = BE.n(r.amount);
    if (!r.date) list.push({ lv: 'warn', ko: '일자가 없습니다.', en: 'Date is missing.' });
    if (!r.merchant) list.push({ lv: 'warn', ko: '가맹점이 비어 있습니다.', en: 'Merchant is empty.' });
    if (!amount) list.push({ lv: 'warn', ko: '금액이 0원입니다.', en: 'Amount is 0.' });
    if (!r.purpose || !r.purpose.trim()) list.push({ lv: 'warn', ko: '사용목적(방문처·참석자·사유)이 비어 있습니다.', en: 'Purpose is empty.' });

    var c = BE.cat(r.cat);
    var krw = BE.toKRW(amount, r.cur, r.rate);
    var lim = BE.n(BE.settings.limits[r.cat]);
    if (lim > 0 && krw > lim) {
      list.push({
        lv: 'warn',
        ko: '한도 초과: ' + BE.lab(c) + ' 1건 한도 ' + BE.money(lim) + ' (이 건 ' + BE.money(krw) + ')',
        en: 'Over limit: ' + BE.lab(c) + ' ' + BE.money(lim) + ' per receipt (this ' + BE.money(krw) + ')'
      });
    }
    if (c.needAttendee && (!r.attendees || !r.attendees.trim())) {
      list.push({ lv: 'warn', ko: BE.lab(c) + '는 참석자(외부 인원)를 적어야 합니다.', en: BE.lab(c) + ' requires attendee names.' });
    }
    var hour = parseInt(String(r.time || '12:00').slice(0, 2), 10);
    if (r.g === 'ent' || r.cat === 'trip-drink' || c.g === 'ent') {
      if ((hour >= 22 || hour < 6) && (!r.purpose || r.purpose.length < 6)) {
        list.push({ lv: 'info', ko: '심야 결제입니다. 사용목적을 구체적으로 적어 주세요.', en: 'Late-night expense — describe the purpose in detail.' });
      }
    }
    if (BE.isWeekend(r.date) && (c.g === 'ent' || c.g === 'trip' || r.cat === 'golf')) {
      list.push({ lv: 'info', ko: '주말 결제입니다. 사유·참석자를 남겨 두면 감사 대응이 쉽습니다.', en: 'Weekend expense — record reason and attendees for audit.' });
    }
    if (all && amount > 0) {
      var dup = BE.findDup(r, all);
      if (dup) {
        list.push({
          lv: 'warn',
          ko: '중복 의심: 같은 날짜·금액·가맹점의 영수증이 이미 있습니다 (' + (dup.date || '') + ' ' + BE.curMoney(dup.amount, dup.cur) + ').',
          en: 'Possible duplicate: same date, amount and merchant already recorded (' + (dup.date || '') + ' ' + BE.curMoney(dup.amount, dup.cur) + ').'
        });
      }
    }
    if (!list.length) list.push({ lv: 'ok', ko: '규정 점검 통과 — 바로 제출할 수 있습니다.', en: 'All checks passed.' });
    return list;
  };
  BE.normMerchant = function (s) {
    return String(s || '').toLowerCase().replace(/[\s.,()\-_/]/g, '');
  };
  BE.findDup = function (r, all) {
    var amt = BE.n(r.amount);
    if (!amt) return null;
    var m = BE.normMerchant(r.merchant);
    for (var i = 0; i < all.length; i++) {
      var o = all[i];
      if (o.id === r.id || o.draft) continue;
      if (o.date !== r.date) continue;
      if (BE.n(o.amount) !== amt) continue;
      if (o.cur !== r.cur) continue;
      var om = BE.normMerchant(o.merchant);
      if (!m || !om || om === m || om.indexOf(m) >= 0 || m.indexOf(om) >= 0) return o;
    }
    return null;
  };

  /* ───────── IndexedDB ───────── */
  var DBNAME = 'bizexpense', DBVER = 1;
  BE.db = null;

  BE.openDB = function () {
    return new Promise(function (res, rej) {
      if (BE.db) return res(BE.db);
      var req = indexedDB.open(DBNAME, DBVER);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('receipts')) {
          var st = db.createObjectStore('receipts', { keyPath: 'id' });
          st.createIndex('date', 'date', { unique: false });
        }
        if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'id' });
      };
      req.onsuccess = function () { BE.db = req.result; res(BE.db); };
      req.onerror = function () { rej(req.error || new Error('IndexedDB open failed')); };
    });
  };

  function tx(store, mode) {
    return BE.openDB().then(function (db) {
      return db.transaction(store, mode).objectStore(store);
    });
  }
  function wrap(req) {
    return new Promise(function (res, rej) {
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error); };
    });
  }

  BE.dbAll = function (store) {
    return tx(store, 'readonly').then(function (st) { return wrap(st.getAll()); });
  };
  BE.dbPut = function (store, val) {
    return tx(store, 'readwrite').then(function (st) { return wrap(st.put(val)); });
  };
  BE.dbGet = function (store, id) {
    return tx(store, 'readonly').then(function (st) { return wrap(st.get(id)); });
  };
  BE.dbDel = function (store, id) {
    return tx(store, 'readwrite').then(function (st) { return wrap(st.delete(id)); });
  };
  BE.dbClear = function (store) {
    return tx(store, 'readwrite').then(function (st) { return wrap(st.clear()); });
  };

  /* 이미지: Blob 그대로 저장 */
  BE.putImage = function (id, blob) {
    return BE.dbPut('images', { id: id, blob: blob, t: Date.now() });
  };
  BE.getImage = function (id) {
    return BE.dbGet('images', id).then(function (o) { return o ? o.blob : null; });
  };
  BE.delImage = function (id) { return BE.dbDel('images', id); };

  /* ───────── 이미지 리사이즈 ───────── */
  BE.resizeImage = function (file, maxPx, quality) {
    maxPx = maxPx || 1200;
    quality = quality || 0.78;
    return new Promise(function (res, rej) {
      if (!file || !/^image\//.test(file.type || '')) return rej(new Error('not an image'));
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var sc = Math.min(1, maxPx / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          cv.toBlob(function (b) {
            URL.revokeObjectURL(url);
            if (b) res(b); else rej(new Error('canvas encode failed'));
          }, 'image/jpeg', quality);
        } catch (e) { URL.revokeObjectURL(url); rej(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('image decode failed')); };
      img.src = url;
    });
  };
  BE.blobToDataURL = function (blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(fr.result); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsDataURL(blob);
    });
  };
  BE.uid = function () {
    return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  BE.loadSettings();
})();
