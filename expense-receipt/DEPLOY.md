# BizExpense Pro — 배포·보안 안내 (v4.0)

앱은 **정적 파일**만으로 동작하는 PWA입니다. 서버·DB가 없고, 영수증·엑셀 양식·AI 키는
사용자의 브라우저 안에서 AES-GCM으로 암호화되어 이 기기에만 저장됩니다.

---

## 1. 절대 배포물에 넣으면 안 되는 것

| 넣으면 안 되는 것 | 이유 |
|---|---|
| 회사 원본 `.xlsx` 양식 (`template/`, `*.xlsx`) | 시트 구조·직원 명단·규정 문구가 그대로 공개된다 |
| 직원 실명 명단 | 앱 코드에 하드코딩하지 않는다. 사용자가 등록한 양식의 `1b.Lunch` D4:AE4에서 읽는다 |
| 회사 규정 한도·정산 규칙 문구 | 설정에서 사용자가 직접 입력한다(기본값 0 = 점검 안 함) |
| 테스트로 만든 결과 `.xlsx` (`work/bizexpense-test/` 등) | 원본 서식이 채워진 채로 남아 있다 |
| 영수증 사진·백업 JSON | 개인/회사 데이터 |

`.gitignore`가 위 항목을 막고 있습니다. 배포 전에 한 번 더 확인하세요.

```bash
cd bizexpense-patched
find . -name "*.xlsx" -o -name "*.xls" -o -name "*.csv"   # 아무것도 나오면 안 됨
# 아래는 형식 예시입니다. 실제 직원 이름으로 바꿔 확인하세요.
grep -rn "직원이름1\|직원이름2" . --include=*.js --include=*.html   # 아무것도 나오면 안 됨
```

## 2. 배포 파일 목록 (이것만 올린다)

```
index.html
manifest.json
sw.js
icon-192.png  icon-512.png  icon-1024.png
js/jszip.min.js
js/core.js
js/excel.js
js/app.js
.gitignore
DEPLOY.md
```

GitHub Pages·Netlify·사내 정적 서버 어디든 폴더를 그대로 올리면 됩니다.
(`sw.js`가 오프라인 캐시를 관리합니다. 코드를 바꾸면 `sw.js`의 `VERSION`을 올리세요.)

## 3. 첫 실행 (사용자 기기에서)

1. 앱을 연다 → **PIN(숫자 6자리 이상) 설정**. 이 PIN으로 모든 자료가 암호화된다. 분실 시 복구 불가.
2. 설정 → **엑셀 양식 등록** → 본인 PC/폰에 있는 회사 `.xlsx`를 고른다.
   - 파일은 브라우저 안에서만 읽고, 암호화해 IndexedDB에 저장한다. 전송하지 않는다.
   - `1b.Lunch` D4:AE4에서 직원 명단을 자동으로 읽어 점심 인원 체크에 쓴다.
   - 필수 시트(`0.Report`, `1.Business`, `1a.Customer_Details`, `1b.Lunch`, `1c.Mileage`, `2.Ops_1`, `3.Ops_2`, `Travel`, `Entertainment`)가 없으면 거부한다.
3. 설정 → 작성자·부서(비어 있으면 등록한 양식의 `0.Report` C3 값을 그대로 씀)·환율·(필요 시) 항목별 한도를 입력.
4. 영수증을 넣고 **출력 → 엑셀(.xlsx) 내려받기**.

## 4. 보안 설계 요약

- **암호화**: PIN → PBKDF2(SHA-256, 210,000회, 랜덤 salt 16B) → AES-GCM-256.
  영수증, 월마감 아카이브, 영수증 사진, 엑셀 양식 바이트, 설정(AI 키·작성자·한도·환율) 모두 암호문으로 저장.
- **잠금**: PIN 검증용 암호문(verifier)으로만 확인. 잠금 상태에서는 키를 메모리에서 폐기하고 화면·DOM의 데이터를 비운다. 자동 잠금(기본 5분, 설정 가능), 백그라운드 전환 시에도 확인.
- **PIN 변경**: 모든 레코드를 새 키로 다시 암호화(rekey).
- **네트워크**: 엑셀 파싱·패치·생성, 암호화는 100% 브라우저 내부. 외부 전송 없음.
  AI 영수증 인식은 사용자가 키를 넣고 사진을 올릴 때만, 선택한 제공자에게만 전송.
- **CSP**: `default-src 'none'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; referrer no-referrer` 유지.
  외부 CDN 스크립트 없음(JSZip도 로컬 번들). `connect-src`는 환율·AI API만 허용.
- **localStorage**: 평문 저장 없음(예전 버전이 남긴 키는 첫 잠금 해제 시 삭제).

## 5. 엑셀 자동 입력 방식

- 원본 `.xlsx`는 ZIP 그대로 열어 `xl/worksheets/sheetN.xml`의 **값 칸만** 채우고 다시 묶습니다.
- 수식(`0.Report` 연동, 소계·한도 체크), 병합, 테두리, 숫자 서식, 인쇄 영역은 손대지 않습니다.
  (`styles.xml`·`theme1.xml`·`sharedStrings.xml` 바이트 동일, `fullCalcOnLoad="1"`로 열 때 재계산)
- `0.Report` A7 = 보고서 시작일(선택한 시작일, 없으면 그 달 1일). `Prepared by`(J3) = 작성자, `Department`(C3) = 부서.
- 날짜 행 매핑(A7 기준): `1.Business` 6행 · `1a` 5행 · `1b` 5행 · `1c` 4행 · `2.Ops_1` 5행 · `3.Ops_2` 5행부터 하루 1행(총 40일).
- 같은 날짜·같은 항목이 여러 건이면 금액은 합산하고, Details/텍스트는 `\n`(Alt+Enter)으로 합칩니다.
- 마일리지는 `1c.Mileage`에 출발/도착/시작km/종료km를 넣어 `(종료−시작)×500` 수식이 계산합니다.
  같은 날 여러 건이면 상세를 줄바꿈으로 합치고 시작 0 / 종료 = km 합계로 금액이 맞도록 기록합니다.
- `Travel`·`Entertainment`는 빈 행부터 일자·시간 순서로 채웁니다(40행 초과 시 경고).

## 6. 테스트 (개발용, 배포물 아님)

`work/bizexpense-test/` 참고 — jsdom + fake-indexeddb로 53개 시나리오, openpyxl로 12개 셀 검증,
ZIP/XML 구조 10개 검증. 결과 파일: `result-v4.json`, `output-sample.xlsx`(샘플 데이터 — 공유 금지).
