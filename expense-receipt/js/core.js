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

  /* ───────── 무료 AI 제공자 ─────────
     모델은 제공자가 예고 없이 없앤다(예: Groq의 llama-4-scout·llama-3.3-70b 종료 → 404).
     그래서 모델은 하나가 아니라 목록으로 두고, 404/400(모델 없음)이면 다음 모델로 자동 폴백한다.
     visionList[0]·textList[0]이 기본값이고, 실제 성공한 모델은 설정에 기억된다. */
  BE.AI_PROVIDERS = [
    { id: 'gemini', ko: 'Google Gemini (무료 티어)', en: 'Google Gemini (free tier)', keyLabel: 'Gemini API Key', keyUrl: 'https://aistudio.google.com/apikey',
      vision: 'gemini-2.0-flash', text: 'gemini-2.0-flash',
      visionList: ['gemini-2.0-flash', 'gemini-2.5-flash'], textList: ['gemini-2.0-flash', 'gemini-2.5-flash'] },
    { id: 'groq', ko: 'Groq (무료)', en: 'Groq (free)', keyLabel: 'Groq API Key', keyUrl: 'https://console.groq.com/keys',
      vision: 'qwen/qwen3.8-27b', text: 'openai/gpt-oss-20b',
      visionList: ['qwen/qwen3.8-27b'], textList: ['openai/gpt-oss-20b', 'openai/gpt-oss-120b'] },
    { id: 'openrouter', ko: 'OpenRouter (무료 모델)', en: 'OpenRouter (free models)', keyLabel: 'OpenRouter API Key', keyUrl: 'https://openrouter.ai/keys',
      vision: 'meta-llama/llama-4-scout:free', text: 'meta-llama/llama-3.3-70b-instruct:free',
      visionList: ['meta-llama/llama-4-scout:free', 'qwen/qwen2.5-vl-72b-instruct:free', 'google/gemma-3-27b-it:free'],
      textList: ['meta-llama/llama-3.3-70b-instruct:free', 'google/gemma-3-27b-it:free'] },
    { id: 'openai', ko: 'OpenAI (유료)', en: 'OpenAI (paid)', keyLabel: 'OpenAI API Key', keyUrl: 'https://platform.openai.com/api-keys',
      vision: 'gpt-4o-mini', text: 'gpt-4o-mini',
      visionList: ['gpt-4o-mini', 'gpt-4.1-mini'], textList: ['gpt-4o-mini', 'gpt-4.1-mini'] }
  ];
  BE.aiProvider = function (id) {
    for (var i = 0; i < BE.AI_PROVIDERS.length; i++) if (BE.AI_PROVIDERS[i].id === id) return BE.AI_PROVIDERS[i];
    return BE.AI_PROVIDERS[0];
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
      repImgsL: '영수증 사진 첨부 (A4 4개/페이지)', btnPrint: '출력 / PDF 저장',
      repOrder: '정리 방식', ordCat: '항목별(17개) 묶음 → 일자별', ordDate: '전체 일자별',
      summaryByCat: '1. 항목별 요약 (17개 항목)', detailByCat: '2. 항목별 상세 (일자순)',
      btnShare: '메일·공유 (HTML+CSV)', btnMailto: '메일앱 열기', btnHtml: 'HTML 리포트',
      previewTtl: '미리보기',
      setProfile: '작성자 정보', setName: '이름', setComp: '회사', setDept: '부서·직함', setPay: '기본 결제수단', setCur: '기본 통화',
      setRates: '환율 (원화 환산)', ratesRefresh: '환율 새로고침', setAI: 'AI 자동 인식·정리 (무료 API)', aiProv: '제공자',
      setLimits: '항목별 1건 한도 (규정 점검)', setBundles: '묶음 관리', setData: '데이터', setAbout: '정보',
      add: '추가', backup: '백업(JSON)', restore: '복원', wipe: '전체 삭제',
      fDate: '일자', fTime: '시간', fCat: '항목 (17종)', fCur: '통화', fAmount: '금액',
      fPurpose: '사용목적 (방문처·참석자·사유) *', fAttendees: '참석자 (외부 인원)',
      fPay: '결제수단', fBundle: '묶음', fNote: '비고', checkTtl: '자동 점검',
      groupTtl: '통합 그룹 (같은 날짜·시간대·목적)', groupSumTtl: '통합 그룹 합산', groupBadge: '통합',
      groupNone: '같은 날짜·비슷한 시간대(±2시간)·같은 목적의 영수증이 2건 이상이면 자동으로 묶여 합산됩니다.',
      groupPts: '건 · 합산', gCats: '항목', gItems: '건',
      aiTtl: 'AI 자동 정리 (무료 API)', aiGetKey: '무료 키 발급', aiSaved: '저장됨', aiNoKey: '키 없음 — 규칙 기반으로 동작',
      aiAuto: '사진을 추가하면 AI가 자동으로 읽기 (기본 켜짐)', aiFill: 'AI 영수증 자동 입력',
      aiReading: '🔍 영수증 읽는 중...', aiReadDone: '영수증을 읽었습니다 — 내용을 확인하세요.',
      aiNoKeyHint: '⚙ 설정 또는 원클릭 링크로 무료 AI 키를 연결하면 영수증을 올리자마자 자동 입력됩니다.',
      aiRetry: '🔄 영수증 다시 읽기', noPurpose: '사용목적 미입력',
      aiErrTtl: 'AI 영수증 읽기가 실패했습니다',
      aiErrHintKey: '키가 틀렸거나 만료되었습니다. 설정에서 키를 다시 붙여넣어 주세요.',
      aiErrHintModel: 'AI 제공자가 이 모델을 없앴습니다. 앱이 자동으로 다른 모델을 시도합니다.',
      aiErrHintQuota: '무료 등급의 분당 사용량을 넘었습니다. 1분에 영수증 3장 정도까지 가능하니 잠시 뒤 다시 시도해 주세요.',
      aiErrHintImg: '사진을 읽지 못했습니다. 다시 찍거나 JPG로 저장해 올려 주세요.',
      aiErrHintNet: '네트워크가 불안정합니다. 연결을 확인하고 다시 시도해 주세요.',
      aiErrDetail: '상세', aiErrRetry: '다시 읽기', aiErrPaste: 'Groq 키 바로 붙여넣기', aiErrSave: '저장',
      aiRateInfo: 'Groq 무료 등급은 1분에 영수증 3장 정도까지 읽습니다. 여러 장은 나눠 올리면 안정적입니다.',
      aiModelLabel: '모델', aiModelAuto: '자동 선택',
      verLabel: '버전',
      aiGroupBtn: 'AI 자동 정리·묶음', aiGroupUndo: 'AI 정리 해제',
      aiNeedKey: '무료 AI 키가 없어 규칙 기반(같은 날짜·±2시간·같은 목적)으로 묶었습니다. 설정에서 Gemini·Groq·OpenRouter 키를 넣으면 목적 표현까지 비교합니다.',
      aiWorking: 'AI가 정리하는 중…', aiFail: 'AI 정리 실패 — 규칙 기반 묶음을 유지합니다',
      aiApplied: 'AI가 묶었습니다', aiUndone: 'AI 정리를 해제하고 규칙 기반으로 되돌렸습니다',
      sampleFill: '샘플 데이터 채우기', sampleDel: '샘플만 지우기',
      sampleHint: '같은 날짜·비슷한 시간대·같은 목적의 영수증 3~5건 그룹과 일반 영수증을 섞은 예시 16건을 넣습니다. 인쇄 미리보기·PDF 확인용이며 “샘플만 지우기”로 한 번에 삭제할 수 있습니다.',
      save: '저장', del: '삭제', cancel: '취소', close: '닫기',
      entTtl: 'Entertainment 월별 누적',
      entHint: '엔터테인먼트(점심·저녁·Drink) 3개 항목만 따로 모은 월별 누적입니다. 지금 작업 중인 영수증과 월마감 아카이브에 저장된 과거 달이 함께 합산됩니다.',
      entYear: '올해 누적', entAll: '전체 누적', entThisMonth: '이번 달', entCount: '엔터 건수',
      entLunch: '점심', entDinner: '저녁', entDrink: 'Drink', entShareTtl: '항목별 비중 (전체 누적)',
      entNone: '아직 엔터테인먼트 영수증이 없습니다. [추가]에서 점심·저녁·Drink 영수증을 넣으면 여기에 월별로 쌓입니다.',
      entArchBadge: '마감',
      arTtl: '월마감 · 아카이브', arSave: '월마감 · 저장 및 리셋',
      arHint: '마감한 달은 이 기기(IndexedDB)에 영구 보관되고, 언제든 열람·재출력(PDF)·JSON/CSV 백업할 수 있습니다. 영수증 사진도 함께 보관됩니다. 마감하며 비운 달은 아래 총 지출·항목별 집계에서 빠지고(Entertainment 월별 누적은 합산), 아카이브에서 확인합니다.',
      arEmpty: '아직 마감한 달이 없습니다. 위에서 달을 골라 [월마감]을 누르면 17개 항목 요약과 Entertainment 합계가 아카이브에 저장됩니다.',
      arView: '보기', arPrint: '재출력', arDel: '아카이브 삭제', arSaveN: '마감 저장',
      draftClear: '대기 전체 삭제', draftDel: '대기 삭제', draftNone: '대기 중인 영수증이 없습니다.',
      resetAll: '전체 Reset',
      resetWarn: '되돌릴 수 없습니다. 필요한 자료는 먼저 백업(JSON)해 두세요.',
      ovClear: '라이브 목록으로'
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
      repImgsL: 'Attach receipt photos (A4, 4 per page)', btnPrint: 'Print / Save PDF',
      repOrder: 'Grouping', ordCat: 'By category (17) → date', ordDate: 'All by date',
      summaryByCat: '1. Totals by category (17)', detailByCat: '2. Category detail (by date)',
      btnShare: 'Mail · share (HTML+CSV)', btnMailto: 'Open mail app', btnHtml: 'HTML report',
      previewTtl: 'Preview',
      setProfile: 'Author', setName: 'Name', setComp: 'Company', setDept: 'Department/Title', setPay: 'Default payment', setCur: 'Default currency',
      setRates: 'Exchange rates (to KRW)', ratesRefresh: 'Refresh rates', setAI: 'AI reading & organizing (free API)', aiProv: 'Provider',
      setLimits: 'Per-receipt limit (policy check)', setBundles: 'Bundles', setData: 'Data', setAbout: 'About',
      add: 'Add', backup: 'Backup (JSON)', restore: 'Restore', wipe: 'Delete all',
      fDate: 'Date', fTime: 'Time', fCat: 'Category (17)', fCur: 'Currency', fAmount: 'Amount',
      fPurpose: 'Purpose (client · attendees · reason) *', fAttendees: 'Attendees (external)',
      fPay: 'Payment', fBundle: 'Bundle', fNote: 'Note', checkTtl: 'Automatic checks',
      groupTtl: 'Grouped receipts (same day · time · purpose)', groupSumTtl: 'Group totals', groupBadge: 'Group',
      groupNone: 'Receipts on the same date, within 2 hours, with the same purpose are grouped and summed automatically (2 or more).',
      groupPts: 'items · total', gCats: 'Category', gItems: 'items',
      aiTtl: 'AI organizing (free API)', aiGetKey: 'Get a free key', aiSaved: 'Saved', aiNoKey: 'No key — rule-based only',
      aiAuto: 'Read photos with AI automatically (on by default)', aiFill: 'AI auto-fill',
      aiReading: '🔍 Reading receipt...', aiReadDone: 'Receipt read — please check the fields.',
      aiNoKeyHint: '⚙ Add a free AI key in Settings or with the one-click link and every photo you add is filled in automatically.',
      aiRetry: '🔄 Read receipt again', noPurpose: 'No purpose yet',
      aiErrTtl: 'AI could not read the receipt',
      aiErrHintKey: 'The key is wrong or expired. Paste it again in Settings.',
      aiErrHintModel: 'The AI provider retired this model. The app tries the next model automatically.',
      aiErrHintQuota: 'The free-tier per-minute limit was reached (about 3 receipts a minute). Try again in a moment.',
      aiErrHintImg: 'The photo could not be read. Retake it or upload a JPG.',
      aiErrHintNet: 'The network is unstable. Check the connection and retry.',
      aiErrDetail: 'Details', aiErrRetry: 'Retry', aiErrPaste: 'Paste a Groq key', aiErrSave: 'Save',
      aiRateInfo: 'Groq free tier reads about 3 receipts a minute — adding photos in smaller batches is more reliable.',
      aiModelLabel: 'Model', aiModelAuto: 'auto',
      verLabel: 'Version',
      aiGroupBtn: 'AI organize & group', aiGroupUndo: 'Undo AI groups',
      aiNeedKey: 'No free AI key, so receipts were grouped by rule (same date, ±2h, same purpose). Add a Gemini/Groq/OpenRouter key in Settings to compare meaning.',
      aiWorking: 'AI is organizing…', aiFail: 'AI organizing failed — keeping rule-based groups',
      aiApplied: 'Grouped by AI', aiUndone: 'AI groups removed — back to rules',
      sampleFill: 'Load sample data', sampleDel: 'Delete samples',
      sampleHint: 'Loads 16 example receipts: groups of 3–5 sharing date, close times and purpose, plus ordinary receipts. For print/PDF preview; remove them all with “Delete samples”.',
      save: 'Save', del: 'Delete', cancel: 'Cancel', close: 'Close',
      entTtl: 'Entertainment by month',
      entHint: 'Monthly running totals for the three Entertainment categories (lunch, dinner, drink) only, combining receipts you are working on with past months stored in the month-close archive.',
      entYear: 'This year', entAll: 'All time', entThisMonth: 'This month', entCount: 'Ent. items',
      entLunch: 'Lunch', entDinner: 'Dinner', entDrink: 'Drink', entShareTtl: 'Share by category (all time)',
      entNone: 'No Entertainment receipts yet. Add lunch, dinner or drink receipts and they accumulate here by month.',
      entArchBadge: 'closed',
      arTtl: 'Month close · archive', arSave: 'Close month · save & reset',
      arHint: 'A closed month is kept permanently on this device (IndexedDB) and can be opened, re-printed (PDF) or backed up as JSON/CSV at any time, photos included. A month cleared at closing leaves the totals below (the Entertainment dashboard still adds it) and lives in the archive.',
      arEmpty: 'No closed months yet. Pick a month above and press [Close month] to store its 17-category summary and Entertainment total in the archive.',
      arView: 'Open', arPrint: 'Re-print', arDel: 'Delete archive', arSaveN: 'Close month',
      draftClear: 'Delete all drafts', draftDel: 'Delete draft', draftNone: 'No drafts.',
      resetAll: 'Full reset',
      resetWarn: 'This cannot be undone. Back up (JSON) first if you need the data.',
      ovClear: 'Back to live list'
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
      api: { provider: 'gemini', gemini: '', openai: '', groq: '', openrouter: '' },
      autoAI: true,
      autoAIV: 1,
      includeImages: true,
      reportMode: 'cat'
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
      if (!s.api) s.api = { provider: 'gemini', gemini: '', openai: '', groq: '', openrouter: '' };
      if (s.api.openrouter === undefined) s.api.openrouter = '';
      /* 자동 읽기는 기본 켜짐 — 예전에 저장된 '꺼짐'도 한 번만 켜고, 이후 사용자가 끄면 그대로 둔다 */
      if (!o.autoAIV) { s.autoAI = true; s.autoAIV = 1; }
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
  /* ───────── 통합 그룹: 같은 날짜 · 비슷한 시간대(±2시간) · 같은 목적 ───────── */
  BE.GROUP_WINDOW_MIN = 120;

  BE.minOf = function (hhmm) {
    var m = String(hhmm == null ? '' : hhmm).match(/^(\d{1,2}):(\d{2})/);
    if (!m) return null;
    var v = (+m[1]) * 60 + (+m[2]);
    return isFinite(v) ? v : null;
  };
  BE.hmOf = function (min) {
    if (min == null) return '';
    var h = Math.floor(min / 60), m = min % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  };
  /* 목적 비교용 정규화 — 공백·대소문자 무시 */
  BE.normPurpose = function (s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '').replace(/[.,;:·…]+$/, '');
  };
  BE.groupTimeLabel = function (g) {
    if (!g) return '';
    if (g.start == null) return BE.settings.lang === 'en' ? 'no time' : '시간 미기록';
    if (g.end == null || g.end === g.start) return BE.hmOf(g.start);
    return BE.hmOf(g.start) + '–' + BE.hmOf(g.end);
  };
  /*
    list → [{ key, date, purpose, items, n, cats, total, start, end }]
    같은 날짜 + 같은 목적(정규화) 안에서 시간이 ±2시간 안에 이어지는 건을 한 그룹으로 묶는다.
    시간이 없는 건은 같은 날짜·목적의 첫 그룹에 붙인다(그룹이 없으면 따로 묶는다).
  */
  BE.groupReceipts = function (list) {
    /* AI가 부여한 그룹(aiGid)이 있으면 그것을 우선 사용하고, 나머지는 규칙으로 묶는다. */
    var aiBuckets = {}, aiOrder = [], plain = [];
    (list || []).forEach(function (r) {
      if (!r || r.draft) return;
      if (r.aiGid) {
        if (!aiBuckets[r.aiGid]) { aiBuckets[r.aiGid] = []; aiOrder.push(r.aiGid); }
        aiBuckets[r.aiGid].push(r);
      } else {
        plain.push(r);
      }
    });
    var out = [];
    var byTime = function (a, d) {
      var am = BE.minOf(a.time), dm = BE.minOf(d.time);
      if (am == null && dm == null) return (a.created || 0) - (d.created || 0);
      if (am == null) return -1;
      if (dm == null) return 1;
      return am - dm;
    };
    aiOrder.forEach(function (gid) {
      var items = aiBuckets[gid].slice().sort(byTime);
      var cats = [], total = 0, s = null, e = null;
      items.forEach(function (r) {
        total += BE.toKRW(r.amount, r.cur, r.rate);
        if (cats.indexOf(r.cat) < 0) cats.push(r.cat);
        var m = BE.minOf(r.time);
        if (m != null) { if (s == null || m < s) s = m; if (e == null || m > e) e = m; }
      });
      out.push({
        gid: gid, key: 'ai|' + gid, date: items[0].date || '', purpose: items[0].aiPurpose || items[0].purpose || '',
        items: items, n: items.length, cats: cats, total: total, start: s, end: e, ai: true
      });
    });
    var buckets = {}, order = [];
    plain.forEach(function (r) {
      var key = (r.date || '') + '|' + BE.normPurpose(r.purpose);
      if (!buckets[key]) {
        buckets[key] = { key: key, date: r.date || '', purpose: r.purpose || '', items: [] };
        order.push(key);
      }
      buckets[key].items.push(r);
    });
    order.forEach(function (k) {
      var b = buckets[k];
      var timed = [], untimed = [];
      b.items.forEach(function (r) { (BE.minOf(r.time) == null ? untimed : timed).push(r); });
      timed.sort(function (a, c) { return BE.minOf(a.time) - BE.minOf(c.time); });
      var clusters = [];
      timed.forEach(function (r) {
        var m = BE.minOf(r.time);
        var last = clusters[clusters.length - 1];
        if (last && m - last.s <= BE.GROUP_WINDOW_MIN) {
          last.items.push(r);
          last.e = Math.max(last.e, m);
        } else {
          clusters.push({ s: m, e: m, items: [r] });
        }
      });
      if (untimed.length) {
        if (clusters.length) clusters[0].items = untimed.concat(clusters[0].items);
        else clusters.push({ s: null, e: null, items: untimed.slice() });
      }
      clusters.forEach(function (c) {
        var items = c.items.slice().sort(function (a, d) {
          var am = BE.minOf(a.time), dm = BE.minOf(d.time);
          if (am == null && dm == null) return (a.created || 0) - (d.created || 0);
          if (am == null) return -1;
          if (dm == null) return 1;
          return am - dm;
        });
        var cats = [], total = 0;
        items.forEach(function (r) {
          total += BE.toKRW(r.amount, r.cur, r.rate);
          if (cats.indexOf(r.cat) < 0) cats.push(r.cat);
        });
        out.push({
          key: k, date: b.date, purpose: b.purpose, items: items,
          n: items.length, cats: cats, total: total, start: c.s, end: c.e
        });
      });
    });
    out.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      var am = a.start == null ? -1 : a.start, bm = b.start == null ? -1 : b.start;
      return am - bm;
    });
    return out;
  };
  BE.groupKeyOf = function (g) {
    if (!g) return '';
    if (g.gid) return 'g|' + g.gid;
    return g.date + '|' + BE.normPurpose(g.purpose) + '|' + (g.start == null ? '' : g.start);
  };
  BE.chkNo = function (r, all) {
    var list = [];
    var amount = BE.n(r.amount);
    if (!r.date) list.push({ lv: 'warn', ko: '일자가 없습니다.', en: 'Date is missing.' });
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
          ko: '중복 의심: 같은 날짜·금액의 영수증이 이미 있습니다 (' + (dup.date || '') + ' ' + BE.curMoney(dup.amount, dup.cur) + ').',
          en: 'Possible duplicate: same date and amount already recorded (' + (dup.date || '') + ' ' + BE.curMoney(dup.amount, dup.cur) + ').'
        });
      }
    }
    if (!list.length) list.push({ lv: 'ok', ko: '규정 점검 통과 — 바로 제출할 수 있습니다.', en: 'All checks passed.' });
    return list;
  };
  /* 중복 검사는 같은 날짜 + 같은 금액(+통화)만 본다 */
  BE.findDup = function (r, all) {
    var amt = BE.n(r.amount);
    if (!amt) return null;
    for (var i = 0; i < all.length; i++) {
      var o = all[i];
      if (o.id === r.id || o.draft) continue;
      if (o.date !== r.date) continue;
      if (BE.n(o.amount) !== amt) continue;
      if (o.cur !== r.cur) continue;
      return o;
    }
    return null;
  };

  /* ───────── IndexedDB ───────── */
  var DBNAME = 'bizexpense', DBVER = 2;   /* v2: 월마감 아카이브(archives) 저장소 추가 */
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
        /* 월마감 아카이브 — 월(YYYY-MM) 하나가 한 레코드 */
        if (!db.objectStoreNames.contains('archives')) {
          var ar = db.createObjectStore('archives', { keyPath: 'month' });
          ar.createIndex('savedAt', 'savedAt', { unique: false });
        }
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

  /* ───────── 이미지 리사이즈 (iPhone Safari 대응) ─────────
     - HEIC/HEIF·확장자 없는 파일도 일단 디코드를 시도한다(사파리는 HEIC를 그릴 수 있다).
     - createImageBitmap(imageOrientation:'from-image')로 EXIF 회전을 먼저 적용한다(아이폰 세로 사진이 눕는 문제).
     - canvas.toBlob이 null/실패하면 toDataURL로 재시도하고, 그래도 안 되면 원본을 그대로 돌려준다. */
  BE.dataURLtoBlob = function (du) {
    var parts = String(du || '').split(',');
    var mime = (parts[0].match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
    var bin = atob(parts[1] || '');
    var len = bin.length, arr = new Uint8Array(len);
    for (var i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  };
  BE.encodeCanvas = function (cv, quality) {
    return new Promise(function (res) {
      var done = false;
      var finish = function (b) { if (!done) { done = true; res(b || null); } };
      try {
        cv.toBlob(function (b) {
          if (b) return finish(b);
          try { finish(BE.dataURLtoBlob(cv.toDataURL('image/jpeg', quality))); } catch (e) { finish(null); }
        }, 'image/jpeg', quality);
      } catch (e) {
        try { finish(BE.dataURLtoBlob(cv.toDataURL('image/jpeg', quality))); } catch (e2) { finish(null); }
      }
      /* 사파리에서 toBlob 콜백이 오지 않는 경우를 대비한 안전망 */
      setTimeout(function () {
        if (done) return;
        try { finish(BE.dataURLtoBlob(cv.toDataURL('image/jpeg', quality))); } catch (e) { finish(null); }
      }, 2500);
    });
  };
  BE.loadImageForCanvas = function (file) {
    /* {source, w, h, release} 를 돌려준다. 실패하면 reject. */
    var canBitmap = typeof createImageBitmap === 'function';
    if (canBitmap) {
      return createImageBitmap(file, { imageOrientation: 'from-image' })
        .then(function (bm) { return { source: bm, w: bm.width, h: bm.height, release: function () { try { bm.close(); } catch (e) { } } }; })
        .catch(function () { return BE.loadImageElement(file); });
    }
    return BE.loadImageElement(file);
  };
  BE.loadImageElement = function (file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      var cleanup = function (ok, val) {
        URL.revokeObjectURL(url);
        if (ok) res(val); else rej(val);
      };
      img.onload = function () {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) return cleanup(false, new Error('empty image'));
        res({ source: img, w: w, h: h, release: function () { } });
        /* 이미지 엘리먼트는 revoke 후에도 그려진 상태로 남는다 */
        setTimeout(function () { URL.revokeObjectURL(url); }, 0);
      };
      img.onerror = function () { cleanup(false, new Error('image decode failed')); };
      img.decoding = 'async';
      img.src = url;
    });
  };
  BE.resizeImage = function (file, maxPx, quality) {
    maxPx = maxPx || 1400;
    quality = quality || 0.78;
    return new Promise(function (res, rej) {
      if (!file || typeof file.size !== 'number') return rej(new Error('not a file'));
      var type = String(file.type || '').toLowerCase();
      var looksImage = !type || /^image\//.test(type) || /heic|heif|octet-stream/.test(type);
      if (!looksImage) return rej(new Error('not an image'));
      var fallbackToOriginal = function (why) {
        /* 원본 폴백: Groq 이미지 한도(약 20MB) 안이면 원본을 그대로 쓴다 */
        if (file.size && file.size <= 18 * 1024 * 1024) {
          res(new Blob([file], { type: type || 'image/jpeg' }));
          return true;
        }
        rej(new Error(why || 'image too large'));
        return false;
      };
      BE.loadImageForCanvas(file).then(function (im) {
        try {
          var w = im.w, h = im.h;
          var sc = Math.min(1, maxPx / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          if (!ctx) throw new Error('canvas unavailable');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(im.source, 0, 0, cw, ch);
          im.release();
          BE.encodeCanvas(cv, quality).then(function (b) {
            if (b && b.size) res(b);
            else fallbackToOriginal('canvas encode failed');
          });
        } catch (e) {
          if (im.release) im.release();
          fallbackToOriginal(e.message || 'image resize failed');
        }
      }).catch(function () {
        /* HEIC 등 캔버스로 못 그리는 형식 → 원본 폴백(뷰어·API가 읽을 수 있는 경우가 있다) */
        fallbackToOriginal('image decode failed');
      });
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
