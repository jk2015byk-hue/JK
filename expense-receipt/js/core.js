/* BizExpense Pro — core: expense model (mirrors the company Excel form), i18n,
   encrypted vault (PBKDF2 + AES-GCM), IndexedDB and the local .xlsx template store.
   모든 영수증·엑셀 양식·설정은 사용자의 PIN으로 암호화되어 이 기기에만 저장된다. */
(function () {
  'use strict';
  var BE = (window.BE = window.BE || {});

  /* ───────── 항목 (첨부 엑셀의 시트·열 순서 그대로) ─────────
     g: 앱 안의 묶음, sheet: 0.Report가 참조하는 원본 시트, cell: 1.Business의 열,
     kind: 일반 금액 | mileage(1c) | lunch(1b) | osent(Entertainment)
     한도(limit)는 회사 규정 정보이므로 앱에 넣지 않는다 — 설정에서 사용자가 직접 넣거나 0(점검 안 함). */
  BE.GROUPS = [
    { id: 'local', ko: '1. 국내출장', en: '1. Business — Local Travel', sheet: '1.Business' },
    { id: 'ent', ko: '1. 접대비', en: '1. Business — Entertainment', sheet: '1.Business' },
    { id: 'office', ko: '1. 사내식대·차량·통신', en: '1. Business — Lunch / Vehicle / Tel', sheet: '1.Business' },
    { id: 'ops1', ko: '2. 운영비 1', en: '2. Operational Expenses 1', sheet: '2.Ops_1' },
    { id: 'ops2', ko: '3. 운영비 2', en: '3. Operational Expenses 2', sheet: '3.Ops_2' },
    { id: 'os', ko: '해외출장', en: 'Overseas — Travel', sheet: 'Travel' },
    { id: 'osent', ko: '해외접대', en: 'Overseas — Entertainment', sheet: 'Entertainment' }
  ];

  BE.CATS = [
    /* 1. 국내출장 — 1.Business (LOCAL TRAVEL) */
    { id: 'lt-breakfast', g: 'local', ko: '출장-아침', en: 'Trip-Breakfast', em: '🍳', sheet: '1.Business', cell: 'C' },
    { id: 'lt-lunch', g: 'local', ko: '출장-점심', en: 'Trip-Lunch', em: '🍜', sheet: '1.Business', cell: 'D' },
    { id: 'lt-dinner', g: 'local', ko: '출장-저녁', en: 'Trip-Dinner', em: '🍲', sheet: '1.Business', cell: 'E' },
    { id: 'lt-drink', g: 'local', ko: '출장-음료', en: 'Trip-Drink', em: '🥤', sheet: '1.Business', cell: 'F', needPurpose: true },
    { id: 'lt-stay', g: 'local', ko: '출장-숙박 (Accmd.)', en: 'Trip-Accommodation', em: '🏨', sheet: '1.Business', cell: 'G' },
    { id: 'lt-trans', g: 'local', ko: '출장-교통 (Trans.)', en: 'Trip-Transport', em: '🚕', sheet: '1.Business', cell: 'H' },
    { id: 'lt-mileage', g: 'local', ko: '마일리지 (1c)', en: 'Mileage', em: '🚙', sheet: '1c.Mileage', cell: 'I', kind: 'mileage', detail: '1c' },
    /* 1. 접대비 — 1.Business (ENTERTAINMENT) */
    { id: 'ent-breakfast', g: 'ent', ko: '접대-아침', en: 'Ent-Breakfast', em: '🥐', sheet: '1.Business', cell: 'J', needAttendee: true, share: true },
    { id: 'ent-lunch', g: 'ent', ko: '접대-점심', en: 'Ent-Lunch', em: '🥂', sheet: '1.Business', cell: 'K', needAttendee: true, share: true },
    { id: 'ent-dinner', g: 'ent', ko: '접대-저녁', en: 'Ent-Dinner', em: '🍷', sheet: '1.Business', cell: 'L', needAttendee: true, share: true },
    { id: 'ent-drink', g: 'ent', ko: '접대-음료·활동 (Drink & Activity)', en: 'Ent-Drink & Activity', em: '🥃', sheet: '1.Business', cell: 'N', needAttendee: true },
    { id: 'golf-cart', g: 'ent', ko: '골프-카트 (Cart)', en: 'Golf-Cart', em: '⛳', sheet: '1.Business', cell: 'P', needAttendee: true, golf: true },
    { id: 'golf-caddie', g: 'ent', ko: '골프-캐디 (Caddie)', en: 'Golf-Caddie', em: '🏌️', sheet: '1.Business', cell: 'Q', needAttendee: true, golf: true },
    { id: 'golf-xgame', g: 'ent', ko: '골프-게임 외 (xGame)', en: 'Golf-xGame', em: '🎯', sheet: '1.Business', cell: 'R', needAttendee: true, golf: true },
    { id: 'ent-gift', g: 'ent', ko: '상품권 (GIFT & CARD)', en: 'Gift & Card', em: '🎁', sheet: '1.Business', cell: 'S', needAttendee: true },
    { id: 'ent-others', g: 'ent', ko: '기타 접대·경조 (OTHERS)', en: 'Ent-Others', em: '💐', sheet: '1.Business', cell: 'T', needAttendee: true },
    /* 1. 사내식대·차량·통신 — 1.Business + 1b.Lunch */
    { id: 'lunch', g: 'office', ko: '직원 점심 (1b)', en: 'Staff lunch (1b)', em: '🍱', sheet: '1b.Lunch', cell: 'B', kind: 'lunch', limit: 1, detail: '1b' },
    { id: 'bf', g: 'office', ko: '직원 아침 (Breakfast)', en: 'Staff breakfast', em: '☕', sheet: '1.Business', cell: 'V', limit: 1 },
    { id: 'fuel', g: 'office', ko: '주유 (FUEL)', en: 'Fuel', em: '⛽', sheet: '1.Business', cell: 'W', limit: 1 },
    { id: 'auto', g: 'office', ko: '차량유지 (AUTOMOBILE)', en: 'Automobile expenses', em: '🔧', sheet: '1.Business', cell: 'X', limit: 1 },
    { id: 'toll', g: 'office', ko: '통행료 (TOLL FEE)', en: 'Toll fee', em: '🛣️', sheet: '1.Business', cell: 'Y', limit: 1 },
    { id: 'parking', g: 'office', ko: '주차 (PARKING)', en: 'Parking', em: '🅿️', sheet: '1.Business', cell: 'Z', limit: 1 },
    { id: 'carwash', g: 'office', ko: '세차 (CAR WASH)', en: 'Car wash', em: '🧼', sheet: '1.Business', cell: 'AA', limit: 1 },
    { id: 'tel', g: 'office', ko: '통신 (TELEPHONE)', en: 'Telephone', em: '📞', sheet: '1.Business', cell: 'AB', limit: 1 },
    /* 2. 운영비 1 — 2.Ops_1 */
    { id: 'ops1-supplies', g: 'ops1', ko: '사무용품 (OFFICE SUPPLIES)', en: 'Office supplies', em: '📎', sheet: '2.Ops_1', cell: 'B', col2: 'C', haveDetail: true, limit: 1 },
    { id: 'ops1-training', g: 'ops1', ko: '교육 (TRAINING)', en: 'Training', em: '🎓', sheet: '2.Ops_1', cell: 'D', col2: 'E', haveDetail: true, limit: 1 },
    { id: 'ops1-team', g: 'ops1', ko: '팀빌딩 (TEAM BUILDING)', en: 'Team building', em: '🤝', sheet: '2.Ops_1', cell: 'F', col2: 'G', haveDetail: true, limit: 1 },
    { id: 'ops1-seminar', g: 'ops1', ko: '세미나 (SEMINAR)', en: 'Seminar expenses', em: '🗣️', sheet: '2.Ops_1', cell: 'H', col2: 'I', haveDetail: true, limit: 1 },
    { id: 'ops1-welfare', g: 'ops1', ko: '복리후생 (Welfare)', en: 'Welfare', em: '🎈', sheet: '2.Ops_1', cell: 'J', col2: 'K', haveDetail: true, limit: 1 },
    /* 3. 운영비 2 — 3.Ops_2 */
    { id: 'ops2-postage', g: 'ops2', ko: '우편·택배 (POSTAGE/COURIER)', en: 'Postage / courier', em: '📮', sheet: '3.Ops_2', cell: 'B', col2: 'C', haveDetail: true, limit: 1 },
    { id: 'ops2-dues', g: 'ops2', ko: '회비 (DUES)', en: 'Dues', em: '🧾', sheet: '3.Ops_2', cell: 'D', col2: 'E', haveDetail: true, limit: 1 },
    { id: 'ops2-club', g: 'ops2', ko: 'BYK 클럽 (BYK Club)', en: 'BYK Club', em: '🏅', sheet: '3.Ops_2', cell: 'F', col2: 'G', haveDetail: true, limit: 1 },
    { id: 'ops2-cleaning', g: 'ops2', ko: '청소비 (CLEANING)', en: 'Cleaning', em: '🧹', sheet: '3.Ops_2', cell: 'H', col2: 'I', haveDetail: true, limit: 1 },
    /* 해외출장 — Travel */
    { id: 'os-breakfast', g: 'os', ko: '해외-아침', en: 'Overseas-Breakfast', em: '🍳', sheet: 'Travel', cell: 'E', kind: 'os' },
    { id: 'os-lunch', g: 'os', ko: '해외-점심', en: 'Overseas-Lunch', em: '🍜', sheet: 'Travel', cell: 'F', kind: 'os' },
    { id: 'os-dinner', g: 'os', ko: '해외-저녁', en: 'Overseas-Dinner', em: '🍲', sheet: 'Travel', cell: 'G', kind: 'os' },
    { id: 'os-stay', g: 'os', ko: '해외-숙박 (Accmd.)', en: 'Overseas-Accommodation', em: '🛏️', sheet: 'Travel', cell: 'H', kind: 'os' },
    { id: 'os-trans', g: 'os', ko: '해외-교통 (Trans.)', en: 'Overseas-Transport', em: '🚌', sheet: 'Travel', cell: 'I', kind: 'os' },
    { id: 'os-others', g: 'os', ko: '해외-기타·출장수당 (Others)', en: 'Overseas-Others / per diem', em: '🧳', sheet: 'Travel', cell: 'J', kind: 'os' },
    /* 해외접대 — Entertainment */
    { id: 'os-ent', g: 'osent', ko: '해외접대 (Entertainment)', en: 'Overseas-Entertainment', em: '🥂', sheet: 'Entertainment', cell: 'F', kind: 'osent', needAttendee: true }
  ];
  BE.CATN = BE.CATS.length;   /* 화면·리포트 문구의 항목 수는 이 값만 쓴다 */
  BE.cat = function (id) {
    for (var i = 0; i < BE.CATS.length; i++) if (BE.CATS[i].id === id) return BE.CATS[i];
    return BE.CATS[BE.CATS.length - 1];
  };
  BE.catIndex = function (id) {
    for (var i = 0; i < BE.CATS.length; i++) if (BE.CATS[i].id === id) return i;
    return 999;
  };
  /* 엑셀 시트·열 순서 (요구사항 ②) */
  BE.sortBySheet = function (list) {
    return (list || []).slice().sort(function (a, b) {
      var ci = BE.catIndex(a.cat) - BE.catIndex(b.cat);
      if (ci) return ci;
      var k = (a.date || '') + ' ' + (a.time || '');
      var l = (b.date || '') + ' ' + (b.time || '');
      return k < l ? -1 : k > l ? 1 : 0;
    });
  };

  /* ───────── 무료 AI 제공자 ─────────
     모델은 제공자가 예고 없이 없앤다(예: Groq의 llama-4-scout·llama-3.3-70b 종료 → 404).
     그래서 모델은 하나가 아니라 목록으로 두고, 404/400(모델 없음)이면 다음 모델로 자동 폴백한다. */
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
  BE.pay = function (id) {
    for (var i = 0; i < BE.PAYS.length; i++) if (BE.PAYS[i].id === id) return BE.PAYS[i];
    return BE.PAYS[0];
  };
  BE.payShort = function (id) { var p = BE.pay(id); return BE.settings.lang === 'en' ? p.sen : p.sko; };

  /* 통화 — 엑셀 Button 시트의 통화 목록과 같은 14종 */
  BE.CURS = {
    KRW: { sym: '₩', dec: 0, ko: '대한민국 원', en: 'Korean won' },
    EUR: { sym: '€', dec: 2, ko: '유로', en: 'Euro' },
    USD: { sym: '$', dec: 2, ko: '미국 달러', en: 'US dollar' },
    CNY: { sym: '¥', dec: 2, ko: '중국 위안', en: 'Chinese yuan' },
    SGD: { sym: 'S$', dec: 2, ko: '싱가포르 달러', en: 'Singapore dollar' },
    JPY: { sym: '¥', dec: 0, ko: '일본 엔', en: 'Japanese yen' },
    THB: { sym: '฿', dec: 2, ko: '태국 바트', en: 'Thai baht' },
    MYR: { sym: 'RM', dec: 2, ko: '말레이시아 링깃', en: 'Malaysian ringgit' },
    IDR: { sym: 'Rp', dec: 0, ko: '인도네시아 루피아', en: 'Indonesian rupiah' },
    VND: { sym: '₫', dec: 0, ko: '베트남 동', en: 'Vietnamese dong' },
    PHP: { sym: '₱', dec: 2, ko: '필리핀 페소', en: 'Philippine peso' },
    GBP: { sym: '£', dec: 2, ko: '영국 파운드', en: 'Pound sterling' },
    HKD: { sym: 'HK$', dec: 2, ko: '홍콩 달러', en: 'Hong Kong dollar' },
    TWD: { sym: 'NT$', dec: 2, ko: '대만 달러', en: 'New Taiwan dollar' }
  };
  BE.CUR_ORDER = ['KRW', 'EUR', 'USD', 'CNY', 'SGD', 'JPY', 'THB', 'MYR', 'IDR', 'VND', 'PHP', 'GBP', 'HKD', 'TWD'];

  /* ───────── i18n ───────── */
  BE.I18N = {
    ko: {
      tabHome: '대시보드', tabList: '영수증', tabAdd: '추가', tabReport: '출력', tabSet: '설정',
      brandSub: '비용처리 엑셀 자동 입력',
      bundleTtl: '묶음', bundleSub: '카드를 눌러 묶음별로 보기',
      catTtl: '항목별 집계 (엑셀 순서)', bundleSumTtl: '묶음별 합계 (출장·프로젝트)', monthTtl: '월별 집계', warnTtl: '점검 필요', recentTtl: '최근 영수증',
      kCount: '영수증', kTotal: '총 지출(원화)', kMonth: '이번 달', kWarn: '점검 필요',
      capTtl: '영수증 촬영·업로드', capCam: '카메라 촬영', capCamS: '영수증을 바로 찍기',
      capUp: '사진 업로드', capUpS: '여러 장 한 번에', capMan: '직접 입력', capManS: '사진 없이 기록',
      draftTtl: '작성 대기', draftSub: '눌러서 내용 입력',
      repTtl: '보고서 범위', from: '시작일', to: '종료일', bundleF: '묶음',
      repImgsL: '영수증 사진 첨부 (A4 4개/페이지)', btnPrint: '출력 / PDF 저장',
      repOrder: '정리 방식', ordCat: '엑셀 시트·항목 순서 → 일자별', ordDate: '전체 일자별',
      summaryByCat: '1. 항목별 요약 (%N개 항목)', detailByCat: '2. 항목별 상세 (일자순)',
      btnShare: '메일·공유 (HTML+CSV)', btnMailto: '메일앱 열기', btnHtml: 'HTML 리포트',
      btnExcel: '엑셀(.xlsx) 내려받기', excelNoTpl: '엑셀 양식을 먼저 등록하세요 (설정 → 엑셀 양식)',
      previewTtl: '미리보기',
      setProfile: '작성자 정보', setName: '이름', setComp: '회사', setDept: '부서', setPay: '기본 결제수단', setCur: '기본 통화',
      setRates: '환율 (원화 환산)', ratesRefresh: '환율 새로고침', setAI: 'AI 자동 인식·정리 (무료 API)', aiProv: '제공자',
      setLimits: '항목별 1건 한도 (규정 점검)', setBundles: '묶음 관리', setData: '데이터', setAbout: '정보',
      add: '추가', backup: '백업(JSON)', restore: '복원', wipe: '전체 삭제',
      fDate: '일자', fTime: '시간', fCat: '항목 (%N종)', fCur: '통화', fAmount: '금액',
      fPurpose: '사용목적 (거래처·사유)', fAttendees: '참석자 (고객·외부 인원)',
      fPay: '결제수단', fBundle: '묶음', fNote: '비고', checkTtl: '자동 점검',
      groupTtl: '통합 그룹 (같은 날짜·시간대·목적)', groupSumTtl: '통합 그룹 합산', groupBadge: '통합',
      groupNone: '같은 날짜·비슷한 시간대(±2시간)·같은 목적의 영수증이 2건 이상이면 자동으로 묶여 합산됩니다.',
      groupPts: '건 · 합산', gCats: '항목', gItems: '건',
      aiTtl: 'AI 자동 정리 (무료 API)', aiGetKey: '무료 키 발급', aiSaved: '저장됨', aiNoKey: '키 없음 — 규칙 기반으로 동작',
      aiAuto: '사진을 추가하면 AI가 자동으로 읽기 (기본 켜짐)', aiFill: 'AI 영수증 자동 입력',
      aiReading: '🔍 영수증 읽는 중...', aiReadDone: '영수증을 읽었습니다 — 내용을 확인하세요.',
      aiNoKeyHint: '⚙ 설정 또는 아래에 무료 AI 키를 붙여넣으면 영수증을 올리자마자 자동 입력됩니다.',
      aiRetry: '🔄 영수증 다시 읽기', noPurpose: '사용목적 미입력',
      aiErrTtl: 'AI 영수증 읽기가 실패했습니다',
      aiErrHintKey: '키가 틀렸거나 만료되었습니다. 설정에서 키를 다시 붙여넣어 주세요.',
      aiErrHintModel: 'AI 제공자가 이 모델을 없앴습니다. 앱이 자동으로 다른 모델을 시도합니다.',
      aiErrHintQuota: '무료 등급의 분당 사용량을 넘었습니다. 1분에 영수증 3장 정도까지 가능하니 잠시 뒤 다시 시도해 주세요.',
      aiErrHintImg: '사진을 읽지 못했습니다. 다시 찍거나 JPG로 저장해 올려 주세요.',
      aiErrHintNet: '네트워크가 불안정합니다. 연결을 확인하고 다시 시도해 주세요.',
      aiErrDetail: '상세', aiErrRetry: '다시 읽기', aiErrPaste: '키 바로 붙여넣기', aiErrSave: '저장',
      aiRateInfo: 'Groq 무료 등급은 1분에 영수증 3장 정도까지 읽습니다. 여러 장은 나눠 올리면 안정적입니다.',
      aiModelLabel: '모델', aiModelAuto: '자동 선택',
      verLabel: '버전',
      aiGroupBtn: 'AI 자동 정리·묶음', aiGroupUndo: 'AI 정리 해제',
      aiNeedKey: '무료 AI 키가 없어 규칙 기반(같은 날짜·±2시간·같은 목적)으로 묶었습니다.',
      aiWorking: 'AI가 정리하는 중…', aiFail: 'AI 정리 실패 — 규칙 기반 묶음을 유지합니다',
      aiApplied: 'AI가 묶었습니다', aiUndone: 'AI 정리를 해제하고 규칙 기반으로 되돌렸습니다',
      sampleFill: '샘플 데이터 채우기', sampleDel: '샘플만 지우기',
      sampleHint: '인쇄 미리보기·PDF 확인용 예시 영수증 16건을 넣습니다. “샘플만 지우기”로 한 번에 삭제할 수 있습니다.',
      save: '저장', del: '삭제', cancel: '취소', close: '닫기',
      entTtl: '접대비 월별 누적', entHint: '접대비 항목(아침·점심·저녁·음료)만 모은 월별 누적입니다. 월마감 아카이브의 과거 달도 함께 합산됩니다.',
      entYear: '올해 누적', entAll: '전체 누적', entThisMonth: '이번 달', entCount: '접대 건수',
      entLunch: '점심', entDinner: '저녁', entDrink: '음료', entShareTtl: '항목별 비중 (전체 누적)',
      entNone: '아직 접대비 영수증이 없습니다. [추가]에서 접대 항목을 넣으면 여기에 월별로 쌓입니다.',
      entArchBadge: '마감',
      arTtl: '월마감 · 아카이브', arSave: '월마감 · 저장 및 리셋',
      arHint: '마감한 달은 이 기기(암호화된 IndexedDB)에 보관되고, 언제든 열람·재출력(PDF)·JSON 백업할 수 있습니다.',
      arEmpty: '아직 마감한 달이 없습니다. 위에서 달을 골라 [월마감]을 누르면 %N개 항목 요약이 아카이브에 저장됩니다.',
      arView: '보기', arPrint: '재출력', arDel: '아카이브 삭제', arSaveN: '마감 저장',
      draftClear: '대기 전체 삭제', draftDel: '대기 삭제', draftNone: '대기 중인 영수증이 없습니다.',
      resetAll: '전체 Reset',
      resetWarn: '되돌릴 수 없습니다. 필요한 자료는 먼저 백업(JSON)해 두세요.',
      ovClear: '라이브 목록으로',
      /* 잠금·보안 */
      lockSetupTtl: '앱 잠금 설정', lockSetupLead: '이 기기의 영수증·엑셀 양식·AI 키를 PIN으로 암호화합니다. PIN은 복구할 수 없으니 꼭 기억하세요.',
      lockTtl: '잠금', lockLead: 'PIN을 입력하면 잠금이 풀립니다.', lockOpen: '잠금 해제', lockNow: '지금 잠그기',
      lockBadPin: 'PIN이 맞지 않습니다.', lockPinShort: 'PIN은 6자리 이상 숫자로 정하세요.', lockPinDiff: 'PIN 확인이 일치하지 않습니다.',
      lockWait: '잠시 후 다시 시도하세요.', lockReset: 'PIN을 잊었습니까? 이 기기의 데이터를 지우고 새로 시작합니다.',
      secTtl: '보안', secChange: 'PIN 변경', secAuto: '자동 잠금 (분)', secAutoOff: '사용 안 함',
      secOn: '영수증·양식·설정이 PIN으로 암호화되어 이 기기에만 저장됩니다.',
      tplTtl: '엑셀 양식 (.xlsx)', tplPick: '엑셀 양식 등록', tplReplace: '양식 교체', tplDel: '양식 삭제',
      tplNone: '아직 등록된 양식이 없습니다. 본인의 엑셀 파일을 이 기기에서 골라 등록하세요.',
      tplHint: '등록한 파일은 이 기기의 암호화 저장소에만 남고, 어디에도 전송·업로드되지 않습니다.',
      tplLoaded: '등록됨', tplStaff: '직원 명단', tplSheets: '시트',
      tplBad: '이 파일에서 필요한 시트(0.Report, 1.Business, 1b.Lunch …)를 찾지 못했습니다.',
      tplNeed: '엑셀 양식을 등록해야 .xlsx로 내려받을 수 있습니다.'
    },
    en: {
      tabHome: 'Dashboard', tabList: 'Receipts', tabAdd: 'Add', tabReport: 'Export', tabSet: 'Settings',
      brandSub: 'Auto-fill your expense Excel report',
      bundleTtl: 'Bundles', bundleSub: 'Tap a chip to filter',
      catTtl: 'By category (Excel order)', bundleSumTtl: 'By bundle (trip / project)', monthTtl: 'By month', warnTtl: 'Needs attention', recentTtl: 'Recent receipts',
      kCount: 'Receipts', kTotal: 'Total (KRW)', kMonth: 'This month', kWarn: 'Checks',
      capTtl: 'Capture / upload receipts', capCam: 'Camera', capCamS: 'Photograph a receipt',
      capUp: 'Upload photos', capUpS: 'Several at once', capMan: 'Manual entry', capManS: 'No photo needed',
      draftTtl: 'Drafts', draftSub: 'Tap to fill in',
      repTtl: 'Report range', from: 'From', to: 'To', bundleF: 'Bundle',
      repImgsL: 'Attach receipt photos (A4, 4 per page)', btnPrint: 'Print / Save PDF',
      repOrder: 'Grouping', ordCat: 'Excel sheet & column order → date', ordDate: 'All by date',
      summaryByCat: '1. Totals by category (%N)', detailByCat: '2. Category detail (by date)',
      btnShare: 'Mail · share (HTML+CSV)', btnMailto: 'Open mail app', btnHtml: 'HTML report',
      btnExcel: 'Download .xlsx', excelNoTpl: 'Register an Excel form first (Settings → Excel form)',
      previewTtl: 'Preview',
      setProfile: 'Author', setName: 'Name', setComp: 'Company', setDept: 'Department', setPay: 'Default payment', setCur: 'Default currency',
      setRates: 'Exchange rates (to KRW)', ratesRefresh: 'Refresh rates', setAI: 'AI reading & organizing (free API)', aiProv: 'Provider',
      setLimits: 'Per-receipt limit (policy check)', setBundles: 'Bundles', setData: 'Data', setAbout: 'About',
      add: 'Add', backup: 'Backup (JSON)', restore: 'Restore', wipe: 'Delete all',
      fDate: 'Date', fTime: 'Time', fCat: 'Category (%N)', fCur: 'Currency', fAmount: 'Amount',
      fPurpose: 'Purpose (client · reason)', fAttendees: 'Attendees (client / external)',
      fPay: 'Payment', fBundle: 'Bundle', fNote: 'Note', checkTtl: 'Automatic checks',
      groupTtl: 'Grouped receipts (same day · time · purpose)', groupSumTtl: 'Group totals', groupBadge: 'Group',
      groupNone: 'Receipts on the same date, within 2 hours, with the same purpose are grouped and summed automatically (2 or more).',
      groupPts: 'items · total', gCats: 'Category', gItems: 'items',
      aiTtl: 'AI organizing (free API)', aiGetKey: 'Get a free key', aiSaved: 'Saved', aiNoKey: 'No key — rule-based only',
      aiAuto: 'Read photos with AI automatically (on by default)', aiFill: 'AI auto-fill',
      aiReading: '🔍 Reading receipt...', aiReadDone: 'Receipt read — please check the fields.',
      aiNoKeyHint: '⚙ Add a free AI key in Settings and every photo you add is filled in automatically.',
      aiRetry: '🔄 Read receipt again', noPurpose: 'No purpose yet',
      aiErrTtl: 'AI could not read the receipt',
      aiErrHintKey: 'The key is wrong or expired. Paste it again in Settings.',
      aiErrHintModel: 'The AI provider retired this model. The app tries the next model automatically.',
      aiErrHintQuota: 'The free-tier per-minute limit was reached (about 3 receipts a minute). Try again in a moment.',
      aiErrHintImg: 'The photo could not be read. Retake it or upload a JPG.',
      aiErrHintNet: 'The network is unstable. Check the connection and retry.',
      aiErrDetail: 'Details', aiErrRetry: 'Retry', aiErrPaste: 'Paste a key', aiErrSave: 'Save',
      aiRateInfo: 'Groq free tier reads about 3 receipts a minute.',
      aiModelLabel: 'Model', aiModelAuto: 'auto',
      verLabel: 'Version',
      aiGroupBtn: 'AI organize & group', aiGroupUndo: 'Undo AI groups',
      aiNeedKey: 'No free AI key, so receipts were grouped by rule (same date, ±2h, same purpose).',
      aiWorking: 'AI is organizing…', aiFail: 'AI organizing failed — keeping rule-based groups',
      aiApplied: 'Grouped by AI', aiUndone: 'AI groups removed — back to rules',
      sampleFill: 'Load sample data', sampleDel: 'Delete samples',
      sampleHint: 'Loads 16 example receipts for print/PDF preview; remove them all with “Delete samples”.',
      save: 'Save', del: 'Delete', cancel: 'Cancel', close: 'Close',
      entTtl: 'Entertainment by month', entHint: 'Monthly running totals for the Entertainment meal categories only.',
      entYear: 'This year', entAll: 'All time', entThisMonth: 'This month', entCount: 'Ent. items',
      entLunch: 'Lunch', entDinner: 'Dinner', entDrink: 'Drink', entShareTtl: 'Share by category (all time)',
      entNone: 'No Entertainment receipts yet.',
      entArchBadge: 'closed',
      arTtl: 'Month close · archive', arSave: 'Close month · save & reset',
      arHint: 'A closed month is kept on this device (encrypted IndexedDB) and can be opened, re-printed or backed up.',
      arEmpty: 'No closed months yet.',
      arView: 'Open', arPrint: 'Re-print', arDel: 'Delete archive', arSaveN: 'Close month',
      draftClear: 'Delete all drafts', draftDel: 'Delete draft', draftNone: 'No drafts.',
      resetAll: 'Full reset',
      resetWarn: 'This cannot be undone. Back up (JSON) first if you need the data.',
      ovClear: 'Back to live list',
      lockSetupTtl: 'App lock', lockSetupLead: 'Receipts, the Excel form and AI keys are encrypted with your PIN on this device. The PIN cannot be recovered — keep it safe.',
      lockTtl: 'Locked', lockLead: 'Enter your PIN to unlock.', lockOpen: 'Unlock', lockNow: 'Lock now',
      lockBadPin: 'Wrong PIN.', lockPinShort: 'Use at least 6 digits.', lockPinDiff: 'PINs do not match.',
      lockWait: 'Try again in a moment.', lockReset: 'Forgot the PIN? Erase this device\'s data and start over.',
      secTtl: 'Security', secChange: 'Change PIN', secAuto: 'Auto-lock (minutes)', secAutoOff: 'Off',
      secOn: 'Receipts, template and settings are PIN-encrypted on this device only.',
      tplTtl: 'Excel form (.xlsx)', tplPick: 'Register Excel form', tplReplace: 'Replace form', tplDel: 'Delete form',
      tplNone: 'No form registered yet. Pick your own .xlsx file on this device.',
      tplHint: 'The file stays in this device\'s encrypted store; it is never uploaded.',
      tplLoaded: 'Registered', tplStaff: 'Staff names', tplSheets: 'sheets',
      tplBad: 'Required sheets (0.Report, 1.Business, 1b.Lunch …) were not found in this file.',
      tplNeed: 'Register an Excel form to download .xlsx.'
    }
  };

  /* ───────── 설정 ───────── */
  BE.t = function (k) {
    var L = BE.I18N[BE.settings.lang] || BE.I18N.ko;
    return String(L[k] || BE.I18N.ko[k] || k).replace(/%N/g, BE.CATN);
  };
  BE.lab = function (obj) { return (obj && obj[BE.settings.lang]) || (obj && obj.ko) || ''; };

  BE.DEFAULT_LIMITS = (function () {
    var o = {};
    BE.CATS.forEach(function (c) { o[c.id] = 0; });
    return o;
  })();

  BE.defaultSettings = function () {
    return {
      lang: 'ko',
      author: '',
      company: '',
      dept: '',
      pay: 'corp',
      currency: 'KRW',
      rates: { KRW: 1, USD: 1380, EUR: 1490, CNY: 190, SGD: 1030, JPY: 9.3, THB: 39, MYR: 310, IDR: 0.086, VND: 0.055, PHP: 24, GBP: 1750, HKD: 177, TWD: 43 },
      ratesAt: '',
      limits: JSON.parse(JSON.stringify(BE.DEFAULT_LIMITS)),
      bundles: [],
      roster: [],
      template: null,      /* {name, sheets:[], rosterN, savedAt, size} — 파일 자체는 암호화해 kv에 저장 */
      api: { provider: 'gemini', gemini: '', openai: '', groq: '', openrouter: '' },
      autoAI: true,
      autoAIV: 1,
      includeImages: true,
      reportMode: 'cat',
      autoLockMin: 5
    };
  };
  BE.settings = BE.defaultSettings();

  BE.ensureLimits = function (s) {
    if (!s.limits || typeof s.limits !== 'object') s.limits = {};
    BE.CATS.forEach(function (c) { if (s.limits[c.id] === undefined) s.limits[c.id] = 0; });
    return s;
  };

  /* ───────── 암호화 저장소 (PIN → PBKDF2 → AES-GCM) ───────── */
  var DBNAME = 'bizexpense', DBVER = 3;   /* v3: kv(meta/settings/template) + 암호문 레코드 */
  BE.db = null;
  BE.ITER = 210000;
  var AAD = 'bizexpense/v1';
  var META = 'meta', SETTINGS = 'settings', TEMPLATE = 'template';
  var VERIFY_TEXT = 'bizexpense-vault-v1';

  var V = BE.VAULT = { key: null, salt: null, unlocked: false, hasMeta: false, lastActive: 0 };

  function subtle() {
    var c = (typeof crypto !== 'undefined' && crypto) ? crypto : (window.crypto || null);
    if (!c || !c.subtle) throw new Error('Web Crypto unavailable');
    return c.subtle;
  }
  function rnd(n) {
    var b = new Uint8Array(n);
    var c = (typeof crypto !== 'undefined' && crypto) ? crypto : window.crypto;
    c.getRandomValues(b);
    return b;
  }
  function te(s) { return new TextEncoder().encode(String(s)); }
  function td(b) { return new TextDecoder().decode(b); }
  function b64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  function unb64(s) {
    var bin = atob(String(s || '')), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  async function derive(pin, salt, iter) {
    var base = await subtle().importKey('raw', te(String(pin)), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: iter || BE.ITER, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }
  async function encBytes(bytes) {
    if (!V.key) throw new Error('locked');
    var iv = rnd(12);
    var ct = await subtle().encrypt({ name: 'AES-GCM', iv: iv, additionalData: te(AAD) }, V.key, bytes);
    return { iv: iv, ct: new Uint8Array(ct) };
  }
  async function decBytes(rec) {
    if (!V.key) throw new Error('locked');
    var plain = await subtle().decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(rec.iv), additionalData: te(AAD) }, V.key, new Uint8Array(rec.ct)
    );
    return new Uint8Array(plain);
  }
  BE.encJSON = async function (obj) { return encBytes(te(JSON.stringify(obj))); };
  BE.decJSON = async function (rec) { return JSON.parse(td(await decBytes(rec))); };
  BE.vaultReady = function () { return !!(V.key && V.unlocked); };

  /* 최초 실행 — PIN 설정 */
  BE.setupPIN = async function (pin) {
    await BE.openDB();
    if (await kvGet(META)) throw new Error('already');
    var salt = rnd(16);
    V.salt = salt;
    V.key = await derive(pin, salt, BE.ITER);
    var ver = await encBytes(te(VERIFY_TEXT));
    await kvPut({ k: META, v: 1, iter: BE.ITER, salt: b64(salt), iv: ver.iv, ct: ver.ct, createdAt: Date.now() });
    V.unlocked = true; V.hasMeta = true;
    return true;
  };

  /* 잠금 해제 */
  BE.unlockVault = async function (pin) {
    await BE.openDB();
    var m = await kvGet(META);
    if (!m) throw new Error('nometa');
    var salt = unb64(m.salt);
    var key = await derive(pin, salt, m.iter || BE.ITER);
    var prev = V.key;
    V.key = key; V.salt = salt;
    try {
      var t = td(await decBytes(m));
      if (t !== VERIFY_TEXT) throw new Error('bad');
    } catch (e) {
      V.key = prev && prev !== key ? null : null;
      V.key = null; V.unlocked = false;
      throw new Error('badpin');
    }
    V.unlocked = true; V.hasMeta = true;
    return true;
  };
  BE.lockVault = function () {
    V.key = null; V.unlocked = false;
    BE.settings = BE.defaultSettings();
  };
  BE.hasVault = async function () {
    try { await BE.openDB(); return !!(await kvGet(META)); } catch (e) { return false; }
  };
  BE.wipeVault = async function () {
    try { await BE.openDB(); } catch (e) { return; }
    var stores = ['kv', 'receipts', 'images', 'archives'];
    for (var i = 0; i < stores.length; i++) { try { await BE.dbClear(stores[i]); } catch (e) { } }
    V.key = null; V.unlocked = false; V.hasMeta = false;
  };
  /* PIN 변경 — 모든 레코드를 새 키로 다시 암호화 */
  BE.rekey = async function (newPin) {
    if (!BE.vaultReady()) throw new Error('locked');
    var dump = { kv: [], receipts: [], images: [], archives: [] };
    for (var s of ['kv', 'receipts', 'images', 'archives']) {
      var rows = await BE.dbAll(s);
      for (var r of rows) {
        if (!r || !r.iv) { dump[s].push({ raw: r }); continue; }
        var plain = await decBytes(r);
        dump[s].push({
          key: s === 'kv' ? r.k : (s === 'archives' ? r.month : r.id), plain: plain, type: r.type || '',
          meta: { name: r.name, size: r.size, savedAt: r.savedAt, u: r.u }
        });
      }
    }
    var salt = rnd(16);
    var key = await derive(newPin, salt, BE.ITER);
    var oldKey = V.key;
    V.key = key;
    var ver = await encBytes(te(VERIFY_TEXT));
    try {
      for (var st of ['kv', 'receipts', 'images', 'archives']) {
        for (var it of dump[st]) {
          if (it.raw) { await BE.dbPut(st, it.raw); continue; }
          var e = await encBytes(it.plain);
          var rec = { v: 1, iv: e.iv, ct: e.ct };
          if (st === 'kv') rec.k = it.key;
          else if (st === 'archives') rec.month = it.key;
          else rec.id = it.key;
          if (it.type) rec.type = it.type;
          if (it.meta) {
            if (it.meta.name !== undefined) rec.name = it.meta.name;
            if (it.meta.size !== undefined) rec.size = it.meta.size;
            if (it.meta.savedAt !== undefined) rec.savedAt = it.meta.savedAt;
            if (it.meta.u !== undefined) rec.u = it.meta.u;
          }
          await BE.dbPut(st, rec);
        }
      }
      await kvPut({ k: META, v: 1, iter: BE.ITER, salt: b64(salt), iv: ver.iv, ct: ver.ct, createdAt: Date.now(), rotatedAt: Date.now() });
    } catch (e) {
      V.key = oldKey;
      throw e;
    }
    V.salt = salt;
    return true;
  };

  /* ───────── IndexedDB ───────── */
  BE.openDB = function () {
    return new Promise(function (res, rej) {
      if (BE.db) return res(BE.db);
      var req = indexedDB.open(DBNAME, DBVER);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('receipts')) db.createObjectStore('receipts', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('archives')) db.createObjectStore('archives', { keyPath: 'month' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'k' });
      };
      req.onsuccess = function () { BE.db = req.result; res(BE.db); };
      req.onerror = function () { rej(req.error || new Error('IndexedDB open failed')); };
    });
  };
  function txs(store, mode) {
    return BE.openDB().then(function (db) { return db.transaction(store, mode).objectStore(store); });
  }
  function wrap(req) {
    return new Promise(function (res, rej) {
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error); };
    });
  }
  BE.dbAll = function (store) { return txs(store, 'readonly').then(function (st) { return wrap(st.getAll()); }); };
  BE.dbPut = function (store, val) { return txs(store, 'readwrite').then(function (st) { return wrap(st.put(val)); }); };
  BE.dbGet = function (store, id) { return txs(store, 'readonly').then(function (st) { return wrap(st.get(id)); }); };
  BE.dbDel = function (store, id) { return txs(store, 'readwrite').then(function (st) { return wrap(st.delete(id)); }); };
  BE.dbClear = function (store) { return txs(store, 'readwrite').then(function (st) { return wrap(st.clear()); }); };

  function kvGet(k) { return BE.dbGet('kv', k); }
  function kvPut(o) { return BE.dbPut('kv', o); }

  /* ───────── 영수증 (암호화 레코드) ───────── */
  BE.putReceipt = async function (rec) {
    var e = await BE.encJSON(rec);
    await BE.dbPut('receipts', { id: rec.id, v: 1, iv: e.iv, ct: e.ct, u: Date.now() });
    return rec;
  };
  BE.loadReceipts = async function () {
    var rows = await BE.dbAll('receipts');
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || !r.iv) continue;   /* 평문 잔여 레코드는 마이그레이션에서 처리 */
      try { out.push(await BE.decJSON(r)); } catch (e) { }
    }
    return out;
  };
  BE.loadArchives = async function () {
    var rows = await BE.dbAll('archives');
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || !r.iv) continue;
      try { out.push(await BE.decJSON(r)); } catch (e) { }
    }
    return out;
  };
  BE.putArchive = async function (a) {
    var e = await BE.encJSON(a);
    await BE.dbPut('archives', { month: a.month, v: 1, iv: e.iv, ct: e.ct, savedAt: a.savedAt || Date.now() });
    return a;
  };

  /* 이미지: 암호화해 저장, 필요할 때 복호화해 Blob으로 */
  BE.putImage = async function (id, blob) {
    var buf = new Uint8Array(await blob.arrayBuffer());
    var e = await encBytes(buf);
    await BE.dbPut('images', { id: id, v: 1, iv: e.iv, ct: e.ct, type: blob.type || 'image/jpeg', t: Date.now() });
  };
  BE.getImage = async function (id) {
    var o = await BE.dbGet('images', id);
    if (!o) return null;
    if (o.blob instanceof Blob) return o.blob;   /* 마이그레이션 전 평문 */
    if (!o.iv) return null;
    try {
      var bytes = await decBytes(o);
      return new Blob([bytes], { type: o.type || 'image/jpeg' });
    } catch (e) { return null; }
  };
  BE.delImage = function (id) { return BE.dbDel('images', id); };

  /* ───────── 설정 (암호화 kv) ───────── */
  var saveTimer = null, saveChain = Promise.resolve();
  BE.loadSettings = async function () {
    var s = BE.defaultSettings();
    var rec = await kvGet(SETTINGS);
    if (rec && rec.iv) {
      try {
        var o = await BE.decJSON(rec);
        if (o && typeof o === 'object') Object.keys(s).forEach(function (k) { if (o[k] !== undefined) s[k] = o[k]; });
      } catch (e) { }
    }
    if (!s.rates || typeof s.rates !== 'object') s.rates = BE.defaultSettings().rates;
    BE.ensureLimits(s);
    if (!Array.isArray(s.bundles)) s.bundles = [];
    if (!Array.isArray(s.roster)) s.roster = [];
    if (!s.api) s.api = { provider: 'gemini', gemini: '', openai: '', groq: '', openrouter: '' };
    BE.settings = s;
    return s;
  };
  BE.flushSettings = async function () {
    if (!BE.vaultReady()) return;
    clearTimeout(saveTimer);
    try {
      var enc = await BE.encJSON(BE.settings);
      await kvPut({ k: SETTINGS, v: 1, iv: enc.iv, ct: enc.ct, u: Date.now() });
    } catch (err) { }
  };
  BE.saveSettings = function () {
    if (!BE.vaultReady()) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveChain = saveChain.then(async function () {
        try {
          var e = await BE.encJSON(BE.settings);
          await kvPut({ k: SETTINGS, v: 1, iv: e.iv, ct: e.ct, u: Date.now() });
        } catch (err) { }
      });
    }, 150);
  };

  /* ───────── 엑셀 양식 (암호화 저장) ───────── */
  BE.getTemplateBytes = async function () {
    var rec = await kvGet(TEMPLATE);
    if (!rec || !rec.iv) return null;
    var bytes = await decBytes(rec);
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  };
  BE.saveTemplate = async function (name, bytes, meta) {
    var e = await encBytes(new Uint8Array(bytes));
    await kvPut({ k: TEMPLATE, v: 1, iv: e.iv, ct: e.ct, name: name || '', size: bytes.byteLength || 0, savedAt: Date.now() });
    BE.settings.template = {
      name: name || '', size: bytes.byteLength || 0, savedAt: BE.today(),
      sheets: (meta && meta.sheets) || [], rosterN: (meta && meta.roster) ? meta.roster.length : 0
    };
    if (meta && Array.isArray(meta.roster)) BE.settings.roster = meta.roster.slice();
    if (meta && meta.department && !BE.settings.dept) BE.settings.dept = meta.department;
    BE.saveSettings();
  };
  BE.deleteTemplate = async function () {
    await BE.dbDel('kv', TEMPLATE);
    BE.settings.template = null;
    BE.settings.roster = [];
    BE.saveSettings();
  };

  /* ───────── 평문 레거시 데이터 마이그레이션 (v2 → 암호화) ───────── */
  BE.migratePlaintext = async function () {
    if (!BE.vaultReady()) return { moved: 0 };
    var moved = 0;
    try {
      var ls = localStorage.getItem('be_settings_v1');
      if (ls) {
        try {
          var o = JSON.parse(ls);
          if (o && typeof o === 'object' && !(await kvGet(SETTINGS))) {
            var cur = BE.settings;
            Object.keys(cur).forEach(function (k) { if (o[k] !== undefined) cur[k] = o[k]; });
            BE.ensureLimits(cur);
            var e = await BE.encJSON(cur);
            await kvPut({ k: SETTINGS, v: 1, iv: e.iv, ct: e.ct, u: Date.now() });
            moved++;
          }
        } catch (e2) { }
        localStorage.removeItem('be_settings_v1');
      }
    } catch (e) { }
    for (var st of ['receipts', 'archives', 'images']) {
      var rows = await BE.dbAll(st);
      for (var r of rows) {
        if (!r || r.iv) continue;
        try {
          if (st === 'images') {
            if (!(r.blob instanceof Blob)) continue;
            await BE.putImage(r.id, r.blob);
          } else {
            var rec = st === 'archives' ? r : r;
            var enc = await BE.encJSON(rec);
            var put = { v: 1, iv: enc.iv, ct: enc.ct };
            if (st === 'archives') put.month = rec.month; else put.id = rec.id;
            await BE.dbPut(st, put);
          }
          moved++;
        } catch (e3) { }
      }
    }
    return { moved: moved };
  };

  /* ───────── 숫자·날짜 ───────── */
  BE.n = function (v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  };
  BE.round = function (v, d) { var m = Math.pow(10, d); return Math.round(v * m) / m; };
  BE.fmtNum = function (v, d) {
    var n = Number(v) || 0;
    return n.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  BE.money = function (krw) { return '₩' + BE.fmtNum(Math.round(Number(krw) || 0), 0); };
  BE.curMoney = function (amount, cur) {
    var c = BE.CURS[cur] || BE.CURS.KRW;
    return c.sym + BE.fmtNum(Number(amount) || 0, c.dec);
  };
  BE.today = function () { return BE.ymd(new Date()); };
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
    if (BE.settings.lang === 'en') return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });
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
  /* 마일리지 — 엑셀 1c.Mileage와 같이 (종료 km − 시작 km) × 500원 */
  BE.MILEAGE_RATE = 500;
  BE.kmOf = function (r) {
    var s = BE.n(r && r.kmStart), e = BE.n(r && r.kmEnd);
    var km = e > s ? e - s : 0;
    return km;
  };
  BE.mileageAmount = function (r) { return BE.kmOf(r) * BE.MILEAGE_RATE; };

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
  BE.normPurpose = function (s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '').replace(/[.,;:·…]+$/, '');
  };
  BE.groupTimeLabel = function (g) {
    if (!g) return '';
    if (g.start == null) return BE.settings.lang === 'en' ? 'no time' : '시간 미기록';
    if (g.end == null || g.end === g.start) return BE.hmOf(g.start);
    return BE.hmOf(g.start) + '–' + BE.hmOf(g.end);
  };
  BE.groupReceipts = function (list) {
    var aiBuckets = {}, aiOrder = [], plain = [];
    (list || []).forEach(function (r) {
      if (!r || r.draft) return;
      if (r.aiGid) {
        if (!aiBuckets[r.aiGid]) { aiBuckets[r.aiGid] = []; aiOrder.push(r.aiGid); }
        aiBuckets[r.aiGid].push(r);
      } else plain.push(r);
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
      if (!buckets[key]) { buckets[key] = { key: key, date: r.date || '', purpose: r.purpose || '', items: [] }; order.push(key); }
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
        if (last && m - last.s <= BE.GROUP_WINDOW_MIN) { last.items.push(r); last.e = Math.max(last.e, m); }
        else clusters.push({ s: m, e: m, items: [r] });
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

  /* ───────── 자동 점검 (한도는 사용자가 설정한 값만 사용) ───────── */
  BE.chkNo = function (r, all) {
    var list = [];
    var c = BE.cat(r.cat);
    var amount = c.kind === 'mileage' ? BE.mileageAmount(r) : BE.n(r.amount);
    if (!r.date) list.push({ lv: 'warn', ko: '일자가 없습니다.', en: 'Date is missing.' });
    if (!amount) list.push({ lv: 'warn', ko: '금액이 0원입니다.', en: 'Amount is 0.' });
    if (!r.purpose || !r.purpose.trim()) list.push({ lv: 'warn', ko: '사용목적(거래처·사유)이 비어 있습니다.', en: 'Purpose is empty.' });

    var krw = BE.toKRW(amount, r.cur, r.rate);
    var lim = BE.n(BE.settings.limits[r.cat]);
    if (lim > 0 && krw > lim) {
      list.push({
        lv: 'warn',
        ko: '한도 초과: ' + BE.lab(c) + ' 1건 한도 ' + BE.money(lim) + ' (이 건 ' + BE.money(krw) + ')',
        en: 'Over limit: ' + BE.lab(c) + ' ' + BE.money(lim) + ' per receipt (this ' + BE.money(krw) + ')'
      });
    }
    if (c.kind === 'mileage' && (!BE.n(r.kmStart) || !BE.n(r.kmEnd))) {
      list.push({ lv: 'warn', ko: '마일리지는 시작·종료 km를 모두 적어야 합니다.', en: 'Mileage needs both start and end km.' });
    }
    if (c.kind === 'lunch' && (!r.lunchNames || !r.lunchNames.length)) {
      list.push({ lv: 'warn', ko: '직원 점심은 함께 식사한 인원을 체크해야 합니다 (1b.Lunch).', en: 'Select the staff who joined lunch (1b.Lunch).' });
    }
    if (c.needAttendee && (!r.attendees || !r.attendees.trim())) {
      list.push({ lv: 'warn', ko: BE.lab(c) + '는 참석자(고객·외부 인원)를 적어야 합니다.', en: BE.lab(c) + ' requires attendee names.' });
    }
    if (c.g === 'local' && c.kind !== 'mileage' && (!r.customer || !r.customer.trim())) {
      list.push({ lv: 'info', ko: '국내출장은 1a.Customer_Details의 고객사·담당자를 함께 적으면 좋습니다.', en: 'Add the customer and contact for 1a.Customer_Details.' });
    }
    var hour = parseInt(String(r.time || '12:00').slice(0, 2), 10);
    if (c.g === 'ent' || c.g === 'osent') {
      if ((hour >= 22 || hour < 6) && (!r.purpose || r.purpose.length < 6)) {
        list.push({ lv: 'info', ko: '심야 결제입니다. 사용목적을 구체적으로 적어 주세요.', en: 'Late-night expense — describe the purpose in detail.' });
      }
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

  /* ───────── 이미지 리사이즈 (iPhone Safari 대응) ───────── */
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
      setTimeout(function () {
        if (done) return;
        try { finish(BE.dataURLtoBlob(cv.toDataURL('image/jpeg', quality))); } catch (e) { finish(null); }
      }, 2500);
    });
  };
  BE.loadImageForCanvas = function (file) {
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
      img.onload = function () {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) { URL.revokeObjectURL(url); rej(new Error('empty image')); return; }
        res({ source: img, w: w, h: h, release: function () { } });
        setTimeout(function () { URL.revokeObjectURL(url); }, 0);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('image decode failed')); };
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
        if (file.size && file.size <= 18 * 1024 * 1024) { res(new Blob([file], { type: type || 'image/jpeg' })); return true; }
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
            if (b && b.size) res(b); else fallbackToOriginal('canvas encode failed');
          });
        } catch (e) {
          if (im.release) im.release();
          fallbackToOriginal(e.message || 'image resize failed');
        }
      }).catch(function () { fallbackToOriginal('image decode failed'); });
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
  BE.uid = function () { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
})();
