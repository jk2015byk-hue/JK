# CarouselStudio — 오리지널 카드뉴스·캐러셀 생성기

노트·대본·글머리표를 붙여넣으면 **5~10장짜리 오리지널 카드뉴스/캐러셀**을 만들고, 정확한 픽셀 해상도의
**PNG(ZIP)·PDF**로 내보내는 100% 브라우저 앱(PWA)입니다. 서버·로그인·API 키가 없고, 입력한 내용과
로고 이미지는 기기 밖으로 나가지 않습니다.

- 라이브: <https://jk2015byk-hue.github.io/JK/carousel-studio/>
- 설치: Android Chrome → 주소창 `⋮` → **앱 설치** / iPhone Safari → 공유 `□↑` → **홈 화면에 추가**
- 언어: 한국어 / English (상단 `한국어 | EN`)
- 만든 사람: JK (`@jkjung9`) · GitHub `@jk2015byk-hue` · repo `JK` / `gh-pages`

## 핵심 기능

| 구역 | 할 수 있는 일 |
| --- | --- |
| 노트 자동 분할 | 노트·대본·글머리표를 붙여넣고 **1클릭 → 5~10장**(표지 + 본문 + 인용 + 체크리스트 + 마무리). 첫 줄은 표지 제목, 따옴표 문장은 인용 슬라이드로 자동 인식. 되돌리기 지원 |
| 슬라이드 편집 | 유형(표지·본문·인용·체크리스트·마무리), 머리말 배지, 제목, 본문, 불릿, CTA 문구, 바닥 핸들, 페이지 번호 토글 · 추가/복제/위·아래 이동/삭제 |
| 비율 프리셋 | 인스타그램 4:5 **1080×1350**, 정사각형 1:1 **1080×1080**, 링크드인 캐러셀 **1080×1350**(PDF 문서 업로드용) |
| 테마 8종 | 클린 에디토리얼 · 웜 크림 · 미드나잇 프로 · 민트 프레시 · 볼드 컨트라스트 · 소프트 파스텔 + **Pro 미리보기 전용** 포레스트 저널 · 오션 블루. 모두 캔버스 벡터 도형·그라디언트로 직접 그림(저작권 이미지 0장) |
| 커스텀 색상 | 포인트·강조·배경색 선택. 배경이 어두워지면 글자색을 자동으로 밝게 보정 |
| 브랜드 키트 | 브랜드 이름, `@handle`, 로컬 로고 이미지(최대 256px로 축소해 이 브라우저에만 저장) |
| 표시 옵션 | 전체 페이지 번호, “Original Content” 배지, AI 활용 안내 문구 |
| 내보내기 | **전체 PNG(ZIP)**, 현재 슬라이드 PNG, **PDF**(LinkedIn 업로드용, 슬라이드당 1페이지 1080×1350 pt), 프로젝트 JSON 저장/불러오기 |
| 자동 저장 | `localStorage`에 초안 자동 저장 · 새로고침 후 복원. JSON으로 백업·이전 가능 |
| 샘플 3종 | 생활 금융·세금 꿀팁 / AI 실무 생산성 / 반려동물 건강 체크 (한·영 콘텐츠) |

## 렌더링·내보내기 방식

- **렌더링**: 단일 `<canvas>`(1080×1350 또는 1080×1080)에 2D API로 직접 그립니다. 글자는
  **Noto Sans KR 서브셋(woff2, 3굵기, KS X 1001 2,350자 + 라틴/기호, 합계 약 1.4MB)**을 앱에 번들해
  같은 출처에서 로드 → 오프라인에서도 한글이 선명하고 **canvas taint 없음**.
- **ZIP**: 외부 라이브러리 없이 자체 구현한 store 방식 ZIP(UTF-8 파일명, CRC32). 파일 `01-cover.png` … `NN-outro.png`.
- **PDF**: 자체 구현한 최소 PDF 생성기. 각 페이지에 슬라이드를 JPEG(품질 0.93)로 임베드(`DCTDecode`),
  MediaBox = 슬라이드 픽셀 크기(1080×1350 pt). 외부 라이브러리·CDN 없음.
- **자동 줄바꿈**: 한글·영문 모두 단어 단위로 줄바꿈하고, 한 단어가 줄보다 길 때만 글자 단위로 나눔.
  제목은 외톨이 글자(1~3자)가 남으면 크기를 5%씩 살짝 줄여 다시 배치합니다.
- **자동 맞춤**: 슬라이드 유형별 레이아웃이 이진 탐색으로 글자 크기를 맞춰(최대 → 42%) 넘침·겹침 없이 배치합니다.

## 수익화 준비 (결제는 아직 연결하지 않음 — 정직한 상태 표시)

- 무료로 모든 기능(로그인 벽 없음, ZIP·PDF 포함) 사용 가능.
- **Pro 미리보기 토글**(체험용, 실제 결제 없음): 워터마크(`CarouselStudio`) 제거 + Pro 테마 2종 잠금 해제.
- **Pro 안내 창**: 예정 기능·예정 가격($19–$29, 일회성, 국내는 크몽 별도 안내 예정)만 표시.
  가짜 체크아웃 URL은 코드에 없음. 판매 페이지 링크(Gumroad·크몽)를 설정하면 그때만
  “구매 페이지 열기” 버튼이 나타납니다(브랜드 탭 → 판매 페이지 링크, `https://` 주소만 허용).
- 향후 출시 메모:
  1. Gumroad 상품 생성(예: CarouselStudio Pro, $19–$29 일회성) 후 브랜드 탭에 링크 입력.
  2. 국내는 크몽 상품 등록 후 같은 칸에 링크 입력.
  3. 라이선스 검증을 붙일 경우: Gumroad `/v2/licenses/verify`를 **사용자가 입력한 키**에 대해서만 호출
     (현재 CSP `connect-src 'none'`이므로 그때 `connect-src https://api.gumroad.com`으로 열어야 함).
  현재 버전은 결제·라이선스 검증을 전혀 하지 않습니다.

## 보안·개인정보

- `Content-Security-Policy`: `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; manifest-src 'self'; worker-src 'self';
  base-uri 'none'; form-action 'none'` — **네트워크 요청 불가**, 외부 스크립트·이미지 0.
- 모든 사용자 입력은 `textContent`와 캔버스 `fillText`로만 그립니다(`innerHTML` 미사용).
- JSON 불러오기·로고는 화이트리스트 검증(문자열 길이 제한, `data:image/*;base64`, `https?://` URL만).
- API 키·계정·추적 코드 없음. 로고·내용은 `localStorage`에만 저장.

## 파일 구성

```
carousel-studio/
  index.html          화면 골격(정적 UI + i18n 키)
  styles.css          UI 스타일(데스크톱 2단 / 모바일 390px 대응)
  js/render.js        테마 8종·팔레트 보정·캔버스 레이아웃 5종·자동 줄바꿈/맞춤
  js/samples.js       샘플 템플릿 3종 (한·영)
  js/export.js        PNG/ZIP(자체)/PDF(자체) 생성
  js/app.js           상태·i18n·자동 분할·편집·저장·내보내기 UI
  fonts/              Noto Sans KR 서브셋 woff2 (Regular/Medium/Bold)
  icons/              PWA 아이콘 (192/512/maskable/apple-touch)
  manifest.json, sw.js  PWA 오프라인 셸
  README.md
```

## 테스트 (2026-12-24, Playwright + Chromium headless)

- 데스크톱 1280×800 / 모바일 390×844: 콘솔 오류 0, 페이지 오류 0, 가로 넘침 0
- 자동 분할(한·영), 샘플 3종 로드, 테마 전환·Pro 잠금/해제, 커스텀 색 대비 보정, 비율 4:5·1:1·LinkedIn
- 내보내기: 단일 PNG 1080×1350·1080×1080 / ZIP 8장 `testzip()==None` 전부 1080×1350 PNG / PDF 8페이지 1080×1350 pt
- JSON 저장→불러오기, 잘못된 JSON 거부, 자동 저장 새로고침 복원, 로고 업로드 후 PNG 내보내기 정상(taint 없음)
- XSS 문자열이 텍스트로만 표시됨, EN UI 전환 시 영문 샘플로 교체
- 테스트 스크립트·결과·스크린샷: 워크스페이스 `work/carousel-studio-tests/`, `work/carousel-studio-shots/`
