/* CarePill v1.0.0 — single-file senior medication & health companion.
   No inline handlers, no innerHTML, no eval. All values rendered with textContent. */
(function () {
  'use strict';

  var VERSION = '1.0.2';
  var LS_STATE = 'carepill.state.v1';
  var LS_KEY = 'carepill.apikey.v1';
  /* 해외 USD 결제: Gumroad 상품 페이지와 라이선스 확인 API */
  var GUMROAD_URL = 'https://jkstudio2026.gumroad.com/l/carepill-plus';
  var GUMROAD_PRODUCT_ID = 'a2dgZMhqFpUOup0WhpIu-w==';
  var GUMROAD_VERIFY_URL = 'https://api.gumroad.com/v2/licenses/verify';
  /* 국내 파일럿: 입금 확인·활성화 코드 자동 발급 서버(PaymentPilot, Apps Script) */
  var SERVER_URL = 'https://script.google.com/macros/s/AKfycbxF9LQEChvpcQ7G_A_y11HcR4D0XB0uSBfOZDVKTAmUkzAgprl2Avt1CINkMG-OoneFHw/exec';
  var PILOT_PLANS = [{ plan: 'monthly', amountKrw: 9900 }];
  var MIN_GAP_MIN = 90;          /* 같은 약 최소 복용 간격(분) — 당일 중복 방지 */
  var TRIAL_DAYS = 7;
  var SAMPLE_LABEL = '아모디핀정 5mg 1일 1회 1정 아침 식후 30분 30일분\n'
    + '메트포르민정 500mg 1일 2회 1정 아침·저녁 식후 30분 30일분\n'
    + '타이레놀정 500mg 1일 3회 1회 1정 식후 30분 5일분';

  /* ================= i18n ================= */
  var DICT = {
    ko: {
      brand_sub: '어르신 약·건강 도우미',
      install_now: '앱 설치',
      hero_title: '오늘도 건강하게',
      hero_sub_empty: '등록된 약이 없어요. 약봉지를 찍어 등록해 보세요.',
      next_dose: '다음 복약',
      badge_scheduled: '예정',
      badge_taken: '복용 완료',
      badge_late: '시간 지남',
      badge_missed: '미복용',
      badge_done: '오늘 완료',
      no_dose_yet: '아직 등록된 약이 없어요',
      take_now: '먹었어요',
      snooze: '10분 뒤 다시 알려 주세요',
      today_doses: '오늘의 복약',
      add_by_photo: '약봉지 사진으로 등록',
      add_by_photo_sub: '사진 한 장이면 알람까지 자동',
      add_manual: '직접 입력',
      add_manual_sub: '큰 버튼으로 간단하게',
      emergency: '응급 상황',
      emergency_sub: '몸이 아프면 119에 바로 전화하고, 구급대원에게 내 약 정보를 보여 주세요.',
      siren: '사이렌',
      my_meds: '내 약',
      export_title: '복약 기록 내보내기',
      export_sub: '병원·약국에 보여 주거나 다른 기기 알람으로 옮길 수 있어요.',
      export_csv: '복약 달력 CSV 저장',
      export_ics: '캘린더 알람(.ics) 내보내기',
      ics_hint: '.ics 파일을 휴대폰 캘린더에 넣으면 화면이 꺼져 있어도 알람이 울려요.',
      health_feed: '건강 정보',
      health_pick: '해당하는 질환을 골라 주세요. 맞춤 음식과 안전한 운동을 보여 드려요.',
      medical_summary: '내 건강 메모',
      medical_summary_sub: '지병·알레르기를 적어 두면 응급 화면에 함께 보여요.',
      blood_type: '혈액형',
      diseases: '지병·알레르기',
      save: '저장',
      disclaimer_health: '일반 건강 참고용 정보입니다. 복용 중인 약과 질환에 따라 지시가 다를 수 있으니, 식사·운동은 의사·약사·영양사의 지시를 우선하세요. 이 앱은 진단이나 처방을 하지 않습니다.',
      guardian_tab: '보호자·설정',
      guardians: '보호자',
      add: '추가',
      guardian_sub: '보호자는 약을 먹지 않았을 때 이메일·문자로 알림을 받아요.',
      g_name: '보호자 이름',
      g_rel: '관계',
      g_email: '이메일',
      g_phone: '휴대폰 번호 (문자용)',
      save_guardian: '보호자 저장',
      guardian_limit_hint: '무료 플랜은 보호자 1명까지 등록할 수 있어요.',
      alert_settings: '알림 설정',
      tts_label: '목소리로 알려 주기',
      tts_sub: '복약 시간에 큰 소리로 읽어 드려요',
      push_label: '휴대폰 알림',
      push_sub: '화면이 꺼져 있어도 알림을 보내요',
      alert_delay: '미복용 보호자 알림 기준',
      webhook: '보호자 자동 메일 주소(웹훅 URL)',
      webhook_hint: '비워 두면 연결된 기본 서버로 자동 발송해요. Plus가 켜져 있으면 이 칸을 비워도 보호자에게 메일이 가요.',
      test_alert: '보호자 알림 시험 발송',
      plans: '요금제',
      plans_sub: '어르신 화면은 계속 무료이고 광고도 없어요. 보호자 자동 알림과 무제한 약봉지 인식만 유료예요.',
      free: '무료',
      plan_free_name: '기본',
      plan_free_1: '복약 알람·기록 무제한',
      plan_free_2: '보호자 1명 연결',
      plan_free_3: '약봉지 인식 7일 체험',
      recommended: '추천',
      plan_plus_name: 'CarePill Plus',
      plan_plus_1: '보호자 자동 알림(이메일·문자)',
      plan_plus_2: '보호자 여러 명 연결',
      plan_plus_3: '약봉지 무제한 인식',
      buy_usd: '해외 결제 (카드·PayPal)',
      plan_kr_name: '국내 파일럿',
      plan_kr_desc: '입금 후 받은 활성화 코드를 입력하면 바로 켜져요.',
      pilot_title: '국내 파일럿 신청 (계좌이체)',
      pilot_name: '입금자명',
      pilot_email: '받을 이메일',
      pilot_plan: '플랜',
      pilot_submit: '파일럿 신청하기',
      pilot_note: '신청하면 적어 주신 이메일로 입금 안내와 접수 확인 메일이 가요. 입금자명을 신청한 이름과 똑같이 입금하면 5~10분 안에 활성화 코드가 자동 발송돼요.',
      pilot_sending: '신청을 보내는 중이에요…',
      pilot_ok: '신청이 접수됐어요. {email}로 온 메일을 확인해 주세요.',
      pilot_err: '신청을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.',
      pilot_need: '입금자명과 이메일을 정확히 적어 주세요.',
      pilot_sent: '접수됐어요',
      license: '라이선스·활성화 코드',
      activate: '코드 등록',
      license_none: '아직 등록된 코드가 없어요.',
      app_settings: '앱 설정',
      lang_label: '언어',
      lang_sub: '한국어 / English',
      text_size: '글씨 크기',
      text_size_sub: '더 크게 볼 수 있어요',
      install_row: '홈 화면에 앱으로 설치',
      install_row_sub: '전체 화면으로 더 편하게',
      api_key_label: '약봉지 인식 AI 키 (선택)',
      api_key_sub: '이 기기에만 저장되고 서버로 보내지 않아요',
      api_key_btn: '설정',
      api_provider: '인식 엔진',
      api_model: '모델 이름',
      api_key: 'API 키',
      api_key_hint: '비워 두면 샘플 약봉지로 시연하고, 직접 입력으로 등록할 수 있어요.',
      delete_key: '키 삭제',
      privacy: '개인정보·안내',
      privacy_body: '약·복약 기록은 이 기기 안에만 저장돼요. 보호자 알림을 켜면 약 이름과 시간만 보호자에게 전해져요.',
      reset: '모든 기록 지우기',
      tab_home: '오늘',
      tab_meds: '내 약',
      tab_health: '건강',
      tab_guard: '보호자',
      add_title: '약 등록',
      ocr_title: '약봉지 사진을 찍어 주세요',
      ocr_sub: '글씨가 잘 보이게 밝은 곳에서 한 장',
      pick_photo: '사진 찍기 / 올리기',
      demo_btn: '샘플 약봉지로 시연',
      ocr_paste: '약봉지에 적힌 글',
      parse_text: '입력한 글에서 약 정보 읽기',
      manual_start: '직접 입력하기',
      add_drug_row: '약 하나 더 추가',
      save_alarms: '저장하고 알람 맞추기',
      owner_alert_title: '보호자에게 알리기',
      owner_alert_sub: '이 기기에서는 아래 두 가지 방법으로 보호자에게 알릴 수 있어요.',
      send_mail: '메일 앱으로 보내기',
      send_sms: '문자로 보내기',
      sms_limit: '휴대폰 알림·문자 자동 발송은 무료 웹앱의 한계로 백그라운드에서 되지 않아요. 자동 발송은 보호자 메일 웹훅을 연결하면 동작합니다.',
      close: '닫기',
      install_title: '앱으로 설치하기',
      install_lead: '홈 화면에 추가하면 앱처럼 전체 화면으로 열려요.',
      install_btn_native: '지금 설치하기',
      sos_title: '응급 상황 — 도움이 필요해요',
      siren_on: '사이렌 켜기',
      sos_speak: '소리로 알리기',
      sos_patient: '환자 정보',
      sos_meds: '복용 중인 약',
      sos_foot: '이 화면을 구급대원에게 그대로 보여 주세요.',
      cancel: '취소',
      ok: '확인',
      delete: '삭제',
      edit: '수정',
      /* dynamic */
      progress: '오늘 {t}/{n} 복용',
      next_at: '{time} · {label}',
      dose_meta: '1회 {n}정 · {timing}',
      timing_before: '식전',
      timing_after: '식후',
      timing_any: '아무 때나',
      timing_bed: '취침 전',
      slot_morning: '아침',
      slot_lunch: '점심',
      slot_evening: '저녁',
      slot_bed: '취침',
      refill_urgent: '{name} — {days}일치 남았어요. 약국에 문의하세요.',
      refill_soon: '{name} — {days}일치 남았어요.',
      refill_end: '{name} — 복용 기간이 끝났어요.',
      all_done: '오늘 약을 모두 드셨어요. 잘하셨어요!',
      take_ok: '{name} 복용을 기록했어요.',
      take_blocked: '이미 복용 기록이 있어요. 같은 약은 다시 드시지 마세요.',
      take_soon: '조금 전에 드셨어요. {min}분 뒤에 다시 확인해 주세요.',
      no_med: '약을 먼저 등록해 주세요.',
      add_ok: '{n}개 약을 등록하고 알람을 맞췄어요.',
      add_fail: '약 이름을 하나 이상 적어 주세요.',
      parse_ok: '{n}개 약을 찾았어요. 내용을 확인해 주세요.',
      parse_none: '약 정보를 찾지 못했어요. 직접 입력해 주세요.',
      ocr_need_key: 'AI 키가 없어 샘플로 시연해요. 설정에서 키를 넣으면 실제 사진을 읽어요.',
      ocr_reading: '사진을 읽는 중이에요…',
      ocr_error: '사진을 읽지 못했어요. 직접 입력해 주세요.',
      ocr_sample: '샘플 약봉지 3건을 불러왔어요. 내용을 확인해 주세요.',
      saved_key: 'AI 키를 이 기기에 저장했어요.',
      cleared_key: 'AI 키를 삭제했어요.',
      guardian_saved: '보호자를 저장했어요.',
      guardian_need: '보호자 이름과 연락처를 하나 이상 적어 주세요.',
      guardian_max: '무료 플랜은 보호자 1명까지예요. Plus로 여러 명을 연결할 수 있어요.',
      guardian_test: '보호자 알림을 시험 발송했어요.',
      guardian_test_none: '보호자를 먼저 등록해 주세요.',
      license_ok: 'Plus가 켜졌어요. 보호자 자동 알림과 무제한 인식을 쓸 수 있어요.',
      license_bad: '코드가 맞지 않아요. 받은 코드를 다시 확인해 주세요.',
      license_active: '{plan} 사용 중',
      trial_left: '무료 체험 {n}일 남음',
      trial_over: '무료 체험 종료 — 직접 입력은 계속 무료예요.',
      reset_ask: '모든 약과 복용 기록을 지울까요? 되돌릴 수 없어요.',
      reset_done: '모든 기록을 지웠어요.',
      delete_med_ask: '{name}을(를) 목록에서 지울까요?',
      med_deleted: '약을 지웠어요.',
      export_ready: '파일을 저장했어요.',
      export_none: '내보낼 복약 기록이 없어요.',
      confirm: '확인',
      med_name: '약 이름',
      med_times: '하루 몇 번 먹나요?',
      med_timing: '언제 먹나요?',
      med_days: '며칠 동안 먹나요?',
      med_dose: '한 번에 몇 정인가요?',
      times_unit: '{n}회',
      days_unit: '{n}일분',
      dose_unit: '{n}정',
      add_row: '약 {n}',
      remove_row: '이 약 지우기',
      started: '{date} 시작',
      refill_ok: '{days}일치 남음',
      install_steps_android: 'Chrome 오른쪽 위 ⋮ → "앱 설치" 또는 "홈 화면에 추가"를 누르세요.',
      install_steps_ios: 'Safari 아래쪽 공유(□↑) → "홈 화면에 추가" → "추가"를 누르세요.',
      install_steps_other: '브라우저 메뉴에서 "홈 화면에 추가"를 고르세요.',
      installed: '이미 앱으로 설치되어 있어요.',
      install_ready: '설치 준비가 끝났어요. 아래 버튼을 눌러 주세요.',
      push_denied: '알림 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요.',
      push_ok: '휴대폰 알림을 켰어요.',
      offline_ok: '오프라인에서도 열 수 있어요.',
      now: '지금',
      due_now: '지금 드실 시간이에요',
      next_dose_tomorrow: '내일 {time}',
      health_empty: '질환을 고르면 맞춤 정보를 보여 드려요.',
      eat_good: '좋은 음식',
      eat_avoid: '피할 음식',
      move: '안전한 운동',
      note_footer: '의사·약사 지시를 우선하세요.',
      sos_call_family: '{name}에게 전화',
      sos_unknown: '등록된 정보가 없어요. 건강 탭에서 적어 주세요.',
      sos_no_med: '등록된 약이 없어요.',
      drug_placeholder: '약 이름 (예: 아모디핀정 5mg)',
      guardian_placeholder: '보호자@example.com',
      plan_free: '무료',
      free_forever: '원 · 평생 무료',
      price_plus: '/ 월 · $39.99 / 년',
      price_kr: '원 / 월 · 계좌이체',
      pay_title: 'CarePill Plus 결제',
      pay_lead: '보호자 자동 알림과 무제한 약봉지 인식을 켜는 요금제예요. 어르신 화면은 계속 무료입니다.',
      pay_monthly: '월 결제',
      pay_yearly: '연 결제 (33% 할인)',
      pay_method: '결제 수단',
      pay_method_v: '카드 · PayPal (USD)',
      pay_step1: 'Gumroad에서 결제하면 라이선스 키가 이메일로 와요.',
      pay_step2: '아래 코드 칸에 받은 키를 그대로 붙여넣어요.',
      pay_step3: 'Gumroad에서 키를 확인하면 Plus가 바로 켜져요.',
      pay_ready: 'Gumroad 결제 페이지에서 카드 또는 PayPal로 결제할 수 있어요. 결제 뒤 이메일로 받은 라이선스 키를 코드 칸에 넣어 주세요.',
      pay_goto: '코드 입력하러 가기',
      pay_goto_gumroad: 'Gumroad에서 결제하기 (USD)',
      pay_new_tab: '새 창에서 Gumroad 결제 페이지가 열려요.',
      license_ph: 'Gumroad 키 또는 CP-XXXX-XXXX',
      license_hint: 'Gumroad 라이선스 키(8자리-8자리-8자리-8자리)는 Gumroad에서 한 번 확인한 뒤 켜져요. 국내 파일럿 코드(CP-XXXX-XXXX)는 기기에서 바로 확인해요.',
      license_checking: 'Gumroad에서 라이선스 키를 확인하는 중…',
      license_net: 'Gumroad 확인 서버에 연결할 수 없어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
      license_revoked: '이 라이선스 키는 환불·해지되어 사용할 수 없어요. 새 키를 등록해 주세요.',
      link_label: '결제 페이지',
      toast_close: '닫기'
    },
    en: {
      brand_sub: 'Medicine & health companion',
      install_now: 'Install app',
      hero_title: 'Stay well today',
      hero_sub_empty: 'No medicines yet. Take a photo of your pill bag to start.',
      next_dose: 'Next dose',
      badge_scheduled: 'Scheduled',
      badge_taken: 'Taken',
      badge_late: 'Overdue',
      badge_missed: 'Missed',
      badge_done: 'All done',
      no_dose_yet: 'No medicines registered yet',
      take_now: 'I took it',
      snooze: 'Remind me in 10 minutes',
      today_doses: "Today's doses",
      add_by_photo: 'Add from a pill-bag photo',
      add_by_photo_sub: 'One photo sets up the reminders',
      add_manual: 'Enter manually',
      add_manual_sub: 'Simple, large buttons',
      emergency: 'Emergency',
      emergency_sub: 'If you feel unwell, call 119 right away and show this screen to the paramedics.',
      siren: 'Siren',
      my_meds: 'My medicines',
      export_title: 'Export your record',
      export_sub: 'Show it at the clinic or move the alarms to another device.',
      export_csv: 'Save medication calendar (CSV)',
      export_ics: 'Export calendar alarms (.ics)',
      ics_hint: 'Add the .ics file to your phone calendar and alarms ring even when the screen is off.',
      health_feed: 'Health information',
      health_pick: 'Choose your conditions to see tailored food and gentle exercise.',
      medical_summary: 'My health note',
      medical_summary_sub: 'Conditions and allergies appear on the emergency screen.',
      blood_type: 'Blood type',
      diseases: 'Conditions / allergies',
      save: 'Save',
      disclaimer_health: 'General health information only. Follow your doctor or pharmacist over anything here. This app does not diagnose or prescribe.',
      guardian_tab: 'Guardian & settings',
      guardians: 'Guardians',
      add: 'Add',
      guardian_sub: 'A guardian is emailed or texted when a dose is missed.',
      g_name: 'Guardian name',
      g_rel: 'Relationship',
      g_email: 'Email',
      g_phone: 'Mobile number (for SMS)',
      save_guardian: 'Save guardian',
      guardian_limit_hint: 'The free plan allows one guardian.',
      alert_settings: 'Reminders',
      tts_label: 'Speak reminders aloud',
      tts_sub: 'Reads the dose out loud at dose time',
      push_label: 'Phone notifications',
      push_sub: 'Notify even when the screen is off',
      alert_delay: 'Guardian alert after',
      webhook: 'Guardian auto-email webhook URL',
      webhook_hint: 'Leave it empty to use the built-in server. With Plus active, alerts are still emailed even when this field is blank.',
      test_alert: 'Send a test guardian alert',
      plans: 'Plans',
      plans_sub: 'The senior screen is always free and ad-free. Only guardian auto-alerts and unlimited scanning are paid.',
      free: 'Free',
      plan_free_name: 'Basic',
      plan_free_1: 'Unlimited reminders and records',
      plan_free_2: 'One guardian',
      plan_free_3: '7-day scanning trial',
      recommended: 'Recommended',
      plan_plus_name: 'CarePill Plus',
      plan_plus_1: 'Automatic guardian alerts (email · SMS)',
      plan_plus_2: 'Several guardians',
      plan_plus_3: 'Unlimited pill-bag scanning',
      buy_usd: 'Pay with card or PayPal',
      plan_kr_name: 'Korea pilot',
      plan_kr_desc: 'Bank transfer, then enter the activation code you receive.',
      pilot_title: 'Korea pilot (bank transfer)',
      pilot_name: 'Depositor name',
      pilot_email: 'Email to receive the code',
      pilot_plan: 'Plan',
      pilot_submit: 'Apply for the pilot',
      pilot_note: 'We email you the bank details and a confirmation. Deposit with exactly the name you enter here, and the activation code is emailed automatically within 5–10 minutes.',
      pilot_sending: 'Sending your application…',
      pilot_ok: 'Application received. Check the mail at {email}.',
      pilot_err: 'Could not send the application. Please try again in a moment.',
      pilot_need: 'Enter the depositor name and a valid email.',
      pilot_sent: 'Received',
      license: 'Licence / activation code',
      activate: 'Activate',
      license_none: 'No code activated yet.',
      app_settings: 'App settings',
      lang_label: 'Language',
      lang_sub: '한국어 / English',
      text_size: 'Text size',
      text_size_sub: 'Make it easier to read',
      install_row: 'Install on home screen',
      install_row_sub: 'Opens full screen like an app',
      api_key_label: 'Scanning AI key (optional)',
      api_key_sub: 'Stored only on this device, never sent to us',
      api_key_btn: 'Set up',
      api_provider: 'Vision engine',
      api_model: 'Model name',
      api_key: 'API key',
      api_key_hint: 'Leave empty to try the sample pill bag and enter medicines manually.',
      delete_key: 'Delete key',
      privacy: 'Privacy',
      privacy_body: 'Medicines and records stay on this device. With guardian alerts on, only the medicine name and time are shared.',
      reset: 'Erase all records',
      tab_home: 'Today',
      tab_meds: 'Medicines',
      tab_health: 'Health',
      tab_guard: 'Guardian',
      add_title: 'Add medicine',
      ocr_title: 'Take a photo of the pill bag',
      ocr_sub: 'One shot in good light, text clearly visible',
      pick_photo: 'Take / choose photo',
      demo_btn: 'Try the sample pill bag',
      ocr_paste: 'Text printed on the pill bag',
      parse_text: 'Read medicines from this text',
      manual_start: 'Enter manually',
      add_drug_row: 'Add another medicine',
      save_alarms: 'Save and set alarms',
      owner_alert_title: 'Tell the guardian',
      owner_alert_sub: 'On this device you can notify the guardian in two ways.',
      send_mail: 'Send with mail app',
      send_sms: 'Send by text',
      sms_limit: 'Background SMS and push cannot be sent from a free web app. Automatic sending works once a guardian email webhook is connected.',
      close: 'Close',
      install_title: 'Install the app',
      install_lead: 'Add it to your home screen to open full screen like an app.',
      install_btn_native: 'Install now',
      sos_title: 'Emergency — I need help',
      siren_on: 'Turn siren on',
      sos_speak: 'Announce aloud',
      sos_patient: 'Patient',
      sos_meds: 'Current medicines',
      sos_foot: 'Show this screen to the paramedics.',
      cancel: 'Cancel',
      ok: 'OK',
      delete: 'Delete',
      edit: 'Edit',
      progress: '{t} of {n} taken today',
      next_at: '{time} · {label}',
      dose_meta: '{n} tablet(s) · {timing}',
      timing_before: 'before meals',
      timing_after: 'after meals',
      timing_any: 'any time',
      timing_bed: 'at bedtime',
      slot_morning: 'Morning',
      slot_lunch: 'Noon',
      slot_evening: 'Evening',
      slot_bed: 'Bedtime',
      refill_urgent: '{name} — about {days} day(s) left. Contact your pharmacy.',
      refill_soon: '{name} — about {days} day(s) left.',
      refill_end: '{name} — the course has ended.',
      all_done: 'All doses taken today. Well done!',
      take_ok: 'Recorded your dose of {name}.',
      take_blocked: 'This dose is already recorded. Do not take the same medicine again.',
      take_soon: 'You took this a moment ago. Check again in {min} minutes.',
      no_med: 'Please add a medicine first.',
      add_ok: 'Added {n} medicine(s) and set reminders.',
      add_fail: 'Please enter at least one medicine name.',
      parse_ok: 'Found {n} medicine(s). Please check the details.',
      parse_none: 'No medicine found. Please enter it manually.',
      ocr_need_key: 'No AI key, so the sample is shown. Add a key in settings to read real photos.',
      ocr_reading: 'Reading the photo…',
      ocr_error: 'Could not read the photo. Please enter it manually.',
      ocr_sample: 'Loaded 3 sample medicines. Please check the details.',
      saved_key: 'Saved the AI key on this device.',
      cleared_key: 'Deleted the AI key.',
      guardian_saved: 'Guardian saved.',
      guardian_need: 'Enter a guardian name and at least one contact.',
      guardian_max: 'The free plan allows one guardian. Plus connects several.',
      guardian_test: 'Test alert sent to the guardian.',
      guardian_test_none: 'Add a guardian first.',
      license_ok: 'Plus is active. Guardian auto-alerts and unlimited scanning are unlocked.',
      license_bad: 'That code does not match. Please check it again.',
      license_active: '{plan} active',
      trial_left: '{n} day(s) left in the free trial',
      trial_over: 'Trial ended — manual entry stays free.',
      reset_ask: 'Erase every medicine and record? This cannot be undone.',
      reset_done: 'All records erased.',
      delete_med_ask: 'Remove {name} from the list?',
      med_deleted: 'Medicine removed.',
      export_ready: 'File saved.',
      export_none: 'There is no record to export yet.',
      confirm: 'Confirm',
      med_name: 'Medicine name',
      med_times: 'How many times a day?',
      med_timing: 'When?',
      med_days: 'For how many days?',
      med_dose: 'Tablets per dose?',
      times_unit: '{n}/day',
      days_unit: '{n} days',
      dose_unit: '{n} tab',
      add_row: 'Medicine {n}',
      remove_row: 'Remove this medicine',
      started: 'Started {date}',
      refill_ok: '{days} day(s) left',
      install_steps_android: 'In Chrome tap ⋮ (top right) → "Install app" or "Add to Home screen".',
      install_steps_ios: 'In Safari tap Share (□↑) → "Add to Home Screen" → "Add".',
      install_steps_other: 'Choose "Add to Home screen" in the browser menu.',
      installed: 'Already installed as an app.',
      install_ready: 'Ready to install. Tap the button below.',
      push_denied: 'Notification permission is off. Allow it in browser settings.',
      push_ok: 'Phone notifications are on.',
      offline_ok: 'Works offline too.',
      now: 'now',
      due_now: 'Time for your dose',
      next_dose_tomorrow: 'Tomorrow {time}',
      health_empty: 'Choose a condition to see tailored guidance.',
      eat_good: 'Good for you',
      eat_avoid: 'Avoid',
      move: 'Gentle exercise',
      note_footer: 'Follow your doctor or pharmacist first.',
      sos_call_family: 'Call {name}',
      sos_unknown: 'Nothing recorded. Add it in the Health tab.',
      sos_no_med: 'No medicines registered.',
      drug_placeholder: 'Medicine name (e.g. Amlodipine 5mg)',
      guardian_placeholder: 'guardian@example.com',
      plan_free: 'Free',
      free_forever: 'KRW · free forever',
      price_plus: '/ month · $39.99 / year',
      price_kr: 'KRW / month · bank transfer',
      pay_title: 'CarePill Plus checkout',
      pay_lead: 'This plan turns on guardian auto-alerts and unlimited pill-bag scanning. The senior screen stays free.',
      pay_monthly: 'Monthly',
      pay_yearly: 'Yearly (33% off)',
      pay_method: 'Payment',
      pay_method_v: 'Card · PayPal (USD)',
      pay_step1: 'Pay on Gumroad and your licence key arrives by email.',
      pay_step2: 'Paste the key into the code box below.',
      pay_step3: 'Once Gumroad confirms the key, Plus turns on immediately.',
      pay_ready: 'Pay by card or PayPal on the Gumroad checkout page. After payment, paste the licence key from your email into the code box.',
      pay_goto: 'Enter my code',
      pay_goto_gumroad: 'Buy on Gumroad (USD)',
      pay_new_tab: 'The Gumroad checkout page opens in a new tab.',
      license_ph: 'Gumroad key or CP-XXXX-XXXX',
      license_hint: 'A Gumroad licence key (8-8-8-8 characters) is confirmed once with Gumroad and then turns on. A Korean pilot code (CP-XXXX-XXXX) is checked on the device.',
      license_checking: 'Checking the licence key with Gumroad…',
      license_net: 'Could not reach Gumroad to verify the key. Check your connection and try again.',
      license_revoked: 'This licence key was refunded or ended. Please enter a new key.',
      link_label: 'checkout',
      toast_close: 'Close'
    }
  };

  var lang = 'ko';
  function t(key, vars) {
    var table = DICT[lang] || DICT.ko;
    var s = table[key];
    if (s === undefined) s = DICT.ko[key];
    if (s === undefined) s = key;
    if (vars) {
      for (var k in vars) {
        if (Object.prototype.hasOwnProperty.call(vars, k)) {
          s = s.split('{' + k + '}').join(String(vars[k]));
        }
      }
    }
    return s;
  }

  /* ================= utilities ================= */
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function icon(name, cls) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ic ' + (cls || ''));
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + name);
    svg.appendChild(use);
    return svg;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayKey(now) { return dateKey(now || new Date()); }
  function parseDateKey(k) {
    var p = String(k).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 0, 0, 0, 0);
  }
  function addDaysKey(k, n) {
    var d = parseDateKey(k);
    d.setDate(d.getDate() + n);
    return dateKey(d);
  }
  function diffDays(aKey, bKey) {
    var a = parseDateKey(aKey).getTime(), b = parseDateKey(bKey).getTime();
    return Math.round((a - b) / 86400000);
  }
  function minutesOf(hhmm) {
    var p = String(hhmm).split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  }
  function atTime(k, hhmm) {
    var d = parseDateKey(k);
    var m = minutesOf(hhmm);
    d.setHours(Math.floor(m / 60), m % 60, 0, 0);
    return d;
  }
  function fmtTime(d) { return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtDateLong(d) {
    try {
      return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US',
        { month: 'long', day: 'numeric', weekday: 'long' }).format(d);
    } catch (e) { return dateKey(d); }
  }
  function fmtDateShort(k) {
    try {
      return new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US',
        { month: 'short', day: 'numeric' }).format(parseDateKey(k));
    } catch (e) { return k; }
  }
  function uid(prefix) {
    return (prefix || 'm') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  /* ================= state ================= */
  function blankState() {
    return {
      v: 1,
      lang: 'ko',
      meds: [],
      taken: {},
      guardians: [],
      settings: {
        tts: true,
        push: false,
        alertDelayMin: 60,
        realertMin: 10,
        webhook: '',
        bigText: false
      },
      license: null,
      trialStart: new Date().toISOString(),
      conditions: [],
      emergency: { blood: '', disease: '' },
      ownerAlerts: {},
      lastAlert: {},
      snooze: {}
    };
  }
  var state = null;
  function loadState() {
    try {
      var raw = window.localStorage.getItem(LS_STATE);
      if (!raw) return blankState();
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return blankState();
      var base = blankState();
      for (var k in base) if (Object.prototype.hasOwnProperty.call(base, k) && obj[k] === undefined) obj[k] = base[k];
      if (!obj.settings) obj.settings = base.settings;
      for (var s in base.settings) if (obj.settings[s] === undefined) obj.settings[s] = base.settings[s];
      if (!obj.emergency) obj.emergency = base.emergency;
      if (!Array.isArray(obj.meds)) obj.meds = [];
      if (!Array.isArray(obj.guardians)) obj.guardians = [];
      if (!Array.isArray(obj.conditions)) obj.conditions = [];
      if (!obj.taken || typeof obj.taken !== 'object') obj.taken = {};
      if (!obj.ownerAlerts) obj.ownerAlerts = {};
      return obj;
    } catch (e) { return blankState(); }
  }
  function saveState() {
    try { window.localStorage.setItem(LS_STATE, JSON.stringify(state)); } catch (e) { /* 저장 공간 부족 등 */ }
  }
  function loadKey() {
    try {
      var raw = window.localStorage.getItem(LS_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.key) return null;
      return { provider: o.provider === 'groq' ? 'groq' : 'gemini', model: String(o.model || ''), key: String(o.key) };
    } catch (e) { return null; }
  }

  /* ================= pure core (tested by simulation) ================= */
  var SLOT_TIMES = {
    1: ['08:00'],
    2: ['08:00', '19:00'],
    3: ['08:00', '12:30', '18:30'],
    4: ['08:00', '12:30', '18:30', '22:00']
  };
  var SLOT_KEYS = {
    1: ['morning'],
    2: ['morning', 'evening'],
    3: ['morning', 'lunch', 'evening'],
    4: ['morning', 'lunch', 'evening', 'bed']
  };

  function slotTimes(timesPerDay, timing) {
    var n = clamp(Number(timesPerDay) || 1, 1, 4);
    var times = SLOT_TIMES[n].slice();
    if (timing === 'before') {
      times = times.map(function (x) {
        var m = minutesOf(x) - 30;
        return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
      });
    }
    return times;
  }

  var KO_DIGITS = { '한': 1, '두': 2, '세': 3, '네': 4, '일': 1, '이': 2, '삼': 3, '사': 4 };
  var EN_WORDS = { one: 1, two: 2, three: 3, four: 4, twice: 2, once: 1, thrice: 3 };

  function firstNumber(s) {
    var m = String(s).match(/[0-9]+/);
    return m ? Number(m[0]) : null;
  }

  /* 약봉지 글 → 약 목록. 사진 OCR 결과와 붙여넣은 글 모두 이 함수로 해석한다.
     약 이름 줄과 용법 줄이 따로 적힌 약봉지도 이어서 읽는다. */
  function parsePrescription(text) {
    var src = String(text == null ? '' : text).replace(/\r/g, '');
    var out = { ok: false, drugs: [], warnings: [] };
    if (!src.trim()) { out.warnings.push('EMPTY'); return out; }
    var lines = src.split('\n').map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });

    var globalTimes = detectTimesPerDay(src);
    var globalTiming = detectTiming(src);
    var globalDays = detectDays(src);
    var current = null;

    lines.forEach(function (line) {
      var name = detectName(line);
      var times = detectTimesPerDay(line);
      var timing = detectTiming(line);
      var days = detectDays(line);
      var dose = detectDosePerTime(line);

      if (name) {
        current = {
          name: name,
          timesPerDay: times,
          timing: timing,
          days: days,
          dosePerTime: dose,
          raw: line
        };
        out.drugs.push(current);
        return;
      }
      /* 용법만 있는 줄은 바로 앞 약에 붙인다 */
      if (current && (times || timing || days || dose)) {
        if (current.timesPerDay == null && times) current.timesPerDay = times;
        if (current.timing == null && timing) current.timing = timing;
        if (current.days == null && days) current.days = days;
        if (current.dosePerTime == null && dose) current.dosePerTime = dose;
        current.raw = current.raw + ' | ' + line;
      }
    });

    out.drugs.forEach(function (d) {
      if (d.timesPerDay == null) d.timesPerDay = globalTimes || null;
      if (d.timing == null) d.timing = globalTiming || 'any';
      if (d.days == null) d.days = globalDays || null;
      if (d.dosePerTime == null) d.dosePerTime = 1;
    });

    /* 이름을 못 찾았더라도 약처럼 보이는 한 줄이 있으면 살린다 */
    if (out.drugs.length === 0) {
      var fallbackName = detectName(src);
      if (fallbackName) {
        out.drugs.push({
          name: fallbackName,
          timesPerDay: globalTimes, timing: globalTiming || 'any', days: globalDays,
          dosePerTime: detectDosePerTime(src) || 1, raw: src.trim()
        });
      }
    }
    out.ok = out.drugs.length > 0;
    if (!out.ok) out.warnings.push('NO_DRUG');
    return out;
  }

  function detectTimesPerDay(s) {
    var m;
    if ((m = s.match(/(?:1\s*일|하루|一日)\s*([0-9]+)\s*(?:회|번)/))) return clamp(Number(m[1]), 1, 4);
    if ((m = s.match(/1일\s*([0-9]+)\s*회/))) return clamp(Number(m[1]), 1, 4);
    if ((m = s.match(/([0-9]+)\s*(?:회|번)\s*(?:\/|씩|을|를)?\s*(?:1일|하루)/))) return clamp(Number(m[1]), 1, 4);
    if ((m = s.match(/(?:하루|1일)\s*(한|두|세|네)\s*번/))) return KO_DIGITS[m[1]] || null;
    if ((m = s.match(/([0-9]+)\s*times?\s*(?:a|per)\s*day/i))) return clamp(Number(m[1]), 1, 4);
    if (/(?:twice|two times)\s*(?:a|per)?\s*daily|twice a day|bid/i.test(s)) return 2;
    if (/(?:three times)\s*(?:a|per)?\s*daily|three times a day|tid/i.test(s)) return 3;
    if (/(?:four times)\s*(?:a|per)?\s*daily|four times a day|qid/i.test(s)) return 4;
    if (/(?:once)\s*(?:a|per)?\s*daily|once a day|every day|qd/i.test(s)) return 1;
    /* 아침·저녁 같은 표기 */
    var slots = 0;
    if (/(아침|morning)/i.test(s)) slots++;
    if (/(점심|noon|lunch)/i.test(s)) slots++;
    if (/(저녁|evening|dinner)/i.test(s)) slots++;
    if (/(취침|자기 전|bedtime|bed)/i.test(s)) slots++;
    if (slots >= 2) return clamp(slots, 1, 4);
    return null;
  }

  function detectTiming(s) {
    if (/(취침|자기\s*전|잠들기|bedtime|at night|before bed)/i.test(s)) return 'bed';
    if (/(식후|밥\s*먹고|after (?:a )?meal|after meals|with food|after eating)/i.test(s)) return 'after';
    if (/(식전|밥\s*먹기\s*전|공복|before (?:a )?meal|before meals|on an empty stomach)/i.test(s)) return 'before';
    if (/(아무\s*때|상관\s*없|any\s*time|whenever)/i.test(s)) return 'any';
    return null;
  }

  function detectDays(s) {
    var m;
    /* N일분·N일치·N일동안을 먼저, "1일 3회"의 1일은 일수로 읽지 않는다 */
    if ((m = s.match(/([0-9]+)\s*일\s*(?:분|치|동안|간)/))) {
      var n0 = Number(m[1]);
      if (n0 >= 1 && n0 <= 365) return n0;
    }
    if ((m = s.match(/([0-9]+)\s*일(?!\s*[0-9]*\s*(?:회|번|씩))/))) {
      var n = Number(m[1]);
      if (n >= 1 && n <= 365) return n;
    }
    if ((m = s.match(/([0-9]+)\s*days?/i))) {
      var d = Number(m[1]);
      if (d >= 1 && d <= 365) return d;
    }
    if (/([0-9]+)\s*weeks?/i.test(s)) return Number(s.match(/([0-9]+)\s*weeks?/i)[1]) * 7;
    if (/([0-9]+)\s*주\s*(?:분|치|동안|간)?/.test(s)) return Number(s.match(/([0-9]+)\s*주/)[1]) * 7;
    if (/([0-9]+)\s*months?/i.test(s)) return Number(s.match(/([0-9]+)\s*months?/i)[1]) * 30;
    if (/([0-9]+)\s*개월/.test(s)) return Number(s.match(/([0-9]+)\s*개월/)[1]) * 30;
    return null;
  }

  function detectDosePerTime(s) {
    var m;
    if ((m = s.match(/(?:1\s*회|한\s*번|매\s*번|한번에|each time|per dose)\s*([0-9]+)\s*(?:정|캡슐|알|tablet|tab|cap)/i))) return clamp(Number(m[1]), 1, 6);
    if ((m = s.match(/([0-9]+)\s*(?:정|캡슐|알|tablets?|tabs?|capsules?)/i))) {
      var n = Number(m[1]);
      /* "30정"처럼 총 수량을 1회 복용량으로 오인하지 않도록 1~4정만 인정 */
      return n >= 1 && n <= 4 ? n : null;
    }
    return null;
  }

  function cleanName(s) {
    var t2 = s
      .replace(/^\s*(?:약품명|약\s*이름|품명|제품명|name)\s*[:：]?\s*/i, '')
      .replace(/^(?:[①②③④⑤⑥⑦⑧⑨⑩]|[-*•·>]|\d+[).])\s*/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    /* 이름 뒤에 오는 용법 문구 잘라내기 */
    t2 = t2.split(/\s{2,}|,\s*/)[0];
    t2 = t2.replace(/\s*(?:1\s*일|하루|一日|1일|용법|복용법|식후|식전|아침|점심|저녁|취침|1회|[0-9]+\s*일분|[0-9]+\s*정|[0-9]+\s*mg|[0-9]+\s*g\b).*$/i, '').trim();
    return t2;
  }

  function detectName(line) {
    var s = String(line || '').trim();
    if (!s) return '';
    /* 용법만 있는 줄은 약 이름이 아니다 */
    if (/^[\s0-9]+(?:일|회|번|정|캡슐|mg|g)?[\s0-9]*$/.test(s)) return '';
    if (/^(?:1\s*일|하루|용법|복용법|주의|보관|제조|유효|사용|식후|식전|아침|저녁|점심|취침)/.test(s)) return '';
    /* 영문 복용 지시문은 약 이름이 아니다: 지시문 앞까지만 이름으로 본다 */
    if (/^(?:take|sig|dosage|directions?|use\b|\d+\s*(?:tablet|tab|capsule|cap)s?\b)/i.test(s)) return '';
    var enInstr = /(?:\d+\s*times?\s*(?:a|per)\s*day|once\s+(?:a\s+)?daily|twice\s+(?:a\s+)?daily|three\s+times|four\s+times|after\s+meals?|before\s+meals?|at\s+bedtime|with\s+food|for\s+\d+\s*(?:days?|weeks?|months?))/i;
    var cut = s.search(enInstr);
    if (cut === 0) return '';
    if (cut > 0) s = s.slice(0, cut).trim();
    var c = cleanName(s);
    if (!/(?:정|캡슐|시럽|액|연고|패치|산|과립|주|mg|g\b|[가-힣]{3,}|[A-Za-z]{4,})/.test(c)) return '';
    if (c.length < 2 || c.length > 60) return '';
    return c;
  }

  /* 날짜별 복약 목록 (약 하나 = 하루 N회) */
  function dosesForDate(st, key) {
    var list = [];
    var meds = (st && st.meds) || [];
    meds.forEach(function (med) {
      var days = clamp(Number(med.days) || 1, 1, 365);
      var end = addDaysKey(med.startDate || todayKey(), days - 1);
      if (diffDays(key, end) > 0) return;
      if (diffDays(key, med.startDate || todayKey()) < 0) return;
      var times = slotTimes(med.timesPerDay, med.timing);
      var labels = SLOT_KEYS[clamp(Number(med.timesPerDay) || 1, 1, 4)];
      for (var i = 0; i < times.length; i++) {
        list.push({
          key: med.id + '#' + i,
          medId: med.id,
          slot: i,
          time: times[i],
          label: labels[i],
          name: med.name,
          dosePerTime: med.dosePerTime || 1,
          timing: med.timing || 'any',
          date: key
        });
      }
    });
    list.sort(function (a, b) { return minutesOf(a.time) - minutesOf(b.time) || a.name.localeCompare(b.name); });
    return list;
  }

  function isTaken(st, dateK, doseKey) {
    var d = st && st.taken && st.taken[dateK];
    if (!d) return false;
    var v = d[doseKey];
    return v !== undefined && v !== null && Number(v) >= 0;
  }

  function takenAt(st, dateK, doseKey) {
    var d = st && st.taken && st.taken[dateK];
    if (!d) return null;
    var v = d[doseKey];
    return v !== undefined && v !== null ? Number(v) : null;
  }

  function canTake(st, medId, slot, now) {
    var n = now || new Date();
    var today = todayKey(n);
    var key = medId + '#' + slot;
    var med = null;
    (st.meds || []).forEach(function (m) { if (m.id === medId) med = m; });
    if (!med) return { ok: false, code: 'NO_MED' };
    if (isTaken(st, today, key)) return { ok: false, code: 'ALREADY_TAKEN', key: key };
    var latest = null;
    var day = st.taken[today] || {};
    for (var k in day) {
      if (!Object.prototype.hasOwnProperty.call(day, k)) continue;
      if (k.indexOf(medId + '#') !== 0) continue;
      var ts = Number(day[k]);
      if (!latest || ts > latest) latest = ts;
    }
    if (latest) {
      var gap = (n.getTime() - latest) / 60000;
      if (gap < MIN_GAP_MIN) {
        return { ok: false, code: 'TOO_SOON', minutes: Math.ceil(MIN_GAP_MIN - gap), key: key };
      }
    }
    return { ok: true, code: 'OK', key: key, dose: findDose(st, medId, slot, today) };
  }

  function takeDose(st, medId, slot, now) {
    var n = now || new Date();
    var res = canTake(st, medId, slot, n);
    if (!res.ok) return res;
    var today = todayKey(n);
    if (!st.taken[today]) st.taken[today] = {};
    st.taken[today][medId + '#' + slot] = n.getTime();
    res.ok = true;
    res.code = 'TAKEN';
    return res;
  }

  function findDose(st, medId, slot, dateK) {
    var list = dosesForDate(st, dateK || todayKey());
    for (var i = 0; i < list.length; i++) if (list[i].medId === medId && list[i].slot === slot) return list[i];
    return null;
  }

  function nextDose(st, now) {
    var n = now || new Date();
    var today = todayKey(n);
    var list = dosesForDate(st, today);
    for (var i = 0; i < list.length; i++) {
      if (!isTaken(st, today, list[i].key)) return list[i];
    }
    var tomorrow = addDaysKey(today, 1);
    var tl = dosesForDate(st, tomorrow);
    if (tl.length) {
      var d = tl[0];
      d.tomorrow = true;
      return d;
    }
    return null;
  }

  function overdueDoses(st, now, delayMin) {
    var n = now || new Date();
    var today = todayKey(n);
    var delay = Number(delayMin == null ? 60 : delayMin);
    return dosesForDate(st, today).filter(function (d) {
      if (isTaken(st, today, d.key)) return false;
      var due = atTime(today, d.time).getTime() + delay * 60000;
      return n.getTime() >= due;
    });
  }

  function dayStats(st, key) {
    var list = dosesForDate(st, key);
    var done = list.filter(function (d) { return isTaken(st, key, d.key); }).length;
    return { total: list.length, done: done, pct: list.length ? Math.round(done / list.length * 100) : 0 };
  }

  function refillInfo(med, st, now) {
    var n = now || new Date();
    var timesPerDay = clamp(Number(med.timesPerDay) || 1, 1, 4);
    var days = clamp(Number(med.days) || 1, 1, 365);
    var total = timesPerDay * days;
    var takenCount = 0;
    var t2 = (st && st.taken) || {};
    for (var dk in t2) {
      if (!Object.prototype.hasOwnProperty.call(t2, dk)) continue;
      for (var k in t2[dk]) {
        if (!Object.prototype.hasOwnProperty.call(t2[dk], k)) continue;
        if (k.indexOf(med.id + '#') === 0) takenCount++;
      }
    }
    var remainingDoses = Math.max(0, total - takenCount);
    var doseDaysLeft = Math.ceil(remainingDoses / timesPerDay);
    /* 처방 일수는 달력 기준으로도 줄어든다 — 기록을 빠뜨려도 리필 시점은 맞다 */
    var start = med.startDate || todayKey(n);
    var elapsed = diffDays(todayKey(n), start);
    var calendarLeft = days - Math.max(0, elapsed);
    var daysLeft = Math.min(doseDaysLeft, Math.max(0, calendarLeft));
    var level = daysLeft <= 0 ? 'end' : (daysLeft <= 3 ? 'urgent' : (daysLeft <= 7 ? 'soon' : 'ok'));
    return { daysLeft: daysLeft, remainingDoses: remainingDoses, totalDoses: total, calendarLeft: calendarLeft, level: level };
  }

  function ownerMessage(st, dose, now) {
    var n = now || new Date();
    var g = (st.guardians || [])[0] || {};
    var meds = (st.meds || []).map(function (m) { return m.name; }).join(', ');
    var when = dose ? (dose.date + ' ' + dose.time) : fmtTime(n);
    if (lang === 'ko') {
      return '안녕하세요' + (g.name ? ' ' + g.name + '님' : '') + '.\n\n'
        + 'CarePill 보호자 알림입니다. 예정된 약을 아직 드시지 않았습니다.\n\n'
        + '· 약: ' + (dose ? dose.name : '') + '\n'
        + '· 예정 시간: ' + when + '\n'
        + '· 현재 시각: ' + fmtTime(n) + '\n'
        + '· 등록된 약 전체: ' + (meds || '없음') + '\n\n'
        + '전화로 안부를 확인해 주세요. 이 알림은 보호자 알림 설정에 따라 자동으로 만들어졌습니다.\n'
        + '* 일반 건강 참고용이며 의학적 판단을 대신하지 않습니다.';
    }
    return 'Hello' + (g.name ? ' ' + g.name : '') + ',\n\n'
      + 'This is a CarePill guardian alert. A scheduled dose has not been taken yet.\n\n'
      + '· Medicine: ' + (dose ? dose.name : '') + '\n'
      + '· Scheduled: ' + when + '\n'
      + '· Current time: ' + fmtTime(n) + '\n'
      + '· All medicines: ' + (meds || 'none') + '\n\n'
      + 'Please check in by phone. This message was generated by the guardian alert setting.\n'
      + '* General information only; not medical advice.';
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.split('"').join('""') + '"';
    return s;
  }
  function toCSV(st, now) {
    var n = now || new Date();
    var rows = [];
    rows.push(['약이름', 'Medicine', '날짜', 'Date', '시간', 'Time', '상태', 'Status'].join(','));
    var meds = st.meds || [];
    var startAll = null, endAll = null;
    meds.forEach(function (m) {
      var s = m.startDate || todayKey(n);
      var e = addDaysKey(s, clamp(Number(m.days) || 1, 1, 365) - 1);
      if (!startAll || diffDays(s, startAll) < 0) startAll = s;
      if (!endAll || diffDays(e, endAll) > 0) endAll = e;
    });
    if (!meds.length || !startAll) return '';
    var cap = 0;
    var cur = startAll;
    while (diffDays(cur, endAll) <= 0 && cap < 400) {
      cap++;
      var list = dosesForDate(st, cur);
      list.forEach(function (d) {
        rows.push([
          csvCell(d.name), csvCell(d.name),
          cur, cur,
          d.time, d.time,
          isTaken(st, cur, d.key) ? '복용' : '미복용',
          isTaken(st, cur, d.key) ? 'taken' : 'not taken'
        ].join(','));
      });
      cur = addDaysKey(cur, 1);
    }
    return rows.join('\r\n');
  }

  function icsEscape(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }
  function toICS(st, now) {
    var n = now || new Date();
    var meds = st.meds || [];
    if (!meds.length) return '';
    var stamp = dateKey(n).split('-').join('') + 'T' + pad2(n.getHours()) + pad2(n.getMinutes()) + '00';
    var out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CarePill//Medication Reminder//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    var events = 0;
    meds.forEach(function (m) {
      var start = m.startDate || todayKey(n);
      var days = clamp(Number(m.days) || 1, 1, 365);
      var times = slotTimes(m.timesPerDay, m.timing);
      times.forEach(function (hhmm, i) {
        events++;
        var dt = start.split('-').join('') + 'T' + hhmm.split(':').join('') + '00';
        out.push('BEGIN:VEVENT');
        out.push('UID:' + m.id + '-' + i + '@carepill');
        out.push('DTSTAMP:' + stamp + 'Z');
        out.push('DTSTART;TZID=Asia/Seoul:' + dt);
        out.push('DURATION:PT15M');
        out.push('RRULE:FREQ=DAILY;COUNT=' + days);
        out.push('SUMMARY:' + icsEscape((lang === 'ko' ? '[약] ' : '[Med] ') + m.name + ' ' + (m.dosePerTime || 1) + (lang === 'ko' ? '정' : ' tab')));
        out.push('DESCRIPTION:' + icsEscape(lang === 'ko'
          ? 'CarePill 복약 알람 · ' + (m.timing === 'before' ? '식전' : m.timing === 'bed' ? '취침 전' : m.timing === 'after' ? '식후' : '아무 때나')
          : 'CarePill reminder · ' + m.timing));
        out.push('BEGIN:VALARM');
        out.push('TRIGGER:PT0M');
        out.push('ACTION:DISPLAY');
        out.push('DESCRIPTION:' + icsEscape(lang === 'ko' ? '약 드실 시간이에요: ' + m.name : 'Time for your medicine: ' + m.name));
        out.push('END:VALARM');
        out.push('END:VEVENT');
      });
    });
    out.push('END:VCALENDAR');
    out.push('');
    return events ? out.join('\r\n') : '';
  }

  /* 라이선스
     - 국내 파일럿 코드: CP-XXXX-XXXX, 마지막 글자는 앞 7글자의 체크섬 (기기에서 오프라인 확인)
     - Gumroad 라이선스 키: XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX (Gumroad 결제 메일로 발급)
       → https://api.gumroad.com/v2/licenses/verify 로 Gumroad에 확인 */
  var LIC_ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  var GUMROAD_KEY_RE = /^[A-Z0-9]{8}-[A-Z0-9]{8}-[A-Z0-9]{8}-[A-Z0-9]{8}$/;
  function licChecksum(body) {
    var sum = 0;
    for (var i = 0; i < body.length; i++) {
      var idx = LIC_ALPHA.indexOf(body.charAt(i));
      sum += (idx < 0 ? 0 : idx) * (i + 3);
    }
    return LIC_ALPHA.charAt((sum * 7 + 11) % LIC_ALPHA.length);
  }
  function gumroadKey(raw) {
    var s = String(raw == null ? '' : raw).trim().toUpperCase().replace(/[\s_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    return GUMROAD_KEY_RE.test(s) ? s : '';
  }
  function validateLicense(raw) {
    var s = String(raw == null ? '' : raw).toUpperCase().replace(/[\s_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (GUMROAD_KEY_RE.test(s)) return { ok: true, kind: 'gumroad', code: 'GUMROAD', normalized: s };
    if (s.indexOf('CP-') !== 0) s = 'CP-' + s;
    var m = s.match(/^CP-([A-Z2-9]{4})-([A-Z2-9]{4})$/);
    if (!m) return { ok: false, code: 'FORMAT' };
    var body = m[1] + m[2];
    var head = body.slice(0, 7);
    var check = body.charAt(7);
    if (LIC_ALPHA.indexOf(check) < 0) return { ok: false, code: 'FORMAT' };
    if (licChecksum(head) !== check) return { ok: false, code: 'CHECKSUM' };
    return { ok: true, kind: 'pilot', code: 'OK', normalized: 'CP-' + m[1] + '-' + m[2] };
  }
  /* Gumroad이 돌려준 purchase가 지금도 유효한지 판단 */
  function checkGumroadPurchase(p, nowMs) {
    if (!p || typeof p !== 'object') return { ok: false, reason: 'invalid' };
    if (p.refunded || p.disputed || p.chargeback) return { ok: false, reason: 'revoked' };
    var t = nowMs || Date.now();
    var ends = [p.subscription_ended_at, p.subscription_cancelled_at, p.subscription_failed_at];
    for (var i = 0; i < ends.length; i++) {
      if (ends[i]) {
        var ts = Date.parse(ends[i]);
        if (!isNaN(ts) && ts <= t) return { ok: false, reason: 'ended' };
      }
    }
    return { ok: true };
  }
  function gumroadConfigured() {
    return !!GUMROAD_PRODUCT_ID && GUMROAD_PRODUCT_ID.indexOf('REPLACE') !== 0;
  }
  /* Gumroad 라이선스 API 호출. fetchFn을 넘기면 테스트에서 가짜 응답을 쓸 수 있다. */
  function verifyGumroadLicense(key, fetchFn) {
    var k = gumroadKey(key);
    if (!k) return Promise.resolve({ ok: false, reason: 'format' });
    if (!gumroadConfigured()) return Promise.resolve({ ok: false, reason: 'config' });
    var doFetch = fetchFn || (typeof fetch === 'function' ? fetch : null);
    if (!doFetch) return Promise.resolve({ ok: false, reason: 'network' });
    var body = 'product_id=' + encodeURIComponent(GUMROAD_PRODUCT_ID)
      + '&license_key=' + encodeURIComponent(k)
      + '&increment_uses_count=false';
    return doFetch(GUMROAD_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function (r) {
      if (!r || typeof r.json !== 'function') return { ok: false, reason: 'invalid' };
      return r.json().then(function (j) {
        if (!j || j.success !== true) return { ok: false, reason: 'invalid' };
        var c = checkGumroadPurchase(j.purchase, Date.now());
        if (!c.ok) return c;
        return { ok: true, email: (j.purchase && j.purchase.email) || '' };
      }, function () { return { ok: false, reason: 'invalid' }; });
    }, function () { return { ok: false, reason: 'network' }; });
  }
  function makeLicense(kind) {
    /* 우리가 파일럿 신청자에게 발급할 코드 생성기 (배포 문서 전용) */
    var body = '';
    var seed = String(kind || 'PILOT').toUpperCase().replace(/[^A-Z2-9]/g, '') || 'PILOT';
    for (var i = 0; i < 7; i++) {
      var c = seed.charCodeAt(i % seed.length) + i * 7;
      body += LIC_ALPHA.charAt(c % LIC_ALPHA.length);
    }
    body += licChecksum(body);
    return 'CP-' + body.slice(0, 4) + '-' + body.slice(4);
  }

  function trialInfo(st, now) {
    var n = now || new Date();
    var start = Date.parse(st.trialStart || n.toISOString());
    if (isNaN(start)) start = n.getTime();
    var usedMs = n.getTime() - start;
    var daysUsed = Math.floor(usedMs / 86400000);
    var left = Math.max(0, TRIAL_DAYS - daysUsed);
    return { daysLeft: left, active: left > 0 };
  }
  function isPremium(st, now) {
    if (st && st.license && st.license.ok) return true;
    return trialInfo(st, now).active;
  }

  function healthTips(conditions, lg) {
    var L = lg || 'ko';
    var DB = {
      bp: {
        ko: { label: '고혈압', tag: '혈압 관리', avoid: ['국물·젓갈 등 짠 음식', '가공육·라면', '과음·흡연'], good: ['신선한 채소와 과일', '저지방 유제품', '등푸른 생선'], move: ['하루 20~30분 가벼운 걷기', '앉아서 발목 돌리기', '숨이 차지 않는 선에서'] },
        en: { label: 'High blood pressure', tag: 'Blood pressure', avoid: ['Salty soup, pickles, salted fish', 'Processed meat, instant noodles', 'Heavy drinking, smoking'], good: ['Fresh vegetables and fruit', 'Low-fat dairy', 'Oily fish'], move: ['20–30 min easy walking', 'Ankle circles while seated', 'Stop before you get breathless'] }
      },
      dm: {
        ko: { label: '당뇨', tag: '혈당 관리', avoid: ['단 음료·주스', '흰쌀밥·떡·빵 과다', '야식과 단 간식'], good: ['잡곡밥 소량', '콩·두부 같은 단백질', '식이섬유가 많은 채소'], move: ['식후 10분 걷기', '하루 2~3회 가벼운 스트레칭', '발 상태를 매일 확인'] },
        en: { label: 'Diabetes', tag: 'Blood sugar', avoid: ['Sugary drinks and juice', 'Too much white rice, rice cake, bread', 'Late-night and sweet snacks'], good: ['Small portions of mixed grains', 'Beans, tofu and lean protein', 'High-fibre vegetables'], move: ['10 min walk after meals', 'Gentle stretching 2–3 times a day', 'Check your feet daily'] }
      },
      joint: {
        ko: { label: '관절·무릎', tag: '관절 건강', avoid: ['계단·등산 같은 무리한 동작', '찬 바닥에 오래 앉기', '과체중 방치'], good: ['칼슘·비타민D 식품', '콜라겐이 많은 살코기·생선', '충분한 수분'], move: ['의자에 앉아 무릎 펴기', '실내 자전거 가볍게', '수중 걷기'] },
        en: { label: 'Joints / knees', tag: 'Joint health', avoid: ['Stairs and hiking that strain the knee', 'Sitting long on cold floors', 'Leaving extra weight untreated'], good: ['Calcium and vitamin D foods', 'Lean meat and fish', 'Plenty of water'], move: ['Seated knee extensions', 'Easy indoor cycling', 'Walking in water'] }
      },
      gut: {
        ko: { label: '위장', tag: '소화 관리', avoid: ['공복에 커피·술', '매운 음식·튀김', '늦은 밤 기름진 식사'], good: ['부드러운 죽·미음', '익힌 채소', '천천히 꼭꼭 씹어 먹기'], move: ['식후 바로 눕지 않기', '배를 따뜻하게', '가벼운 산책'] },
        en: { label: 'Stomach', tag: 'Digestion', avoid: ['Coffee or alcohol on an empty stomach', 'Spicy and deep-fried food', 'Late heavy meals'], good: ['Soft porridge', 'Cooked vegetables', 'Chew slowly and well'], move: ['Do not lie down right after eating', 'Keep the belly warm', 'Short easy walk'] }
      },
      lipid: {
        ko: { label: '고지혈증', tag: '콜레스테롤', avoid: ['삼겹살·곱창 같은 기름진 고기', '튀김·버터 과다', '단 음식'], good: ['등푸른 생선', '견과류 한 줌', '귀리·잡곡'], move: ['빠르지 않은 걷기 30분', '실내 스트레칭', '꾸준함이 가장 중요'] },
        en: { label: 'High cholesterol', tag: 'Cholesterol', avoid: ['Fatty pork and offal', 'Deep-fried food and too much butter', 'Sweets'], good: ['Oily fish', 'A small handful of nuts', 'Oats and whole grains'], move: ['30 min steady walking', 'Indoor stretching', 'Consistency matters most'] }
      },
      bone: {
        ko: { label: '골다공증', tag: '뼈 건강', avoid: ['넘어질 수 있는 미끄러운 바닥', '과도한 카페인', '흡연'], good: ['우유·요구르트', '멸치·두부', '햇빛 15분'], move: ['균형 잡기 운동(한 발 서기)', '가벼운 근력 운동', '밤길 외출 줄이기'] },
        en: { label: 'Osteoporosis', tag: 'Bone health', avoid: ['Slippery floors that cause falls', 'Too much caffeine', 'Smoking'], good: ['Milk and yoghurt', 'Small fish, tofu', '15 min of sunlight'], move: ['Balance work (standing on one foot)', 'Light strength exercise', 'Avoid walking at night'] }
      }
    };
    var out = [];
    (conditions || []).forEach(function (key) {
      var rec = DB[key];
      if (!rec) return;
      var v = rec[L] || rec.ko;
      out.push({ key: key, label: v.label, tag: v.tag, avoid: v.avoid, good: v.good, move: v.move });
    });
    return out;
  }

  var Core = {
    VERSION: VERSION,
    MIN_GAP_MIN: MIN_GAP_MIN,
    TRIAL_DAYS: TRIAL_DAYS,
    parsePrescription: parsePrescription,
    detectTimesPerDay: detectTimesPerDay,
    detectTiming: detectTiming,
    detectDays: detectDays,
    detectDosePerTime: detectDosePerTime,
    detectName: detectName,
    slotTimes: slotTimes,
    dosesForDate: dosesForDate,
    canTake: canTake,
    takeDose: takeDose,
    nextDose: nextDose,
    overdueDoses: overdueDoses,
    dayStats: dayStats,
    refillInfo: refillInfo,
    ownerMessage: ownerMessage,
    buildContactUri: buildContactUri,
    toCSV: toCSV,
    toICS: toICS,
    validateLicense: validateLicense,
    makeLicense: makeLicense,
    gumroadKey: gumroadKey,
    checkGumroadPurchase: checkGumroadPurchase,
    verifyGumroadLicense: verifyGumroadLicense,
    GUMROAD_URL: GUMROAD_URL,
    GUMROAD_PRODUCT_ID: GUMROAD_PRODUCT_ID,
    SERVER_URL: SERVER_URL,
    PILOT_PLANS: PILOT_PLANS,
    trialInfo: trialInfo,
    isPremium: isPremium,
    healthTips: healthTips,
    escapeHtml: escapeHtml,
    dateKey: dateKey,
    addDaysKey: addDaysKey,
    todayKey: todayKey,
    blankState: blankState,
    setLang: function (l) { lang = l === 'en' ? 'en' : 'ko'; },
    getLang: function () { return lang; },
    SAMPLE_LABEL: SAMPLE_LABEL
  };
  window.CarePillCore = Core;

  /* ================= UI state ================= */
  var currentView = 'home';
  var draftDrugs = [];
  var deferredPrompt = null;
  var installOffered = false;
  var snoozedUntil = 0;
  var sirenCtx = null, sirenTimer = null;
  var confirmAction = null;

  function toast(msg, kind) {
    var host = $('toastHost');
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    var box = el('div', 'toast ' + (kind || ''), msg);
    box.setAttribute('role', 'status');
    host.appendChild(box);
    window.setTimeout(function () {
      if (box.parentNode) box.parentNode.removeChild(box);
    }, kind === 'err' ? 5200 : 3600);
  }

  function openModal(id) {
    var m = $(id);
    if (!m) return;
    m.hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal(id) {
    var m = $(id);
    if (!m) return;
    m.hidden = true;
    if (!document.querySelector('.modal:not([hidden])') && $('sosScreen').hidden) {
      document.body.classList.remove('modal-open');
    }
  }
  function closeAllModals() {
    var mods = document.querySelectorAll('.modal');
    for (var i = 0; i < mods.length; i++) mods[i].hidden = true;
    if ($('sosScreen').hidden) document.body.classList.remove('modal-open');
  }

  function showView(name) {
    currentView = name;
    ['home', 'meds', 'health', 'guard'].forEach(function (v) {
      var sec = $('view-' + v);
      if (sec) sec.hidden = v !== name;
    });
    var tabs = document.querySelectorAll('.tabbar button');
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute('data-view') === name) tabs[i].setAttribute('aria-current', 'page');
      else tabs[i].removeAttribute('aria-current');
    }
    if (name === 'home') renderHome();
    if (name === 'meds') renderMeds();
    if (name === 'health') renderHealth();
    if (name === 'guard') renderGuard();
    window.scrollTo(0, 0);
  }

  /* ================= home ================= */
  function renderHome() {
    var now = new Date();
    $('heroDate').textContent = fmtDateLong(now);
    var today = todayKey(now);
    var stats = dayStats(state, today);
    $('heroSub').textContent = stats.total ? t('progress', { t: stats.done, n: stats.total }) : t('hero_sub_empty');
    var circ = 2 * Math.PI * 42;
    $('ringBar').setAttribute('stroke-dasharray', (stats.pct / 100 * circ).toFixed(1) + ' ' + circ.toFixed(1));
    $('ringBar').setAttribute('class', 'bar' + (stats.pct > 0 ? ' part' : ''));
    $('ringPct').textContent = stats.pct + '%';

    /* refill banner */
    var banner = $('refillBanner');
    while (banner.firstChild) banner.removeChild(banner.firstChild);
    var worst = null;
    (state.meds || []).forEach(function (m) {
      var r = refillInfo(m, state, now);
      if (r.level === 'urgent' || r.level === 'end') {
        if (!worst || r.daysLeft < worst.r.daysLeft) worst = { m: m, r: r };
      }
    });
    if (worst) {
      banner.hidden = false;
      var b = el('div', 'banner warn');
      b.appendChild(icon('i-alert'));
      var sp = el('span', 'grow');
      sp.textContent = worst.r.level === 'end'
        ? t('refill_end', { name: worst.m.name })
        : t('refill_urgent', { name: worst.m.name, days: worst.r.daysLeft });
      b.appendChild(sp);
      banner.appendChild(b);
    } else {
      banner.hidden = true;
    }

    /* next dose */
    var nd = nextDose(state, now);
    var btn = $('btnTake');
    var badge = $('nextBadge');
    var meta = $('nextMeta');
    while (meta.firstChild) meta.removeChild(meta.firstChild);
    if (!nd) {
      $('nextTime').textContent = '--:--';
      $('nextName').textContent = stats.total ? t('all_done') : t('no_dose_yet');
      badge.textContent = stats.total ? t('badge_done') : t('badge_scheduled');
      badge.className = 'badge ' + (stats.total ? 'ok' : 'wait');
      btn.disabled = true;
      $('nextDoseCard').classList.remove('due');
    } else {
      $('nextTime').textContent = nd.tomorrow ? t('next_dose_tomorrow', { time: nd.time }) : nd.time;
      $('nextName').textContent = nd.name;
      var dueMs = atTime(nd.date || today, nd.time).getTime();
      var isDue = !nd.tomorrow && now.getTime() >= dueMs;
      badge.textContent = nd.tomorrow ? t('badge_scheduled') : (isDue ? t('badge_late') : t('badge_scheduled'));
      badge.className = 'badge ' + (isDue ? 'late' : 'wait');
      meta.appendChild(el('span', 'badge info', t('dose_meta', { n: nd.dosePerTime, timing: t('timing_' + nd.timing) })));
      meta.appendChild(el('span', 'badge wait', t('slot_' + nd.label)));
      $('nextDoseCard').classList.toggle('due', !!isDue);
      btn.disabled = !!nd.tomorrow;
      btn.setAttribute('data-med', nd.medId);
      btn.setAttribute('data-slot', String(nd.slot));
    }

    /* today's list */
    var list = $('todayList');
    while (list.firstChild) list.removeChild(list.firstChild);
    var doses = dosesForDate(state, today);
    if (!doses.length) {
      var li = el('li', 'card empty');
      li.appendChild(el('b', null, t('no_dose_yet')));
      li.appendChild(el('span', null, t('add_by_photo')));
      list.appendChild(li);
    } else {
      doses.forEach(function (d) {
        var taken = isTaken(state, today, d.key);
        var late = !taken && now.getTime() > atTime(today, d.time).getTime();
        var row = el('li', 'dose' + (taken ? ' taken' : late ? ' late' : ''));
        row.appendChild(el('span', 't', d.time));
        var mid = el('div', 'grow');
        mid.appendChild(el('div', 'n', d.name));
        mid.appendChild(el('div', 's', t('dose_meta', { n: d.dosePerTime, timing: t('timing_' + d.timing) })));
        row.appendChild(mid);
        if (taken) {
          row.appendChild(el('span', 'badge ok', t('badge_taken')));
        } else {
          var b = el('button', 'icon-btn');
          b.type = 'button';
          b.setAttribute('aria-label', d.name + ' ' + t('take_now'));
          b.appendChild(icon('i-check'));
          b.addEventListener('click', function () { takeNow(d.medId, d.slot); });
          row.appendChild(b);
        }
        list.appendChild(row);
      });
    }

    renderOwnerAlert();
    renderFamilyQuick();
  }

  function renderOwnerAlert() {
    var box = $('ownerAlertBanner');
    if (!box) return;
    while (box.firstChild) box.removeChild(box.firstChild);
    var p = state.pendingOwnerAlert;
    if (!p) { box.hidden = true; return; }
    var g = state.guardians[0] || {};
    var b = el('div', 'banner danger');
    b.appendChild(icon('i-alert'));
    b.appendChild(el('span', 'grow', lang === 'ko'
      ? (p.name + ' 복약이 늦었어요. ' + (g.name || '보호자') + '에게 알릴까요?')
      : (p.name + ' is late. Notify ' + (g.name || 'your guardian') + '?')));
    var btn = el('button', 'btn-mini', lang === 'ko' ? '알리기' : 'Send');
    btn.type = 'button';
    btn.addEventListener('click', function () {
      openGuardianHelp(findDose(state, p.medId, p.slot));
    });
    b.appendChild(btn);
    box.appendChild(b);
    box.hidden = false;
  }

  function renderFamilyQuick() {
    var box = $('familyQuick');
    while (box.firstChild) box.removeChild(box.firstChild);
    (state.guardians || []).slice(0, 2).forEach(function (g) {
      if (!g.phone) return;
      var a = el('a', 'chip', '');
      a.href = 'tel:' + String(g.phone).replace(/[^0-9+]/g, '');
      a.appendChild(icon('i-phone', 'ic-sm'));
      a.appendChild(el('span', null, t('sos_call_family', { name: g.name || g.rel || '가족' })));
      box.appendChild(a);
    });
  }

  function takeNow(medId, slot) {
    var res = takeDose(state, medId, slot, new Date());
    if (!res.ok) {
      if (res.code === 'ALREADY_TAKEN') toast(t('take_blocked'), 'warn');
      else if (res.code === 'TOO_SOON') toast(t('take_soon', { min: res.minutes }), 'warn');
      else toast(t('no_med'), 'err');
      renderHome();
      return;
    }
    saveState();
    var dose = res.dose || findDose(state, medId, slot, todayKey());
    toast(t('take_ok', { name: dose ? dose.name : '' }), 'ok');
    if (state.settings.tts) speak((dose ? dose.name : '') + ' ' + (lang === 'ko' ? '복용 완료' : 'taken'));
    renderHome();
  }

  /* ================= meds ================= */
  function renderMeds() {
    var ul = $('medList');
    while (ul.firstChild) ul.removeChild(ul.firstChild);
    var now = new Date();
    if (!(state.meds || []).length) {
      var li = el('li', 'card empty');
      li.appendChild(el('b', null, t('no_dose_yet')));
      li.appendChild(el('span', null, t('add_manual')));
      ul.appendChild(li);
      return;
    }
    state.meds.forEach(function (m) {
      var r = refillInfo(m, state, now);
      var card = el('li', 'card med-card');
      var head = el('div', 'med-head');
      var mid = el('div', 'grow');
      mid.appendChild(el('div', 'name', m.name));
      var meta = el('div', 'med-meta');
      meta.appendChild(el('span', 'badge wait', t('times_unit', { n: m.timesPerDay }) + ' · ' + t('timing_' + (m.timing || 'any'))));
      meta.appendChild(el('span', 'badge info', t('days_unit', { n: m.days })));
      meta.appendChild(el('span', 'badge ' + (r.level === 'urgent' || r.level === 'end' ? 'miss' : r.level === 'soon' ? 'late' : 'ok'),
        r.level === 'end' ? t('refill_end', { name: '' }).replace('—', '').trim() : t('refill_ok', { days: r.daysLeft })));
      mid.appendChild(meta);
      head.appendChild(mid);
      card.appendChild(head);
      var foot = el('div', 'med-foot');
      foot.appendChild(el('span', 'muted small', t('started', { date: fmtDateShort(m.startDate || todayKey(now)) })));
      var del = el('button', 'link-btn', t('delete'));
      del.type = 'button';
      del.addEventListener('click', function () {
        confirmAsk(t('delete_med_ask', { name: m.name }), function () {
          state.meds = state.meds.filter(function (x) { return x.id !== m.id; });
          saveState(); renderMeds(); renderHome();
          toast(t('med_deleted'));
        });
      });
      foot.appendChild(del);
      card.appendChild(foot);
      ul.appendChild(card);
    });
  }

  /* ================= health ================= */
  var CONDITIONS = ['bp', 'dm', 'joint', 'gut', 'lipid', 'bone'];
  function renderHealth() {
    var chips = $('condChips');
    while (chips.firstChild) chips.removeChild(chips.firstChild);
    var all = healthTips(CONDITIONS, lang);
    all.forEach(function (c) {
      var b = el('button', 'chip', c.label);
      b.type = 'button';
      b.setAttribute('aria-pressed', state.conditions.indexOf(c.key) >= 0 ? 'true' : 'false');
      b.addEventListener('click', function () {
        var i = state.conditions.indexOf(c.key);
        if (i >= 0) state.conditions.splice(i, 1); else state.conditions.push(c.key);
        saveState(); renderHealth();
      });
      chips.appendChild(b);
    });
    var feed = $('healthFeed');
    while (feed.firstChild) feed.removeChild(feed.firstChild);
    var tips = healthTips(state.conditions, lang);
    if (!tips.length) {
      feed.appendChild(el('div', 'card empty', t('health_empty')));
    } else {
      tips.forEach(function (c) {
        var card = el('div', 'card feed-card');
        card.appendChild(el('h3', null, c.label));
        card.appendChild(el('p', 'tagline', c.tag));
        card.appendChild(feedSection(t('eat_avoid'), c.avoid, true));
        card.appendChild(feedSection(t('eat_good'), c.good, false));
        card.appendChild(feedSection(t('move'), c.move, false, 'i-walk'));
        card.appendChild(el('p', 'hint', t('note_footer')));
        feed.appendChild(card);
      });
    }
    $('emBlood').value = state.emergency.blood || '';
    $('emDisease').value = state.emergency.disease || '';
  }

  function feedSection(title, items, avoid, iconName) {
    var box = el('div', 'feed-sec' + (avoid ? ' avoid' : ''));
    var h = el('h4', avoid ? 'avoid' : '');
    if (iconName) h.appendChild(icon(iconName, 'ic-sm'));
    h.appendChild(el('span', null, title));
    box.appendChild(h);
    var ul = el('ul');
    (items || []).forEach(function (it) { ul.appendChild(el('li', null, it)); });
    box.appendChild(ul);
    return box;
  }

  /* ================= guardian / settings ================= */
  function renderGuard() {
    var now = new Date();
    /* plan strip */
    var strip = $('planStrip');
    while (strip.firstChild) strip.removeChild(strip.firstChild);
    var tr = trialInfo(state, now);
    var box = el('div', 'trial-strip');
    box.appendChild(icon('i-shield', 'ic-sm'));
    var txt;
    if (state.license && state.license.ok) txt = t('license_active', { plan: 'CarePill Plus' });
    else if (tr.active) txt = t('trial_left', { n: tr.daysLeft });
    else txt = t('trial_over');
    box.appendChild(el('span', 'grow', txt));
    strip.appendChild(box);

    /* guardians */
    var ul = $('guardianList');
    while (ul.firstChild) ul.removeChild(ul.firstChild);
    if (!(state.guardians || []).length) {
      var li = el('li', 'card empty');
      li.appendChild(el('b', null, t('guardians')));
      li.appendChild(el('span', null, t('guardian_sub')));
      ul.appendChild(li);
    }
    state.guardians.forEach(function (g) {
      var card = el('li', 'contact-card');
      var av = el('span', 'avatar', (g.name || '?').slice(0, 1));
      card.appendChild(av);
      var mid = el('div', 'grow');
      mid.appendChild(el('div', 'n', (g.name || t('guardians')) + (g.rel ? ' · ' + g.rel : '')));
      mid.appendChild(el('div', 's muted small', [g.email, g.phone].filter(Boolean).join(' · ')));
      card.appendChild(mid);
      var del = el('button', 'icon-btn');
      del.type = 'button';
      del.setAttribute('aria-label', t('delete'));
      del.appendChild(icon('i-trash'));
      del.addEventListener('click', function () {
        state.guardians = state.guardians.filter(function (x) { return x.id !== g.id; });
        saveState(); renderGuard(); renderHome();
      });
      card.appendChild(del);
      ul.appendChild(card);
    });

    /* settings */
    $('tgTts').setAttribute('aria-checked', state.settings.tts ? 'true' : 'false');
    $('tgPush').setAttribute('aria-checked', state.settings.push ? 'true' : 'false');
    $('alertDelay').value = String(state.settings.alertDelayMin || 60);
    $('webhook').value = state.settings.webhook || '';
    var lic = state.license;
    if (lic && lic.ok) $('licenseState').textContent = t('license_active', { plan: 'CarePill Plus' });
    else if (lic && lic.source === 'gumroad' && lic.revokedAt) $('licenseState').textContent = t('license_revoked');
    else $('licenseState').textContent = t('license_none');
    $('btnLang2').textContent = lang === 'ko' ? '한국어' : 'English';
    $('btnTextSize').textContent = state.settings.bigText ? 'A' : 'A+';
    var k = loadKey();
    $('apiProvider').value = k ? k.provider : 'gemini';
    $('apiModel').value = k ? k.model : '';
    $('apiKey').value = '';
    $('apiKey').setAttribute('placeholder', k ? '•••••••• (저장됨)' : '••••••••');
    applyI18nToSelects();
  }

  function applyI18nToSelects() {
    var sel = $('alertDelay');
    if (!sel) return;
    var opts = [
      [30, lang === 'ko' ? '30분 지나면' : 'After 30 minutes'],
      [60, lang === 'ko' ? '1시간 지나면' : 'After 1 hour'],
      [120, lang === 'ko' ? '2시간 지나면' : 'After 2 hours'],
      [240, lang === 'ko' ? '4시간 지나면' : 'After 4 hours']
    ];
    while (sel.firstChild) sel.removeChild(sel.firstChild);
    opts.forEach(function (o) {
      var op = el('option', null, o[1]);
      op.value = String(o[0]);
      sel.appendChild(op);
    });
    sel.value = String(state.settings.alertDelayMin || 60);
  }

  /* ================= SOS ================= */
  function renderSos() {
    var fam = $('sosFamily');
    while (fam.firstChild) fam.removeChild(fam.firstChild);
    (state.guardians || []).forEach(function (g) {
      if (!g.phone) return;
      var a = el('a', 'sos-btn');
      a.href = 'tel:' + String(g.phone).replace(/[^0-9+]/g, '');
      a.appendChild(icon('i-phone', 'ic-sm'));
      a.appendChild(el('span', null, g.name || g.rel || '가족'));
      fam.appendChild(a);
    });
    var pt = $('sosPatient');
    while (pt.firstChild) pt.removeChild(pt.firstChild);
    var blood = state.emergency.blood || '';
    var disease = state.emergency.disease || '';
    if (!blood && !disease) {
      pt.appendChild(el('li', null, t('sos_unknown')));
    } else {
      if (blood) pt.appendChild(el('li', null, t('blood_type') + ': ' + blood));
      if (disease) pt.appendChild(el('li', null, disease));
    }
    var mel = $('sosMeds');
    while (mel.firstChild) mel.removeChild(mel.firstChild);
    if (!(state.meds || []).length) {
      mel.appendChild(el('li', null, t('sos_no_med')));
    } else {
      state.meds.forEach(function (m) {
        mel.appendChild(el('li', null, m.name + ' — ' + t('times_unit', { n: m.timesPerDay }) + ' · ' + t('timing_' + (m.timing || 'any'))));
      });
    }
  }

  function openSos() {
    renderSos();
    $('sosScreen').hidden = false;
    document.body.classList.add('modal-open');
    if (state.settings.tts) speak(lang === 'ko' ? '응급 상황입니다. 119에 전화하세요.' : 'Emergency. Call 1 1 9.');
  }
  function closeSos() {
    $('sosScreen').hidden = true;
    document.body.classList.remove('modal-open');
    stopSiren();
  }

  function startSiren() {
    stopSiren();
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      sirenCtx = new AC();
      var osc = sirenCtx.createOscillator();
      var gain = sirenCtx.createGain();
      osc.type = 'sawtooth';
      gain.gain.value = 0.16;
      osc.connect(gain);
      gain.connect(sirenCtx.destination);
      var hi = 880, lo = 620, up = true;
      osc.frequency.value = hi;
      osc.start();
      sirenTimer = window.setInterval(function () {
        if (!sirenCtx) return;
        osc.frequency.setValueAtTime(up ? lo : hi, sirenCtx.currentTime);
        up = !up;
      }, 520);
      sirenCtx._osc = osc;
      return true;
    } catch (e) { return false; }
  }
  function stopSiren() {
    if (sirenTimer) { window.clearInterval(sirenTimer); sirenTimer = null; }
    if (sirenCtx) {
      try { if (sirenCtx._osc) sirenCtx._osc.stop(); sirenCtx.close(); } catch (e) { /* noop */ }
      sirenCtx = null;
    }
    var b = $('btnSiren');
    if (b) { b.setAttribute('aria-pressed', 'false'); b.lastChild.textContent = t('siren_on'); }
  }

  /* ================= speech / notifications ================= */
  function speak(text) {
    try {
      if (!('speechSynthesis' in window) || !text) return;
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = lang === 'ko' ? 'ko-KR' : 'en-US';
      u.rate = 0.92;
      u.pitch = 1;
      var voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].lang && voices[i].lang.indexOf(lang === 'ko' ? 'ko' : 'en') === 0) { u.voice = voices[i]; break; }
      }
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) { /* 음성 미지원 기기 */ }
  }

  function notify(title, body) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return false;
      new Notification(title, { body: body, tag: 'carepill-dose', icon: 'icon-192.png' });
      return true;
    } catch (e) { return false; }
  }

  /* ================= guardian auto alert ================= */
  function maybeAlertGuardian(now) {
    var delay = Number(state.settings.alertDelayMin || 60);
    var list = overdueDoses(state, now, delay);
    if (!list.length) return;
    var dose = list[0];
    var stamp = state.ownerAlerts[dose.key];
    var reMin = Number(state.settings.realertMin || 10);
    if (stamp && (now.getTime() - Number(stamp)) < reMin * 60000) return;
    if (!state.guardians.length) return;
    var body = ownerMessage(state, dose, now);
    state.ownerAlerts[dose.key] = now.getTime();
    saveState();
    var hook = (state.settings.webhook || '').trim();
    if (isPremium(state, now)) {
      postWebhook(hook, dose, body);
    } else {
      /* 웹훅이 없으면 화면에서 보호자에게 보낼 수 있게 제안한다 */
      state.pendingOwnerAlert = { medId: dose.medId, slot: dose.slot, name: dose.name, ts: now.getTime() };
      saveState();
      renderOwnerAlert();
    }
  }

  function postWebhook(url, dose, body) {
    var target = String(url || '').trim() || SERVER_URL;
    var guardian = state.guardians[0] || {};
    try {
      fetch(target, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          action: 'caregiver_alert',
          app: 'CarePill',
          type: 'missed_dose',
          to: guardian.email || '',
          subject: '[CarePill] ' + (lang === 'ko' ? '미복용 알림' : 'Missed dose alert') + ' — ' + (dose ? dose.name : ''),
          body: body,
          medicine: dose ? dose.name : '',
          scheduled: dose ? dose.date + ' ' + dose.time : '',
          at: new Date().toISOString()
        })
      }).catch(function () { /* 네트워크 없음 */ });
    } catch (e) { /* fetch 미지원 */ }
  }

  /* 국내 파일럿 신청: 서버에 접수 → 접수 안내 메일 → 입금 확인 후 코드 자동 발급.
     응답을 받아 사용자에게 정확히 알려 주는 것이 목적이라 cors fetch 를 먼저 쓰고,
     응답을 읽을 수 없으면 no-cors 로 보내고 접수 요청을 보냈다고만 알린다. */
  function sendPilotRequest(payload) {
    var body = JSON.stringify(payload);
    return fetch(SERVER_URL, {
      method: 'POST',
      mode: 'cors',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: body
    }).then(function (r) { return r.json(); }).catch(function () {
      return fetch(SERVER_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: body
      }).then(function () { return { ok: true, soft: true }; });
    });
  }

  /* 보호자에게 보낼 문자·메일 주소 만들기 (순수 함수) */
  function buildContactUri(kind, g, subject, body) {
    var guard = g || {};
    if (kind === 'sms') {
      return 'sms:' + String(guard.phone || '').replace(/[^0-9+]/g, '') + '?body=' + encodeURIComponent(body || '');
    }
    return 'mailto:' + encodeURIComponent(guard.email || '')
      + '?subject=' + encodeURIComponent(subject || '')
      + '&body=' + encodeURIComponent(body || '');
  }

  function openGuardianHelp(dose) {
    var g = state.guardians[0] || {};
    state.pendingOwnerAlert = null;
    saveState();
    renderOwnerAlert();
    var body = ownerMessage(state, dose || overdueDoses(state, new Date(), 0)[0], new Date());
    $('btnMailGuardian').onclick = function () {
      window.location.href = buildContactUri('mail', g, '[CarePill] ' + (lang === 'ko' ? '미복용 알림' : 'Missed dose alert'), body);
    };
    $('btnSmsGuardian').onclick = function () {
      window.location.href = buildContactUri('sms', g, '', body);
    };
    openModal('modalGuardianHelp');
  }

  /* ================= tick ================= */
  var lastTickMinute = -1;
  function tick() {
    var now = new Date();
    var m = now.getHours() * 60 + now.getMinutes();
    if (m === lastTickMinute) return;
    lastTickMinute = m;
    if (!state) return;
    var today = todayKey(now);
    /* 한 번에 하나만 알린다 — 앱을 늦게 열어도 알림이 쏟아지지 않도록 */
    var due = null;
    var list = dosesForDate(state, today);
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      var at = atTime(today, d.time).getTime();
      if (isTaken(state, today, d.key)) continue;
      if (now.getTime() < at) continue;
      if (now.getTime() > at + 60 * 60000) continue;      /* 1시간 넘은 약은 목록에서만 표시 */
      var last = state.lastAlert[d.key] || 0;
      if (now.getTime() - last < Number(state.settings.realertMin || 10) * 60000) continue;
      due = d;
      break;
    }
    if (due) {
      state.lastAlert[due.key] = now.getTime();
      if (currentView === 'home') renderHome();
      var msg = (lang === 'ko' ? '약 드실 시간이에요: ' : 'Time for your medicine: ') + due.name;
      if (state.settings.push) notify('CarePill', msg);
      if (state.settings.tts && !snoozedUntil) speak(msg);
      toast(msg, 'ok');
    }
    maybeAlertGuardian(now);
    saveState();
  }

  /* ================= OCR ================= */
  function fileToDataURL(file, maxSide) {
    return new Promise(function (resolve, reject) {
      try {
        var reader = new FileReader();
        reader.onload = function () {
          var img = new Image();
          img.onload = function () {
            try {
              var w = img.width, h = img.height;
              var scale = Math.min(1, (maxSide || 1024) / Math.max(w, h));
              var cw = Math.round(w * scale), chh = Math.round(h * scale);
              var cv = document.createElement('canvas');
              cv.width = cw; cv.height = chh;
              var ctx = cv.getContext('2d');
              ctx.drawImage(img, 0, 0, cw, chh);
              resolve(cv.toDataURL('image/jpeg', 0.82));
            } catch (e) { reject(e); }
          };
          img.onerror = function () { reject(new Error('IMAGE')); };
          img.src = String(reader.result);
        };
        reader.onerror = function () { reject(new Error('READ')); };
        reader.readAsDataURL(file);
      } catch (e) { reject(e); }
    });
  }

  function visionPrompt() {
    return 'This is a photo of a Korean pharmacy pill bag (약봉지) or prescription label. '
      + 'Read the medicine information and answer ONLY with compact JSON, no markdown:\n'
      + '{"drugs":[{"name":"medicine name exactly as printed","timesPerDay":1-4,"timing":"before|after|any|bed","days":number,"dosePerTime":number}]}\n'
      + 'Rules: timesPerDay from 1일 N회 / 하루 N번; timing: 식전=before, 식후=after, 취침 전=bed; '
      + 'days from N일분 / N일; dosePerTime from 1회 N정. If a field is unclear use null. '
      + 'Do not invent medicines. If nothing is readable return {"drugs":[]}.';
  }

  function extractJson(text) {
    var s = String(text || '');
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
  }

  function ocrWithGemini(key, model, dataUrl) {
    var m = model || 'gemini-2.5-flash';
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent?key=' + encodeURIComponent(key);
    var payload = {
      contents: [{
        parts: [
          { text: visionPrompt() },
          { inline_data: { mime_type: 'image/jpeg', data: String(dataUrl).split(',')[1] } }
        ]
      }],
      generationConfig: { temperature: 0, maxOutputTokens: 512 }
    };
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        var parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
        var txt = parts.map(function (p) { return p.text || ''; }).join('\n');
        return txt;
      });
  }

  function ocrWithGroq(key, model, dataUrl) {
    var m = model || 'meta-llama/llama-4-scout-17b-16e-instruct';
    var payload = {
      model: m,
      temperature: 0,
      max_tokens: 512,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: visionPrompt() },
          { type: 'image_url', image_url: { url: dataUrl } }
        ]
      }]
    };
    return fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    });
  }

  function runOcr(dataUrl) {
    var k = loadKey();
    if (!k) {
      $('ocrStatus').textContent = t('ocr_need_key');
      fillDraftFromText(SAMPLE_LABEL);
      toast(t('ocr_sample'), 'warn');
      return;
    }
    $('ocrStatus').textContent = t('ocr_reading');
    var call = k.provider === 'groq' ? ocrWithGroq(k.key, k.model, dataUrl) : ocrWithGemini(k.key, k.model, dataUrl);
    call.then(function (text) {
      var json = extractJson(text);
      var drugs = [];
      if (json && Array.isArray(json.drugs)) {
        json.drugs.forEach(function (d) {
          if (!d || !d.name) return;
          drugs.push({
            name: String(d.name).slice(0, 60),
            timesPerDay: clamp(Number(d.timesPerDay) || 0, 0, 4) || 3,
            timing: ['before', 'after', 'any', 'bed'].indexOf(d.timing) >= 0 ? d.timing : 'after',
            days: clamp(Number(d.days) || 0, 0, 365) || 7,
            dosePerTime: clamp(Number(d.dosePerTime) || 1, 1, 6)
          });
        });
      }
      if (!drugs.length) { $('ocrStatus').textContent = t('parse_none'); return; }
      $('ocrStatus').textContent = t('parse_ok', { n: drugs.length });
      draftDrugs = drugs;
      renderDraft();
      showAddStep(2);
    }).catch(function (err) {
      $('ocrStatus').textContent = t('ocr_error');
      toast(t('ocr_error') + ' (' + (err && err.message ? err.message : 'error') + ')', 'err');
    });
  }

  function fillDraftFromText(text) {
    var parsed = parsePrescription(text);
    if (!parsed.ok) { toast(t('parse_none'), 'warn'); return; }
    draftDrugs = parsed.drugs.map(function (d) {
      return {
        name: d.name,
        timesPerDay: d.timesPerDay || 3,
        timing: d.timing || 'after',
        days: d.days || 7,
        dosePerTime: d.dosePerTime || 1
      };
    });
    renderDraft();
    showAddStep(2);
    toast(t('parse_ok', { n: draftDrugs.length }), 'ok');
  }

  function renderDraft() {
    var host = $('drugForm');
    while (host.firstChild) host.removeChild(host.firstChild);
    draftDrugs.forEach(function (d, idx) {
      host.appendChild(drugRow(d, idx));
    });
    var sum = $('parseSummary');
    sum.hidden = false;
    sum.textContent = t('parse_ok', { n: draftDrugs.length });
  }

  function drugRow(d, idx) {
    var card = el('div', 'card');
    card.appendChild(el('div', 'label', t('add_row', { n: idx + 1 })));
    var nameWrap = el('div', 'field');
    var lab = el('label', null, t('med_name'));
    var inp = el('input', 'input');
    inp.type = 'text';
    inp.maxLength = 60;
    inp.value = d.name || '';
    inp.setAttribute('placeholder', t('drug_placeholder'));
    lab.setAttribute('for', 'dn' + idx);
    inp.id = 'dn' + idx;
    inp.addEventListener('input', function () { d.name = inp.value; });
    nameWrap.appendChild(lab);
    nameWrap.appendChild(inp);
    card.appendChild(nameWrap);

    card.appendChild(segField(t('med_times'), [1, 2, 3, 4], d.timesPerDay || 3, function (v) { d.timesPerDay = v; }, function (v) { return t('times_unit', { n: v }); }));
    card.appendChild(segField(t('med_timing'), ['before', 'after', 'any'], d.timing || 'after', function (v) { d.timing = v; }, function (v) { return t('timing_' + v); }));
    card.appendChild(segField(t('med_days'), [3, 7, 14, 30], d.days || 7, function (v) { d.days = v; }, function (v) { return t('days_unit', { n: v }); }));
    card.appendChild(segField(t('med_dose'), [1, 2], d.dosePerTime || 1, function (v) { d.dosePerTime = v; }, function (v) { return t('dose_unit', { n: v }); }));

    if (draftDrugs.length > 1) {
      var rm = el('button', 'link-btn', t('remove_row'));
      rm.type = 'button';
      rm.addEventListener('click', function () {
        draftDrugs.splice(idx, 1);
        renderDraft();
      });
      card.appendChild(rm);
    }
    return card;
  }

  function segField(label, values, current, onPick, fmt) {
    var box = el('div', 'field');
    box.appendChild(el('span', 'label', label));
    var seg = el('div', 'seg');
    values.forEach(function (v) {
      var b = el('button', null, fmt(v));
      b.type = 'button';
      b.setAttribute('aria-pressed', v === current ? 'true' : 'false');
      b.addEventListener('click', function () {
        onPick(v);
        var sibs = seg.querySelectorAll('button');
        for (var i = 0; i < sibs.length; i++) sibs[i].setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-pressed', 'true');
      });
      seg.appendChild(b);
    });
    box.appendChild(seg);
    return box;
  }

  function showAddStep(n) {
    $('addStep1').hidden = n !== 1;
    $('addStep2').hidden = n !== 2;
  }

  function openAdd(mode) {
    draftDrugs = [];
    while ($('drugForm').firstChild) $('drugForm').removeChild($('drugForm').firstChild);
    $('parseSummary').hidden = true;
    $('ocrStatus').textContent = '';
    $('ocrPreview').hidden = true;
    $('ocrPreview').removeAttribute('src');
    $('ocrText').value = '';
    showAddStep(1);
    openModal('modalAdd');
    if (mode === 'manual') {
      draftDrugs = [{ name: '', timesPerDay: 3, timing: 'after', days: 7, dosePerTime: 1 }];
      renderDraft();
      showAddStep(2);
    }
  }

  function saveDraft() {
    var valid = draftDrugs.filter(function (d) { return String(d.name || '').trim().length > 0; });
    if (!valid.length) { toast(t('add_fail'), 'err'); return; }
    var today = todayKey();
    valid.forEach(function (d) {
      state.meds.push({
        id: uid('m'),
        name: String(d.name).trim().slice(0, 60),
        timesPerDay: clamp(Number(d.timesPerDay) || 1, 1, 4),
        timing: ['before', 'after', 'any', 'bed'].indexOf(d.timing) >= 0 ? d.timing : 'after',
        days: clamp(Number(d.days) || 7, 1, 365),
        dosePerTime: clamp(Number(d.dosePerTime) || 1, 1, 6),
        startDate: today,
        createdAt: new Date().toISOString(),
        source: 'ocr'
      });
    });
    saveState();
    closeModal('modalAdd');
    toast(t('add_ok', { n: valid.length }), 'ok');
    showView('home');
    if (state.settings.tts) speak(lang === 'ko' ? '약을 등록했어요' : 'Medicine added');
  }

  function confirmAsk(msg, fn) {
    $('cfBody').textContent = msg;
    $('cfTitle').textContent = t('confirm');
    $('cfOk').textContent = t('ok');
    confirmAction = fn;
    openModal('modalConfirm');
  }

  /* ================= export ================= */
  function download(filename, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
        if (a.parentNode) a.parentNode.removeChild(a);
      }, 1200);
      return true;
    } catch (e) { return false; }
  }

  /* ================= install ================= */
  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) { /* noop */ }
    return window.navigator.standalone === true;
  }
  function isIOS() {
    var ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  }
  function showInstallButtons(on) {
    var a = $('btnInstall');
    if (a) a.hidden = !on;
    var b = $('btnInstall2');
    if (b) {
      b.disabled = !on && !deferredPrompt;
      b.classList.toggle('is-dim', !(on || deferredPrompt));
    }
  }
  function installFlow() {
    if (isStandalone()) { toast(t('installed')); return; }
    if (deferredPrompt) {
      deferredPrompt.prompt();
      var p = deferredPrompt.userChoice;
      if (p && p.then) {
        p.then(function (res) {
          if (res && res.outcome === 'accepted') {
            toast(t('install_now') + ' ✓', 'ok');
            showInstallButtons(false);
          }
          deferredPrompt = null;
        }).catch(function () { /* noop */ });
      }
      return;
    }
    openInstallHelp();
  }
  function openInstallHelp() {
    var steps = $('installSteps');
    while (steps.firstChild) steps.removeChild(steps.firstChild);
    var ua = navigator.userAgent || '';
    var list;
    if (isIOS()) list = [t('install_steps_ios')];
    else if (/Android|Chrome|Edg|SamsungBrowser/.test(ua)) list = [t('install_steps_android')];
    else list = [t('install_steps_other')];
    list.forEach(function (s) { steps.appendChild(el('li', null, s)); });
    $('installLead').textContent = deferredPrompt ? t('install_ready') : t('install_lead');
    $('btnInstallNative').hidden = !deferredPrompt;
    openModal('modalInstall');
  }

  /* ================= language ================= */
  function applyI18n() {
    document.documentElement.lang = lang;
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (!key) continue;
      nodes[i].textContent = t(key);
    }
    var ph = document.querySelectorAll('[data-i18n-ph]');
    for (var j = 0; j < ph.length; j++) {
      var k2 = ph[j].getAttribute('data-i18n-ph');
      if (k2) ph[j].setAttribute('placeholder', t(k2));
    }
    $('btnLang').textContent = lang === 'ko' ? 'EN' : '한';
    $('btnLang').setAttribute('aria-label', lang === 'ko' ? 'Switch to English' : '한국어로 바꾸기');
    document.title = lang === 'ko' ? 'CarePill — 어르신 약·건강 도우미' : 'CarePill — Medicine & health companion';
    applyI18nToSelects();
    renderHome();
    if (currentView === 'meds') renderMeds();
    if (currentView === 'health') renderHealth();
    if (currentView === 'guard') renderGuard();
  }
  function setLang(l) {
    lang = l === 'en' ? 'en' : 'ko';
    Core.setLang(lang);
    state.lang = lang;
    saveState();
    applyI18n();
  }

  /* ================= events ================= */
  function bind() {
    var tabs = document.querySelectorAll('.tabbar button');
    for (var i = 0; i < tabs.length; i++) {
      (function (b) {
        b.addEventListener('click', function () { showView(b.getAttribute('data-view')); });
      })(tabs[i]);
    }

    var closers = document.querySelectorAll('[data-close]');
    for (var c = 0; c < closers.length; c++) {
      (function (b) {
        b.addEventListener('click', function () {
          if (b.getAttribute('data-close') === 'modalConfirm') confirmAction = null;
          closeModal(b.getAttribute('data-close'));
        });
      })(closers[c]);
    }

    $('btnLang').addEventListener('click', function () { setLang(lang === 'ko' ? 'en' : 'ko'); });
    $('btnLang2').addEventListener('click', function () { setLang(lang === 'ko' ? 'en' : 'ko'); });

    $('btnAddPhoto').addEventListener('click', function () { openAdd('photo'); });
    $('btnAddManual').addEventListener('click', function () { openAdd('manual'); });
    $('btnMedsAddPhoto').addEventListener('click', function () { openAdd('photo'); });
    $('btnMedsAddManual').addEventListener('click', function () { openAdd('manual'); });

    $('btnTake').addEventListener('click', function () {
      var med = $('btnTake').getAttribute('data-med');
      var slot = $('btnTake').getAttribute('data-slot');
      if (med === null || slot === null) return;
      takeNow(med, Number(slot));
    });
    $('btnSnooze').addEventListener('click', function () {
      snoozedUntil = Date.now() + 10 * 60000;
      state.settings.snoozeUntil = snoozedUntil;
      saveState();
      toast(lang === 'ko' ? '10분 뒤에 다시 알려 드릴게요.' : 'I will remind you again in 10 minutes.');
      speak(lang === 'ko' ? '10분 뒤에 다시 알려 드릴게요' : 'I will remind you again in ten minutes');
    });

    $('btnPickPhoto').addEventListener('click', function () { $('filePhoto').click(); });
    $('filePhoto').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var prev = $('ocrPreview');
      previewFile(f, prev);
      fileToDataURL(f, 1024).then(function (dataUrl) {
        runOcr(dataUrl);
      }).catch(function () {
        $('ocrStatus').textContent = t('ocr_error');
      });
    });
    $('btnDemo').addEventListener('click', function () {
      $('ocrText').value = SAMPLE_LABEL;
      fillDraftFromText(SAMPLE_LABEL);
      toast(t('ocr_sample'), 'warn');
    });
    $('btnParseText').addEventListener('click', function () {
      fillDraftFromText($('ocrText').value);
    });
    $('btnManualStart').addEventListener('click', function () {
      draftDrugs = [{ name: '', timesPerDay: 3, timing: 'after', days: 7, dosePerTime: 1 }];
      renderDraft();
      showAddStep(2);
    });
    $('btnAddRow').addEventListener('click', function () {
      draftDrugs.push({ name: '', timesPerDay: 3, timing: 'after', days: 7, dosePerTime: 1 });
      renderDraft();
    });
    $('btnSaveDrugs').addEventListener('click', saveDraft);

    $('btnSirenOpen').addEventListener('click', openSos);
    $('btnSosClose').addEventListener('click', closeSos);
    $('btnSiren').addEventListener('click', function () {
      var on = $('btnSiren').getAttribute('aria-pressed') === 'true';
      if (on) { stopSiren(); }
      else {
        var ok = startSiren();
        $('btnSiren').setAttribute('aria-pressed', ok ? 'true' : 'false');
        $('btnSiren').lastChild.textContent = ok ? (lang === 'ko' ? '사이렌 끄기' : 'Siren off') : t('siren_on');
        if (!ok) toast(lang === 'ko' ? '이 기기에서는 소리를 낼 수 없어요.' : 'This device cannot play the siren.', 'warn');
      }
    });
    $('btnSosSpeak').addEventListener('click', function () {
      speak(lang === 'ko'
        ? '도움이 필요합니다. 119에 전화해 주세요. 복용 중인 약은 응급 화면에 있습니다.'
        : 'I need help. Please call 1 1 9. My medicines are listed on this screen.');
    });

    $('btnCsv').addEventListener('click', function () {
      var csv = toCSV(state, new Date());
      if (!csv) { toast(t('export_none'), 'warn'); return; }
      download('carepill-medications-' + todayKey() + '.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
      toast(t('export_ready'), 'ok');
    });
    $('btnIcs').addEventListener('click', function () {
      var ics = toICS(state, new Date());
      if (!ics) { toast(t('export_none'), 'warn'); return; }
      download('carepill-alarms-' + todayKey() + '.ics', ics, 'text/calendar;charset=utf-8');
      toast(t('export_ready'), 'ok');
    });

    $('btnAddGuardian').addEventListener('click', function () {
      var f = $('guardianForm');
      f.hidden = !f.hidden;
      if (!f.hidden) { $('gName').focus(); }
    });
    $('btnSaveGuardian').addEventListener('click', function () {
      var name = $('gName').value.trim();
      var rel = $('gRel').value.trim();
      var email = $('gEmail').value.trim();
      var phone = $('gPhone').value.trim();
      if (!name && !email && !phone) { toast(t('guardian_need'), 'err'); return; }
      if (!isPremium(state, new Date()) && state.guardians.length >= 1) { toast(t('guardian_max'), 'warn'); return; }
      state.guardians.push({ id: uid('g'), name: name, rel: rel, email: email, phone: phone });
      saveState();
      $('gName').value = ''; $('gRel').value = ''; $('gEmail').value = ''; $('gPhone').value = '';
      $('guardianForm').hidden = true;
      renderGuard(); renderHome();
      toast(t('guardian_saved'), 'ok');
    });

    $('tgTts').addEventListener('click', function () {
      state.settings.tts = !state.settings.tts;
      $('tgTts').setAttribute('aria-checked', state.settings.tts ? 'true' : 'false');
      saveState();
      if (state.settings.tts) speak(lang === 'ko' ? '목소리 알림을 켰어요' : 'Voice reminders on');
    });
    $('tgPush').addEventListener('click', function () {
      if (!('Notification' in window)) {
        toast(lang === 'ko' ? '이 브라우저는 알림을 지원하지 않아요.' : 'This browser does not support notifications.', 'warn');
        return;
      }
      if (Notification.permission === 'granted') {
        state.settings.push = !state.settings.push;
        $('tgPush').setAttribute('aria-checked', state.settings.push ? 'true' : 'false');
        saveState();
        if (state.settings.push) toast(t('push_ok'), 'ok');
        return;
      }
      Notification.requestPermission().then(function (p) {
        state.settings.push = p === 'granted';
        $('tgPush').setAttribute('aria-checked', p === 'granted' ? 'true' : 'false');
        saveState();
        toast(p === 'granted' ? t('push_ok') : t('push_denied'), p === 'granted' ? 'ok' : 'warn');
      }).catch(function () { toast(t('push_denied'), 'warn'); });
    });
    $('alertDelay').addEventListener('change', function () {
      state.settings.alertDelayMin = Number($('alertDelay').value) || 60;
      saveState();
    });
    $('webhook').addEventListener('change', function () {
      var v = $('webhook').value.trim();
      state.settings.webhook = v.slice(0, 300);
      saveState();
    });
    $('btnTestAlert').addEventListener('click', function () {
      if (!state.guardians.length) { toast(t('guardian_test_none'), 'warn'); return; }
      var dose = (nextDose(state, new Date())) || null;
      var body = ownerMessage(state, dose, new Date());
      var hook = (state.settings.webhook || '').trim();
      postWebhook(hook, dose, body);
      toast(t('guardian_test'), 'ok');
    });

    $('btnPilotSubmit').addEventListener('click', function () {
      var name = ($('pilotName').value || '').trim();
      var email = ($('pilotEmail').value || '').trim();
      var planSel = $('pilotPlan');
      var plan = planSel ? planSel.value : 'monthly';
      var amount = 0;
      for (var i = 0; i < PILOT_PLANS.length; i++) if (PILOT_PLANS[i].plan === plan) amount = PILOT_PLANS[i].amountKrw;
      var msgBox = $('pilotState');
      function say(text, cls) { msgBox.textContent = text; msgBox.className = 'hint ' + (cls || ''); }
      if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { say(t('pilot_need'), 'err'); return; }
      var btn = $('btnPilotSubmit');
      if (btn.disabled) return;
      btn.disabled = true;
      say(t('pilot_sending'));
      sendPilotRequest({
        action: 'pilot_request', app: 'CarePill', plan: plan, amountKrw: amount,
        depositorName: name, email: email
      }).then(function (res) {
        btn.disabled = false;
        if (res && (res.ok || res.soft)) {
          say(t('pilot_ok', { email: email }), 'ok');
          $('pilotName').value = '';
        } else if (res && res.error === 'AMOUNT_MISMATCH') {
          say(t('pilot_err'), 'err');
        } else {
          say(t('pilot_err'), 'err');
        }
      }).catch(function () {
        btn.disabled = false;
        say(t('pilot_err'), 'err');
      });
    });

    $('btnActivate').addEventListener('click', function () {
      var res = validateLicense($('license').value);
      if (!res.ok) { toast(t('license_bad'), 'err'); return; }
      if (res.kind === 'gumroad') {
        var btn = $('btnActivate');
        if (btn.disabled) return;
        btn.disabled = true;
        toast(t('license_checking'));
        verifyGumroadLicense(res.normalized).then(function (v) {
          btn.disabled = false;
          if (!v.ok) {
            if (v.reason === 'network' || v.reason === 'config') toast(t('license_net'), 'warn');
            else if (v.reason === 'revoked' || v.reason === 'ended') toast(t('license_revoked'), 'warn');
            else toast(t('license_bad'), 'err');
            return;
          }
          var nowIso = new Date().toISOString();
          state.license = { key: res.normalized, ok: true, source: 'gumroad', verifiedAt: nowIso, activatedAt: nowIso };
          saveState(); renderGuard();
          toast(t('license_ok'), 'ok');
        });
        return;
      }
      state.license = { key: res.normalized, ok: true, source: 'pilot', activatedAt: new Date().toISOString() };
      saveState(); renderGuard();
      toast(t('license_ok'), 'ok');
    });
    $('btnApiKey').addEventListener('click', function () {
      var f = $('apiKeyForm');
      f.hidden = !f.hidden;
    });
    $('apiProvider').addEventListener('change', function () {
      $('apiModel').placeholder = $('apiProvider').value === 'groq'
        ? 'meta-llama/llama-4-scout-17b-16e-instruct' : 'gemini-2.5-flash';
    });
    $('btnSaveKey').addEventListener('click', function () {
      var k = $('apiKey').value.trim();
      var provider = $('apiProvider').value;
      var model = $('apiModel').value.trim();
      var cur = loadKey();
      if (!k && cur) { toast(t('saved_key')); return; }
      if (!k) { toast(t('api_key_hint'), 'warn'); return; }
      try {
        window.localStorage.setItem(LS_KEY, JSON.stringify({ provider: provider, model: model, key: k }));
        $('apiKey').value = '';
        toast(t('saved_key'), 'ok');
      } catch (e) { toast(t('ocr_error'), 'err'); }
    });
    $('btnClearKey').addEventListener('click', function () {
      try { window.localStorage.removeItem(LS_KEY); } catch (e) { /* noop */ }
      $('apiKey').value = '';
      toast(t('cleared_key'), 'ok');
    });
    $('btnTextSize').addEventListener('click', function () {
      state.settings.bigText = !state.settings.bigText;
      document.documentElement.classList.toggle('big-text', !!state.settings.bigText);
      $('btnTextSize').textContent = state.settings.bigText ? 'A' : 'A+';
      saveState();
    });
    $('btnReset').addEventListener('click', function () {
      confirmAsk(t('reset_ask'), function () {
        try { window.localStorage.removeItem(LS_STATE); } catch (e) { /* noop */ }
        state = blankState();
        saveState();
        applyI18n(); renderGuard(); renderHome();
        toast(t('reset_done'));
      });
    });
    $('btnSaveMedical').addEventListener('click', function () {
      state.emergency.blood = $('emBlood').value.trim().slice(0, 8);
      state.emergency.disease = $('emDisease').value.trim().slice(0, 300);
      saveState();
      toast(t('save') + ' ✓', 'ok');
    });

    $('cfOk').addEventListener('click', function () {
      var fn = confirmAction;
      confirmAction = null;
      closeModal('modalConfirm');
      if (typeof fn === 'function') fn();
    });

    $('btnInstall').addEventListener('click', installFlow);
    $('btnInstall2').addEventListener('click', installFlow);
    $('btnInstallNative').addEventListener('click', installFlow);

    window.addEventListener('beforeinstallprompt', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      deferredPrompt = e;
      installOffered = true;
      showInstallButtons(true);
    });
    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      showInstallButtons(false);
      toast(t('install_now') + ' ✓', 'ok');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('sosScreen').hidden) closeSos();
        else closeAllModals();
      }
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { lastTickMinute = -1; tick(); renderHome(); }
    });
  }

  function previewFile(file, img) {
    try {
      if (!/^image\//.test(file.type)) return;
      var url = URL.createObjectURL(file);
      img.onload = function () { URL.revokeObjectURL(url); };
      img.src = url;
      img.hidden = false;
    } catch (e) { /* 미리보기 실패 무시 */ }
  }

  /* Gumroad 키는 하루에 한 번 조용히 다시 확인한다(환불·종료된 구독이면 Plus를 끈다). */
  function recheckGumroadLicense() {
    var lic = state && state.license;
    if (!lic || !lic.ok || lic.source !== 'gumroad') return;
    var last = Date.parse(lic.verifiedAt || lic.activatedAt || '');
    if (!isNaN(last) && Date.now() - last < 86400000) return;
    verifyGumroadLicense(lic.key).then(function (v) {
      if (v.ok) { lic.verifiedAt = new Date().toISOString(); saveState(); return; }
      if (v.reason !== 'revoked' && v.reason !== 'ended') return;
      state.license = { key: lic.key, ok: false, source: 'gumroad', revokedAt: new Date().toISOString(), reason: v.reason };
      saveState(); renderGuard(); renderHome();
      toast(t('license_revoked'), 'warn');
    });
  }

  /* ================= boot ================= */
  function boot() {
    state = loadState();
    lang = state.lang === 'en' ? 'en' : 'ko';
    Core.setLang(lang);
    document.documentElement.classList.toggle('big-text', !!state.settings.bigText);
    bind();
    applyI18n();
    renderHome();
    renderMeds();
    renderHealth();
    renderGuard();
    $('appVer').textContent = 'v' + VERSION;
    recheckGumroadLicense();
    $('btnBuyUsd').addEventListener('click', function () { openModal('modalPay'); });
    $('btnPayToLicense').addEventListener('click', function () {
      closeModal('modalPay');
      var lic = $('license');
      if (lic) { lic.scrollIntoView({ block: 'center', behavior: 'smooth' }); lic.focus(); }
    });
    showInstallButtons(!isStandalone());
    if (isStandalone()) showInstallButtons(false);
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').catch(function () { /* 등록 실패 무시 */ });
      }
    } catch (e) { /* noop */ }
    window.setInterval(tick, 30000);
    tick();
    renderHome();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
