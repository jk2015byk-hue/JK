/* CarouselStudio — sample templates (original text, no copyrighted images) */
(function () {
  'use strict';

  var uidSeq = 1;
  function sid() { return 's' + (Date.now().toString(36)) + (uidSeq++).toString(36); }

  function slide(type, kicker, headline, body, bullets, extra) {
    var o = {
      id: sid(),
      type: type,
      kicker: kicker || '',
      headline: headline || '',
      body: body || '',
      bullets: bullets || [],
      footer: '',
      showPage: true,
      cta: ''
    };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
    return o;
  }

  function project(title, theme, slides, brand) {
    return {
      version: 1,
      title: title,
      preset: 'instagram',
      theme: theme,
      colors: { primary: null, accent: null, bg: null },
      brand: {
        name: brand.name,
        handle: brand.handle,
        logo: null
      },
      options: {
        pageNumbers: true,
        originalBadge: true,
        aiDisclosure: false,
        proPreview: false,
        proLink: ''
      },
      slides: slides
    };
  }

  /* ───────────── Sample 1: 생활 금융·세금 ───────────── */
  var financeKo = function () {
    return project('연말정산 공제 6가지', 'clean-editorial', [
      slide('cover', '생활 금융 가이드', '연말정산,\n놓치기 쉬운\n공제 6가지', '월급쟁이가 매년 그냥 지나치는 절세 포인트만 골라 정리했어요.'),
      slide('point', '포인트 01', '체크카드·현금영수증이\n공제율이 더 높아요', '신용카드는 15%, 체크카드와 현금영수증은 30%로 공제율이 다릅니다. 총급여의 25%를 넘긴 사용분부터 공제되니, 기준을 채운 뒤에는 체크카드를 쓰는 게 유리해요.'),
      slide('point', '포인트 02', '월세 세액공제는\n미리 서류를 모으세요', '무주택 세대주 등 요건은 그해 국세청 안내로 확인하세요. 임대차 계약서, 월세 이체 내역, 전입신고가 준비되어야 하고, 임대인의 확인서류가 필요한 경우도 있어요.'),
      slide('point', '포인트 03', '의료비·교육비는\n가족 것까지 한 번에', '본인·배우자·부양가족의 지출을 모아 보세요. 안경·콘택트렌즈, 산후조리원, 학원비처럼 빠뜨리기 쉬운 항목이 있어요. 카드 내역과 현금영수증을 미리 모아 두면 좋습니다.'),
      slide('point', '포인트 04', '연금저축·IRP는\n공제와 과세이연을 함께', '연금저축보험·연금저축펀드·IRP에 납입하면 세액공제 대상입니다. IRP는 퇴직금 외에 추가 납입도 되지만 중도 인출이 어려우니, 당장 쓸 돈은 남겨 두고 여유 자금으로 넣으세요.'),
      slide('quote', '한 줄 핵심', '“환급액은\n기록에서 나옵니다.”', '카드·현금영수증·영수증 앱을 12월에 한 번에 정리하는 것만으로도 놓치는 공제가 줄어요.'),
      slide('checklist', '체크리스트', '12월 안에 끝내면 좋은 4가지', '', [
        '카드 사용액·소득공제 한도 확인하기',
        '월세 계약서와 이체 내역 모으기',
        '의료비·교육비 영수증 정리하기',
        '연금저축 납입 한도 점검하기'
      ]),
      slide('outro', '마무리', '환급금은\n준비에서 달라집니다', '일반 정보이니 개인 상황에 맞는 공제는 국세청 안내와 전문가 상담으로 확인하세요.', null, { cta: '저장하고 다음 편 받기' })
    ], { name: '내 브랜드', handle: '@your.handle' });
  };

  var financeEn = function () {
    return project('Year-end tax deductions', 'clean-editorial', [
      slide('cover', 'PERSONAL FINANCE', 'Year-end refund:\n6 deductions\nyou might miss', 'A practical list for salaried workers — the small records that add up at filing time.'),
      slide('point', 'POINT 01', 'Debit cards earn\na higher deduction rate', 'Credit cards earn 15% while debit cards and cash receipts earn 30%. Only spending above 25% of your gross salary counts — once you cross that line, switch to debit.'),
      slide('point', 'POINT 02', 'Gather rent credit\npaperwork early', 'Check this year\'s income limits on the national tax service site. Keep the lease, the monthly transfer records and your residency registration — an extra landlord confirmation may be needed.'),
      slide('point', 'POINT 03', 'Medical and education\ncosts for the family too', 'Collect receipts for you, your spouse and dependents. Glasses, contact lenses, postpartum care and tuition are easy to miss. Save card statements and cash receipts as you go.'),
      slide('point', 'POINT 04', 'Pension savings and IRP\noffer credit plus deferral', 'Pension savings and IRP contributions qualify for a tax credit and defer taxes on growth. IRP takes extra payments but limits withdrawals — invest only money you will not need soon.'),
      slide('quote', 'KEY QUOTE', '“Your refund\ncomes from\nrecords.”', 'Sorting card statements and receipts once in December is enough to stop missing deductions.'),
      slide('checklist', 'CHECKLIST', 'Four things to finish in December', '', [
        'Check card spending and deduction limits',
        'Collect lease and rent transfer records',
        'Sort medical and education receipts',
        'Review your pension contribution limit'
      ]),
      slide('outro', 'NEXT STEP', 'Prep changes\nyour refund', 'General information only — confirm your own case with the tax service or a professional.', null, { cta: 'Save & get the next guide' })
    ], { name: 'Your Brand', handle: '@your.handle' });
  };

  /* ───────────── Sample 2: AI 실무 생산성 ───────────── */
  var aiKo = function () {
    return project('AI 프롬프트 4요소', 'midnight-pro', [
      slide('cover', '업무 생산성', 'AI에게 일 잘 시키는\n프롬프트 4요소', '똑같은 AI라도 결과가 달라지는 이유는 질문의 구조에 있습니다.'),
      slide('point', '포인트 01', '역할(Role)을\n먼저 정하세요', '“10년 차 B2B 영업 코치로서”처럼 역할을 주면 답의 깊이와 관점이 달라집니다. 대상 독자와 말투까지 함께 지정하면 표현이 흔들리지 않아요.'),
      slide('point', '포인트 02', '맥락(Context)을\n아끼지 마세요', '누가, 무엇을 위해, 어떤 조건인지 적습니다. 고객 업종, 예산, 마감일, 피해야 할 표현을 넣어 주면 수정 횟수가 확 줄어듭니다.'),
      slide('point', '포인트 03', '출력 형식을\n못 박으세요', '“표로 정리해 아이디어 5개, 각각 20자 제목과 두 문장 설명”처럼 형식을 지정하세요. 개수·길이·언어를 정해 두면 그대로 복사해 쓸 수 있는 결과가 나옵니다.'),
      slide('checklist', '템플릿', '복사해서 쓰는 프롬프트 틀', '', [
        '역할: 당신은 OO 분야 전문가다',
        '맥락: 대상·목적·조건을 세 줄로',
        '형식: 표 / 개수 / 길이 / 언어 지정',
        '예시: 원하는 결과 견본 한 줄 붙이기'
      ]),
      slide('quote', '한 줄 핵심', '“예시 한 줄이\n설명 열 줄보다\n낫습니다.”', '원하는 결과물의 짧은 견본을 함께 주면 AI가 기준을 정확히 잡습니다.'),
      slide('point', '포인트 04', '민감정보는 빼고,\n사실은 꼭 확인', '이름·연락처·계약 금액 같은 민감정보는 입력하지 마세요. 사실 확인이 필요한 내용은 원문 출처와 대조하고, 최종 책임은 사람에게 있습니다.'),
      slide('outro', '마무리', '오늘 업무 하나에\n바로 써 보세요', '매주 반복하는 보고서 초안부터 적용하면 효과를 가장 빨리 체감할 수 있습니다.', null, { cta: '저장해 두고 바로 써먹기' })
    ], { name: '내 브랜드', handle: '@your.handle' });
  };

  var aiEn = function () {
    return project('4 parts of a great prompt', 'midnight-pro', [
      slide('cover', 'WORK PRODUCTIVITY', '4 parts of a prompt\nthat gets real\nwork done', 'Same AI, very different output — the difference is how you structure the ask.'),
      slide('point', 'POINT 01', 'Start with\na role', '“You are a B2B sales coach with 10 years of experience.” A role sets the depth and the angle. Add the audience and the tone and the voice stops drifting.'),
      slide('point', 'POINT 02', 'Never skimp\non context', 'Say who it is for, why it matters and under what constraints: industry, budget, deadline, words to avoid. Good context cuts revision rounds in half.'),
      slide('point', 'POINT 03', 'Lock the\noutput format', '“Give me 5 ideas in a table, each with a 20-character title and two sentences.” Specify count, length and language so the result is ready to paste.'),
      slide('checklist', 'TEMPLATE', 'Copy-paste prompt frame', '', [
        'Role: you are an expert in ___',
        'Context: audience, goal, limits in 3 lines',
        'Format: table / count / length / language',
        'Example: paste one short sample of the output'
      ]),
      slide('quote', 'KEY QUOTE', '“One example beats\nten lines of\ninstructions.”', 'Paste a short sample of the result you want and the AI locks onto the target.'),
      slide('point', 'POINT 04', 'Skip sensitive data,\nverify the facts', 'Never paste names, contact details or contract amounts you do not own. Check facts against the original source — the final responsibility stays with you.'),
      slide('outro', 'NEXT STEP', 'Try it on one\ntask today', 'Start with the report draft you repeat every week — that is where the time saving shows first.', null, { cta: 'Save this and use it today' })
    ], { name: 'Your Brand', handle: '@your.handle' });
  };

  /* ───────────── Sample 3: 반려동물 건강 체크 ───────────── */
  var petKo = function () {
    return project('반려동물 건강 체크', 'warm-cream', [
      slide('cover', '반려동물 건강', '말로 못 하는\n건강 신호,\n이렇게 먼저 보여요', '작은 변화를 눈여겨보는 것만으로도 병원에 더 일찍 갈 수 있습니다.'),
      slide('point', '포인트 01', '물을 갑자기\n많이 마신다', '평소보다 물 섭취가 늘고 소변량이 많아지면 당뇨·신장·갑상선 질환의 신호일 수 있습니다. 하루 물 양을 대략이라도 파악해 두면 진료에 큰 도움이 됩니다.'),
      slide('point', '포인트 02', '잇몸 색과\n입 냄새가 달라졌다', '분홍빛이던 잇몸이 창백하거나 노랗게 보이면 빈혈·황달 같은 내과 문제를 확인해야 합니다. 입 냄새가 갑자기 심해지면 치석·치주질환 신호일 수 있어요.'),
      slide('point', '포인트 03', '자는 동안 호흡수가\n평소와 다르다', '잠든 아이의 숨쉬는 횟수를 1분간 세어 보세요. 평소보다 확 늘거나 쌕쌕거림·심한 코골이가 있으면 심장이나 기도 문제를 의심할 수 있습니다.'),
      slide('point', '포인트 04', '체중과 식욕의\n변화를 기록하세요', '한 달새 체중이 뚜렷하게 줄거나 늘었다면 단순한 입맛 문제로 넘기지 마세요. 사료를 3일 이상 거르거나 구토·설사가 1~2일 이상 이어지면 바로 진료를 받아야 합니다.'),
      slide('checklist', '체크리스트', '매주 1분, 집에서 확인해요', '', [
        '물·사료 섭취량과 대소변 횟수',
        '눈·귀·피부의 붉은기와 냄새',
        '수면 중 호흡수와 기침 소리',
        '체중 기록과 걷는 자세의 변화'
      ]),
      slide('quote', '한 줄 핵심', '“급한 신호는\n시간이\n생명입니다.”', '호흡 곤란, 경련, 배뇨 실패, 출혈은 기다리지 말고 응급 진료를 받으세요.'),
      slide('outro', '마무리', '작은 기록이\n진료를 앞당깁니다', '이 내용은 일반 정보이며, 진단과 치료는 반드시 수의사와 상담하세요.', null, { cta: '저장해 두고 우리 아이와 비교해 보기' })
    ], { name: '내 브랜드', handle: '@your.handle' });
  };

  var petEn = function () {
    return project('Pet health checklist', 'warm-cream', [
      slide('cover', 'PET HEALTH', 'The small signs\nour pets cannot\nsay out loud', 'Noticing little changes is often enough to get the vet visit a week earlier.'),
      slide('point', 'POINT 01', 'Drinking much\nmore water', 'A sudden jump in water intake and urination can signal diabetes, kidney disease or thyroid trouble. Knowing roughly how much your pet drinks each day helps the vet a lot.'),
      slide('point', 'POINT 02', 'Gum color and\nbreath changed', 'Gums that look pale or yellow instead of pink can point to anemia or liver trouble. Strong new bad breath often means tartar or periodontal disease.'),
      slide('point', 'POINT 03', 'Breathing rate\nchanges in sleep', 'Count breaths for one minute while your pet sleeps. A clear increase, wheezing or heavy snoring can be a sign of heart or airway problems.'),
      slide('point', 'POINT 04', 'Log weight and\nappetite changes', 'A clear weight drop or gain within a month is not just fussy eating. Skipping food for 3+ days, or repeated vomiting and diarrhea for 1–2 days, needs a vet visit right away.'),
      slide('checklist', 'CHECKLIST', 'One minute a week at home', '', [
        'Water and food intake, pee and litter count',
        'Redness or odor in eyes, ears and skin',
        'Sleep breathing rate and coughing',
        'Weight log and changes in walking posture'
      ]),
      slide('quote', 'KEY QUOTE', '“With urgent signs,\ntime is\nlife.”', 'Trouble breathing, seizures, inability to urinate or any bleeding — go to emergency care now.'),
      slide('outro', 'NEXT STEP', 'Small notes speed\nup the vet visit', 'General information only — diagnosis and treatment must come from your veterinarian.', null, { cta: 'Save this for your next checkup' })
    ], { name: 'Your Brand', handle: '@your.handle' });
  };

  window.CS_SAMPLES = [
    {
      id: 'finance',
      icon: '💰',
      name: { ko: '생활 금융·세금 꿀팁', en: 'Money & tax tips' },
      desc: { ko: '연말정산 공제 6가지', en: 'Year-end tax deductions' },
      theme: 'clean-editorial',
      build: function (lang) { return lang === 'en' ? financeEn() : financeKo(); }
    },
    {
      id: 'ai',
      icon: '🤖',
      name: { ko: 'AI 실무 생산성', en: 'AI work productivity' },
      desc: { ko: '프롬프트 4요소 + 템플릿', en: '4 prompt parts + template' },
      theme: 'midnight-pro',
      build: function (lang) { return lang === 'en' ? aiEn() : aiKo(); }
    },
    {
      id: 'pet',
      icon: '🐾',
      name: { ko: '반려동물 건강 체크', en: 'Pet health check' },
      desc: { ko: '집에서 보는 이상 신호', en: 'Signs to watch at home' },
      theme: 'warm-cream',
      build: function (lang) { return lang === 'en' ? petEn() : petKo(); }
    }
  ];
})();
