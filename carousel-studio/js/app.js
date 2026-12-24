/* CarouselStudio — app state, i18n, UI, auto-split (safe DOM only: textContent / canvas fillText) */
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
      autoSplitHint: '줄바꿈·글머리표·문장을 읽어 4~10장으로 나눕니다.',
      autoSplitPh: '여기에 노트·대본·글머리표를 붙여넣으세요.\n\n첫 줄은 표지 제목이 됩니다.\n예)\n연말정산 놓치기 쉬운 공제 5가지\n- 카드 공제율: 체크카드가 유리\n- 월세 세액공제: 계약서·이체내역 미리 준비\n- 의료비·교육비: 가족 것까지 한 번에\n- 연금저축·IRP: 중도 인출 어려움 주의\n- 민감정보는 빼고 사실은 꼭 확인',
      autoSplitBtn: '4~10장으로 자동 분할',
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
      proTitle: 'CarouselStudio Pro 오프라인 에디션',
      proBrandHint: '온라인 무료판에는 워터마크 제거·Pro 테마 체험이 없습니다. 워터마크 없는 오프라인 버전은 Pro 안내 창에서 확인하세요.',
      proMore: 'Pro 오프라인 에디션 안내',
      optSourceCitation: '출처 표기(출처 슬라이드·SOURCES.txt 포함)',
      proWatermarkNote: '무료 온라인판은 항상 CarouselStudio 워터마크가 표시됩니다. 워터마크 없는 오프라인 버전은 Pro 오프라인 에디션입니다.',
      exportTitle: '내보내기', exportJson: '프로젝트 JSON 저장', importJson: '프로젝트 JSON 불러오기',
      dataTitle: '저장·초기화',
      autosaveHint: '작업 내용은 이 브라우저에 자동 저장됩니다. 서버 업로드는 없습니다.',
      newProject: '빈 프로젝트로 새로 시작',
      footNote: '키를 연결하지 않으면 기기 밖으로 전송되지 않습니다. AI 키를 연결하면 선택한 주제·정보 후보만 해당 AI 서비스로 전송됩니다.',
      footFont: '글꼴: Noto Sans KR (SIL OFL 1.1)',
      licenses: '라이선스', terms: '이용약관', privacy: '개인정보', refund: '환불',
      aiKeyTitleShort: 'AI 키', tabStart: '시작', tabAuto: '자동',
      startTitle: '새로운 시작',
      artCardTitle: '📰 기사로 바로 카드뉴스 만들기',
      artCardHint: '기사 제목과 본문을 붙여 넣거나 원문 링크로 본문을 가져와, 버튼 한 번이면 5~8장 카드뉴스와 SNS 캡션이 완성됩니다. 원문 문장은 그대로 옮기지 않고 새 문장으로 재구성합니다.',
      artHeadlineLabel: '기사 제목 (선택)',
      artHeadlinePh: '예) 서울시 청년AI성장권 신청 시작',
      artBodyLabel: '기사 본문 / 요약 붙여넣기',
      artBodyPh: '기사 본문 또는 요약을 여기에 붙여넣으세요. 원문 링크가 있으면 [📥 본문 가져오기]로 본문을 채울 수 있어요.',
      artSourceLabel: '출처 매체명 (선택)',
      artSourcePh: '예) 연합뉴스',
      artUrlLabel: '원문 링크 (선택, https://)',
      artThemeLabel: '테마',
      artThemeAuto: '자동 추천 (기사 성격에 맞게)',
      artMakeBtn: '기사로 카드뉴스 바로 만들기',
      artBodyNeed: '기사 본문을 붙여넣어 주세요.',
      artBodyShort: '본문이 너무 짧아요. 기사 내용을 조금 더 붙여넣어 주세요.',
      artUrlOnly: '본문이 비어 있어요. [📥 본문 가져오기]를 먼저 눌러 보거나, CORS 제한이 있는 사이트는 기사 본문을 복사해 붙여넣어 주세요.',
      artUrlBad: 'https://로 시작하는 링크만 사용할 수 있어요. 링크 없이 진행합니다.',
      artGenerating: '기사로 카드뉴스 만드는 중…',
      artAiWorking: 'AI로 재구성하는 중…',
      artDoneStatus: '편집기로 적용됨 · {n}장 준비 완료',
      artCountLabel: '슬라이드 장수',
      artCountAuto: '자동 (5~8장)',
      artCount5: '5장', artCount6: '6장', artCount7: '7장', artCount8: '8장', artCount9: '9장', artCount10: '10장',
      artThreeLines: '✍️ 3줄 요약 모드',
      artThreeLinesHint: '켜면 각 핵심 슬라이드를 짧고 선명한 3줄로 정리하고, 끄면 문단형 본문으로 만듭니다.',
      previewOpen: '전체 미리보기',
      galleryTitle: '전체 미리보기', galleryCount: '{n}장',
      galleryTabGrid: '그리드', galleryTabSwipe: '스와이프 (밀어보기)',
      galleryZip: '전체 PNG (ZIP)', galleryPdf: 'PDF', galleryEdit: '편집으로',
      gallerySlideLabel: '{i}번 슬라이드 · {type}', galleryDotAria: '{i}번 슬라이드 보기',
      galleryPrevAria: '이전 슬라이드', galleryNextAria: '다음 슬라이드', galleryEmpty: '미리 볼 슬라이드가 없어요',
      artFetchBtn: '본문 가져오기',
      artFetchHint: '공개 https:// 기사 주소만 읽어요. 사이트가 막으면 공개 리더(r.jina.ai)를 거쳐 읽고, 그래도 안 되면 본문을 붙여넣도록 안내합니다.',
      artFetchWorking: '본문을 가져오는 중…',
      artFetchDone: '본문을 가져왔어요 · 제목·본문·매체를 채웠습니다',
      artFetchDoneReader: '본문을 가져왔어요 (공개 리더 경유) · 제목·본문·매체를 채웠습니다',
      artFetchBlocked: '해당 사이트는 자동 본문 읽기가 차단돼 있어요. 기사 본문을 복사해 아래 칸에 붙여넣어 주세요.',
      artFetchBad: 'https://로 시작하는 공개 기사 주소만 읽을 수 있어요.',
      artFetchTimeout: '본문을 가져오는 시간이 초과됐어요. 잠시 후 다시 시도하거나 기사 본문을 붙여넣어 주세요.',
      artFetchNeedUrl: '먼저 원문 링크(https://)를 입력해 주세요.',
      artAppliedToast: '편집기로 적용됨 · {n}장 카드뉴스가 콘텐츠 탭에 준비됐어요',
      artSafePass: '🛡️ 원문 복붙 0 · 표절 검사 PASS',
      artSafeWarn: '⚠️ 표절 검사 재확인 필요',
      artAppliedBadge: '✅ 편집기로 적용됨',
      artCaptionTitle: '복붙용 캡션 + 해시태그',
      artCopyBtn: '캡션 복사',
      artCopied: '캡션과 해시태그를 복사했어요',
      artCopyFail: '복사하지 못했어요. 캡션 상자를 길게 눌러 직접 복사해 주세요',
      artResultMeta: '{n}장 · {provider} · 표절 검사 {verdict} · 5-gram 겹침 {jac} · 테마 {theme}',
      slideAutofillBtn: '이 슬라이드 자동 작성',
      slideAutofillWorking: '자동 작성 중…',
      slideAutofillUndo: '되돌리기',
      slideAutofillUndoNone: '되돌릴 내용이 없어요',
      slideAutofillUndone: '직전 내용으로 되돌렸어요',
      slideAutofillHint: '기사·프로젝트 맥락에 맞춰 이 슬라이드 한 장을 자동으로 씁니다. 다시 누르면 다른 표현으로 다시 씁니다. ➕ 내용 추가는 기존 내용을 유지한 채 보충 문장·불릿을 덧붙입니다.',
      slideAppendBtn: '내용 추가',
      slideAppendWorking: '내용 추가 중…',
      slideAppendDone: '{i}번 슬라이드에 내용을 추가했어요',
      slideAppendTipDone: '{i}번 슬라이드에 실전 보충 팁을 덧붙였어요',
      slideAppendFail: '내용을 추가하지 못했어요 — 잠시 후 다시 시도해 주세요',
      slideAppendAlready: '이 슬라이드에 더 추가할 내용이 없어요',
      slideAutofillDone: '{i}번 슬라이드 내용을 자동으로 작성했어요',
      slideAutofillSrcOffline: '키 없이 오프라인 규칙으로 작성했어요',
      slideAutofillSrcAi: 'AI({provider})로 작성했어요',
      slideAutofillSrcFallback: 'AI 호출에 실패해 오프라인 규칙으로 작성했어요',
      slideAutofillOrigPass: '표절 검사 PASS',
      slideAutofillOrigWarn: '표절 검사 주의',
      slideAutofillFail: '자동 작성에 실패했어요 — 잠시 후 다시 시도해 주세요',
      fillEmptyBtn: '빈 슬라이드 모두 채우기',
      fillEmptyWorking: '빈 슬라이드 채우는 중…',
      fillEmptyNone: '비어 있는 슬라이드가 없어요',
      fillEmptyDone: '빈 슬라이드 {n}장을 자동으로 채웠어요',
      startHint: '주제를 적고 정보 후보를 고르면 AI가 사실 요약 · 출처 표기 · 오리지널 재구성으로 카드뉴스 초안을 만듭니다.',
      startTopicLabel: '주제', startTopicPh: '예) 2027년 최저임금 인상, 소상공인이 알아야 할 것',
      startCount: '슬라이드 수', startTone: '톤', startAudience: '독자',
      toneFriendly: '친근한 정보', toneExpert: '전문가 해설', toneBold: '짧고 굵게',
      audGeneral: '일반 독자', audSmallBiz: '소상공인', audWorker: '직장인', audStudent: '학생', audInvestor: '투자자',
      sourceModeLabel: '정보 가져오기 방식',
      sourceModeAuto: '자동(피드·검색)', sourceModeByok: '내 AI 키로 검색', sourceModeManual: '직접 메모',
      btnFetchInfo: '정보 가져오기', fetching: '가져오는 중…',
      infoEmpty: '후보를 찾지 못했어요 — 직접 메모로 계속하거나 AI 키를 연결해 주세요.',
      infoFeedNone: '아직 준비된 피드가 없어요. 직접 메모로 계속하거나 내 AI 키(Gemini 검색)를 연결해 주세요.',
      infoFound: '후보 {n}건을 가져왔어요', infoNeedTopic: '주제를 먼저 입력해 주세요', infoNeedKey: '먼저 무료 AI 키를 연결해 주세요',
      infoByokNeedsGemini: '내 AI 키 검색은 Gemini 키로 동작해요. AI 키 설정에서 Gemini를 골라 주세요.',
      infoGroundingNone: '검색 결과에서 출처를 찾지 못했어요. 직접 메모로 계속해 주세요.',
      candTitle: '가져온 정보 후보', candSelectAll: '☑ 전체 선택',
      copyrightWarn: '뉴스 원문 복붙 금지 — 제목·링크·짧은 메모만으로 사실 요약과 출처 표기를 합니다.',
      candEmptyHint: '후보를 찾지 못했어요. 내 메모 추가로 직접 출처와 사실을 적거나, AI 키를 연결해 주세요.',
      candSelected: '{n}건 선택', candMinOne: '최소 1건 선택', candSelectAllClear: '☐ 전체 해제',
      candOfficial: '공식', candPress: '언론', candBlog: '블로그', candUnknown: '출처 미확인', candManual: '내 메모', candMock: '모의', candStale: '오래된 정보(30일+)',
      candRelevance: '관련도 {n}%',
      safeBadgeTitle: '🛡️ 저작권 안전 재가공',
      safeBadgeBody: '원문 복붙 0 · 핵심 사실만 새 문장으로 · 출처(매체·링크·발행일) · AI 활용 고지 자동 적용',
      startTopicHint: '주제는 선택이에요. 비워 두고 [정보 가져오기]를 누르면 최신 전체 피드를 바로 가져와요.',
      btnTop5: '오늘의 Top 5 뉴스 가져오기',
      top5Found: '오늘의 Top 5 뉴스 {n}건을 불러왔어요 — 체크한 뉴스로 바로 재가공하세요',
      top5Fallback: 'Top 5 전용 피드가 아직 없어 최신 피드에서 {n}건을 가져왔어요',
      top5None: '아직 준비된 뉴스 피드가 없어요',
      latestLoaded: '최신 피드 {n}건을 불러왔어요',
      infoNoMatch: '“{q}”와 일치하는 기사를 찾지 못했어요 — 아래 버튼으로 바로 이어서 해 보세요',
      fbMsg: '원하는 키워드의 기사가 아직 없어요. 아래에서 바로 이어서 해 보세요.',
      fbMsgQ: '“{q}”와 일치하는 기사가 아직 없어요. 아래에서 바로 이어서 해 보세요.',
      fbShowLatest: '최신 인기 뉴스 보기',
      fbGrounding: '내 AI 키로 웹 검색(Gemini 그라운딩)',
      fbSim: '시뮬레이션 체험',
      feedTitle: '오늘의 뉴스 피드',
      feedHint: '매일 아침 공개 RSS에서 핵심 사실만 새 문장으로 재가공해 자동 업데이트됩니다. [후보로]는 카드뉴스 재료로, [초안 불러오기]는 완성된 초안을, [본문 가져와서 5~8장 만들기]는 재가공 브리핑 문단을 기사 칸에 채워 바로 카드뉴스로 만듭니다.',
      feedRefresh: '피드 새로고침',
      feedLoading: '피드를 불러오는 중…',
      feedUpdated: '기사 {n}건 · 업데이트 {t}',
      feedEmpty: '아직 준비된 뉴스 피드가 없어요. 잠시 후 [피드 새로고침]을 눌러 주세요.',
      feedEmptyShort: '피드 없음',
      feedAddCand: '후보로', feedLoad: '초안 불러오기', feedBodyBtn: '본문 가져와서 5~8장 만들기', candBodyBtn: '본문 불러오기',
      feedBodyLoading: '본문 불러오는 중…', feedBodyFail: '피드 본문을 불러오지 못했어요', feedBodyDone: '재가공 브리핑 문단을 채워 카드뉴스로 정리했어요',
      feedCandAdded: '후보에 추가했어요',
      feedLoaded: '초안을 불러왔어요 — {n}장',
      feedLoadFail: '피드 항목을 불러오지 못했어요',
      feedSources: '출처 {n}개',
      relayTitle: '⚙️ 선택: 내 저장소에서 무인 실행 요청 (GitHub Actions 중계)',
      relayHint: '내 저장소(포크)의 carousel-relay 워크플로에 키워드로 RSS 수집·재가공을 요청할 수 있어요. 공개 사이트 방문자는 남의 저장소에 요청할 수 없고, 내 저장소에서만 가능합니다. 토큰은 이 탭 세션(sessionStorage)에만 저장되며 코드·내보내기 파일에 기록되지 않습니다.',
      relayOwner: '저장소 소유자', relayRepo: '저장소 이름', relayKeyword: '키워드 (선택)', relayKeywordPh: '예) 최저임금',
      relayPatLabel: 'GitHub Fine-grained PAT (해당 저장소 Actions: read and write)',
      relayShow: '누르는 동안 보기', relaySave: '세션에 저장', relayDelete: '토큰 삭제',
      relayCount: '만들 항목 수 (1–5)', relayPatState: '토큰 상태',
      relayPatNone: '저장 안 됨 (세션 전용)', relayPatSaved: '저장됨 · {p}',
      relaySaved: '토큰을 이 탭 세션에 저장했어요', relayRemoved: '토큰을 삭제했어요',
      relayDispatch: '중계 실행 요청', relaySending: '요청 중…',
      relaySent: '중계 실행을 요청했어요 — 1~2분 뒤 [피드 새로고침]으로 확인하세요',
      relayNeed: '소유자·저장소·PAT를 모두 입력해 주세요',
      relayFailAuth: '토큰 권한이 없어요 — Fine-grained PAT에 Actions: read and write 권한을 주세요',
      relayFail404: '워크플로를 찾지 못했어요 — 해당 저장소에 carousel-relay.yml이 있는지 확인하세요',
      relayFailInput: '입력값이 올바르지 않아요',
      relayFail: '요청에 실패했어요 ({s})',
      btnAddManual: '＋ 내 메모 추가', manualLabel: '메모·요약 붙여넣기',
      manualTextPh: '기억나는 사실이나 한 줄 요약만 적어 주세요. (원문 본문 붙여넣기 금지)',
      manualUrlLabel: '원문 링크 (필수, https://)',
      manualWarn: '원문 기사 본문을 복사해 붙여넣지 마세요. 기억나는 사실이나 한 줄 요약만 적어 주세요.',
      manualAdd: '후보에 추가', cancel: '취소',
      manualNeedText: '메모 내용을 적어 주세요', manualNeedUrl: '원문 링크(https://)를 입력해 주세요', manualAdded: '후보에 추가했어요',
      makeTitle: '만들기', btnAiGenerate: 'AI로 자동 제작', aiGenerating: '만드는 중…', simFromStart: '시뮬레이션으로 먼저 보기',
      aiNeedSources: '출처 후보를 최소 1건 고르면 AI 자동 제작을 쓸 수 있어요. 키가 없으면 오프라인 규칙 기반 템플릿으로 만들어요.',
      aiSelectFirst: '후보를 최소 1건 선택해 주세요',
      aiApply: '편집기로 적용', aiRegenerate: '다시 뽑기', aiDiscard: '버리기',
      aiDraftBanner: 'AI 초안입니다. 게시 전 사실을 확인해 주세요.',
      aiMockBanner: '모의 응답으로 만든 초안입니다. 저장되지 않았어요 — 적용을 누르면 편집기에 들어갑니다.',
      aiTemplateBanner: '키가 없어 오프라인 규칙 기반 템플릿으로 만들었어요. 내용을 꼭 손봐 주세요. AI 초안입니다.',
      aiApplied: '편집기에 적용했어요 — {n}장', aiDiscarded: '초안을 버렸어요',
      aiNeedKey: '무료 AI 키를 먼저 연결해 주세요(또는 모의 응답으로 보기)', aiKeyOk: '키 연결됨', aiKeyBad: '키가 올바르지 않거나 꺼져 있어요',
      aiRateLimit: '무료 한도에 도달했어요. {t} 이후 다시 시도해 주세요',
      aiCorsBlocked: '이 브라우저에서는 직접 호출이 막혀 있어요 — 다른 키 또는 직접 메모를 써 주세요',
      aiServerBusy: 'AI 서버가 잠시 바쁘거나 연결이 끊겼어요', aiBadRequest: '입력이 너무 길어요 — 후보를 줄여 다시 시도해 주세요',
      aiTimeout: 'AI 응답이 늦어 시간이 초과됐어요', aiJsonFail: 'AI가 형식을 어겼어요 — 규칙 기반 템플릿으로 대신 만들었어요',
      aiModelMissing: '선택한 모델을 찾을 수 없어요 — 모델 목록을 다시 불러와 주세요',
      aiOrigPass: '표절 검사 통과', aiOrigWarn: '원문과 비슷한 문장이 있어요 — 다시 뽑기를 권해요',
      aiOrigVerbatim: '원문과 {n}자 이상 겹치는 문장이 있어요', aiOrigTitle: '출처 제목과 거의 같은 제목이에요', aiOrigClose: '원문과 표현이 가까워요',
      aiFallbackNote: '실제 호출에 실패해 규칙 기반 템플릿으로 대신 만들었어요',
      aiKeyTitle: '무료 AI 키 (BYOK)',
      aiKeyPrivacy: '이 키로 보낼 수 있는 것: 선택한 정보 후보의 제목·요약 스니펫과 주제만 해당 프로바이더로 전송합니다. 다른 곳으로는 아무것도 보내지 않으며 추적·분석 코드가 없습니다.',
      aiKeyProvider: '프로바이더', aiKeyField: 'API 키', aiKeyShow: '누르는 동안 보기', aiKeyDelete: '키 삭제',
      aiKeyModelLabel: '모델', aiKeyLoadModels: '모델 목록 불러오기', aiKeyLoading: '불러오는 중…',
      aiKeyModelAuto: '자동(가벼운 무료 모델 우선)',
      aiKeyFallbackNote: '목록을 불러오지 못해 내장 기본 목록을 씁니다. 모델은 바뀔 수 있어요.',
      aiKeyStorageLabel: '저장 위치', aiKeySession: '이 탭에만(기본) — 창을 닫으면 삭제', aiKeyLocal: '이 기기에 기억',
      aiKeyWarn: '기기에 저장하면 브라우저에 평문으로 남습니다. 공용 PC에선 피하세요.',
      aiKeyBrowserWarn: '브라우저에 입력한 키는 이 기기의 앱·확장 프로그램이 읽을 수 있습니다. 무료 티어 전용 키를 발급하고 한도·사용량을 주기적으로 확인하세요.',
      aiKeyTest: '연결 테스트', aiKeyTestOk: '연결됨 — 모델 {n}개를 찾았어요', aiKeyTestFail: '연결 실패',
      aiKeySaved: '키를 탭 세션에 저장했어요', aiKeySavedLocal: '키를 이 기기에 저장했어요', aiKeyRemoved: '키를 삭제했어요',
      aiKeyEmpty: 'API 키를 입력해 주세요', aiKeyFormat: '키 형식이 이 프로바이더와 달라 보여요 — 그래도 저장합니다. 아래 [연결 테스트]로 확인하세요',
      aiKeyConnected: '연결됨', aiKeyNotTested: '아직 확인하지 않음', aiKeyDeleteDone: '키를 삭제했어요 — AI 요청 버튼이 비활성됩니다',
      autoTitle: '자동 발행 설정', autoDaily: '하루에 몇 개', autoHour: '발행 시간대 (KST)',
      autoDailyHint: '무료 AI 한도와 렌더 시간을 생각해 1~3개를 권장해요. (1~10)',
      autoTopics: '주제 풀 (한 줄에 하나)', autoTopicsPh: 'AI 카드뉴스 도구 오픈소스 동향\n2027년 최저임금 소상공인 영향',
      autoEnable: '자동 제작을 켬(앱이 열려 있을 때만 실행)',
      autoBrowserOnly: '앱이 열려 있을 때만 실행돼요. 무인 실행은 저장소 중계 모드에서만 가능해요.',
      autoQuota: '하루 쿼터: 오늘 {used} / {daily} 생성됨 · 남은 {left} · 마지막 실행 {last}',
      autoQuotaFull: '오늘 쿼터를 다 썼어요 — 내일 다시 가능해요',
      autoRunNow: '지금 한 바퀴 실행', autoRunning: '만드는 중…', autoPause: '일시정지', autoResume: '다시 시작', autoPaused: '일시정지됨',
      autoSim: '시뮬레이션(7일 미리보기)', autoIcs: '일정(.ics) 내보내기',
      autoNeedTopics: '주제 풀에 주제를 한 줄 이상 적어 주세요', autoNoSlot: '지금은 만들 수 있는 항목이 없어요',
      autoCycleDone: '{n}건을 만들었어요 — 발행 큐에서 검토해 주세요', autoCycleFallback: '키 없이 규칙 기반 템플릿으로 만들었어요 — 내용을 꼭 손봐 주세요',
      autoIcsDone: '일정 파일(.ics)을 저장했어요',
      queueTitle: '발행 큐', queueEmpty: '큐가 비어 있어요. 위에서 [지금 한 바퀴 실행]을 눌러 첫 항목을 만들어 보세요.',
      qApprovalGate: '검토 대기를 거쳐 [검토 완료]를 눌러야 내보내기·공유가 열려요. 승인 전에는 내보낼 수 없습니다.',
      qPending: '대기', qScheduled: '예약', qGenerating: '제작 중', qReview: '검토 대기', qReady: '게시 준비', qPublished: '게시됨', qError: '실패', qCanceled: '취소',
      qPreview: '미리보기', qEdit: '편집', qApprove: '검토 완료', qExport: 'ZIP', qPdf: 'PDF', qShare: '공유', qDelete: '삭제', qRetry: '다시 시도', qMarkPosted: '올렸어요', qKeySettings: '내 키 설정',
      qDeleting: '항목을 삭제했어요', qApproved: '검토 완료 — 게시 준비 상태로 옮겼어요', qExported: 'ZIP으로 내보냈어요 ({n}장)', qPdfDone: 'PDF로 내보냈어요',
      qShared: '공유 시트를 열었어요', qShareUnsupported: '이 기기에서는 공유 시트를 지원하지 않아 ZIP으로 저장했어요', qMarkedPosted: '게시됨으로 표시했어요',
      qGateBlocked: '검토 완료를 먼저 눌러 주세요', qNoProject: '저장된 프로젝트를 찾지 못했어요', qPreviewOpen: '큐 항목 미리보기',
      qSources: '출처 {n}건', qStatusLabel: '{s}',
      simTitle: '시뮬레이션', simMode: '테스트 모드 · 저장 안 함', simMock: '모의 응답 사용(네트워크 0회)', simLive: '실제로 1회 호출해 보기(키 필요)',
      simStep1: '① 정보 수집', simStep2: '② AI 구성', simStep3: '③ 슬라이드 렌더', simStep4: '④ 내보내기', simStep5: '⑤ 발행 타임라인',
      simNoSideEffect: '결과는 저장되지 않습니다. 저장소·현재 프로젝트·외부 상태를 바꾸지 않으며, 모의 응답은 네트워크를 쓰지 않습니다.',
      simRun: '시뮬레이션 다시 실행', simReroll: '모의 후보 다시 만들기', simPrompt: '프롬프트 보기', simNoApply: '결과 적용 안 함 · 닫기', simApply: '이 결과를 편집기로 적용',
      simLog: '단계별 로그', simCasesTitle: '자동 체크리스트 (S-1~S-6)', simPass: '통과', simFail: '실패',
      simCollectLine: '이 주제로 후보 {n}건을 쓸 예정입니다. 후보 미리보기:',
      simStep2Line: '모델: {model} · 프롬프트 {chars}자 · 예상 입력 {inTok}토큰 · 예상 출력 {outTok}토큰 · 요청 1회(수리 최대 1)',
      simQuotaLine: '예상 한도 소비: 무료 일일 요청의 약 1~2%',
      simChecksLine: '넘침 없음 {r}/{n} · 출처 슬라이드 {src} · AI 고지 {ai} · 표절 검사 {orig}',
      simExportLine: '내보내기 예상: {file} · PNG {n}장({w}×{h}) · PDF {n}쪽 · 약 {mb}MB',
      simTimelineLine: '{days}일: 하루 {daily}개 → {req}건 중 {gen}건 생성 가능 · 이월 {carry}건',
      simTimelineLine2: '발행 시간대 {hour}:00(KST) 시작 · 예상 1건당 18~30초 · 예상 총 {min}~{max}분',
      simLiveNote: '실제 호출 테스트는 키가 연결된 경우에만 켜집니다.', simLiveNoKey: '키가 없어 실제 호출은 꺼져 있어요 — AI 키를 연결하세요',
      simRunLive: '실제 1회 호출 테스트', simLiveOk: '실제 호출 성공 — {n}장 구성을 받았어요', simLiveFail: '실제 호출 실패',
      tLastSlide: '마지막 슬라이드는 삭제할 수 없어요',
      tUpdateReady: '새 버전이 준비됐어요', reload: '새로고침',
      tAutoDoneShort: '노트가 짧아 {n}장으로 만들었어요 — 내용을 더 넣으면 5~10장이 돼요',
      tLogoUnsupported: '지원하지 않는 로고 형식(PNG·JPEG·WebP만)이라 제거했어요',
      tProOnlineNote: '온라인 무료판은 체험용 Pro 토글이 종료되었습니다. 워터마크 없는 버전은 Pro 오프라인 에디션입니다.',
      sampleModalTitle: '샘플 템플릿 불러오기',
      sampleModalHint: '현재 작업을 샘플로 바꿉니다. 필요하면 먼저 JSON으로 저장하세요.',
      close: '닫기',
      proBadge: 'PRO', proChip: '',
      proModalTitle: 'CarouselStudio Pro · Offline Edition', proSoon: '판매 준비 중',
      proLead: '무료 온라인판은 이 브라우저에서 바로 쓰는 카드뉴스 생성기입니다. Pro 오프라인 에디션은 내보낸 PNG·PDF의 워터마크를 없애고, Pro 테마 2종(포레스트 저널 · 오션 블루)과 템플릿·상업 라이선스를 담은 일회성 오프라인 패키지입니다.',
      proFeatures: ['워터마크 제거 — 내보낸 PNG·PDF에 CarouselStudio 표기 없음', 'Pro 테마 2종 — 포레스트 저널 · 오션 블루', '오프라인 실행(설치·서버·로그인 없음)', '상업용 콘텐츠 제작 라이선스(재판매 제외)'],
      proPrice: '가격과 구매는 판매 페이지에서 안내합니다. 온라인 무료판은 계속 무료이며, 워터마크가 항상 표시됩니다.',
      proNotConnected: '판매 페이지가 아직 등록되지 않았어요 — 곧 판매를 시작합니다.',
      proBuy: '구매 페이지 열기', proBuyKmong: '크몽에서 구매', proBuyGumroad: 'Buy on Gumroad',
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
      tProLocked: 'Pro 오프라인 에디션 전용 테마예요',
      tProOffSwitched: '무료 테마로 바꿨습니다',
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
      more: '더 보기',
      /* v3.0: one-click auto pipeline + gallery arrow a11y */
      galleryPrevAria: '이전 슬라이드', galleryNextAria: '다음 슬라이드',
      autoPipeTitle: '원클릭 오늘의 Top 5 자동 제작',
      autoPipeHint: '버튼 한 번이면 최신 뉴스 로드 → 5~8장·3줄 요약 생성 → 저작권/표절 자동 검증 → 캡션·한/영 해시태그 → 1080×1350 PNG 일괄 렌더링 → 통합 ZIP 다운로드까지 6단계가 중간 개입 없이 자동으로 끝나요.',
      autoPipeTargetLabel: '대상', autoPipeTargetTop5: '오늘의 Top 5 (5세트)', autoPipeTargetTop3: '오늘의 Top 3 (3세트)', autoPipeTargetArticle: '현재 입력 기사 (1세트)',
      autoPipeCountLabel: '장수', autoPipeCountAuto: '자동 (5~8장)',
      autoPipeThreeLines: '✍️ 3줄 요약', autoPipeAutoCheck: '⚡ 페이지 열면 자동 점검',
      autoPipeGoTop5: '원클릭 오늘의 Top 5 자동 제작', autoPipeGoTop3: '원클릭 오늘의 Top 3 자동 제작', autoPipeGoArticle: '원클릭 현재 기사 자동 제작',
      autoPipeZipAgain: '통합 ZIP 다시 받기', autoPipeCopyAll: '전체 캡션 복사',
      autoPipeScope: '정직한 범위 안내: 이 브라우저 앱 안에서는 뉴스 수집부터 PNG·캡션·통합 ZIP 완성까지 100% 자동이에요. 다만 외부 SNS(Meta·Threads·TikTok 등) 공식 OAuth 토큰과 서버 없이 정적 페이지가 대신 로그인해 무인 자동 게시하는 일은 하지 않아요 — 완성된 ZIP과 캡션을 받아 붙여넣기만 하면 됩니다.',
      autoPipeStep1: '1. 뉴스 수집/로드', autoPipeStep2: '2. 5~8장 · 3줄 요약 자동 생성', autoPipeStep3: '3. 저작권/표절 자동 검증', autoPipeStep4: '4. 캡션 · 국영문 해시태그 생성', autoPipeStep5: '5. 1080×1350 PNG 일괄 렌더링', autoPipeStep6: '6. 통합 ZIP 패키지 자동 다운로드',
      autoPipeFeedLoading: '⚡ 피드 상태 점검 중…',
      autoPipeFeedOk: '✅ 피드 최신: {t} KST · Top 5 {n}건 준비됨 ({lang})',
      autoPipeFeedOff: '⚡ 페이지 열면 자동 점검 꺼짐 — 필요하면 피드 새로고침을 눌러 주세요.',
      autoPipeFeedEmpty: '⚠️ 오늘의 피드를 불러오지 못했어요 — [피드 새로고침]을 눌러 보세요.',
      autoPipeStarting: '자동 제작 시작…',
      autoPipeStep1Run: '1/6 뉴스 수집/로드 중…',
      autoPipeStep2Run: '2/6 세트 생성 중… ({i}/{n})',
      autoPipeStep3Run: '3/6 저작권/표절 검증 중… ({i}/{n})',
      autoPipeStep4Run: '4/6 캡션·해시태그 생성 중… ({i}/{n})',
      autoPipeStep5Run: '5/6 PNG 렌더링 {i}/{n}',
      autoPipeStep6Run: '6/6 통합 ZIP 묶는 중… ({n}세트 · {m}장)',
      autoPipeDone: '✅ 완료 — {n}세트 · 총 {m}장 · 통합 ZIP 다운로드',
      autoPipeDoneToast: '자동 제작 완료 — {n}세트 · ZIP 저장',
      autoPipeFail: '자동 제작을 마치지 못했어요: {msg}',
      autoPipeNeedArticle: '현재 입력 기사가 없어요 — 기사 제목·본문을 먼저 붙여넣어 주세요',
      autoPipeFeedEmptyToast: '오늘의 피드에 기사가 없어요 — 피드 새로고침을 눌러 보세요',
      autoPipeSummary: '✅ {n}세트 · 총 {m}장 PNG · 표절 PASS {p}/{n} · 통합 ZIP 다운로드 완료 ({file})',
      autoPipeSetMeta: '{n}장 · 테마 {theme} · 출처 {src}',
      autoPipeSetPass: '🛡️ 표절 PASS', autoPipeSetWarn: '⚠️ 표절 주의',
      autoPipeBadgeRebuilt: '↻ 자동 재작성 {n}',
      autoPipePreviewBtn: '👁️ 미리보기', autoPipeCopyBtn: '📋 캡션 복사', autoPipeEditBtn: '✏️ 편집으로',
      autoPipeCopied: '세트 캡션을 복사했어요', autoPipeCopyAllDone: '전체 캡션을 복사했어요',
      autoPipeZipAgainDone: '통합 ZIP을 다시 저장했어요', autoPipeNoZip: '아직 통합 ZIP이 없어요 — 먼저 자동 제작을 실행해 주세요',
      autoPipeEditToast: '세트를 편집기로 불러왔어요 ({n}장)',
      autoPipeChkVerbatim: '원문 복붙 0', autoPipeChkSource: '출처 포함', autoPipeChkAi: 'AI 고지 포함',
      autoPipeChkThree: '3줄 요약', autoPipeChkPng: '총 {n}장 PNG', autoPipeChkOrig: '표절 PASS', autoPipeChkFail: '(미달)'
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
      autoSplitHint: 'Reads lines, bullets and sentences to build 4–10 slides.',
      autoSplitPh: 'Paste notes, a script or bullet points here.\n\nThe first line becomes the cover title.\nExample:\n5 deductions you miss at year-end\n- Card deduction: debit cards earn more\n- Rent tax credit: keep lease and transfers\n- Medical & education: family receipts too\n- Pension savings & IRP: mind the lock-in\n- Leave sensitive data out, verify facts',
      autoSplitBtn: 'Auto-split into 4–10 slides',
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
      proTitle: 'CarouselStudio Pro · Offline Edition',
      proBrandHint: 'The free online version has no watermark removal or Pro theme demo. Watermark-free files are in the Pro Offline Edition.',
      proMore: 'About Pro Offline Edition',
      optSourceCitation: 'Show sources (source slide + SOURCES.txt)',
      proWatermarkNote: 'The free online version always shows the CarouselStudio watermark. Watermark-free files are the Pro Offline Edition.',
      exportTitle: 'Export', exportJson: 'Save project JSON', importJson: 'Load project JSON',
      dataTitle: 'Storage & reset',
      autosaveHint: 'Your work autosaves in this browser. Nothing is uploaded.',
      newProject: 'Start a blank project',
      footNote: 'Nothing leaves this device unless you connect a key. With an AI key, only the chosen topic and info candidates go to that AI service.',
      footFont: 'Typeface: Noto Sans KR (SIL OFL 1.1)',
      licenses: 'Licenses', terms: 'Terms', privacy: 'Privacy', refund: 'Refunds',
      aiKeyTitleShort: 'AI key', tabStart: 'Start', tabAuto: 'Auto',
      startTitle: 'Start fresh',
      artCardTitle: '📰 Article to carousel in one click',
      artCardHint: 'Paste an article title and body, or fetch the body from a link, and one tap builds a 7–10 slide carousel plus an SNS caption. Sentences are rewritten — never copied.',
      artHeadlineLabel: 'Article title (optional)',
      artHeadlinePh: 'e.g. Seoul opens youth AI voucher applications',
      artBodyLabel: 'Paste the article body / summary',
      artBodyPh: 'Paste the article body or a summary here. With a link you can fill it via [📥 Fetch body].',
      artSourceLabel: 'Publisher (optional)',
      artSourcePh: 'e.g. Yonhap News',
      artUrlLabel: 'Original link (optional, https://)',
      artThemeLabel: 'Theme',
      artThemeAuto: 'Auto pick (matches the article)',
      artMakeBtn: 'Make a carousel from the article',
      artBodyNeed: 'Paste the article body first.',
      artBodyShort: 'That is too short. Paste a little more of the article.',
      artUrlOnly: 'The body is empty. Try [📥 Fetch body] first — or, if a site blocks CORS, copy and paste the article text.',
      artUrlBad: 'Only links starting with https:// are accepted. Continuing without the link.',
      artGenerating: 'Building your carousel…',
      artAiWorking: 'Reworking with AI…',
      artDoneStatus: 'Applied to the editor · {n} slides ready',
      artCountLabel: 'Slides',
      artCountAuto: 'Auto (5–8)',
      artCount5: '5 slides', artCount6: '6 slides', artCount7: '7 slides', artCount8: '8 slides', artCount9: '9 slides', artCount10: '10 slides',
      artThreeLines: '✍️ 3-line summary mode',
      artThreeLinesHint: 'On: each point slide gets exactly 3 short lines. Off: paragraph-style bodies.',
      previewOpen: 'Full preview',
      galleryTitle: 'Full preview', galleryCount: '{n} slides',
      galleryTabGrid: 'Grid', galleryTabSwipe: 'Swipe (drag)',
      galleryZip: 'All PNG (ZIP)', galleryPdf: 'PDF', galleryEdit: 'Edit',
      gallerySlideLabel: 'Slide {i} · {type}', galleryDotAria: 'Show slide {i}',
      galleryPrevAria: 'Previous slide', galleryNextAria: 'Next slide', galleryEmpty: 'No slides to preview',
      artFetchBtn: 'Fetch body',
      artFetchHint: 'Reads public https:// article links only. If the site blocks it, a public reader (r.jina.ai) is used; if that fails we ask you to paste the body.',
      artFetchWorking: 'Fetching the article body…',
      artFetchDone: 'Article body fetched · title, body and publisher filled in',
      artFetchDoneReader: 'Article body fetched (via public reader) · title, body and publisher filled in',
      artFetchBlocked: 'This site blocks automatic article reading. Please copy the article body and paste it in the box below.',
      artFetchBad: 'Only public article links starting with https:// can be read.',
      artFetchTimeout: 'Fetching took too long. Try again in a moment or paste the article body.',
      artFetchNeedUrl: 'Enter the original link (https://) first.',
      artAppliedToast: 'Applied to the editor · {n} slides are ready in the Content tab',
      artSafePass: '🛡️ 0 copied sentences · Originality check PASS',
      artSafeWarn: '⚠️ Originality check needs a review',
      artAppliedBadge: '✅ Applied to the editor',
      artCaptionTitle: 'Ready-to-paste caption + hashtags',
      artCopyBtn: 'Copy caption',
      artCopied: 'Caption and hashtags copied',
      artCopyFail: 'Could not copy. Long-press the caption box to copy it manually',
      artResultMeta: '{n} slides · {provider} · originality {verdict} · 5-gram overlap {jac} · theme {theme}',
      slideAutofillBtn: 'Auto-write this slide',
      slideAutofillWorking: 'Writing…',
      slideAutofillUndo: 'Undo',
      slideAutofillUndoNone: 'Nothing to undo',
      slideAutofillUndone: 'Restored the previous content',
      slideAutofillHint: 'Writes this single slide from the article or project context. Tap again for a different wording. ➕ Add content keeps what is there and appends one new bullet or sentence.',
      slideAppendBtn: 'Add content',
      slideAppendWorking: 'Adding…',
      slideAppendDone: 'Added content to slide {i}',
      slideAppendTipDone: 'Added a practical tip to slide {i}',
      slideAppendFail: 'Could not add content — please try again',
      slideAppendAlready: 'Nothing left to add to this slide',
      slideAutofillDone: 'Wrote slide {i} automatically',
      slideAutofillSrcOffline: 'written offline with rules (no key)',
      slideAutofillSrcAi: 'written by AI ({provider})',
      slideAutofillSrcFallback: 'AI call failed — written offline with rules',
      slideAutofillOrigPass: 'Originality check PASS',
      slideAutofillOrigWarn: 'Originality check needs review',
      slideAutofillFail: 'Auto-write failed — please try again',
      fillEmptyBtn: 'Fill all empty slides',
      fillEmptyWorking: 'Filling empty slides…',
      fillEmptyNone: 'No empty slides to fill',
      fillEmptyDone: 'Filled {n} empty slides automatically',
      startHint: 'Type a topic and pick info candidates. AI builds a card-news draft with fact summaries, source credits and original wording.',
      startTopicLabel: 'Topic', startTopicPh: 'e.g. 2027 minimum wage — what small businesses should know',
      startCount: 'Slides', startTone: 'Tone', startAudience: 'Audience',
      toneFriendly: 'Friendly guide', toneExpert: 'Expert brief', toneBold: 'Short & punchy',
      audGeneral: 'General readers', audSmallBiz: 'Small business', audWorker: 'Office workers', audStudent: 'Students', audInvestor: 'Investors',
      sourceModeLabel: 'How to get info',
      sourceModeAuto: 'Auto (feed/search)', sourceModeByok: 'Search with my key', sourceModeManual: 'My own notes',
      btnFetchInfo: 'Fetch info', fetching: 'Fetching…',
      infoEmpty: 'No candidates found — add your own notes or connect an AI key.',
      infoFeedNone: 'No feed is ready yet. Continue with your own notes or connect a Gemini key for search.',
      infoFound: '{n} candidates fetched', infoNeedTopic: 'Enter a topic first', infoNeedKey: 'Connect a free AI key first',
      infoByokNeedsGemini: 'Search with your own key needs a Gemini key. Pick Gemini in AI key settings.',
      infoGroundingNone: 'No sources came back from search. Continue with your own notes.',
      candTitle: 'Info candidates', candSelectAll: '☑ Select all',
      copyrightWarn: 'Never paste article text — use titles, links and short notes only. Summaries are rewritten with source credits.',
      candEmptyHint: 'No candidates yet. Add a note with its source link, or connect an AI key.',
      candSelected: '{n} selected', candMinOne: 'Pick at least 1', candSelectAllClear: '☐ Clear all',
      candOfficial: 'Official', candPress: 'Press', candBlog: 'Blog', candUnknown: 'Unverified source', candManual: 'My note', candMock: 'Demo', candStale: 'Older than 30 days',
      candRelevance: 'Relevance {n}%',
      safeBadgeTitle: '🛡️ Copyright-safe rework',
      safeBadgeBody: 'No article text copied · facts rewritten in new words · source (publisher, link, date) · AI disclosure applied automatically',
      startTopicHint: 'Topic is optional. Leave it empty and press [Fetch info] to pull the latest feed right away.',
      btnTop5: 'Today’s Top 5 news',
      top5Found: 'Loaded {n} Top 5 stories — tick the ones you want and rework them right away',
      top5Fallback: 'Top 5 feed is not ready yet — loaded {n} items from the latest feed',
      top5None: 'No news feed is ready yet',
      latestLoaded: 'Loaded {n} items from the latest feed',
      infoNoMatch: 'No article matched “{q}” — continue with one of the buttons below',
      fbMsg: 'No article for that keyword yet. Continue with one of the buttons below.',
      fbMsgQ: 'No article matched “{q}” yet. Continue with one of the buttons below.',
      fbShowLatest: 'Show latest popular news',
      fbGrounding: 'Web search with my AI key (Gemini grounding)',
      fbSim: 'Try the simulation',
      feedTitle: 'Today’s news feed',
      feedHint: 'Updated every morning from public RSS: core facts rewritten in new sentences. [Add] makes a candidate, [Open draft] loads the finished draft, and [Fetch body → 5–8 slides] fills the article fields with the reworked briefing and builds slides right away.',
      feedRefresh: 'Refresh feed',
      feedLoading: 'Loading feed…',
      feedUpdated: '{n} items · updated {t}',
      feedEmpty: 'No news feed is ready yet. Press [Refresh feed] again in a moment.',
      feedEmptyShort: 'No feed',
      feedAddCand: 'Add', feedLoad: 'Open draft', feedBodyBtn: 'Fetch body → 5–8 slides', candBodyBtn: 'Load body',
      feedBodyLoading: 'Loading the briefing…', feedBodyFail: 'Could not load the feed body', feedBodyDone: 'Briefing paragraphs filled — carousel built',
      feedCandAdded: 'Added to candidates',
      feedLoaded: 'Draft loaded — {n} slides',
      feedLoadFail: 'Could not load this feed item',
      feedSources: '{n} source(s)',
      relayTitle: '⚙️ Optional: request an unattended run in your own repository (GitHub Actions relay)',
      relayHint: 'Ask the carousel-relay workflow in your own repository (fork) to collect and rework RSS for a keyword. Visitors of this public site cannot trigger someone else’s repo — only your own. The token is kept in this tab session (sessionStorage) only and is never written to code or exports.',
      relayOwner: 'Repository owner', relayRepo: 'Repository name', relayKeyword: 'Keyword (optional)', relayKeywordPh: 'e.g. minimum wage',
      relayPatLabel: 'GitHub fine-grained PAT (Actions: read and write on that repo)',
      relayShow: 'Hold to view', relaySave: 'Save to session', relayDelete: 'Delete token',
      relayCount: 'Items to build (1–5)', relayPatState: 'Token status',
      relayPatNone: 'Not saved (session only)', relayPatSaved: 'Saved · {p}',
      relaySaved: 'Token saved to this tab session', relayRemoved: 'Token deleted',
      relayDispatch: 'Request relay run', relaySending: 'Sending…',
      relaySent: 'Relay run requested — check again with [Refresh feed] in 1–2 minutes',
      relayNeed: 'Enter owner, repo and PAT',
      relayFailAuth: 'Token lacks permission — give the fine-grained PAT Actions: read and write',
      relayFail404: 'Workflow not found — check that carousel-relay.yml exists in that repository',
      relayFailInput: 'Invalid input',
      relayFail: 'Request failed ({s})',
      btnAddManual: '＋ Add my notes', manualLabel: 'Paste a note or summary',
      manualTextPh: 'Write the facts you remember as one short summary (never paste article body text)',
      manualUrlLabel: 'Source link (required, https://)',
      manualWarn: 'Do not copy article body text. Write only the facts you remember or a one-line summary.',
      manualAdd: 'Add to candidates', cancel: 'Cancel',
      manualNeedText: 'Write a note first', manualNeedUrl: 'Enter a source link (https://)', manualAdded: 'Added to candidates',
      makeTitle: 'Create', btnAiGenerate: 'Make with AI', aiGenerating: 'Generating…', simFromStart: 'Preview with Simulation',
      aiNeedSources: 'Pick at least one source candidate to use AI generation. Without a key, the offline rule-based template is used.',
      aiSelectFirst: 'Select at least one candidate',
      aiApply: 'Use in editor', aiRegenerate: 'Regenerate', aiDiscard: 'Discard',
      aiDraftBanner: 'AI draft. Verify facts before posting.',
      aiMockBanner: 'Draft from a mock response. Nothing was saved — press Use in editor to apply it.',
      aiTemplateBanner: 'Made with the offline rule-based template (no key). Please review the text. AI draft.',
      aiApplied: 'Applied to the editor — {n} slides', aiDiscarded: 'Draft discarded',
      aiNeedKey: 'Connect a free AI key first (or use mock response)', aiKeyOk: 'Key connected', aiKeyBad: 'Key is not valid or is disabled',
      aiRateLimit: 'Free limit reached. Try again after {t}',
      aiCorsBlocked: 'Direct calls are blocked in this browser — try another key or your own notes',
      aiServerBusy: 'The AI server is busy or the connection dropped', aiBadRequest: 'Input is too long — reduce candidates and retry',
      aiTimeout: 'The AI response timed out', aiJsonFail: 'AI broke the format — used the rule-based template instead',
      aiModelMissing: 'Model not found — reload the model list',
      aiOrigPass: 'Originality check passed', aiOrigWarn: 'Some sentences are close to the source — regenerate recommended',
      aiOrigVerbatim: 'A sentence overlaps the source by {n}+ characters', aiOrigTitle: 'Title is almost identical to a source title', aiOrigClose: 'Wording is close to the source',
      aiFallbackNote: 'The live call failed, so the rule-based template was used instead',
      aiKeyTitle: 'Free AI key (BYOK)',
      aiKeyPrivacy: 'Only the selected candidates’ titles, short summaries and the topic are sent to that provider. Nothing goes anywhere else. No tracking code.',
      aiKeyProvider: 'Provider', aiKeyField: 'API key', aiKeyShow: 'Hold to view', aiKeyDelete: 'Delete key',
      aiKeyModelLabel: 'Model', aiKeyLoadModels: 'Load models', aiKeyLoading: 'Loading…',
      aiKeyModelAuto: 'Auto (lightest free model first)',
      aiKeyFallbackNote: 'Could not load the list — using the built-in fallback list. Models change often.',
      aiKeyStorageLabel: 'Store in', aiKeySession: 'This tab only (default) — cleared when closed', aiKeyLocal: 'Remember on this device',
      aiKeyWarn: 'Remembering stores it as plain text in this browser. Avoid on shared PCs.',
      aiKeyBrowserWarn: 'Keys typed in a browser can be read by apps and extensions on this device. Use a free-tier-only key and check your usage regularly.',
      aiKeyTest: 'Test connection', aiKeyTestOk: 'Connected — {n} models found', aiKeyTestFail: 'Connection failed',
      aiKeySaved: 'Key saved for this tab', aiKeySavedLocal: 'Key saved on this device', aiKeyRemoved: 'Key deleted',
      aiKeyEmpty: 'Enter an API key', aiKeyFormat: 'This key does not look like the provider format — saving anyway. Check with Test connection.',
      aiKeyConnected: 'Connected', aiKeyNotTested: 'Not tested yet', aiKeyDeleteDone: 'Key deleted — AI buttons are disabled',
      autoTitle: 'Auto-publish settings', autoDaily: 'Posts per day', autoHour: 'Start hour (KST)',
      autoDailyHint: '1–3 is recommended given free AI limits and render time. (1–10)',
      autoTopics: 'Topic pool (one per line)', autoTopicsPh: 'Open-source AI card news tools\n2027 minimum wage impact on small business',
      autoEnable: 'Turn on auto creation (runs only while the app is open)',
      autoBrowserOnly: 'Runs only while the app is open. Unattended runs are only possible with the repo relay (Phase 3).',
      autoQuota: 'Daily quota: {used} / {daily} made today · {left} left · last run {last}',
      autoQuotaFull: 'Today’s quota is used up — try again tomorrow',
      autoRunNow: 'Run one cycle now', autoRunning: 'Working…', autoPause: 'Pause', autoResume: 'Resume', autoPaused: 'Paused',
      autoSim: 'Simulation (7-day preview)', autoIcs: 'Export schedule (.ics)',
      autoNeedTopics: 'Add at least one topic to the pool', autoNoSlot: 'Nothing to create right now',
      autoCycleDone: 'Made {n} item(s) — review them in the queue', autoCycleFallback: 'Made with the rule-based template (no key) — please review',
      autoIcsDone: 'Schedule file (.ics) saved',
      queueTitle: 'Publish queue', queueEmpty: 'The queue is empty. Press [Run one cycle now] to create the first item.',
      qApprovalGate: 'Export and share unlock only after you press [Approve]. Nothing is exported before approval.',
      qPending: 'Pending', qScheduled: 'Scheduled', qGenerating: 'Generating', qReview: 'Needs review', qReady: 'Ready to post', qPublished: 'Published', qError: 'Failed', qCanceled: 'Canceled',
      qPreview: 'Preview', qEdit: 'Edit', qApprove: 'Approve', qExport: 'ZIP', qPdf: 'PDF', qShare: 'Share', qDelete: 'Delete', qRetry: 'Retry', qMarkPosted: 'Mark posted', qKeySettings: 'Key settings',
      qDeleting: 'Item deleted', qApproved: 'Approved — moved to Ready to post', qExported: 'Exported ZIP ({n} slides)', qPdfDone: 'Exported PDF',
      qShared: 'Share sheet opened', qShareUnsupported: 'Sharing is not supported here — saved as ZIP instead', qMarkedPosted: 'Marked as published', qRetryDone: 'Regenerated',
      qGateBlocked: 'Press Approve first', qNoProject: 'Saved project not found', qPreviewOpen: 'Queue item preview',
      qSources: '{n} sources', qStatusLabel: '{s}',
      simTitle: 'Simulation', simMode: 'Test mode · not saved', simMock: 'Mock response (0 network calls)', simLive: 'One real call (needs key)',
      simStep1: '① Collect info', simStep2: '② AI outline', simStep3: '③ Render slides', simStep4: '④ Export', simStep5: '⑤ Publish timeline',
      simNoSideEffect: 'Nothing is saved. Storage, the current project and outside state are untouched. Mock responses use no network.',
      simRun: 'Run simulation again', simReroll: 'Reroll mock candidates', simPrompt: 'View prompt', simNoApply: 'Discard result · Close', simApply: 'Apply this result to the editor',
      simLog: 'Step log', simCasesTitle: 'Auto checklist (S-1–S-6)', simPass: 'pass', simFail: 'fail',
      simCollectLine: 'Will use {n} candidate(s) for this topic. Candidate preview:',
      simStep2Line: 'Model: {model} · prompt {chars} chars · est. input {inTok} tok · est. output {outTok} tok · 1 request (max 1 repair)',
      simQuotaLine: 'Estimated quota use: about 1–2% of the free daily requests',
      simChecksLine: 'Rendered {r}/{n} · source slide {src} · AI disclosure {ai} · originality {orig}',
      simExportLine: 'Export estimate: {file} · {n} PNG ({w}×{h}) · {n}-page PDF · about {mb} MB',
      simTimelineLine: '{days} days: {daily}/day → {gen} of {req} can be created · carried over {carry}',
      simTimelineLine2: 'Starts at {hour}:00 (KST) · 18–30s per item · about {min}–{max} min total',
      simLiveNote: 'The real-call test turns on only when a key is connected.', simLiveNoKey: 'No key — real call is off. Connect an AI key.',
      simRunLive: 'One real call test', simLiveOk: 'Live call succeeded — got a {n}-slide outline', simLiveFail: 'Live call failed',
      tLastSlide: 'You need at least one slide',
      tUpdateReady: 'A new version is ready', reload: 'Reload',
      tAutoDoneShort: 'Short note — made {n} slides. Add more lines for 5–10.',
      tLogoUnsupported: 'Unsupported logo format (PNG/JPEG/WebP only) — removed',
      tProOnlineNote: 'The demo Pro toggle is gone in the free online version. Watermark-free files are in the Pro Offline Edition.',
      sampleModalTitle: 'Load a sample template',
      sampleModalHint: 'This replaces your current work. Export JSON first if you want to keep it.',
      close: 'Close',
      proBadge: 'PRO', proChip: '',
      proModalTitle: 'CarouselStudio Pro · Offline Edition', proSoon: 'Coming soon',
      proLead: 'The free online version runs right in this browser. The Pro Offline Edition removes the watermark from exported PNG/PDF files and adds 2 Pro themes (Forest Journal · Ocean Blue), templates and a commercial-use licence as a one-time offline package.',
      proFeatures: ['Watermark-free — no CarouselStudio credit on exported PNG/PDF', '2 Pro themes — Forest Journal · Ocean Blue', 'Runs offline (no install, server or login)', 'Commercial content licence (no resale)'],
      proPrice: 'Price and checkout are listed on the sales page. The online version stays free and always shows the watermark.',
      proNotConnected: 'The sales page is not registered yet — sales are coming soon.',
      proBuy: 'Open sales page', proBuyKmong: 'Buy on Kmong', proBuyGumroad: 'Buy on Gumroad',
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
      tProLocked: 'Pro Offline Edition theme only',
      tProOffSwitched: 'Switched to a free theme',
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
      more: 'More',
      /* v3.0: one-click auto pipeline + gallery arrow a11y */
      galleryPrevAria: 'Previous slide', galleryNextAria: 'Next slide',
      autoPipeTitle: 'One-click today’s Top 5 auto make',
      autoPipeHint: 'One button runs all six steps with no input in between: load the latest news → build 5–8 slides with 3-line summaries → automatic copyright/originality check → captions and KO/EN hashtags → batch 1080×1350 PNG render → combined ZIP download.',
      autoPipeTargetLabel: 'Target', autoPipeTargetTop5: 'Today’s Top 5 (5 sets)', autoPipeTargetTop3: 'Today’s Top 3 (3 sets)', autoPipeTargetArticle: 'Current article (1 set)',
      autoPipeCountLabel: 'Slides', autoPipeCountAuto: 'Auto (5–8)',
      autoPipeThreeLines: '✍️ 3-line summary', autoPipeAutoCheck: '⚡ Check feed on open',
      autoPipeGoTop5: 'One-click today’s Top 5 auto make', autoPipeGoTop3: 'One-click today’s Top 3 auto make', autoPipeGoArticle: 'One-click current article auto make',
      autoPipeZipAgain: 'Download combined ZIP again', autoPipeCopyAll: 'Copy all captions',
      autoPipeScope: 'Honest scope: inside this browser app the run from news loading to PNG, captions and the combined ZIP is 100% automatic. Unattended posting to external SNS (Meta, Threads, TikTok…) is not done here — a static page has no official OAuth token or server, so nothing fakes auto-posting. Take the finished ZIP and captions and paste them in.',
      autoPipeStep1: '1. Load news', autoPipeStep2: '2. Build 5–8 slides · 3-line summaries', autoPipeStep3: '3. Copyright / originality check', autoPipeStep4: '4. Captions · KO/EN hashtags', autoPipeStep5: '5. Batch render 1080×1350 PNG', autoPipeStep6: '6. Auto-download combined ZIP',
      autoPipeFeedLoading: '⚡ Checking feed status…',
      autoPipeFeedOk: '✅ Feed is current: {t} KST · Top 5 {n} items ready ({lang})',
      autoPipeFeedOff: '⚡ Check-on-open is off — press Feed refresh if you need the latest.',
      autoPipeFeedEmpty: '⚠️ Could not load today’s feed — try [Feed refresh].',
      autoPipeStarting: 'Starting auto make…',
      autoPipeStep1Run: '1/6 Loading news…',
      autoPipeStep2Run: '2/6 Building sets… ({i}/{n})',
      autoPipeStep3Run: '3/6 Copyright / originality check… ({i}/{n})',
      autoPipeStep4Run: '4/6 Captions · hashtags… ({i}/{n})',
      autoPipeStep5Run: '5/6 Rendering PNG {i}/{n}',
      autoPipeStep6Run: '6/6 Packing the combined ZIP… ({n} sets · {m} slides)',
      autoPipeDone: '✅ Done — {n} sets · {m} PNGs · combined ZIP downloaded',
      autoPipeDoneToast: 'Auto make done — {n} sets · ZIP saved',
      autoPipeFail: 'Auto make could not finish: {msg}',
      autoPipeNeedArticle: 'No article yet — paste the article title and body first',
      autoPipeFeedEmptyToast: 'Today’s feed has no articles — try Feed refresh',
      autoPipeSummary: '✅ {n} sets · {m} PNGs · originality PASS {p}/{n} · combined ZIP downloaded ({file})',
      autoPipeSetMeta: '{n} slides · theme {theme} · source {src}',
      autoPipeSetPass: '🛡️ Originality PASS', autoPipeSetWarn: '⚠️ Originality warning',
      autoPipeBadgeRebuilt: '↻ auto-rewritten {n}',
      autoPipePreviewBtn: '👁️ Preview', autoPipeCopyBtn: '📋 Copy caption', autoPipeEditBtn: '✏️ Edit',
      autoPipeCopied: 'Set caption copied', autoPipeCopyAllDone: 'All captions copied',
      autoPipeZipAgainDone: 'Combined ZIP saved again', autoPipeNoZip: 'No combined ZIP yet — run auto make first',
      autoPipeEditToast: 'Loaded the set into the editor ({n} slides)',
      autoPipeChkVerbatim: '0 verbatim copies', autoPipeChkSource: 'Source credited', autoPipeChkAi: 'AI notice included',
      autoPipeChkThree: '3-line summary', autoPipeChkPng: '{n} PNGs total', autoPipeChkOrig: 'Originality PASS', autoPipeChkFail: '(missed)'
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
    exporting: false,
    autofillUndo: {},
    autofillVar: {},
    appendVar: {},
    undoKind: {},
    autofillBusy: false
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
    if (typeof v !== 'string' || v.length >= 1600000) return null;
    var m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(v);
    if (!m) return null;
    var sig = { png: 'iVBORw0KGgo', jpeg: '/9j/', webp: 'UklGR' }[m[1]];
    if (m[2].indexOf(sig) !== 0) return null;
    return v;
  }
  function validLink(v) {
    if (typeof v !== 'string') return '';
    v = v.trim();
    if (!v || v.length > 300) return '';
    try {
      var u = new URL(v);
      if (u.protocol !== 'https:') return '';
      if (u.username || u.password) return '';
      if (!u.hostname || u.hostname.indexOf('.') < 0) return '';
      return u.href;
    } catch (e) { return ''; }
  }
  function cleanSource(s) {
    if (!s || typeof s !== 'object') return null;
    var url = validLink(s.url || '');
    var title = cleanStr(s.title, 200);
    if (!title && !url) return null;
    var kind = ['press', 'official', 'blog', 'unknown'].indexOf(s.kind) >= 0 ? s.kind : 'unknown';
    var origin = ['feed', 'grounding', 'manual', 'mock'].indexOf(s.origin) >= 0 ? s.origin : 'manual';
    var pubd = (typeof s.publishedAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s.publishedAt)) ? s.publishedAt.slice(0, 10) : null;
    var acc = (typeof s.accessedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(s.accessedAt)) ? s.accessedAt.slice(0, 24) : null;
    return { id: cleanStr(s.id, 40), title: title, url: url, publisher: cleanStr(s.publisher, 40), publishedAt: pubd, accessedAt: acc, kind: kind, origin: origin };
  }
  function cleanOrigin(o) {
    if (!o || typeof o !== 'object') return null;
    var kind = ['ai', 'manual', 'sample', 'import'].indexOf(o.kind) >= 0 ? o.kind : 'manual';
    var sources = Array.isArray(o.sources) ? o.sources.slice(0, 5).map(cleanSource).filter(Boolean) : [];
    var ai = null;
    if (o.ai && typeof o.ai === 'object') {
      ai = { provider: cleanStr(o.ai.provider, 30), model: cleanStr(o.ai.model, 80), promptVersion: cleanStr(o.ai.promptVersion, 20), generatedAt: cleanStr(o.ai.generatedAt, 30), editedByHuman: !!o.ai.editedByHuman };
    }
    var orig = null;
    if (o.originality && typeof o.originality === 'object') {
      var v = ['pass', 'warn', 'rewritten'].indexOf(o.originality.verdict) >= 0 ? o.originality.verdict : 'pass';
      orig = { checked: !!o.originality.checked, verdict: v };
    }
    return { kind: kind, topic: cleanStr(o.topic, 120), lang: o.lang === 'en' ? 'en' : 'ko', sources: sources, ai: ai, originality: orig, template: !!o.template };
  }
  function cleanVisual(v) {
    if (!v || typeof v !== 'object') return null;
    var type = ['bignumber', 'timeline', 'compare', 'keyword'].indexOf(v.type) >= 0 ? v.type : '';
    if (!type) return null;
    var items = Array.isArray(v.items) ? v.items.slice(0, 4).map(function (it) {
      if (!it || typeof it !== 'object') return null;
      return { v: cleanStr(it.v, 20), t: cleanStr(it.t, 40) };
    }).filter(function (x) { return x && (x.v || x.t); }) : [];
    var out = {
      type: type, value: cleanStr(v.value, 20), label: cleanStr(v.label, 60),
      items: items, keyword: cleanStr(v.keyword, 30),
      tags: Array.isArray(v.tags) ? v.tags.slice(0, 5).map(function (x) { return cleanStr(x, 24); }).filter(Boolean) : []
    };
    if (type === 'bignumber' && !out.value) return null;
    if ((type === 'timeline' || type === 'compare') && !items.length) return null;
    if (type === 'keyword' && !out.keyword && !out.tags.length) return null;
    return out;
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
      cta: cleanStr(s.cta, 40),
      visual: cleanVisual(s.visual),
      bridge: cleanStr(s.bridge, 80)
    };
  }
  function validateProject(p) {
    if (!p || typeof p !== 'object') return null;
    var preset = R.PRESETS[p.preset] ? p.preset : 'instagram';
    var themeObj = R.getTheme(typeof p.theme === 'string' ? p.theme : '');
    if (themeObj.pro) themeObj = R.getTheme('clean-editorial'); /* online free build: Pro themes stay locked */
    var brand = (p.brand && typeof p.brand === 'object') ? p.brand : {};
    var options = (p.options && typeof p.options === 'object') ? p.options : {};
    var colors = (p.colors && typeof p.colors === 'object') ? p.colors : {};
    var slides = Array.isArray(p.slides) ? p.slides.slice(0, 40).map(cleanSlide).filter(Boolean) : [];
    if (!slides.length) slides.push(blankSlide('cover'));
    return {
      version: 2,
      title: cleanStr(p.title, 60) || 'CarouselStudio',
      preset: preset,
      theme: themeObj.id,
      colors: { primary: hexOrNull(colors.primary), accent: hexOrNull(colors.accent), bg: hexOrNull(colors.bg) },
      brand: { name: cleanStr(brand.name, 40), handle: cleanStr(brand.handle, 40), logo: validLogo(brand.logo) },
      options: {
        pageNumbers: options.pageNumbers !== false,
        originalBadge: options.originalBadge !== false,
        aiDisclosure: !!options.aiDisclosure,
        sourceCitation: options.sourceCitation !== false
      },
      slides: slides,
      origin: cleanOrigin(p.origin)
    };
  }
  function blankSlide(type) {
    return {
      id: 's' + Math.random().toString(36).slice(2, 9),
      type: type || 'point', kicker: '', headline: '', body: '', bullets: [],
      footer: '', showPage: true, cta: ''
    };
  }
  var BLANK_STR = {
    ko: { title: '새 캐러셀', brand: '내 브랜드', handle: '@your.handle', coverKicker: '오리지널 가이드', pointKicker: '포인트 01' },
    en: { title: 'New carousel', brand: 'Your brand', handle: '@your.handle', coverKicker: 'ORIGINAL GUIDE', pointKicker: 'POINT 01' }
  };
  function blankProject(lang) {
    var L = BLANK_STR[lang === 'en' ? 'en' : 'ko'];
    return {
      version: 2, title: L.title, preset: 'instagram', theme: 'clean-editorial',
      colors: { primary: null, accent: null, bg: null },
      brand: { name: L.brand, handle: L.handle, logo: null },
      options: { pageNumbers: true, originalBadge: true, aiDisclosure: false, sourceCitation: true },
      slides: [
        { id: 's' + Math.random().toString(36).slice(2, 9), type: 'cover', kicker: L.coverKicker, headline: '', body: '', bullets: [], footer: '', showPage: true, cta: '' },
        { id: 's' + Math.random().toString(36).slice(2, 9), type: 'point', kicker: L.pointKicker, headline: '', body: '', bullets: [], footer: '', showPage: true, cta: '' }
      ],
      origin: null
    };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ───────────── storage ───────────── */
  var saveTimer = null;
  function safeProjectCopy() {
    try {
      if (window.CS_AI && CS_AI.stripSecrets) return CS_AI.stripSecrets(state.project);
    } catch (e) { }
    return state.project;
  }
  function persist(now) {
    if (saveTimer) clearTimeout(saveTimer);
    var run = function () {
      saveTimer = null;
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify({ v: 2, lang: state.lang, project: safeProjectCopy() }));
        localStorage.setItem(LANG_KEY, state.lang);
      } catch (e) {
        try {
          var copy = clone(state.project);
          if (copy.brand && copy.brand.logo) {
            copy.brand.logo = null;
            if (window.CS_AI && CS_AI.stripSecrets) copy = CS_AI.stripSecrets(copy);
            localStorage.setItem(STORE_KEY, JSON.stringify({ v: 2, lang: state.lang, project: copy }));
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
      var rawProject = obj && obj.project ? obj.project : obj;
      var p = validateProject(rawProject);
      if (!p) return null;
      var hadPro = !!(rawProject && ((rawProject.options && rawProject.options.proPreview) || R.getTheme(String(rawProject.theme || '')).pro));
      var hadBadLogo = !!(rawProject && rawProject.brand && rawProject.brand.logo && !p.brand.logo);
      return { project: p, lang: (obj.lang === 'en' || obj.lang === 'ko') ? obj.lang : 'ko', hadPro: hadPro, hadBadLogo: hadBadLogo };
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
    if (['image/png', 'image/jpeg', 'image/webp'].indexOf(file.type) < 0) { toast(t('tLogoUnsupported')); return; }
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
        { cls: 'dup', txt: '⧉', label: t('dup'), fn: function () { duplicateSlide(i); } }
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
      var delBtn = mk('button', 'icon-btn del', '✕');
      delBtn.type = 'button';
      delBtn.title = t('del'); delBtn.setAttribute('aria-label', t('del') + ' — ' + (i + 1));
      if (state.project.slides.length <= 1) {
        delBtn.disabled = true;
        delBtn.title = t('tLastSlide'); delBtn.setAttribute('aria-label', t('tLastSlide'));
      }
      delBtn.addEventListener('click', function (ev) { ev.stopPropagation(); deleteSlide(i); });
      li.appendChild(delBtn);
      el.slideList.appendChild(li);
    });
  }

  function selectSlide(i) {
    var n = state.project.slides.length;
    state.current = Math.max(0, Math.min(n - 1, i));
    renderSlideList();
    fillEditor();
    drawPreview();
    setAutofillStatus('', '');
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
    if (state.project.slides.length <= 1) { toast(t('tLastSlide')); return; }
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
    syncSlideAutofillUI();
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

  /* ───────────── v2.3: per-slide auto-write ───────────── */
  function slideIsEmpty(s) {
    if (!s) return false;
    if ((s.headline || '').trim() || (s.body || '').trim()) return false;
    if (Array.isArray(s.bullets) && s.bullets.length) return false;
    return true;
  }
  function slideContentSnap(s) {
    return {
      kicker: s.kicker || '', headline: s.headline || '', body: s.body || '',
      bullets: (s.bullets || []).slice(), cta: s.cta || ''
    };
  }
  function applySlideContent(s, c) {
    if (!s || !c) return;
    s.kicker = cleanStr(c.kicker, 40);
    s.headline = cleanStr(c.headline, 200);
    s.body = cleanStr(c.body, 700);
    s.bullets = Array.isArray(c.bullets) ? c.bullets.slice(0, 10).map(function (b) { return cleanStr(b, 160).trim(); }).filter(Boolean) : [];
    s.cta = cleanStr(c.cta, 40);
  }
  function syncSlideAutofillUI() {
    var s = currentSlide();
    var hasUndo = !!(s && state.autofillUndo[s.id]);
    if (el.btnSlideUndoAutofill) setHidden(el.btnSlideUndoAutofill, !hasUndo);
  }
  function setAutofillStatus(text, cls) {
    if (!el.slideAutofillStatus) return;
    el.slideAutofillStatus.className = 'status-line' + (cls ? ' ' + cls : '');
    el.slideAutofillStatus.textContent = text || '';
  }
  function getSlideContext() {
    try { if (window.CS_V2UI && CS_V2UI.getSlideContext) return CS_V2UI.getSlideContext(); } catch (e) { }
    return null;
  }
  function autofillSourceText(res, detail) {
    if (!res) return '';
    if (res.mode === 'ai' && !res.fallback) return t('slideAutofillSrcAi', { provider: (res.provider || 'AI') });
    if (res.fallback) return t('slideAutofillSrcFallback') + (detail && res.fallbackReason ? ' (' + res.fallbackReason + ')' : '');
    return t('slideAutofillSrcOffline');
  }
  function finishSlideAutofill(s, idx, v, res) {
    state.autofillBusy = false;
    var btn = el.btnSlideAutofill;
    var span = btn ? btn.querySelector('span') : null;
    if (btn) btn.disabled = false;
    if (span) span.textContent = t('slideAutofillBtn');
    if (!res || !res.ok || !res.slide) {
      setAutofillStatus(t('slideAutofillFail'), 'bad');
      toast(t('slideAutofillFail'));
      return;
    }
    if (state.project.slides.indexOf(s) < 0) return;
    state.autofillUndo[s.id] = slideContentSnap(s);
    state.undoKind[s.id] = 'autofill';
    state.appendVar[s.id] = 0;
    applySlideContent(s, res.slide);
    state.autofillVar[s.id] = v + 1;
    markDirty();
    renderSlideList();
    fillEditor();
    drawPreview();
    persist();
    var src = autofillSourceText(res, true);
    var srcShort = autofillSourceText(res, false);
    var tail = (res.originality && res.originality.verdict === 'warn') ? ' · ' + t('slideAutofillOrigWarn')
      : (res.contextSource === 'article' ? ' · ' + t('slideAutofillOrigPass') : '');
    setAutofillStatus(src + tail, res.fallback ? '' : 'ok');
    toast(t('slideAutofillDone', { i: idx + 1 }) + ' · ' + srcShort);
  }
  function doSlideAutofill() {
    if (state.autofillBusy) return;
    var s = currentSlide();
    if (!s) return;
    if (!window.CS_AI || !CS_AI.autofillSlide) { toast(t('slideAutofillFail')); return; }
    var idx = state.current;
    var v = state.autofillVar[s.id] || 0;
    var btn = el.btnSlideAutofill;
    var span = btn ? btn.querySelector('span') : null;
    state.autofillBusy = true;
    if (btn) btn.disabled = true;
    if (span) span.textContent = t('slideAutofillWorking');
    setAutofillStatus(t('slideAutofillWorking'), '');
    CS_AI.autofillSlide({
      project: state.project, slideIndex: idx, slide: clone(s),
      articleContext: getSlideContext(), variation: v, useByok: true, lang: state.lang
    }).then(function (res) { finishSlideAutofill(s, idx, v, res); }, function () { finishSlideAutofill(s, idx, v, null); });
  }
  function doSlideAutofillUndo() {
    var s = currentSlide();
    if (!s) return;
    var snap = state.autofillUndo[s.id];
    if (!snap) { toast(t('slideAutofillUndoNone')); return; }
    applySlideContent(s, snap);
    delete state.autofillUndo[s.id];
    if (state.undoKind[s.id] === 'append') {
      if (state.appendVar[s.id]) state.appendVar[s.id] = Math.max(0, state.appendVar[s.id] - 1);
    } else if (state.autofillVar[s.id]) {
      state.autofillVar[s.id] = Math.max(0, state.autofillVar[s.id] - 1);
    }
    delete state.undoKind[s.id];
    markDirty();
    renderSlideList(); fillEditor(); drawPreview(); persist();
    setAutofillStatus(t('slideAutofillUndone'), '');
    toast(t('slideAutofillUndone'));
  }
  function finishBulkFill(snaps, filled) {
    state.autofillBusy = false;
    var btn = el.btnFillEmptySlides;
    var span = btn ? btn.querySelector('span') : null;
    if (btn) btn.disabled = false;
    if (span) span.textContent = t('fillEmptyBtn');
    markDirty();
    renderSlideList(); fillEditor(); drawPreview(); persist();
    if (!filled) {
      if (el.fillEmptyStatus) { el.fillEmptyStatus.className = 'status-line bad'; el.fillEmptyStatus.textContent = t('slideAutofillFail'); }
      toast(t('slideAutofillFail'));
      return;
    }
    if (el.fillEmptyStatus) { el.fillEmptyStatus.className = 'status-line ok'; el.fillEmptyStatus.textContent = t('fillEmptyDone', { n: filled }); }
    var undoAll = function () {
      snaps.forEach(function (sp) {
        for (var k = 0; k < state.project.slides.length; k++) {
          if (state.project.slides[k].id === sp.id) {
            applySlideContent(state.project.slides[k], sp.before);
            delete state.autofillUndo[sp.id];
            break;
          }
        }
      });
      markDirty(); renderSlideList(); fillEditor(); drawPreview(); persist();
      toast(t('slideAutofillUndone'));
    };
    toast(t('fillEmptyDone', { n: filled }), t('undo'), undoAll);
  }
  function doFillEmptySlides() {
    if (state.autofillBusy) return;
    if (!window.CS_AI || !CS_AI.autofillSlide) { toast(t('slideAutofillFail')); return; }
    var targets = [];
    state.project.slides.forEach(function (s, i) { if (slideIsEmpty(s)) targets.push({ s: s, i: i }); });
    if (!targets.length) {
      if (el.fillEmptyStatus) { el.fillEmptyStatus.className = 'status-line'; el.fillEmptyStatus.textContent = ''; }
      toast(t('fillEmptyNone'));
      return;
    }
    var btn = el.btnFillEmptySlides;
    var span = btn ? btn.querySelector('span') : null;
    state.autofillBusy = true;
    if (btn) btn.disabled = true;
    if (span) span.textContent = t('fillEmptyWorking');
    if (el.fillEmptyStatus) { el.fillEmptyStatus.className = 'status-line'; el.fillEmptyStatus.textContent = t('fillEmptyWorking'); }
    var articleContext = getSlideContext();
    /* one snapshot for the whole batch so an autofilled cover does not become the "other slide" keyword source for the next slide */
    var baseProject = clone(state.project);
    var snaps = [];
    var filled = 0;
    var chain = Promise.resolve();
    targets.forEach(function (tg) {
      chain = chain.then(function () {
        var live = state.project.slides.indexOf(tg.s);
        if (live < 0) return null;
        var v = state.autofillVar[tg.s.id] || 0;
        return CS_AI.autofillSlide({
          project: baseProject, slideIndex: live, slide: clone(tg.s),
          articleContext: articleContext, variation: v, useByok: true, lang: state.lang
        }).then(function (res) {
          if (!res || !res.ok || !res.slide) return null;
          var before = slideContentSnap(tg.s);
          snaps.push({ id: tg.s.id, before: before });
          state.autofillUndo[tg.s.id] = before;
          state.undoKind[tg.s.id] = 'autofill';
          state.appendVar[tg.s.id] = 0;
          applySlideContent(tg.s, res.slide);
          state.autofillVar[tg.s.id] = v + 1;
          filled++;
          return null;
        }, function () { return null; });
      });
    });
    chain.then(function () { finishBulkFill(snaps, filled); }, function () { finishBulkFill(snaps, filled); });
  }

  /* ───────────── v2.4: ➕ add content to the selected slide (keeps existing content) ───────────── */
  function finishSlideAppend(s, idx, it, res) {
    state.autofillBusy = false;
    var btn = el.btnSlideAppend;
    var span = btn ? btn.querySelector('span') : null;
    if (btn) btn.disabled = false;
    if (span) span.textContent = t('slideAppendBtn');
    if (!res || !res.ok || !res.slide) {
      setAutofillStatus(t('slideAppendFail'), 'bad');
      toast(t('slideAppendFail'));
      return;
    }
    if (state.project.slides.indexOf(s) < 0) return;
    state.autofillUndo[s.id] = slideContentSnap(s);
    state.undoKind[s.id] = 'append';
    applySlideContent(s, res.slide);
    state.appendVar[s.id] = it + 1;
    markDirty();
    renderSlideList();
    fillEditor();
    drawPreview();
    persist();
    var src = autofillSourceText(res, true);
    var srcShort = autofillSourceText(res, false);
    var tail = (res.originality && res.originality.verdict === 'warn') ? ' · ' + t('slideAutofillOrigWarn')
      : (res.contextSource === 'article' ? ' · ' + t('slideAutofillOrigPass') : '');
    var doneKey = res.exhausted ? 'slideAppendTipDone' : 'slideAppendDone';
    setAutofillStatus(t(doneKey, { i: idx + 1 }) + ' · ' + src + tail, res.fallback ? '' : 'ok');
    toast(t(doneKey, { i: idx + 1 }) + ' · ' + srcShort);
  }
  function doSlideAppend() {
    if (state.autofillBusy) return;
    var s = currentSlide();
    if (!s) return;
    if (!window.CS_AI || !CS_AI.appendSlideContent) { toast(t('slideAppendFail')); return; }
    var idx = state.current;
    var it = state.appendVar[s.id] || 0;
    var btn = el.btnSlideAppend;
    var span = btn ? btn.querySelector('span') : null;
    state.autofillBusy = true;
    if (btn) btn.disabled = true;
    if (span) span.textContent = t('slideAppendWorking');
    setAutofillStatus(t('slideAppendWorking'), '');
    CS_AI.appendSlideContent({
      project: state.project, slideIndex: idx, slide: clone(s),
      articleContext: getSlideContext(), iteration: it, useByok: true, lang: state.lang
    }).then(function (res) { finishSlideAppend(s, idx, it, res); }, function () { finishSlideAppend(s, idx, it, null); });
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
        if (th.pro) {
          toast(t('tProLocked'));
          openProModal();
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
    for (var i = 0; i < cards.length; i++) {
      var th = R.getTheme(cards[i].getAttribute('data-theme'));
      var on = th.id === state.project.theme;
      cards[i].classList.toggle('on', on);
      cards[i].classList.toggle('locked', !!th.pro);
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
    if (el.oSourceCitation) el.oSourceCitation.checked = state.project.options.sourceCitation !== false;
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
    var s = String(text).replace(/\r/g, '');
    /* No lookbehind: replace whitespace after sentence punctuation with \u0001, then split (old Safari safe). */
    var marked = s.replace(/([.!?。！？]|[다요][.!?。！？])\s+/g, '$1\u0001');
    var parts = marked.split('\u0001');
    var out = [];
    for (var i = 0; i < parts.length; i++) if (parts[i] && parts[i].trim()) out.push(parts[i].trim());
    return out.length ? out : [s.trim()];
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
    offerUndo(slides.length < 5 ? t('tAutoDoneShort', { n: slides.length }) : t('tAutoDone', { n: slides.length }));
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
    var ms = document.querySelectorAll('.modal');
    for (var i = 0; i < ms.length; i++) setHidden(ms[i], true);
  }
  function proLinkForLang() {
    var entry = state.sales && state.sales.links && state.sales.links[state.lang];
    var url = validLink(entry && entry.url || '');
    var def = state.lang === 'en' ? t('proBuyGumroad') : t('proBuyKmong');
    var label = entry && typeof entry.label === 'string' && entry.label ? entry.label.slice(0, 40) : def;
    return { url: url, label: label };
  }
  function updateProLinkUI() {
    if (!el.proModal) return;
    el.proModalTitle.textContent = t('proModalTitle');
    el.proSoon.textContent = t('proSoon');
    el.proLead.textContent = t('proLead');
    clear(el.proFeatureList);
    T[state.lang].proFeatures.forEach(function (f) {
      el.proFeatureList.appendChild(mk('li', '', f));
    });
    el.proPrice.textContent = t('proPrice');
    var info = proLinkForLang();
    if (info.url) {
      el.proBuyLink.href = info.url;
      el.proBuyLink.textContent = info.label + ' ↗';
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

  function loadSales() {
    return fetch('sales.json', { cache: 'no-cache', credentials: 'omit' }).then(function (res) {
      if (!res.ok) return null;
      return res.json();
    }).then(function (data) {
      if (!data || typeof data !== 'object' || !data.links) return;
      state.sales = { links: {} };
      ['ko', 'en'].forEach(function (l) {
        var e = data.links[l];
        if (e && typeof e === 'object') state.sales.links[l] = { label: typeof e.label === 'string' ? e.label.slice(0, 40) : '', url: validLink(e.url || ''), market: l === 'ko' ? 'kmong' : 'gumroad' };
      });
      updateProLinkUI();
    }).catch(function () { });
  }

  function saveJson() {
    var safe = safeProjectCopy();
    var data = JSON.stringify({ app: 'CarouselStudio', version: 2, exportedAt: new Date().toISOString(), project: safe }, null, 2);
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
    state.project = blankProject(state.lang);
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
  function isBlankTemplate(p) {
    if (!p || !Array.isArray(p.slides) || !p.slides.length) return false;
    for (var i = 0; i < p.slides.length; i++) {
      var s = p.slides[i];
      if ((s.headline || '').trim() || (s.body || '').trim() || (s.bullets && s.bullets.length)) return false;
    }
    return true;
  }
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
    } else if (state.sampleId === null && !state.dirty && isBlankTemplate(state.project)) {
      state.project = validateProject(blankProject(lang));
      state.current = 0;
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
    if (window.CS_V2UI && CS_V2UI.onLangChange) { try { CS_V2UI.onLangChange(); } catch (e) { } }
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
    ['start', 'content', 'design', 'brand', 'export', 'auto'].forEach(function (k) {
      var pn = $('panel-' + k);
      if (pn) setHidden(pn, k !== tab);
    });
    if (window.CS_V2UI && CS_V2UI.onTab) { try { CS_V2UI.onTab(tab); } catch (e) { } }
  }

  /* ───────────── wiring ───────────── */
  function collectEls() {
    var ids = ['projectTitle', 'btnSamples', 'btnJson', 'langKo', 'langEn', 'btnPro', 'previewBadge', 'slideCounter',
      'previewCanvas', 'canvasWrap', 'prevBtn', 'nextBtn', 'btnPngOne', 'btnZip', 'btnPdf', 'stageMeta',
      'rawText', 'btnAutoSplit', 'slideCountLabel', 'slideList', 'btnAddSlide', 'editingIndexLabel',
      'btnSlideAutofill', 'btnSlideAppend', 'btnSlideUndoAutofill', 'slideAutofillStatus', 'btnFillEmptySlides', 'fillEmptyStatus',
      'fType', 'fKicker', 'fHeadline', 'fBody', 'fBullets', 'fBulletsWrap', 'fCta', 'fCtaWrap', 'fFooter', 'fShowPage',
      'presetGrid', 'themeGrid', 'cPrimary', 'cAccent', 'cBg', 'btnResetColors', 'oPageNumbers', 'oOriginalBadge', 'oAiDisclosure', 'oSourceCitation',
      'bName', 'bHandle', 'logoPreview', 'logoInput', 'btnLogoRemove', 'btnPro2',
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
    if (el.btnPro2) el.btnPro2.addEventListener('click', openProModal);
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
    if (el.btnSlideAutofill) el.btnSlideAutofill.addEventListener('click', doSlideAutofill);
    if (el.btnSlideAppend) el.btnSlideAppend.addEventListener('click', doSlideAppend);
    if (el.btnSlideUndoAutofill) el.btnSlideUndoAutofill.addEventListener('click', doSlideAutofillUndo);
    if (el.btnFillEmptySlides) el.btnFillEmptySlides.addEventListener('click', doFillEmptySlides);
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
    if (el.oSourceCitation) el.oSourceCitation.addEventListener('change', function () {
      state.project.options.sourceCitation = el.oSourceCitation.checked;
      if (el.oAiDisclosure) el.oAiDisclosure.checked = !!state.project.options.aiDisclosure;
      markDirty(); drawPreview(); persist();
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
    el.oProPreview && el.oProPreview.addEventListener('change', function () {});

    /* export tab */
    el.btnJsonSave.addEventListener('click', saveJson);
    el.jsonInput.addEventListener('change', function () {
      importJsonFile(el.jsonInput.files && el.jsonInput.files[0]);
      el.jsonInput.value = '';
    });
    el.btnNew.addEventListener('click', newProject);
  }

  /* ───────────── topbar height var (M-1) ───────────── */
  function syncTopbarHeight() {
    var bar = document.querySelector('.topbar');
    if (!bar) return;
    var apply = function () {
      var h = Math.ceil(bar.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--topbar-h', h + 'px');
    };
    apply();
    if ('ResizeObserver' in window) { new ResizeObserver(apply).observe(bar); }
    else { window.addEventListener('resize', apply); }
    window.addEventListener('orientationchange', function () { setTimeout(apply, 120); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(apply);
  }

  /* ───────────── service worker (m-7: new-version toast) ───────────── */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController) { hadController = true; return; }
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    });
    try {
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
        function notify(worker) {
          toast(t('tUpdateReady'), t('reload'), function () {
            try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { }
          });
        }
        if (reg.waiting) notify(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) notify(nw);
          });
        });
        setInterval(function () { try { reg.update().catch(function () { }); } catch (e) { } }, 60 * 60 * 1000);
      }).catch(function () { });
    } catch (e) { }
  }

  /* ───────────── boot ───────────── */
  function boot() {
    collectEls();
    var stored = loadStored();
    var firstRun = false;
    if (stored) {
      state.project = stored.project;
      state.lang = stored.lang;
      state.sampleId = null;
      state.dirty = false;
      if (stored.hadPro) setTimeout(function () { toast(t('tProOnlineNote')); }, 600);
      if (stored.hadBadLogo) setTimeout(function () { toast(t('tLogoUnsupported')); }, 1200);
    } else {
      state.lang = 'ko';
      state.project = validateProject(blankProject('ko'));
      state.sampleId = null;
      state.dirty = false;
      firstRun = true;
    }
    fillTypeOptions();
    wire();
    buildSampleList();
    syncAll();
    loadLogoFromProject();
    syncTopbarHeight();
    loadSales();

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
      setLang: setLang,
      switchTab: switchTab,
      validLink: validLink,
      validLogo: validLogo,
      sentenceSplit: sentenceSplit,
      blankProject: blankProject,
      applyExternalProject: function (p, opts) {
        var v = validateProject(p);
        if (!v) return false;
        snapshot();
        state.project = v;
        state.current = 0;
        state.dirty = true; state.sampleId = null;
        state.logoImg = null;
        syncAll();
        loadLogoFromProject();
        persist(true);
        if (!(opts && opts.silent)) offerUndo(t('tAiApplied', { n: v.slides.length }));
        return true;
      },
      syncTopbarHeight: syncTopbarHeight
    };
    var bridge = {
      state: state, el: el, t: t, toast: toast, offerUndo: offerUndo, snapshot: snapshot, persist: persist,
      syncAll: syncAll, renderSlideList: renderSlideList, fillEditor: fillEditor, drawPreview: drawPreview,
      switchTab: switchTab, validateProject: validateProject, blankProject: blankProject, cleanStr: cleanStr,
      validLink: validLink, mk: mk, clear: clear, setHidden: setHidden, $: $, openModal: openModal, closeModals: closeModals,
      loadLogoFromProject: loadLogoFromProject, applyStaticStrings: applyStaticStrings, updateProLinkUI: updateProLinkUI,
      openProModal: openProModal, markDirty: markDirty, saveJson: saveJson,
      exportZip: exportZip, exportPdf: exportPdf, exportCurrentPng: exportCurrentPng
    };
    window.CS_APP = bridge;
    if (window.CS_V2UI && window.CS_V2UI.init) {
      try { window.CS_V2UI.init(bridge); } catch (e) { }
    }
    var qtab = null;
    try { qtab = new URLSearchParams(location.search).get('tab'); } catch (e) { }
    if (qtab && ['start', 'content', 'design', 'brand', 'export', 'auto'].indexOf(qtab) >= 0) switchTab(qtab);
    else switchTab(firstRun ? 'start' : 'content');
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
