# CarePill — 어르신 약·건강 도우미

약봉지 사진 한 장으로 복약 알람을 만들고, 오늘의 약을 큰 버튼으로 확인하며, 보호자에게 알림이 가는
어르신용 설치형 웹앱(PWA)입니다. **어르신 화면은 무료·무광고**이고, 보호자 자동 알림과 무제한 약봉지
인식만 유료(CarePill Plus)입니다.

- 라이브: https://jk2015byk-hue.github.io/JK/care-pill/
- 설치: Android Chrome → 주소창 오른쪽 `⋮` → **앱 설치**(또는 상단 `📲 앱 설치` 버튼)
  / iPhone Safari → 공유 `□↑` → **홈 화면에 추가**
- 언어: 한국어 / English (상단 `EN` 버튼)

## 무엇을 하는 앱인가

| 화면 | 하는 일 |
| --- | --- |
| 오늘 | 다음 복약 카드, `먹었어요 ✓` 큰 버튼, 오늘 진행률(0~100%), 오늘의 복약 목록, 리필 D-day 경고, 응급 카드 |
| 내 약 | 등록한 약 목록·리필 남은 일수·삭제, 복약 달력 **CSV** 저장, 캘린더 알람 **.ics** 내보내기 |
| 건강 | 혈압·당뇨·관절·위장·고지혈증·골다공증별 **피할 음식 / 좋은 음식 / 안전한 운동**, 지병·혈액형 메모 |
| 보호자 | 보호자 이메일·전화 등록, 미복용 알림 기준(30분~4시간), 웹훅, 요금제·라이선스 코드, 언어·글씨 크기·TTS·AI 키 |

### 4대 기능

1. **약봉지 사진 → 자동 등록**: 사진을 찍으면 AI 비전이 약 이름·하루 횟수·식전/식후·투약일수를 읽어
   알람 시간표를 만듭니다. 확인 화면에서 큰 버튼으로 고칠 수 있습니다.
   - AI 키를 넣지 않았으면 **샘플 약봉지 3건**으로 시연하고, **직접 입력**으로도 등록할 수 있습니다.
   - 키는 **이 기기(localStorage)에만** 저장되고 코드·서버에는 없습니다.
   - 엔진: Google Gemini(권장, `gemini-2.5-flash`) 또는 Groq. 모델 이름은 설정에서 바꿀 수 있어
     모델이 교체돼도 앱이 멈추지 않습니다.
2. **복약 관리**: `먹었어요 ✓`, **당일 중복 복용 방지 잠금**(같은 약 90분 이내 재복용 차단, 같은 슬롯
   재기록 차단), **TTS 목소리 알림**(한/영) + 미체크 시 재알림, **리필 D-day**(처방 일수와 기록 중
   빠른 쪽), **CSV**(병원 제출용), **.ics**(화면이 꺼져 있어도 울리는 캘린더 알람), Web Notification.
3. **건강 정보**: 등록한 질환에 맞춘 음식(피할 음식 포함)·저강도 운동. 모든 화면에
   *일반 건강 참고용·의사/약사 지시 우선* 고지가 붙습니다.
4. **응급**: `119` 원터치 전화, 가족 원터치 전화, 화면 전체 **응급 사이렌**, 구급대원용
   **복용약·지병 요약 카드**.

### 보호자 알림

- 미복용이 기준 시간(기본 1시간)을 넘으면 보호자에게 알립니다.
- **자동 발송**은 Apps Script 같은 웹훅 URL을 연결했을 때 동작합니다(Plus).
- 웹훅이 없으면 **메일 앱 / 문자 앱으로 바로 보내기**(mailto·sms)로 대신합니다.
- 무료 웹앱은 백그라운드에서 문자·푸시를 스스로 보낼 수 없습니다. 이 한계는 앱 화면에도 적혀 있습니다.

## 요금제

| | 무료 | CarePill Plus |
| --- | --- | --- |
| 복약 알람·기록 | 무제한 | 무제한 |
| 보호자 | 1명 | 여러 명 |
| 보호자 자동 알림 | — | 이메일·문자 |
| 약봉지 인식 | 7일 체험 | 무제한 |
| 가격 | 0원 | **$4.99 / 월**, **$39.99 / 년** · 국내 파일럿 **9,900원 / 월**(계좌이체) |

- 해외 결제: Gumroad 상품 페이지 <https://jkstudio2026.gumroad.com/l/carepill-plus> 에서 카드·PayPal(USD)로 결제하면 Gumroad가 이메일로 라이선스 키(`XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX`)를 보냅니다. 앱의 `라이선스·활성화 코드` 칸에 넣으면 앱이 `https://api.gumroad.com/v2/licenses/verify`로 한 번 확인(`increment_uses_count=false`, 환불·해지·구독 종료 확인)한 뒤 켜지고, 하루에 한 번 조용히 다시 확인합니다. Gumroad 상품 ID `a2dgZMhqFpUOup0WhpIu-w==`.
- 국내 파일럿: 입금 후 활성화 코드 `CP-XXXX-XXXX`(마지막 글자는 앞 7글자의 체크섬) 오프라인 검증 — 종전과 동일하게 기기에서 바로 확인합니다.

```js
// 브라우저 콘솔 또는 Node
CarePillCore.makeLicense('PILOT')   // 예: CP-JJU6-JMMQ
CarePillCore.validateLicense('CP-JJU6-JMMQ')  // { ok: true, kind: 'pilot', normalized: 'CP-JJU6-JMMQ' }
CarePillCore.validateLicense('A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD')  // { ok: true, kind: 'gumroad', ... }
```

## 개인정보·보안

- 약·복약 기록·보호자 연락처는 **이 기기(localStorage)** 에만 저장됩니다. 서버로 보내지 않습니다.
- 보호자 알림을 켜면 **약 이름과 예정 시간만** 보호자에게 전달됩니다.
- AI 키는 기기 저장소의 `carepill.apikey.v1` 에만 두고, 코드·문서·메일에 남기지 않습니다.
- 모든 화면 출력은 `textContent`/DOM 생성으로만 그립니다(`innerHTML` 0건). 사용자가 넣은 약 이름이
  그대로 스크립트가 되지 않습니다.
- strict CSP: `default-src 'none'`, 인라인 `<script>`·`<style>`은 **SHA-256 해시로만** 허용,
  `connect-src`는 AI API·웹훅 호스트·Gumroad 라이선스 확인 API(`https://api.gumroad.com`)로만 제한,
  `base-uri`/`form-action`/`object-src` 차단.

## 검증

```bash
node tools/build.mjs            # src/ → index.html (CSP 해시 재계산)
node tests/logic.test.mjs       # A. OCR 파싱 · B. 복약/중복/리필 · C. 비상/보호자 · D. 정적 보안
python3 tests/browser_sim.py    # E. headless Chromium 390px/768px/iOS UA/오프라인 E2E
python3 tests/live_e2e.py       # L. 배포된 라이브 URL 실서버 E2E
node tests/report.mjs           # tests/RESULT.md 생성
```

- 최근 결과: **132건 / 132건 통과** (Node 82 + 로컬 브라우저 38 + 라이브 E2E 12). 상세는 `tests/RESULT.md`.
- 브라우저 검증은 콘솔 오류 0건, CSP 위반 0건, 390px 가로 스크롤 없음, 버튼 56px 이상,
  XSS 미실행, CSV/ICS 다운로드, 서비스워커 오프라인까지 포함합니다.

## 파일 구조

```
care-pill/
  index.html          배포본 (단일 HTML, 생성물 — 직접 고치지 말고 src/ 수정 후 build)
  manifest.json       PWA 매니페스트
  sw.js               서비스워커 (앱 셸 캐시)
  icon-192.png icon-512.png icon-512-maskable.png
  src/style.css src/body.html src/app.js   소스
  tools/build.mjs tools/make_icons.py      빌드·아이콘 생성
  tests/logic.test.mjs tests/browser_sim.py tests/live_e2e.py tests/report.mjs tests/RESULT.md
```

## 알려진 한계

- 무료 웹앱은 화면이 꺼진 상태에서 **백그라운드 문자·푸시 발송이 불가**합니다 → `.ics` 캘린더 알람과
  웹훅으로 보완.
- iOS는 웹 푸시 권한·설치 안내가 Safari 버전에 따라 다릅니다.
- AI 인식은 사진 품질에 따라 틀릴 수 있어 **확인 화면**을 반드시 거칩니다.
- 국내 파일럿 결제는 **입금 확인 → 활성화 코드 자동 발급**(Apps Script · PaymentPilot)으로 처리됩니다.
  앱 요금제 화면의 '국내 파일럿 신청'에서 입금자명·이메일을 보내면 접수 메일이 가고, 입금자명이 같으면
  5~10분 안에 코드가 자동 발송됩니다. 계좌 안내는 서버 속성(`BANK_GUIDE`)에서만 나옵니다.
- Gumroad 라이선스 키는 활성화할 때와 하루 한 번 Gumroad API로 확인합니다(오프라인일 때는 기존 활성 상태를 유지).

## 고지

이 앱은 일반 건강 참고용 정보를 제공하며 **진단·처방·치료를 하지 않습니다**. 복용 중인 약과 질환에
따라 지시가 다를 수 있으니 식사·운동·복약은 의사·약사·영양사의 지시를 우선하세요. 응급 상황에서는
앱보다 **119 신고가 먼저**입니다.
