/* CarouselStudio — app state, i18n, UI, auto-split (safe DOM only: no innerHTML) */
(function () {
  'use strict';

  var R = window.CS_RENDER;
  var X = window.CS_EXPORT;
  var SAMPLES = window.CS_SAMPLES;
  var STORE_KEY = 'carouselstudio.project.v1';
  var LANG_KEY = 'carouselstudio.lang.v1';

  /* ───────────── i18n ───────────── */
  var T = {
    ko: {
      brandSub: '오리지널 카드뉴스 스튜디오',
      projectTitleLabel: '프로젝트 이름',
      samples: '샘플', json: 'JSON',
      previewBadge: '미리보기',
      exportCurrent: '현재 슬라이드 PNG',
      exportZipShort: '전체 PNG (ZIP)', exportZip: '전체 PNG (ZIP)',
      exportPdfShort: 'PDF', exportPdf: 'PDF 내보내기 (LinkedIn 업로드용)',
      tabContent: '콘텐츠', tabDesign: '디자인', tabBrand: '브랜드', tabExport: '내보내기',
      autoSplitTitle: '노트를 슬라이드로 자동 분할',
      autoSplitHint: '줄바꿈·글머리표·문장을 읽어 5~10장으로 나눕니다.',
      autoSplitPh: '여기에 노트·대본·글머리표를 붙여넣으세요.\n\n첫 줄은 표지 제목이 됩니다.\n예)\n연말정산 놓치기 쉬운 공제 5가지\n- 카드 공제율: 체크카드가 유리\n- 월세 세액공제: 계약서·이체내역 미리 준비\n- 의료비·교육비: 가족 것까지 한 번에\n- 연금저축·IRP: 중도 인출 어려움 주의\n- 민감정보는 빼고 사실은 꼭 확인',
      autoSplitBtn: '5~10장으로 자동 분할',
      slidesTitle: '슬라이드',
      addSlide: '슬라이드 추가',
      slideEditTitle: '선택한 슬라이드 편집',
      fieldType: '슬라이드 유형',
      fieldKicker: '머리말 배지',
      fieldKickerPh: '예) 포인트 01',
      fieldHeadline: '제목', fieldHeadlinePh: '굵게 보여 줄 핵심 문장',
      fieldBody: '본문', fieldBodyPh: '설명 문장을 적어 주세요',
      fieldBullets: '불릿 목록 (한 줄에 하나)', fieldBulletsPh: '항목 1\n항목 2\n항목 3',
      fieldCta: 'CTA 버튼 문구', fieldCtaPh: '예) 저장하고 팔로우하기',
      fieldFooter: '바닥 핸들 (비우면 브랜드 핸들)',
      fieldShowPage: '이 슬라이드에 페이지 번호 표시',
      ratioTitle: '비율·규격',
      themeTitle: '테마', themeHint: '모두 직접 만든 오리지널 벡터 배경입니다.',
      colorTitle: '커스텀 색상', colorPrimary: '포인트', colorAccent: '강조', colorBg: '배경', resetColors: '테마 색으로',
      optionsTitle: '표시 옵션',
      optPageNumbers: '전체 페이지 번호 표시',
      optOriginalBadge: '“Original Content” 배지 표시',
      optAiDisclosure: 'AI 활용 안내 문구 표시',
      brandTitle: '브랜드 키트',
      brandName: '크리에이터·브랜드 이름', brandHandle: '핸들 (@handle)',
      brandLogo: '로고 이미지 (선택)', logoChoose: '이미지 선택', logoRemove: '로고 제거',
      logoHint: '로고는 이 기기 브라우저에만 저장되며 서버로 전송되지 않습니다.',
      proTitle: 'Pro 미리보기·판매 링크',
      optProPreview: 'Pro 미리보기 (체험용 — 워터마크 제거 + Pro 테마 2종)',
      proPreviewHint: '체험용 토글이며 실제 결제는 없습니다.',
      proLinkLabel: '판매 페이지 링크 (Gumroad·크몽, 선택)',
      proLinkHint: '링크를 넣으면 Pro 안내 창의 버튼이 그 주소로 연결됩니다. 비워 두면 결제는 연결되지 않은 상태로 안내만 표시됩니다.',
      exportTitle: '내보내기', exportJson: '프로젝트 JSON 저장', importJson: '프로젝트 JSON 불러오기',
      dataTitle: '저장·초기화',
      autosaveHint: '작업 내용은 이 브라우저에 자동 저장됩니다. 서버 업로드는 없습니다.',
      newProject: '빈 프로젝트로 새로 시작',
      footNote: '100% 브라우저에서 동작 · 로그인 없음 · 이미지·텍스트가 외부로 전송되지 않습니다.',
      sampleModalTitle: '샘플 템플릿 불러오기',
      sampleModalHint: '현재 작업을 샘플로 바꿉니다. 필요하면 먼저 JSON으로 저장하세요.',
      close: '닫기',
      proBadge: 'PRO', proChip: 'Pro 미리보기 · 체험용',
      proModalTitle: 'CarouselStudio Pro', proSoon: '출시 예정',
      proLead: '무료 버전은 지금도 모든 기능을 쓸 수 있습니다. Pro는 내보낸 이미지의 워터마크를 없애고, 전용 테마 팩과 추가 타이포 옵션을 더할 예정입니다.',
      proFeatures: ['워터마크 제거 — 내보낸 PNG·PDF에 CarouselStudio 표기 없음', 'Pro 브랜드 팩 — 포레스트 저널 · 오션 블루 테마 2종', '커스텀 폰트 팩 — 준비 중', '브랜드 키트·템플릿 추가 팩 — 준비 중'],
      proPrice: '예정 가격: $19–$29 (일회성). 국내 결제는 크몽을 통한 별도 안내 예정입니다. 결제는 아직 연결되어 있지 않으며, 판매 링크를 설정하면 아래 버튼이 그 페이지로 연결됩니다.',
      proNotConnected: '아직 판매 페이지가 설정되지 않았습니다. (브랜드 탭 → 판매 페이지 링크에서 설정)',
      proBuy: '구매 페이지 열기',
      prev: '이전 슬라이드', next: '다음 슬라이드',
      up: '위로 이동', down: '아래로 이동', dup: '복제', del: '삭제',
      undo: '되돌리기',
      tAutoDone: '자동 분할 완료 — {n}장',
      tAutoEmpty: '노트를 먼저 붙여넣어 주세요',
      tSampleLoaded: '샘플 템플릿을 불러왔어요',
      tNewProject: '빈 프로젝트를 시작했습니다',
      tPngDone: '현재 슬라이드 PNG를 저장했어요',
      tZipDone: 'ZIP 저장 완료 — PNG {n}장',
      tPdfDone: 'PDF 저장 완료 — {n}페이지',
      tJsonSaved: '프로젝트 JSON을 저장했어요',
      tImported: '프로젝트를 불러왔어요',
      tImportFail: 'JSON 파일을 읽지 못했어요 (형식 확인)',
      tProLocked: 'Pro 미리보기를 켜면 쓸 수 있는 테마예요',
      tProOffSwitched: 'Pro 미리보기를 껐어요 — 기본 테마로 바꿨습니다',
      tLinkBad: '판매 링크는 https:// 로 시작하는 주소를 넣어 주세요',
      tLogoBig: '이미지는 2MB 이하만 불러올 수 있어요',
      tLogoFail: '로고 이미지를 읽지 못했어요',
      tQuota: '저장 공간이 부족해 로고를 빼고 자동 저장했어요',
      tSlideDeleted: '슬라이드를 삭제했어요',
      busyExport: '내보내는 중…',
      progress: '{d} / {t}장 만드는 중…',
      metaSize: '{w}×{h} px', metaSlides: '{n}장', metaPreset: '{name}',
      slideCountLabel: '{n}장', editingIndex: '{i}번 슬라이드',
      zipLabel: '전체 PNG (ZIP) · {n}장',
      exportInfo: '규격 {w}×{h} px · 슬라이드 {n}장 · 파일명 carousel-{date}.zip / .pdf',
      ratioAria: '비율 선택',
      more: '더 보기'
    },
    en: {
      brandSub: 'Original carousel studio',
      projectTitleLabel: 'Project title',
      samples: 'Samples', json: 'JSON',
      previewBadge: 'Preview',
      exportCurrent: 'Current slide PNG',
      exportZipShort: 'All PNG (ZIP)', exportZip: 'Export all PNGs (ZIP)',
      exportPdfShort: 'PDF', exportPdf: 'Export PDF (for LinkedIn)',
      tabContent: 'Content', tabDesign: 'Design', tabBrand: 'Brand', tabExport: 'Export',
      autoSplitTitle: 'Turn notes into slides',
      autoSplitHint: 'Reads lines, bullets and sentences to build 5–10 slides.',
      autoSplitPh: 'Paste notes, a script or bullet points here.\n\nThe first line becomes the cover title.\nExample:\n5 deductions you miss at year-end\n- Card deduction: debit cards earn more\n- Rent tax credit: keep lease and transfers\n- Medical & education: family receipts too\n- Pension savings & IRP: mind the lock-in\n- Leave sensitive data out, verify facts',
      autoSplitBtn: 'Auto-split into 5–10 slides',
      slidesTitle: 'Slides',
      addSlide: 'Add slide',
      slideEditTitle: 'Edit selected slide',
      fieldType: 'Slide type',
      fieldKicker: 'Kicker badge',
      fieldKickerPh: 'e.g. POINT 01',
      fieldHeadline: 'Headline', fieldHeadlinePh: 'The bold key line',
      fieldBody: 'Body text', fieldBodyPh: 'Supporting sentences',
      fieldBullets: 'Bullet list (one per line)', fieldBulletsPh: 'Item 1\nItem 2\nItem 3',
      fieldCta: 'CTA button text', fieldCtaPh: 'e.g. Save & Follow',
      fieldFooter: 'Footer handle (blank = brand handle)',
      fieldShowPage: 'Show page number on this slide',
      ratioTitle: 'Aspect ratio',
      themeTitle: 'Theme', themeHint: 'Every background is an original vector design.',
      colorTitle: 'Custom colors', colorPrimary: 'Primary', colorAccent: 'Accent', colorBg: 'Background', resetColors: 'Reset colors',
      optionsTitle: 'Display options',
      optPageNumbers: 'Show page numbers',
      optOriginalBadge: 'Show “Original Content” badge',
      optAiDisclosure: 'Show AI disclosure note',
      brandTitle: 'Brand kit',
      brandName: 'Creator / brand name', brandHandle: 'Handle (@handle)',
      brandLogo: 'Logo image (optional)', logoChoose: 'Choose image', logoRemove: 'Remove logo',
      logoHint: 'Your logo stays in this browser only and is never uploaded.',
      proTitle: 'Pro preview & sales link',
      optProPreview: 'Pro preview (demo — removes watermark + unlocks 2 Pro themes)',
      proPreviewHint: 'A demo toggle only; no payment takes place.',
      proLinkLabel: 'Sales page URL (Gumroad / Kmong, optional)',
      proLinkHint: 'When set, the button in the Pro dialog opens this URL. Left empty, the app only explains Pro — no checkout is wired.',
      exportTitle: 'Export', exportJson: 'Save project JSON', importJson: 'Load project JSON',
      dataTitle: 'Storage & reset',
      autosaveHint: 'Your work autosaves in this browser. Nothing is uploaded.',
      newProject: 'Start a blank project',
      footNote: 'Runs 100% in your browser · no login · your images and text never leave this device.',
      sampleModalTitle: 'Load a sample template',
      sampleModalHint: 'This replaces your current work. Export JSON first if you want to keep it.',
      close: 'Close',
      proBadge: 'PRO', proChip: 'Pro preview · demo',
      proModalTitle: 'CarouselStudio Pro', proSoon: 'Coming soon',
      proLead: 'The free version already includes every export. Pro will remove the watermark from exported files and add dedicated theme and typography packs.',
      proFeatures: ['Watermark-free — no CarouselStudio credit on exported PNG/PDF', 'Pro brand pack — Forest Journal & Ocean Blue themes', 'Custom font pack — coming soon', 'Extra brand kit & template packs — coming soon'],
      proPrice: 'Planned price: $19–$29 (one-time). Checkout is not connected yet; once a sales link is set it will open from the button below.',
      proNotConnected: 'No sales page is configured yet. (Brand tab → Sales page URL)',
      proBuy: 'Open sales page',
      prev: 'Previous slide', next: 'Next slide',
      up: 'Move up', down: 'Move down', dup: 'Duplicate', del: 'Delete',
      undo: 'Undo',
      tAutoDone: 'Auto-split done — {n} slides',
      tAutoEmpty: 'Paste your notes first',
      tSampleLoaded: 'Sample template loaded',
      tNewProject: 'Started a blank project',
      tPngDone: 'Current slide PNG saved',
      tZipDone: 'ZIP saved — {n} PNGs',
      tPdfDone: 'PDF saved — {n} pages',
      tJsonSaved: 'Project JSON saved',
      tImported: 'Project loaded',
      tImportFail: 'Could not read that JSON file (check the format)',
      tProLocked: 'Turn on Pro preview to use this theme',
      tProOffSwitched: 'Pro preview off — switched to a free theme',
      tLinkBad: 'Sales link must start with https://',
      tLogoBig: 'Images up to 2MB only',
      tLogoFail: 'Could not read the logo image',
      tQuota: 'Storage is full — autosaved without the logo',
      tSlideDeleted: 'Slide deleted',
      busyExport: 'Exporting…',
      progress: 'Building {d} / {t}…',
      metaSize: '{w}×{h} px', metaSlides: '{n} slides', metaPreset: '{name}',
      slideCountLabel: '{n} slides', editingIndex: 'Slide {i}',
      zipLabel: 'All PNG (ZIP) · {n}',
      exportInfo: '{w}×{h} px · {n} slides · files carousel-{date}.zip / .pdf',
      ratioAria: 'Choose aspect ratio',
      more: 'More'
    }
  };

  function t(key, vars) {
    var s = (T[state.lang] && T[state.lang][key]) || T.ko[key] || key;
    if (typeof s !== 'string') return s;
    if (vars) for (var k in vars) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
    return s;
  }

  /* ───────────── state ───────────── */
  var state = {
    project: null,
    lang: 'ko',
    current: 0,
    tab: 'content',
    logoImg: null,
    logoFailed: false,
    dirty: false,
    sampleId: null,
    undo: null,
    exporting: false
  };
  var el = {};

  /* ───────────── validation / sanitation ───────────── */
  function cleanStr(v, max) {
    if (typeof v === 'number') v = String(v);
    if (typeof v !== 'string') return '';
    return v.replace(/\u0000/g, '').slice(0, max);
  }
  function hexOrNull(v) { return (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) ? v.toLowerCase() : null; }
  function validLogo(v) {
    return (typeof v === 'string' && v.length < 1600000 && /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v)) ? v : null;
  }
  function validLink(v) {
    if (typeof v !== 'string') return '';
    v = v.trim();
    if (!v || v.length > 300) return '';
    try { var u = new URL(v); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; } catch (e) { return ''; }
  }
  function cleanSlide(s) {
    if (!s || typeof s !== 'object') return null;
    var type = R.SLIDE_TYPES.indexOf(s.type) >= 0 ? s.type : 'point';
    var bullets = Array.isArray(s.bullets) ? s.bullets.slice(0, 10).map(function (b) { return cleanStr(b, 160); }).filter(function (b) { return b.trim(); }) : [];
    return {
      id: cleanStr(s.id, 40) || ('s' + Math.random().toString(36).slice(2, 9)),
      type: type,
      kicker: cleanStr(s.kicker, 40),
      headline: cleanStr(s.headline, 200),
      body: cleanStr(s.body, 700),
      bullets: bullets,
      footer: cleanStr(s.footer, 40),
      showPage: s.showPage !== false,
      cta: cleanStr(s.cta, 40)
    };
  }
  function validateProject(p) {
    if (!p || typeof p !== 'object') return null;
    var preset = R.PRESETS[p.preset] ? p.preset : 'instagram';
    var theme = R.getTheme(typeof p.theme === 'string' ? p.theme : '').id;
    var brand = (p.brand && typeof p.brand === 'object') ? p.brand : {};
    var options = (p.options && typeof p.options === 'object') ? p.options : {};
    var colors = (p.colors && typeof p.colors === 'object') ? p.colors : {};
    var slides = Array.isArray(p.slides) ? p.slides.slice(0, 40).map(cleanSlide).filter(Boolean) : [];
    if (!slides.length) slides.push(blankSlide('cover'));
    return {
      version: 1,
      title: cleanStr(p.title, 60) || 'CarouselStudio',
      preset: preset,
      theme: theme,
      colors: { primary: hexOrNull(colors.primary), accent: hexOrNull(colors.accent), bg: hexOrNull(colors.bg) },
      brand: { name: cleanStr(brand.name, 40), handle: cleanStr(brand.handle, 40), logo: validLogo(brand.logo) },
      options: {
        pageNumbers: options.pageNumbers !== false,
        originalBadge: options.originalBadge !== false,
        aiDisclosure: !!options.aiDisclosure,
        proPreview: !!options.proPreview,
        proLink: validLink(options.proLink)
      },
      slides: slides
    };
  }
  function blankSlide(type) {
    return {
      id: 's' + Math.random().toString(36).slice(2, 9),
      type: type || 'point', kicker: '', headline: '', body: '', bullets: [],
      footer: '', showPage: true, cta: ''
    };
  }
  function blankProject() {
    return {
      version: 1, title: '새 캐러셀', preset: 'instagram', theme: 'clean-editorial',
      colors: { primary: null, accent: null, bg: null },
      brand: { name: '내 브랜드', handle: '@your.handle', logo: null },
      options: { pageNumbers: true, originalBadge: true, aiDisclosure: false, proPreview: false, proLink: '' },
      slides: [
        { id: 's' + Math.random().toString(36).slice(2, 9), type: 'cover', kicker: '오리지널 가이드', headline: '', body: '', bullets: [], footer: '', showPage: true, cta: '' },
        { id: 's' + Math.random().toString(36).slice(2, 9), type: 'point', kicker: '포인트 01', headline: '', body: '', bullets: [], footer: '', showPage: true, cta: '' }
      ]
    };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ───────────── storage ───────────── */
  var saveTimer = null;
  function persist(now) {
    if (saveTimer) clearTimeout(saveTimer);
    var run = function () {
      saveTimer = null;
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, lang: state.lang, project: state.project }));
        localStorage.setItem(LANG_KEY, state.lang);
      } catch (e) {
        try {
          var copy = clone(state.project);
          if (copy.brand && copy.brand.logo) {
            copy.brand.logo = null;
            localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, lang: state.lang, project: copy }));
            state.project.brand.logo = null;
            toast(t('tQuota'));
          }
        } catch (e2) { /* ignore */ }
      }
    };
    if (now) run(); else saveTimer = setTimeout(run, 300);
  }
  function loadStored() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      var p = validateProject(obj && obj.project ? obj.project : obj);
      if (!p) return null;
      return { project: p, lang: (obj.lang === 'en' || obj.lang === 'ko') ? obj.lang : 'ko' };
    } catch (e) { return null; }
  }

  /* ───────────── DOM helpers ───────────── */
  function $(id) { return document.getElementById(id); }
  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function setHidden(n, hidden) { if (hidden) n.setAttribute('hidden', ''); else n.removeAttribute('hidden'); }

  var toastTimer = null;
  var toastAction = null;
  function toast(msg, actionLabel, actionFn) {
    el.toastMsg.textContent = msg;
    toastAction = actionFn || null;
    if (actionLabel && actionFn) {
      el.toastAction.textContent = actionLabel;
      setHidden(el.toastAction, false);
    } else {
      setHidden(el.toastAction, true);
    }
    setHidden(el.toast, false);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { setHidden(el.toast, true); toastAction = null; }, actionFn ? 6500 : 3600);
  }

  function snapshot() {
    state.undo = { project: clone(state.project), current: state.current };
  }
  function offerUndo(msg, actionLabel) {
    toast(msg, actionLabel || t('undo'), function () {
      if (!state.undo) return;
      state.project = validateProject(state.undo.project) || state.project;
      state.current = Math.min(state.undo.current, state.project.slides.length - 1);
      state.undo = null;
      state.dirty = true;
      loadLogoFromProject();
      syncAll();
      persist();
    });
  }

  /* ───────────── logo ───────────── */
  function loadLogoFromProject() {
    var data = state.project.brand.logo;
    state.logoImg = null; state.logoFailed = false;
    if (!data) return;
    var img = new Image();
    img.onload = function () {
      state.logoImg = img;
      drawPreview();
    };
    img.onerror = function () { state.logoImg = null; state.logoFailed = true; };
    img.src = data;
  }
  function handleLogoFile(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast(t('tLogoBig')); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var src = fr.result;
      var img = new Image();
      img.onload = function () {
        try {
          var max = 256;
          var w = img.naturalWidth || img.width || max, h = img.naturalHeight || img.height || max;
          var s = Math.min(1, max / Math.max(w, h));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var dataUrl = c.toDataURL('image/png');
          state.project.brand.logo = dataUrl;
          state.logoImg = img;
          state.dirty = true;
          syncBrandUI();
          drawPreview();
          persist();
        } catch (e) { toast(t('tLogoFail')); }
      };
      img.onerror = function () { toast(t('tLogoFail')); };
      img.src = src;
    };
    fr.onerror = function () { toast(t('tLogoFail')); };
    fr.readAsDataURL(file);
  }

  /* ───────────── preview ───────────── */
  var rafId = 0;
  function scheduleDraw() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () { rafId = 0; drawPreview(); });
  }
  function drawPreview() {
    var p = R.PRESETS[state.project.preset] || R.PRESETS.instagram;
    var c = el.previewCanvas;
    if (c.width !== p.w) c.width = p.w;
    if (c.height !== p.h) c.height = p.h;
    var ctx = c.getContext('2d');
    R.renderSlide(ctx, state.project, state.current, state.lang, state.logoImg);
    el.slideCounter.textContent = (state.current + 1) + ' / ' + state.project.slides.length;
    el.previewBadge.textContent = t('previewBadge');
    setHidden(el.proChip, !state.project.options.proPreview);
    el.proChip.textContent = t('proChip');
    var theme = R.getTheme(state.project.theme);
    el.stageMeta.textContent = t('metaSize', { w: p.w, h: p.h }) + ' · ' + t('metaSlides', { n: state.project.slides.length }) + ' · ' + theme.name[state.lang];
    el.prevBtn.disabled = state.current <= 0;
    el.nextBtn.disabled = state.current >= state.project.slides.length - 1;
    el.prevBtn.setAttribute('aria-label', t('prev'));
    el.nextBtn.setAttribute('aria-label', t('next'));
  }

  /* ───────────── static i18n application ───────────── */
  function applyStaticStrings() {
    document.documentElement.lang = state.lang;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      var val = T[state.lang][key];
      if (typeof val === 'string') nodes[i].textContent = val;
    }
    var phs = document.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < phs.length; j++) {
      var k2 = phs[j].getAttribute('data-i18n-placeholder');
      if (T[state.lang][k2]) phs[j].setAttribute('placeholder', T[state.lang][k2]);
    }
    var arias = document.querySelectorAll('[data-i18n-aria]');
    for (var k = 0; k < arias.length; k++) {
      var k3 = arias[k].getAttribute('data-i18n-aria');
      if (T[state.lang][k3]) arias[k].setAttribute('aria-label', T[state.lang][k3]);
    }
    el.projectTitle.setAttribute('aria-label', t('projectTitleLabel'));
    document.title = 'CarouselStudio — ' + (state.lang === 'en' ? 'Original carousel & card news maker' : '오리지널 카드뉴스·캐러셀 생성기');
    el.langKo.classList.toggle('on', state.lang === 'ko');
    el.langEn.classList.toggle('on', state.lang === 'en');
    el.langKo.setAttribute('aria-pressed', state.lang === 'ko' ? 'true' : 'false');
    el.langEn.setAttribute('aria-pressed', state.lang === 'en' ? 'true' : 'false');
  }

  /* ───────────── slide list ───────────── */
  function renderSlideList() {
    clear(el.slideList);
    el.slideCountLabel.textContent = t('slideCountLabel', { n: state.project.slides.length });
    state.project.slides.forEach(function (s, i) {
      var li = mk('li', 'slide-item' + (i === state.current ? ' on' : ''));
      li.setAttribute('data-index', String(i));
      var main = mk('button', 'slide-main');
      main.type = 'button';
      main.setAttribute('aria-current', i === state.current ? 'true' : 'false');
      main.appendChild(mk('span', 'slide-num', String(i + 1)));
      main.appendChild(mk('span', 'slide-type', R.TYPE_LABEL[s.type || 'point'].icon));
      var label = (s.headline || s.body || s.kicker || '—').replace(/\s+/g, ' ').trim();
      main.appendChild(mk('span', 'slide-snippet', label.slice(0, 46) || '—'));
      main.addEventListener('click', function () { selectSlide(i); });
      li.appendChild(main);
      var acts = mk('div', 'slide-acts');
      var defs = [
        { cls: 'up', txt: '↑', label: t('up'), fn: function () { moveSlide(i, -1); } },
        { cls: 'down', txt: '↓', label: t('down'), fn: function () { moveSlide(i, 1); } },
        { cls: 'dup', txt: '⧉', label: t('dup'), fn: function () { duplicateSlide(i); } },
        { cls: 'del', txt: '✕', label: t('del'), fn: function () { deleteSlide(i); } }
      ];
      defs.forEach(function (d) {
        var b = mk('button', 'icon-btn ' + d.cls, d.txt);
        b.type = 'button';
        b.title = d.label; b.setAttribute('aria-label', d.label + ' — ' + (i + 1));
        if ((d.cls === 'up' && i === 0) || (d.cls === 'down' && i === state.project.slides.length - 1)) b.disabled = true;
        b.addEventListener('click', function (ev) { ev.stopPropagation(); d.fn(); });
        acts.appendChild(b);
      });
      li.appendChild(acts);
      el.slideList.appendChild(li);
    });
  }

  function selectSlide(i) {
    var n = state.project.slides.length;
    state.current = Math.max(0, Math.min(n - 1, i));
    renderSlideList();
    fillEditor();
    drawPreview();
    var on = el.slideList.querySelector('.slide-item.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }
  function markDirty() { state.dirty = true; state.sampleId = null; }

  function moveSlide(i, dir) {
    var j = i + dir;
    var arr = state.project.slides;
    if (j < 0 || j >= arr.length) return;
    var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    state.current = j;
    markDirty();
    renderSlideList(); fillEditor(); drawPreview(); persist();
  }
  function duplicateSlide(i) {
    var copy = cleanSlide(clone(state.project.slides[i]));
    copy.id = 's' + Math.random().toString(36).slice(2, 9);
    state.project.slides.splice(i + 1, 0, copy);
    state.current = i + 1;
    markDirty();
    renderSlideList(); fillEditor(); drawPreview(); persist();
  }
  function deleteSlide(i) {
    if (state.project.slides.length <= 1) { toast(t('tSlideDeleted')); return; }
    snapshot();
    state.project.slides.splice(i, 1);
    if (state.current >= state.project.slides.length) state.current = state.project.slides.length - 1;
    markDirty();
    renderSlideList(); fillEditor(); drawPreview(); persist();
    offerUndo(t('tSlideDeleted'));
  }
  function addSlide() {
    var s = blankSlide('point');
    state.project.slides.splice(state.current + 1, 0, s);
    state.current = state.current + 1;
    markDirty();
    renderSlideList(); fillEditor(); drawPreview(); persist();
  }

  /* ───────────── slide editor ───────────── */
  function fillEditor() {
    var s = state.project.slides[state.current];
    if (!s) return;
    el.editingIndexLabel.textContent = t('editingIndex', { i: state.current + 1 });
    el.fType.value = s.type;
    el.fKicker.value = s.kicker;
    el.fHeadline.value = s.headline;
    el.fBody.value = s.body;
    el.fBullets.value = (s.bullets || []).join('\n');
    el.fCta.value = s.cta || '';
    el.fFooter.value = s.footer || '';
    el.fShowPage.checked = s.showPage !== false;
    setHidden(el.fBulletsWrap, !(s.type === 'point' || s.type === 'checklist'));
    setHidden(el.fCtaWrap, s.type !== 'outro');
    var bodyLabel = el.fBody.previousElementSibling;
    if (bodyLabel) bodyLabel.textContent = s.type === 'cover' ? (state.lang === 'en' ? 'Subtitle' : '부제') : t('fieldBody');
    var headLabel = el.fHeadline.previousElementSibling;
    if (headLabel) headLabel.textContent = s.type === 'quote' ? (state.lang === 'en' ? 'Quote' : '인용 문구') : t('fieldHeadline');
  }
  function currentSlide() { return state.project.slides[state.current]; }

  function bindEditorField(node, apply) {
    node.addEventListener('input', function () {
      var s = currentSlide();
      if (!s) return;
      apply(s, node);
      markDirty();
      renderSlideList();
      fillEditorLabelsOnly(s);
      scheduleDraw();
      persist();
    });
  }
  function fillEditorLabelsOnly(s) {
    setHidden(el.fBulletsWrap, !(s.type === 'point' || s.type === 'checklist'));
    setHidden(el.fCtaWrap, s.type !== 'outro');
  }

  /* ───────────── design / brand / options sync ───────────── */
  function buildPresetGrid() {
    clear(el.presetGrid);
    el.presetGrid.setAttribute('aria-label', t('ratioAria'));
    Object.keys(R.PRESETS).forEach(function (key) {
      var p = R.PRESETS[key];
      var b = mk('button', 'preset-card');
      b.type = 'button';
      b.setAttribute('data-preset', key);
      var shape = mk('span', 'preset-shape ' + (p.h > p.w ? 'tall' : 'square'));
      var name = mk('span', 'preset-name', p[state.lang]);
      var hint = mk('span', 'preset-hint', p.hint[state.lang]);
      b.appendChild(shape); b.appendChild(name); b.appendChild(hint);
      b.addEventListener('click', function () {
        state.project.preset = key;
        markDirty();
        syncDesignUI(); drawPreview(); persist();
      });
      el.presetGrid.appendChild(b);
    });
    syncPresetSelection();
  }
  function syncPresetSelection() {
    var cards = el.presetGrid.querySelectorAll('.preset-card');
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i].getAttribute('data-preset') === state.project.preset;
      cards[i].classList.toggle('on', on);
      cards[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function buildThemeGrid() {
    clear(el.themeGrid);
    R.THEMES.forEach(function (th) {
      var b = mk('button', 'theme-card');
      b.type = 'button';
      b.setAttribute('data-theme', th.id);
      var sw = mk('span', 'theme-swatch');
      if (th.bg.type === 'gradient') sw.style.background = 'linear-gradient(135deg,' + th.bg.c1 + ',' + th.bg.c2 + ')';
      else sw.style.background = th.bg.c1;
      var d1 = mk('span', 'sw-dot'); d1.style.background = th.primary;
      var d2 = mk('span', 'sw-dot'); d2.style.background = th.accent;
      sw.appendChild(d1); sw.appendChild(d2);
      var nm = mk('span', 'theme-name', th.name[state.lang]);
      b.appendChild(sw); b.appendChild(nm);
      if (th.pro) b.appendChild(mk('span', 'pro-tag', t('proBadge')));
      b.addEventListener('click', function () {
        if (th.pro && !state.project.options.proPreview) {
          toast(t('tProLocked'));
          return;
        }
        state.project.theme = th.id;
        markDirty();
        syncDesignUI(); drawPreview(); persist();
      });
      el.themeGrid.appendChild(b);
    });
    syncThemeSelection();
  }
  function syncThemeSelection() {
    var cards = el.themeGrid.querySelectorAll('.theme-card');
    var proOn = !!state.project.options.proPreview;
    for (var i = 0; i < cards.length; i++) {
      var th = R.getTheme(cards[i].getAttribute('data-theme'));
      var on = th.id === state.project.theme;
      cards[i].classList.toggle('on', on);
      cards[i].classList.toggle('locked', th.pro && !proOn);
      cards[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function syncDesignUI() {
    el.rawText.setAttribute('placeholder', T[state.lang].autoSplitPh);
    el.rawText.setAttribute('aria-label', t('autoSplitTitle'));
    syncPresetSelection();
    syncThemeSelection();
    var th = R.getTheme(state.project.theme);
    var c = state.project.colors;
    el.cPrimary.value = c.primary || th.primary;
    el.cAccent.value = c.accent || th.accent;
    el.cBg.value = c.bg || th.bg.c1;
    el.oPageNumbers.checked = state.project.options.pageNumbers !== false;
    el.oOriginalBadge.checked = state.project.options.originalBadge !== false;
    el.oAiDisclosure.checked = !!state.project.options.aiDisclosure;
    el.oProPreview.checked = !!state.project.options.proPreview;
    el.proLink.value = state.project.options.proLink || '';
    var p = R.PRESETS[state.project.preset];
    el.exportInfo.textContent = t('exportInfo', { w: p.w, h: p.h, n: state.project.slides.length, date: X.stamp() });
    el.zipLabel.textContent = t('zipLabel', { n: state.project.slides.length });
    el.btnZipLabelTop.textContent = t('exportZipShort');
  }
  function syncBrandUI() {
    el.bName.value = state.project.brand.name || '';
    el.bHandle.value = state.project.brand.handle || '';
    if (state.project.brand.logo) {
      el.logoPreview.src = state.project.brand.logo;
      setHidden(el.logoPreview, false);
    } else {
      el.logoPreview.removeAttribute('src');
      setHidden(el.logoPreview, true);
    }
  }
  function syncAll() {
    el.projectTitle.value = state.project.title || '';
    applyStaticStrings();
    buildPresetGrid();
    buildThemeGrid();
    renderSlideList();
    fillEditor();
    syncDesignUI();
    syncBrandUI();
    updateProLinkUI();
    drawPreview();
  }

  /* ───────────── auto split ───────────── */
  function sentenceSplit(text) {
    var parts = String(text).split(/(?<=[.!?。！？])\s+|(?<=[다요]\.)\s+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) if (parts[i] && parts[i].trim()) out.push(parts[i].trim());
    return out.length ? out : [String(text).trim()];
  }
  function splitHeadlineBody(text) {
    var s = text.trim();
    var m = s.match(/^(.{2,30}?)\s*[:：]\s+(.+)$/);
    if (m) return { headline: m[1].trim(), body: m[2].trim() };
    m = s.match(/^(.{2,28}?)\s+[—–-]\s+(.+)$/);
    if (m) return { headline: m[1].trim(), body: m[2].trim() };
    if (s.length <= 46) return { headline: s, body: '' };
    var fs = s.match(/^(.{6,52}?[.!?。！？])\s+(.+)$/);
    if (fs) return { headline: fs[1].replace(/[.!?。！？]$/, ''), body: fs[2].trim() };
    var cut = s.slice(0, 30);
    var sp = cut.lastIndexOf(' ');
    if (sp > 12) cut = cut.slice(0, sp);
    return { headline: cut.replace(/[,，、]$/, '') + '…', body: s };
  }
  function parseNotesToSlides(raw, lang) {
    var en = lang === 'en';
    var rawLines = String(raw || '').replace(/\r/g, '').split('\n');
    var entries = [];
    var prevBlank = false;
    rawLines.forEach(function (line) {
      var cleaned = line.replace(/\t/g, '  ').replace(/\u00a0/g, ' ');
      var trimmed = cleaned.trim();
      if (!trimmed) { prevBlank = true; return; }
      var indented = /^\s+/.test(cleaned);
      var m = trimmed.match(/^([-*•·▸▶–—]|\d+[.)]|[①-⑩]|[a-zA-Z][.)])\s+(.+)$/);
      var textPart = m ? m[2].trim() : trimmed.replace(/^#+\s*/, '').trim();
      if (!textPart) { prevBlank = false; return; }
      if (indented && entries.length > 0 && textPart.length <= 90) entries[entries.length - 1].sub.push(textPart);
      else entries.push({ text: textPart, sub: [], blankBefore: prevBlank });
      prevBlank = false;
    });
    if (!entries.length) return [];

    /* single long block: split sentences into entries */
    if (entries.length === 1) {
      var sents = sentenceSplit(entries[0].text);
      if (sents.length >= 3) {
        entries = sents.map(function (s) { return { text: s, sub: [] }; });
      }
    }
    var title = entries[0].text;
    var start = 1, subtitle = '';
    if (entries.length >= 4 && entries[1].blankBefore === false && entries[1].text.length <= 72 && entries[1].sub.length === 0) {
      subtitle = entries[1].text;
      start = 2;
    }
    var rest = entries.slice(start).map(function (e) { return { text: e.text, sub: e.sub.slice(0, 4) }; });

    /* pull out a quote line if clearly quoted */
    var quote = null;
    for (var q = rest.length - 1; q >= 0; q--) {
      var txt = rest[q].text;
      if (rest[q].sub.length === 0 && /^[“"「『]/.test(txt) && txt.length <= 150) {
        quote = rest.splice(q, 1)[0].text;
        break;
      }
      if (rest[q].sub.length === 0 && /^>/.test(txt)) {
        quote = rest.splice(q, 1)[0].text.replace(/^>\s*/, '');
        break;
      }
    }

    /* ensure at least 3 body items by sentence-splitting the longest entries */
    var guard = 0;
    while (rest.length > 0 && rest.length < 3 && guard++ < 6) {
      var idx = 0, best = 0;
      for (var i = 0; i < rest.length; i++) {
        var sc = sentenceSplit(rest[i].text).length;
        if (sc > best) { best = sc; idx = i; }
      }
      if (best < 2) break;
      var sents2 = sentenceSplit(rest[idx].text);
      var half = Math.ceil(sents2.length / 2);
      var a = sents2.slice(0, half).join(' '), b = sents2.slice(half).join(' ');
      rest.splice(idx, 1, { text: a, sub: [] }, { text: b, sub: [] });
    }
    /* cap body items so total slides stay within 5–10 */
    var maxBody = quote ? 6 : 7;
    if (rest.length > maxBody) {
      var overflow = rest.slice(maxBody - 1);
      rest = rest.slice(0, maxBody - 1);
      var lastSub = rest[rest.length - 1].sub;
      overflow.forEach(function (o) { if (lastSub.length < 4) lastSub.push(o.text.slice(0, 90)); });
    }
    if (!rest.length) rest.push({ text: title, sub: [] });

    var slides = [];
    var n = rest.length;
    slides.push({
      id: 's' + Math.random().toString(36).slice(2, 9),
      type: 'cover',
      kicker: en ? 'ORIGINAL GUIDE' : '오리지널 가이드',
      headline: title,
      body: subtitle || (en ? 'Key points in ' + (n + 2) + ' slides' : '핵심 ' + n + '가지를 한 번에 정리했어요'),
      bullets: [], footer: '', showPage: true, cta: ''
    });
    var checkItems = [];
    rest.forEach(function (item, i) {
      var hb = splitHeadlineBody(item.text);
      slides.push({
        id: 's' + Math.random().toString(36).slice(2, 9),
        type: 'point',
        kicker: en ? 'POINT ' + pad2(i + 1) : '포인트 ' + pad2(i + 1),
        headline: hb.headline,
        body: hb.body,
        bullets: item.sub,
        footer: '', showPage: true, cta: ''
      });
      if (checkItems.length < 5) {
        var shortLabel = hb.headline.replace(/…$/, '');
        checkItems.push(shortLabel.length > 42 ? shortLabel.slice(0, 41) + '…' : shortLabel);
      }
    });
    if (quote) {
      var attrib = '';
      var qm = quote.match(/^([\s\S]+?)\s+[—–-]\s+([^”"」』]{1,40})$/);
      if (qm) { quote = qm[1].replace(/[”"」』]$/, '') + (quote.charAt(quote.length - 1).match(/[”"」』]/) ? '' : '”'); attrib = qm[2]; }
      slides.push({
        id: 's' + Math.random().toString(36).slice(2, 9),
        type: 'quote',
        kicker: en ? 'KEY QUOTE' : '한 줄 핵심',
        headline: quote,
        body: attrib,
        bullets: [], footer: '', showPage: true, cta: ''
      });
    }
    slides.push({
      id: 's' + Math.random().toString(36).slice(2, 9),
      type: 'checklist',
      kicker: en ? 'CHECKLIST' : '체크리스트',
      headline: en ? 'Quick checklist before you go' : '마지막으로 한 번 더 점검하기',
      body: '',
      bullets: checkItems,
      footer: '', showPage: true, cta: ''
    });
    var handle = (state.project.brand && state.project.brand.handle) || '@your.handle';
    slides.push({
      id: 's' + Math.random().toString(36).slice(2, 9),
      type: 'outro',
      kicker: en ? 'NEXT STEP' : '마무리',
      headline: en ? 'Save this and try one step today' : '저장해 두고 하나씩 적용해 보세요',
      body: en ? 'Follow ' + handle + ' for more practical guides like this.' : '더 많은 실용 가이드는 ' + handle + ' 에서 만나요.',
      bullets: [], footer: '', showPage: true,
      cta: en ? 'Save & Follow' : '저장하고 팔로우하기'
    });
    /* final guard: keep within 10 slides */
    if (slides.length > 10) {
      var cut = slides.length - 10;
      slides.splice(slides.length - 2 - cut, cut);
    }
    return slides;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function doAutoSplit() {
    var raw = el.rawText.value;
    if (!raw || !raw.trim()) { toast(t('tAutoEmpty')); return; }
    var slides = parseNotesToSlides(raw, state.lang);
    if (!slides.length) { toast(t('tAutoEmpty')); return; }
    snapshot();
    state.project.slides = slides;
    state.current = 0;
    markDirty();
    renderSlideList(); fillEditor(); syncDesignUI(); drawPreview(); persist();
    offerUndo(t('tAutoDone', { n: slides.length }));
  }

  /* ───────────── samples / json / new / pro ───────────── */
  function loadSample(sample) {
    snapshot();
    var p = sample.build(state.lang);
    p = validateProject(p);
    state.project = p;
    state.current = 0;
    state.sampleId = sample.id;
    state.dirty = false;
    state.logoImg = null;
    syncAll();
    persist(true);
    closeModals();
    offerUndo(t('tSampleLoaded'));
  }
  function buildSampleList() {
    clear(el.sampleList);
    SAMPLES.forEach(function (s) {
      var b = mk('button', 'sample-card');
      b.type = 'button';
      b.appendChild(mk('span', 'sample-icon', s.icon));
      var txt = mk('span', 'sample-text');
      txt.appendChild(mk('span', 'sample-name', s.name[state.lang]));
      txt.appendChild(mk('span', 'sample-desc', s.desc[state.lang]));
      b.appendChild(txt);
      b.addEventListener('click', function () { loadSample(s); });
      el.sampleList.appendChild(b);
    });
  }
  function openModal(modal) { setHidden(modal, false); }
  function closeModals() {
    [el.sampleModal, el.proModal].forEach(function (m) { setHidden(m, true); });
  }
  function updateProLinkUI() {
    var link = validLink(state.project.options.proLink);
    el.proModalTitle.textContent = t('proModalTitle');
    el.proSoon.textContent = t('proSoon');
    el.proLead.textContent = t('proLead');
    clear(el.proFeatureList);
    T[state.lang].proFeatures.forEach(function (f) {
      el.proFeatureList.appendChild(mk('li', '', f));
    });
    el.proPrice.textContent = t('proPrice');
    if (link) {
      el.proBuyLink.href = link;
      el.proBuyLink.textContent = t('proBuy') + ' ↗';
      setHidden(el.proBuyLink, false);
      setHidden(el.proNotConnected, true);
    } else {
      el.proBuyLink.removeAttribute('href');
      setHidden(el.proBuyLink, true);
      el.proNotConnected.textContent = t('proNotConnected');
      setHidden(el.proNotConnected, false);
    }
  }
  function openProModal() { updateProLinkUI(); openModal(el.proModal); }

  function saveJson() {
    var data = JSON.stringify({ app: 'CarouselStudio', version: 1, exportedAt: new Date().toISOString(), project: state.project }, null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    X.downloadBlob(blob, 'carouselstudio-' + X.safeSlug(state.project.title) + '-' + X.stamp() + '.json');
    toast(t('tJsonSaved'));
  }
  function importJsonFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var obj = JSON.parse(String(fr.result));
        var p = validateProject(obj && obj.project ? obj.project : obj);
        if (!p) throw new Error('invalid');
        snapshot();
        state.project = p;
        state.current = 0;
        state.dirty = true; state.sampleId = null;
        loadLogoFromProject();
        syncAll();
        persist(true);
        toast(t('tImported'), t('undo'), function () { if (state.undo) { state.project = validateProject(state.undo.project); state.current = 0; syncAll(); persist(true); } });
      } catch (e) { toast(t('tImportFail')); }
    };
    fr.onerror = function () { toast(t('tImportFail')); };
    fr.readAsText(file);
  }
  function newProject() {
    snapshot();
    state.project = blankProject();
    state.project.brand.handle = state.lang === 'en' ? '@your.handle' : '@your.handle';
    state.current = 0;
    state.dirty = true; state.sampleId = null; state.logoImg = null;
    syncAll();
    persist(true);
    offerUndo(t('tNewProject'));
  }

  /* ───────────── export actions ───────────── */
  function showBusy(text) { el.busyText.textContent = text; setHidden(el.busy, false); }
  function hideBusy() { setHidden(el.busy, true); setHidden(el.progress, true); }
  function setProgress(done, total) {
    setHidden(el.progress, false);
    el.progressBar.style.width = Math.round((done / total) * 100) + '%';
    el.progressText.textContent = t('progress', { d: done, t: total });
    showBusy(t('busyExport'));
  }
  function ensureNotBusy() {
    if (state.exporting) { toast(state.lang === 'en' ? 'An export is already running…' : '내보내기가 진행 중이에요'); return false; }
    return true;
  }

  function exportCurrentPng() {
    if (!ensureNotBusy()) return;
    state.exporting = true;
    R.ensureFonts().then(function () {
      return X.renderOne(state.project, state.current, state.lang, state.logoImg);
    }).then(function (res) {
      var num = state.current + 1 < 10 ? '0' + (state.current + 1) : String(state.current + 1);
      var type = state.project.slides[state.current].type || 'point';
      X.downloadBlob(res.blob, X.safeSlug(state.project.title) + '-' + num + '-' + type + '.png');
      toast(t('tPngDone'));
    }).catch(function (e) { toast(String(e && e.message || e)); })
      .then(function () { state.exporting = false; });
  }
  function exportZip() {
    if (!ensureNotBusy()) return;
    state.exporting = true;
    showBusy(t('busyExport'));
    R.ensureFonts().then(function () {
      return X.renderAllPngFiles(state.project, state.lang, state.logoImg, setProgress);
    }).then(function (files) {
      var zip = X.buildZip(files);
      var blob = new Blob([zip], { type: 'application/zip' });
      X.downloadBlob(blob, 'carouselstudio-' + X.safeSlug(state.project.title) + '-' + X.stamp() + '.zip');
      toast(t('tZipDone', { n: files.length }));
    }).catch(function (e) { toast(String(e && e.message || e)); })
      .then(function () { state.exporting = false; hideBusy(); });
  }
  function exportPdf() {
    if (!ensureNotBusy()) return;
    state.exporting = true;
    showBusy(t('busyExport'));
    R.ensureFonts().then(function () {
      return X.renderAllPdf(state.project, state.lang, state.logoImg, setProgress);
    }).then(function (u8) {
      var blob = new Blob([u8], { type: 'application/pdf' });
      X.downloadBlob(blob, 'carouselstudio-' + X.safeSlug(state.project.title) + '-' + X.stamp() + '.pdf');
      toast(t('tPdfDone', { n: state.project.slides.length }));
    }).catch(function (e) { toast(String(e && e.message || e)); })
      .then(function () { state.exporting = false; hideBusy(); });
  }

  /* ───────────── language ───────────── */
  function setLang(lang) {
    if (lang === state.lang) return;
    state.lang = lang;
    if (state.sampleId && !state.dirty) {
      var s = null;
      for (var i = 0; i < SAMPLES.length; i++) if (SAMPLES[i].id === state.sampleId) s = SAMPLES[i];
      if (s) {
        state.project = validateProject(s.build(lang));
        state.current = 0;
      }
    }
    applyStaticStrings();
    buildPresetGrid();
    buildThemeGrid();
    buildSampleList();
    fillTypeOptions();
    renderSlideList();
    fillEditor();
    syncDesignUI();
    syncBrandUI();
    updateProLinkUI();
    drawPreview();
    persist(true);
  }

  function fillTypeOptions() {
    clear(el.fType);
    R.SLIDE_TYPES.forEach(function (tp) {
      var o = document.createElement('option');
      o.value = tp;
      o.textContent = R.TYPE_LABEL[tp].icon + '  ' + R.TYPE_LABEL[tp][state.lang];
      el.fType.appendChild(o);
    });
  }

  function switchTab(tab) {
    state.tab = tab;
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-tab') === tab;
      tabs[i].classList.toggle('on', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    ['content', 'design', 'brand', 'export'].forEach(function (k) {
      setHidden($('panel-' + k), k !== tab);
    });
  }

  /* ───────────── wiring ───────────── */
  function collectEls() {
    var ids = ['projectTitle', 'btnSamples', 'btnJson', 'langKo', 'langEn', 'btnPro', 'previewBadge', 'slideCounter', 'proChip',
      'previewCanvas', 'canvasWrap', 'prevBtn', 'nextBtn', 'btnPngOne', 'btnZip', 'btnPdf', 'stageMeta',
      'rawText', 'btnAutoSplit', 'slideCountLabel', 'slideList', 'btnAddSlide', 'editingIndexLabel',
      'fType', 'fKicker', 'fHeadline', 'fBody', 'fBullets', 'fBulletsWrap', 'fCta', 'fCtaWrap', 'fFooter', 'fShowPage',
      'presetGrid', 'themeGrid', 'cPrimary', 'cAccent', 'cBg', 'btnResetColors', 'oPageNumbers', 'oOriginalBadge', 'oAiDisclosure',
      'bName', 'bHandle', 'logoPreview', 'logoInput', 'btnLogoRemove', 'oProPreview', 'proLink',
      'exportInfo', 'zipLabel', 'btnZip2', 'btnPngOne2', 'btnPdf2', 'btnJsonSave', 'jsonInput', 'progress', 'progressBar', 'progressText', 'btnNew',
      'sampleModal', 'sampleList', 'proModal', 'proModalTitle', 'proSoon', 'proLead', 'proFeatureList', 'proPrice', 'proBuyLink', 'proNotConnected',
      'toast', 'toastMsg', 'toastAction', 'busy', 'busyText'];
    ids.forEach(function (id) { el[id] = $(id); });
    el.btnZipLabelTop = el.btnZip.querySelector('span');
  }

  function wire() {
    /* top bar */
    el.projectTitle.addEventListener('input', function () {
      state.project.title = cleanStr(el.projectTitle.value, 60);
      markDirty(); persist();
    });
    el.btnSamples.addEventListener('click', function () {
      buildSampleList();
      openModal(el.sampleModal);
    });
    el.btnJson.addEventListener('click', function () { switchTab('export'); });
    el.langKo.addEventListener('click', function () { setLang('ko'); });
    el.langEn.addEventListener('click', function () { setLang('en'); });
    el.btnPro.addEventListener('click', openProModal);
    el.toastAction.addEventListener('click', function () {
      var fn = toastAction;
      toastAction = null;
      setHidden(el.toast, true);
      if (fn) fn();
    });

    /* modal closing */
    document.querySelectorAll('[data-close]').forEach(function (n) {
      n.addEventListener('click', closeModals);
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeModals();
      var tag = (ev.target && ev.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (ev.key === 'ArrowLeft' && state.current > 0) selectSlide(state.current - 1);
      if (ev.key === 'ArrowRight' && state.current < state.project.slides.length - 1) selectSlide(state.current + 1);
    });

    /* preview nav */
    el.prevBtn.addEventListener('click', function () { selectSlide(state.current - 1); });
    el.nextBtn.addEventListener('click', function () { selectSlide(state.current + 1); });
    el.btnPngOne.addEventListener('click', exportCurrentPng);
    el.btnZip.addEventListener('click', exportZip);
    el.btnPdf.addEventListener('click', exportPdf);
    el.btnPngOne2.addEventListener('click', exportCurrentPng);
    el.btnZip2.addEventListener('click', exportZip);
    el.btnPdf2.addEventListener('click', exportPdf);

    /* tabs */
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });

    /* content tab */
    el.btnAutoSplit.addEventListener('click', doAutoSplit);
    el.btnAddSlide.addEventListener('click', addSlide);
    el.fType.addEventListener('change', function () {
      var s = currentSlide(); if (!s) return;
      s.type = R.SLIDE_TYPES.indexOf(el.fType.value) >= 0 ? el.fType.value : 'point';
      markDirty();
      renderSlideList(); fillEditor(); scheduleDraw(); persist();
    });
    bindEditorField(el.fKicker, function (s, n) { s.kicker = cleanStr(n.value, 40); });
    bindEditorField(el.fHeadline, function (s, n) { s.headline = cleanStr(n.value, 200); });
    bindEditorField(el.fBody, function (s, n) { s.body = cleanStr(n.value, 700); });
    bindEditorField(el.fBullets, function (s, n) {
      s.bullets = n.value.split('\n').map(function (x) { return cleanStr(x, 160).trim(); }).filter(Boolean).slice(0, 10);
    });
    bindEditorField(el.fCta, function (s, n) { s.cta = cleanStr(n.value, 40); });
    bindEditorField(el.fFooter, function (s, n) { s.footer = cleanStr(n.value, 40); });
    el.fShowPage.addEventListener('change', function () {
      var s = currentSlide(); if (!s) return;
      s.showPage = el.fShowPage.checked;
      markDirty(); scheduleDraw(); persist();
    });

    /* design tab */
    el.cPrimary.addEventListener('input', function () {
      state.project.colors.primary = hexOrNull(el.cPrimary.value); markDirty(); drawPreview(); persist();
    });
    el.cAccent.addEventListener('input', function () {
      state.project.colors.accent = hexOrNull(el.cAccent.value); markDirty(); drawPreview(); persist();
    });
    el.cBg.addEventListener('input', function () {
      state.project.colors.bg = hexOrNull(el.cBg.value); markDirty(); drawPreview(); persist();
    });
    el.btnResetColors.addEventListener('click', function () {
      state.project.colors = { primary: null, accent: null, bg: null };
      markDirty(); syncDesignUI(); drawPreview(); persist();
    });
    el.oPageNumbers.addEventListener('change', function () {
      state.project.options.pageNumbers = el.oPageNumbers.checked; markDirty(); drawPreview(); persist();
    });
    el.oOriginalBadge.addEventListener('change', function () {
      state.project.options.originalBadge = el.oOriginalBadge.checked; markDirty(); drawPreview(); persist();
    });
    el.oAiDisclosure.addEventListener('change', function () {
      state.project.options.aiDisclosure = el.oAiDisclosure.checked; markDirty(); drawPreview(); persist();
    });

    /* brand tab */
    el.bName.addEventListener('input', function () {
      state.project.brand.name = cleanStr(el.bName.value, 40); markDirty(); drawPreview(); persist();
    });
    el.bHandle.addEventListener('input', function () {
      state.project.brand.handle = cleanStr(el.bHandle.value, 40); markDirty(); drawPreview(); persist();
    });
    el.logoInput.addEventListener('change', function () {
      handleLogoFile(el.logoInput.files && el.logoInput.files[0]);
      el.logoInput.value = '';
    });
    el.btnLogoRemove.addEventListener('click', function () {
      state.project.brand.logo = null; state.logoImg = null;
      syncBrandUI(); markDirty(); drawPreview(); persist();
    });
    el.oProPreview.addEventListener('change', function () {
      state.project.options.proPreview = el.oProPreview.checked;
      if (!el.oProPreview.checked) {
        var th = R.getTheme(state.project.theme);
        if (th.pro) { state.project.theme = 'clean-editorial'; toast(t('tProOffSwitched')); }
      }
      markDirty(); syncDesignUI(); drawPreview(); persist();
    });
    el.proLink.addEventListener('change', function () {
      var v = el.proLink.value.trim();
      if (v && !validLink(v)) { toast(t('tLinkBad')); el.proLink.value = state.project.options.proLink || ''; return; }
      state.project.options.proLink = v ? validLink(v) : '';
      el.proLink.value = state.project.options.proLink;
      markDirty(); updateProLinkUI(); persist();
    });

    /* export tab */
    el.btnJsonSave.addEventListener('click', saveJson);
    el.jsonInput.addEventListener('change', function () {
      importJsonFile(el.jsonInput.files && el.jsonInput.files[0]);
      el.jsonInput.value = '';
    });
    el.btnNew.addEventListener('click', newProject);
  }

  /* ───────────── boot ───────────── */
  function boot() {
    collectEls();
    var stored = loadStored();
    if (stored) {
      state.project = stored.project;
      state.lang = stored.lang;
      state.sampleId = null;
      state.dirty = false;
    } else {
      state.lang = 'ko';
      state.project = validateProject(SAMPLES[0].build('ko'));
      state.sampleId = SAMPLES[0].id;
      state.dirty = false;
    }
    fillTypeOptions();
    wire();
    buildSampleList();
    syncAll();
    loadLogoFromProject();
    switchTab('content');

    if ('serviceWorker' in navigator) {
      try { navigator.serviceWorker.register('sw.js', { scope: './' }).catch(function () { }); } catch (e) { }
    }

    var ready = R.ensureFonts().then(function () {
      drawPreview();
      return true;
    });
    window.CS = {
      ready: ready,
      getState: function () { return state; },
      parseNotesToSlides: parseNotesToSlides,
      validateProject: validateProject,
      selectSlide: selectSlide,
      setLang: setLang
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
