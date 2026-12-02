# VisitReport — JK 님 업무용 웹 앱 4종

아이폰 Safari에서 열고 **홈 화면에 추가**하면 앱처럼 전체화면으로 쓸 수 있는 단일 파일 웹 앱 모음입니다.
설치·로그인·서버 없이 동작하며, 입력한 내용은 모두 **사용 중인 브라우저(아이폰) 안에만** 저장됩니다.

| 앱 | 주소 | 설명 |
|---|---|---|
| **VisitReport** | `/` | 고객방문 보고서 다국어 작성기 (한국어·English·中文·日本語·Deutsch) |
| **BuyerBrief** | `/buyer-brief/` | 해외 바이어 메일·회의록 1분 정리기 |
| **ChemReg Radar** | `/chem-radar/` | 화학·화장품 규제 변경 알림 비서 |
| **ShortFlow** | `/shorts-flow/` | 유튜브 롱폼 → 다국어 쇼츠·더빙 자동화 |

## 배포 (GitHub Pages)

- 운영 주소: https://jk2015byk-hue.github.io/JK/
- Pages는 **`gh-pages` 브랜치(/(root))** 에서 배포됩니다. `main`을 수정한 뒤에는 `git push origin main:gh-pages`로 두 브랜치를 함께 맞춰야 사이트에 반영됩니다.
- (Settings → Pages에서 Source를 `main / (root)`로 바꾸면 `main`만 푸시해도 됩니다.)

## 아이폰 홈 화면에 추가

1. Safari에서 위 주소를 연다.
2. 하단(또는 상단) **공유** 버튼을 누른다.
3. **홈 화면에 추가** → **추가**를 누른다.

## 보안

- 각 앱은 자체 CSP(Content-Security-Policy)로 외부 스크립트·프레임·폼 전송을 차단합니다.
- 입력 데이터는 브라우저 `localStorage`에만 저장되고 서버로 전송되지 않습니다.
- AI 기능을 쓸 때만 사용자가 넣은 API 키로 해당 AI 제공자 서버에 직접 요청합니다(키는 기본적으로 창 메모리에만 보관).
