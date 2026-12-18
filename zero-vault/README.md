# ZeroVault — 휴대폰·태블릿용 안전금고 PWA

- 라이브: https://jk2015byk-hue.github.io/JK/zero-vault/
- 배포 경로: `jk2015byk-hue/JK` 저장소 `zero-vault/` (gh-pages = 라이브, main = 소스)
- 형태: 단일 HTML PWA (`index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`)
- 언어: 한국어 / English (KO/EN 전환, 위험사항 포함 전 문구 번역)
- 화면: 모바일 390px · 태블릿 768px+ · 데스크톱 1024px+ 반응형

## 핵심 기능

| 구분 | 내용 |
|---|---|
| 마스터 비밀번호 | 영문 대문자 + 소문자 + 숫자 + 특수문자 4종 모두 + **12자 이상** (실시간 5개 조건 체크, 등록·잠금 해제 모두 적용) |
| 저장 | **Zero-Server** — 금고 데이터는 외부 전송 0 (CSP `connect-src`는 국내 파일럿 신청 Apps Script와 Gumroad 라이선스 확인 API `https://api.gumroad.com`만 허용), 기기 내부 `IndexedDB`만 사용 |
| 암호화 | `PBKDF2-HMAC-SHA256` 310,000회 + 16바이트 랜덤 솔트로 KEK 유도 → `AES-256-GCM`으로 랜덤 DEK(256bit) 래핑 → **파일 본문(바이너리)·파일명·MIME·크기·생성일 메타·폴더명 전체**를 DEK로 암호화. 레코드 id를 AAD로 바인딩해 다른 레코드로의 치환을 차단 |
| 자동 잠금 | 화면 이탈(`visibilitychange`) 시 즉시 키 참조 해제·복호화 캐시/Blob URL 폐기, 비활성 타이머 1/3/5분 |
| 비번 분실 | 복구·재설정 없음(Zero-Knowledge). '비밀번호 분실 → 금고 전체 영구 삭제' 또는 연속 오류 10회 시 IndexedDB 레코드 덮어쓰기→전체 삭제→`deleteDatabase` + LocalStorage/SessionStorage/CacheStorage 삭제 |
| 파일·폴더 | 폴더 생성/이름변경/삭제(안의 파일은 '전체'로 이동), 다중 업로드(최대 50MB/파일), 이미지 미리보기·확대(1x~3x), 텍스트 미리보기, PDF blob 미리보기, 복호화 다운로드, 개별 삭제 |
| 백업 | 암호화 상태 그대로 `.zvault`(JSON) 내보내기/가져오기 — 백업에도 평문 파일명·내용·폴더명이 없음 |
| 비밀번호 변경 | 현재 비번 확인 후 새 솔트로 DEK만 재래핑(파일 재암호화 없이 즉시 반영) |

## 위험사항 4가지 (첫 설정·잠금 화면·설정/도움말에 한/영 표시)

1. 비밀번호 분실 = 100% 복구 불가 — 비밀번호를 서버에도 기기에도 저장하지 않으며, 잃으면 금고 전체 영구 삭제.
2. OS·브라우저의 사이트 데이터 삭제·앱 삭제 시 데이터 동반 삭제 — `.zvault` 백업으로 대비.
3. OS 보안 정책상 아이콘 자동 언인스톨은 없음 — 앱 안의 '금고 전체 영구 삭제(빈 금고 초기화)'로 동작.
4. 잠금 해제 상태의 화면 캡처, 루팅·탈옥·악성코드 기기의 메모리·화면 노출 한계.

## 무료 체험·요금제 (확정안)

- **첫 실행 즉시 7일 무료 체험** — 결제 정보·카드 등록 없음, 헤더에 남은 일수 배지 표시.
- 7일 무료 체험 $0 · 월간 $9.99 · 연간 $29.99 (Gumroad 멤버십) · **평생 $59.99 (일회성 디지털 상품)**. Gumroad 멤버십은 주간 반복 결제를 지원하지 않아 주간 상품은 판매하지 않습니다.
- 시중 참고(2026 기준): Keepsafe $9.99~$12.99/월·$23.99~$35.99/년, LockMyPix $3.99/주·$7.99~$11.99/월·$189.99 평생, Cryptomator 모바일 €29.99 1회(할인 €14.99).
- 7일 경과 후에도 기존 파일 보기·내보내기·삭제는 허용, **신규 업로드만** 라이선스 입력 안내.
- 해외 결제(Gumroad) — 구독 상품 <https://jkstudio2026.gumroad.com/l/zerovault-pro> (Gumroad 상품 ID `2hROqe9BnP1s35HjPjWJjA==`) / 평생 상품 <https://jkstudio2026.gumroad.com/l/zerovault-pro-lifetime> (Gumroad 상품 ID `RHKYCM_gvUciHeBxSH-Rjw==`). 결제하면 Gumroad가 이메일로 라이선스 키(`XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX`)를 보내고, 앱에 입력하면 `https://api.gumroad.com/v2/licenses/verify`로 구독 상품 → 평생 상품 순서로 한 번 확인(`increment_uses_count=false`, 환불·해지·구독 종료 확인)한 뒤 활성화되며 하루에 한 번 조용히 다시 확인합니다.
- 테스트용 키 형식 `ZV-XXXX-XXXX-XXXX`는 종전처럼 기기에서 형식만 확인합니다.
- 결제는 앱에서 처리하지 않으며 카드 정보를 수집하지 않습니다.

## 보안 구조

- strict CSP: `default-src 'none'; script-src 'sha256-…'; style-src 'sha256-…'; connect-src https://script.google.com https://script.googleusercontent.com https://api.gumroad.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'self' blob:; img-src 'self' data: blob:; worker-src 'self'; manifest-src 'self'`
- inline `<script>`/`<style>` 1개씩, SHA-256 해시 일치 (`tools/build_csp.py`로 주입·검증)
- 동적 출력 전부 `textContent`/DOM 생성 (innerHTML·eval·new Function 0건)
- ES5 문법 (acorn ecmaVersion 5 파싱 통과)
- 회사명 표기 0건 (코드·매니페스트·서비스워커에 미포함)
- 외부 리소스 0건, 외부 전송은 라이선스 키 활성화/일일 재확인 때의 Gumroad API 호출 하나뿐 (`sw.js`는 같은 scope의 앱 셸만 캐시)

## 검증

- `node test/sim.js` — jsdom + fake-indexeddb + Node WebCrypto 시뮬레이션 **139건 전수 통과**
- `python3 test/e2e.py` — headless Chromium 실브라우저(390px 모바일 + 1024px 태블릿) **57건 전수 통과**
- `python3 tools/smoke.py` — 국내 파일럿 스모크 **6건 전수 통과**
- `python3 test/e2e.py --url <live> --live` — 배포 라이브 URL E2E (HTTP 200·SW 등록·업로드·복호화·잠금)

## 파일

```
zero-vault/
  index.html        단일 HTML PWA (CSS·JS 인라인, CSP 해시 포함)
  manifest.json     PWA 매니페스트
  sw.js             Service Worker (앱 셸 캐시)
  icon-192.png / icon-512.png
  tools/build_csp.py  CSP SHA-256 해시 주입·검증
  test/sim.js         Node 시뮬레이션 (139건)
  test/e2e.py         Playwright 실브라우저 E2E (57건)
  test/sim-result.json / test/e2e-result.json
```

## 국내 파일럿 (계좌이체)

요금제 모달의 **국내 파일럿 신청**에서 입금자명·이메일을 보내면 접수 안내 메일이 가고,
입금이 확인되면 라이선스 키(`ZV-XXXX-XXXX-XXXX`)가 자동 발송됩니다.
국내 파일럿은 **평생 이용권 1회 69,000원 (파일럿 10명 한정)** 이며, 신청서에는 `plan: lifetime`, `amountKrw: 69000` 이 실려 서버 `PRICES` 속성(`{"ZeroVault":{"lifetime":69000}}`)과 대조됩니다. 입금 계좌는 접수 안내 메일로 안내합니다.
서버는 Apps Script(PaymentPilot)이며, **금고 안의 파일·비밀번호는 전송하지 않습니다**(신청서의 이름·이메일만 전송).
