# JK 님 웹 앱 모음 (VisitReport · 회화 코치)

아이폰 Safari에서 열고 **홈 화면에 추가**하면 앱처럼 전체화면으로 쓸 수 있는 단일 파일 웹 앱 모음입니다.
설치·로그인·서버 없이 동작하며, 입력한 내용은 모두 **사용 중인 브라우저(아이폰) 안에만** 저장됩니다.

| 앱 | 주소 | 설명 |
|---|---|---|
| **VisitReport** | `/` | 고객방문 보고서 다국어 작성기 (한국어·English·中文·日本語·Deutsch) |
| **BuyerBrief** | `/buyer-brief/` | 해외 바이어 메일·회의록 1분 정리기 |
| **ChemReg Radar** | `/chem-radar/` | 5개국 화학규제 + 정부 정책 발표 16건 레이더 (한/영 전환) |
| **ShortFlow** | `/shorts-flow/` | 유튜브 롱폼 → 다국어 쇼츠·더빙 자동화 |
| **KT 회화 코치** | `/english-coach/` | 코리아타임즈 Top 5 기사로 영어·중국어 회화 연습 + 문법·억양·발음 교정 |
| **DollarHub 24H** | `/dollar-hub/` | 글로벌 달러 수익 허브 — 방치형·설문·AI 작업·암호화폐 31개 플랫폼, 실시간 수익 모니터링, 지갑·계좌 정산함 |
| **JK 스마트 앱 허브** | `/launcher/` | 위 앱 11종을 한 화면에서 골라 여는 런처(PWA) — 검색·카테고리·즐겨찾기·최근 실행, 카드를 누르면 각 앱이 새 탭/새 창으로 열립니다 |
| **K200·KQ100 + 미국 100 퀀트 시그널** | `/stock-signal/` | 코스피200·코스닥100 51종목 국면전환 퀀트 시그널 + 미국 100대 기업 신호 + 전수 백테스트·분할매수 비교·모의매매·반짝임 알림 (PWA 설치 지원) |
| **Upbit Signal & Sim** | `/upbit-signal/` | 업비트 시세·시그널(RSI·EMA·볼린저·목표가 알림) + 3대 전략과 검증 최적 모델의 7일/30일 시뮬레이션 (수수료·슬리피지 반영) |
| **BizExpense Pro** | `/expense-receipt/` | 기업용 영수증·비용처리 정리 — 17개 항목(출장 6·접대 3·사내 2·차량 4·기타 2), 사용목적·참석자, KRW/USD/CNY/EUR/JPY 환산, 같은 날짜·시간대(±2시간)·목적 자동 통합 합산, 무료 AI(Gemini·Groq·OpenRouter) 선택형 영수증 자동 입력·자동 정리, 중복·한도·심야 점검, A4 비용처리 요약서 + 영수증 첨부(4개/페이지, 통합 3건+ 전용 페이지) PDF, CSV·HTML 메일 |
| **Flight Scanner** | `/flight-scanner/` | 항공권 실시간 최저가 스캔(Amadeus 내 키) + LCC 필터 + 글로벌 메타서치·항공사 직접/특가 + 목적지 교통·결제 + 숙소 + 최적 동선 일정표 |

## VisitReport 무료 AI 연동 (2026-12-03 추가)

- AI 설정 탭에서 제공자를 고릅니다: **Groq**(무료 추천 · 번역 + Whisper 전사) · **OpenRouter**(`:free` 모델) · **Google Gemini**(AI Studio 무료 티어) · OpenAI · Anthropic.
- 무료 키 발급: Groq https://console.groq.com / OpenRouter https://openrouter.ai / Gemini https://aistudio.google.com/apikey
- Gemini 무료 티어는 입력 내용이 Google 제품 개선에 활용될 수 있으므로 고객사 대외비·개인정보에는 쓰지 마세요. 녹음 전사(Whisper)는 OpenAI 또는 Groq 키가 필요합니다.
- 모델은 제공자별 추천 칩을 누르거나 직접 입력합니다. 제공자를 바꾸면 이전 회사의 키는 자동으로 지워집니다.

## 배포 (GitHub Pages)

- 운영 주소: https://jk2015byk-hue.github.io/JK/
- Pages는 **`gh-pages` 브랜치(/(root))** 에서 배포됩니다. `main`을 수정한 뒤에는 `git push origin main:gh-pages`로 두 브랜치를 함께 맞춰야 사이트에 반영됩니다.
- (Settings → Pages에서 Source를 `main / (root)`로 바꾸면 `main`만 푸시해도 됩니다.)

## KT 회화 코치 (2026-12-03 추가)

- 주소: https://jk2015byk-hue.github.io/JK/english-coach/
- 기사 5편(2026-12-03 스냅샷)으로 질문-답변 회화를 진행하고, 문법 · 억양/강세 · 발음 · 원어민 표현을 교정받습니다.
- 영어/중국어 모드를 상단에서 전환합니다. 대화·녹음은 사용자가 끝낼 때까지 제한 없이 이어집니다.
- API 키 없이도 로컬 코치로 동작하며, OpenAI 키를 넣으면 Whisper 받아쓰기 · GPT 정밀 교정 · 고품질 음성을 씁니다(키는 탭 메모리에만 보관, 선택 시 기기 저장).

## DollarHub 24H (2026-12-04 추가)

- 주소: https://jk2015byk-hue.github.io/JK/dollar-hub/
- 방치형 대역폭·GPU, 설문·유저테스트, AI 데이터 작업, 암호화폐 스테이킹까지 **31개 플랫폼**의 실제 최소 출금·수수료·지원 국가·한국 지원 여부를 2026년 12월 공식 페이지 기준으로 정리했습니다.
- 상단 **📊 대시보드**에서 오늘·이번 주·이번 달 수익, 플랫폼별 기여도, 출금 달성률, BTC/USDT/SOL 시세와 환율, 방치형 기기 실행 상태를 한 화면에서 봅니다.
- **💳 출금 수단**에 내 지갑 주소(BTC·USDT·USDC·DAI·PYUSD·FDUSD 전 네트워크)와 PayPal·Wise·국내 계좌를 저장해 두고, 각 플랫폼 카드에서 원클릭으로 복사합니다. 시드구문·개인키 형태 입력은 저장이 차단됩니다.
- 한국어/English 전환, 암호화폐 스캠 감별, 수익 시뮬레이터, CSV/JSON 내보내기, 전체 초기화를 지원합니다. 입력값은 브라우저에만 저장됩니다.

## JK 스마트 앱 허브 (런처 · 2026-12-04 추가)

- 주소: https://jk2015byk-hue.github.io/JK/launcher/
- 모든 웹앱 11종(투자·수익 3 / 여행·학습 2 / 업무·규제 5 / 콘텐츠 1)을 한 화면 타일로 모은 런처입니다. 검색, 카테고리 필터, 즐겨찾기(★ 고정), 최근 실행, 정렬(추천·최근·이름), 한/영 전환을 지원합니다.
- 카드를 누르면 런처를 덮어쓰지 않고 **각 앱이 새 탭(새 창)** 으로 열려, 여러 앱을 동시에 띄워 두고 오갈 수 있습니다.
- PWA: `manifest.json` + `sw.js`(오프라인 캐시). Android Chrome은 배너의 **📲 앱으로 설치하기** 한 번으로 설치되고, iPhone Safari는 공유 → 홈 화면에 추가 안내가 표시됩니다. 설치하면 전체화면 앱 모드로 실행됩니다.
- 배포 파일: `launcher/index.html`, `launcher/manifest.json`, `launcher/sw.js`, `launcher/icon-192.png`, `launcher/icon-512.png`, `launcher/icon.svg`, `launcher/icon-1024.png`

## BizExpense Pro (기업용 영수증·비용처리 · 2026-12-05 추가)

- 주소: https://jk2015byk-hue.github.io/JK/expense-receipt/
- 영수증을 **카메라 촬영 / 여러 장 업로드**하면 캔버스로 최대 1200px·JPEG 78%로 줄여 **IndexedDB**에 보관하고(수백 장도 용량 문제 없음) 일자별 타임라인으로 정리합니다.
- 항목은 **17종**: 출장(아침·점심·저녁·드링크·숙박·교통비), 엔터테인먼트(점심·저녁·Drink), 사내·업무(회사점심·BF), 차량(주유·대리운전·세차·주차), 별도·기타(Golf·기타항목).
- **점검**: 같은 날짜·금액·가맹점 중복 의심, 항목별 1건 한도, 접대비 참석자 필수, 심야·주말 결제 경고. 한도는 설정에서 수정합니다.
- **다중통화**: KRW·USD·CNY·EUR·JPY, 실시간 환율(open.er-api → Frankfurter 폴백) + 수동 입력. 부가세·공급가액 항목 없이 총 결제금액만 기록.
- **출력**: 1페이지 비용처리 요약서(작성자 Chongkook Jung / BYK Additives, 항목별 집계, 일자별 상세 #01…) + 영수증 사진과 `#01 · 일자 · 항목 · 가맹점 · 금액 · 사용목적` 라벨이 1:1인 A4 첨부 시트. `break-inside: avoid`로 페이지 잘림 방지.
- **내보내기**: 모바일 공유 시트(HTML 리포트 + CSV 첨부), mailto 본문, 엑셀용 CSV(UTF-8 BOM), 사진이 박힌 단독 HTML 리포트.
- **선택 AI 인식**: 설정에 Gemini·OpenAI·Groq 키를 넣으면 영수증 사진에서 날짜·가맹점·금액·통화를 자동 추출. 키가 없어도 수동 입력은 완전히 동작합니다.
- 벤치마킹: SAP Concur/Expensify(SmartScan·중복 감지·정책 경고), 비즈플레이(EDI 영수증 통합·감사보고서의 중복/심야/주말 사용), 스펜딧(카테고리 한도·시간·참석자 필수), 무료 AI(Gemini·Groq·OpenRouter) 영수증 자동 입력·목적 기반 자동 묶음(규칙 폴백).

## 아이폰 홈 화면에 추가

1. Safari에서 위 주소를 연다.
2. 하단(또는 상단) **공유** 버튼을 누른다.
3. **홈 화면에 추가** → **추가**를 누른다.

## 보안

- 각 앱은 자체 CSP(Content-Security-Policy)로 외부 스크립트·프레임·폼 전송을 차단합니다.
- 입력 데이터는 브라우저 `localStorage`에만 저장되고 서버로 전송되지 않습니다.
- AI 기능을 쓸 때만 사용자가 넣은 API 키로 해당 AI 제공자 서버에 직접 요청합니다(키는 기본적으로 창 메모리에만 보관).

## Upbit Signal & Sim (2026-12-04 추가)

- 주소: https://jk2015byk-hue.github.io/JK/upbit-signal/ · 로컬 파일: `downloads/upbit_signal_app.html`
- 업비트 공개 시세 API(브라우저 CORS 허용 확인)로 KRW 8개 마켓(BTC·ETH·XRP·SOL·DOGE·ADA·AVAX·SUI)의 실시간 시세와 RSI·볼린저·EMA 시그널을 보여줍니다. 5초마다 시세, 10분마다 1시간봉을 갱신합니다.
- 전략 3종(RSI+볼린저 평균회귀 / EMA 9·21 크로스+거래량 / 변동성 돌파 k=0.5)과 **검증 최적 모델**(과매도 반등 + ATR 2.2배 손절·+4% 익절·RSI55 청산·6시간 제한)을 7일·30일로 백테스트합니다. 수수료 편도 0.05% + 슬리피지 0.02% 반영.
- 2026-12-04 실측(최근 30일, 8마켓 평균): 초기 모델 -3.17% → 1차 수정 +1.32% → 최적 모델 **+2.76%**(승률 56.7%, MDD -10.2%, 74거래, 같은 기간 B&H -28.63%). 월 20% 목표에는 미달하며, 앱의 "검증 리포트" 탭에 수정 전/후 비교와 필요 레버리지(약 6.7배)를 함께 표시합니다.
- 알림은 앱이 열려 있는 동안만 동작합니다(브라우저 Notification + 화면 배너). 페이퍼 트레이딩 기록은 브라우저 localStorage에만 저장됩니다.

## Flight Scanner (2026-12-04 추가)

- 주소: https://jk2015byk-hue.github.io/JK/flight-scanner/ · 로컬 파일: `downloads/flight_scanner_app.html`
- **모드 A(내 Amadeus 무료 키)**: 설정에서 Client ID/Secret을 넣으면 Flight Offers Search로 실제 요금·항공사·경유·시각을 조회하고 1/3/5/10분 주기로 자동 갱신합니다. 테스트 환경은 `test.travel.api.amadeus.com`, 운영은 `api.amadeus.com` (브라우저 CORS 허용 확인).
- **모드 B(키 없음)**: 요금을 지어내지 않고 Google Flights·Skyscanner·네이버 항공권·카약·몬도·트립닷컴·키위·익스피디아·위고 9개 사이트에 조건 그대로 들어간 딥링크를 생성합니다. '샘플로 미리보기'는 거리 기반 가상 데이터이며 모든 행에 샘플 배지가 붙습니다.
- **항공사·특가 탭**: 노선 권역에 취항하는 FSC/LCC 공식 예매·이벤트 페이지(제주항공 찜특가, 진에어 진마켓, 트리니티 이벤트, 에어프레미아 이벤트 등), 목표가 워치리스트(목표가 이하 포착 시 알림·반짝임).
- **교통·결제 탭**: 30개 공항의 공항→시내 교통(시간·현지통화·원화 환산·추천 대상)과 국가별 결제수단·팁, Google 지도/Rome2Rio/네이버 지도 링크.
- **숙박 탭**: 도시별 숙소 유형 3~4종(지역·대표 숙소·추정 1박 요금대)과 체크인/체크아웃·인원이 들어간 Agoda·Booking.com·Trip.com 링크.
- **일정 탭**: 항공권 날짜·여행 스타일(관광/미식/휴양)로 권역 묶음 최적 동선 Day 1~N 시간대별 일정, 이동수단·소요시간·예상요금·지도 경로, 복사/저장.
- 안드로이드 Chrome 설치형 PWA: `manifest.json`(standalone) + `sw.js` 앱셸 캐시.
