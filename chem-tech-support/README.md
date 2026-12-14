# ChemTech Support — 화학제품 기술지원 PWA (v3.3.0)

6개 공급업체(BYK · BASF · EVONIK · AFCONA · LUBRIZOL · MÜNZING)의 공개 제품 정보와 공개 첨가제 공학 지식만으로 현장 기술문의의 1차 정리를 돕는 단일 HTML PWA입니다.

- 라이브: https://jk2015byk-hue.github.io/JK/chem-tech-support/
- 버전: v3.3.0 (2026-12-14)

## v3.3.0에서 달라진 점

| 영역 | v3.2.0 | v3.3.0 |
|---|---|---|
| 적용 분야 | 9종 | **10종 — `배터리`(Battery) 추가**, 기존과 같이 최대 3개 선택·직접 입력 |
| 배터리 제품 매핑 | 없음 | **6사 23종** — BYK-ET 7종 · BASF CGPS 6종 · TEGO Surten 3종 · AFCONA-K201-22 · Electro-Rite 2종 · EDAPLAN/AGITAN 4종. 배터리 공정 전용 제품은 적용 분야에서 배터리를 골랐을 때만 후보 |
| 설정 | 기술자료 링크 2종 | **기술자료 폴더주소 관리** — 제목·폴더 경로/웹 주소·메모, 추가·수정·삭제. 웹 주소는 열기+복사, 로컬·네트워크 경로는 복사(`javascript:` 등 위험 스킴 차단) |
| 기술자료 | 15건 | **18건** — BYK Energy Storage · BASF Batteries · MÜNZING Battery 공식 링크 추가 |
| 검증 | sim5 92건 · e2e5 27건 | **sim6 107건 · e2e6 35건**(데스크톱+모바일, 배터리 진단·폴더주소 복사/클립보드·회귀) |
| 캐시 | chemtch-shell-v5 | **chemtch-shell-v6** |

## 기능

- 공급업체 6사 선택(단일·복수) — 선택한 사의 공식 제품 중에서만 증상별 3종 추천
- **시스템 1개 또는 최대 2개 선택**: 2개 선택 시 ① 두 시스템 공통 호환 제품을 먼저 ② 선택 시스템 중 하나에만 해당하는 제품은 배지로 구분 ③ 선택하지 않은 시스템 전용 제품은 제외
- **산업구분 Paint / Plastic / IA / 기타(직접 입력)** — 공급업체 바로 다음 단계
- **적용 분야 10종**(건축·공업, 자동차·목공, 잉크, 접착제·실란트, 분체도료, 복합재료, 플라스틱, 전자재료, 반도체, **배터리**)·레진·필러/안료 각 3개, 증상 5개까지
- 증상 24종: 기포·핀홀·크레이터·피시아이·침강·경화지연·경화 빨라짐·레벨링·오렌지필·슬립 상승·슬립 하락·내스크래치·내화학성 향상·표면 경도 향상·안료 응집·점도 상승·분산 점도 높음·색분리·상용성 불량·부유·처짐·흐름성·부착증진·광택 저하
- Home & PC 모드: byk.com Home Care & I&I / Personal Care 공식 제품만 사용, 등록한 H&PC 기술자료 링크를 결과 상단에 표시
- 물성표: 공급업체 · 제품명 · 화학적 계통/유형 · 적합 시스템(선택 시스템 ✓/— 포함) · 유효성분/성상 · 권장 투입량 · 주요 특징/공식 링크
- **기술자료 링크 직접 등록**: Home & PC / 일반 두 종류, 제목·URL(https만)·설명·카테고리, 수정·삭제, 결과 참조 섹션·안내 탭·`.md`/`.doc`/`.txt`에 함께 출력
- **기술자료 폴더주소 관리(설정)**: 제목·경로/주소·메모, 목록에서 열기(웹 주소)·복사·수정·삭제. `https`/`http` 링크는 열기 버튼, `D:\...`, `\\서버\공유`, `/mnt/...` 같은 로컬·네트워크 경로는 복사 버튼. `javascript:`·`data:`·`file:` 등은 저장 거부. 이 기기 localStorage에만 저장되고 전체 삭제 시 함께 지워짐
- **제조사 담당자**: 공급업체별 저장 + 저장된 담당자 리스트(수정·삭제) + 메일 본문 생성·`mailto:`·클립보드 복사(한/영)
- **고객사 탭**: 산업구분별 필터·검색·등록/수정/삭제, 진단 이력 연동(건수·최근 진단일·이력 보기), **현재 필터 그대로 PDF 다운로드**
- 고객사별 누적 관리: 생성·수정·삭제, 업체 필터, 최신/오래된/업체별 정렬, 업체별 다운로드
- 실험결과 입력·판정 → 2차 샘플 3종(시스템·공급업체 규칙 준수, 1차 미추천) + 원인 분석, 기록에 누적
- 고객 응대 초안(한/영) · `.md` / `.doc` / `.txt` 내보내기
- Groq `openai/gpt-oss-20b` AI 심층 상담·실험분석(키 없으면 규칙 엔진 동일 구조)

## 배터리 적용 분야

적용 분야에서 `배터리`를 고르면 Li-ion 전극 슬러리·세퍼레이터 코팅에 공개 자료가 확인되는 제품이 우선 추천됩니다(+가중치, 조건 불일치 −감점).

| 공급업체 | 제품 | 공개 근거 |
|---|---|---|
| BYK | BYK-ET 3003 · 3004 · 3030 · 3031 · 3034 · 3060 · 3070 | byk.com Additives for Energy Storage·제품 페이지(Li-ion 전극 슬러리·세라믹 세퍼레이터) |
| BASF | CGPS 313D8 · 513 · 310W · 820W · 612W · 167W | BASF Additives for Batteries(양극·음극·세퍼레이터) |
| EVONIK | TEGO Surten 404 E · 411 E · 219 E | evonik.com 제품 페이지(Li-ion 전극 슬러리·세퍼레이터 세라믹) |
| AFCONA | AFCONA-K201-22 | 공개 TDS — CNT·도전성 카본블랙 농축액, Li-ion 양극 슬러리 점도 저하 |
| LUBRIZOL | Electro-Rite BD040 · BD020 | lubrizol.com Batteries·제품 페이지(Li-ion 전극·세퍼레이터) |
| MÜNZING | EDAPLAN 9009 · 9103 · AGITAN 9303 · 9306 | munzing.com Battery 마켓(수계 음극·양극 슬러리, 세퍼레이터 코팅) |

배터리 공정 전용 제품(공개 적용 분야가 배터리뿐인 제품)은 다른 적용 분야를 골랐을 때 후보에서 제외해, 기존 코팅 진단 결과가 바뀌지 않습니다.

## 고객사 PDF 방식

외부 라이브러리·CDN을 쓰지 않고(엄격 CSP 유지) 브라우저에서 직접 만듭니다.

1. 목록을 캔버스에 표로 그립니다(시스템 한글 폰트 사용, 2배 해상도).
2. 페이지마다 JPEG로 인코딩하고, JPEG를 `DCTDecode` 이미지 XObject로 넣은 PDF를 조립합니다(`/Type/Pages`·`xref`·`startxref` 직접 생성).
3. Blob 다운로드로 `.pdf` 파일을 저장합니다. 인쇄 창을 거치지 않습니다.
4. 캔버스를 쓸 수 없는 환경이면 같은 내용을 UTF-8 BOM CSV로 대신 내려받고 상태 문구로 알립니다.

## 파일

```
index.html      단일 HTML(인라인 CSS/JS·제품 DB 289종, strict CSP + SHA-256 해시)
manifest.json   PWA 매니페스트
sw.js           오프라인 앱 셸(캐시 chemtch-shell-v6)
icon-192.png    아이콘
icon-512.png    아이콘(any maskable)
build_app.py    데이터 주입 + CSP 해시 계산
build_csp.py    인라인 script/style SHA-256 해시 재계산·검증
src/            data_core.py(증상·적용분야 정의) · extra_roles.py · products_*.py · products_battery.py · build_data.py · template.html
test/           sim6.cjs(jsdom 107건) · e2e6.py(Playwright 35건) · fixtures/v3.0.0-single.json(회귀)
```

## 데이터 원칙

- 모든 제품은 각 공급업체 공식 홈페이지(제품 페이지·공개 TDS/PDS·공개 브로슈어·적용 페이지)에 실존하는 이름과 공개 물성만 사용합니다.
- 배터리 제품도 공개 페이지에 Li-ion 전극·세퍼레이터 용도가 명시된 경우에만 매핑하고, 공개되지 않은 화학 조성·투입량은 "TDS 확인"으로 표시합니다.
- 신규 증상의 역할은 그 제품의 공개 기능 설명이 뒷받침하는 범위에서만 부여했습니다.
- 공개 자료에 없는 성능·수치를 만들지 않으며, 표면 경도에서 왁스·표면보호 제품은 "보조 후보"로 명시합니다.
- 공식 담당자 개인 이름·번호는 만들지 않으며, 홈페이지에 공개된 부서·대표 번호·대표 이메일만 안내합니다.
- 권장 투입량은 공개 TDS/제품 페이지 표기 범위를 그대로 옮기고, 미공개 제품은 “TDS 확인”으로 표시합니다.
- 고객사·담당자·기술자료 링크·폴더주소는 이 기기의 localStorage에만 남습니다.
- CSP: `default-src 'none'` + script/style SHA-256 해시, `connect-src https://api.groq.com`만 허용, 동적 출력은 전부 `textContent`(XSS 0건). 기술자료 링크 URL은 `https://`만, 폴더주소는 웹 주소(`https`/`http`)·로컬 경로만 허용하고 그 밖의 스킴은 차단합니다.

## 검증

```bash
python3 src/build_data.py                  # 증상·역할·배터리 매핑 재생성 + 커버리지 점검
python3 build_app.py                       # 데이터 주입 + CSP 해시 계산
python3 build_csp.py                       # CSP 해시 검증
cd test && /workspace/work/nodejs/bin/node sim6.cjs    # jsdom 시뮬레이션 107건
cd test && LD_LIBRARY_PATH=/workspace/.local/chromedeps/usr/lib/x86_64-linux-gnu python3 e2e6.py  # E2E 35건
```

`test/sim5.cjs`·`test/e2e5.py`는 v3.2.0 시점 스위트(버전 문자열·적용 분야 9종 검사만 현재 버전과 다름)입니다.

## 면책

본 앱은 공개 브로슈어·제품 추천 가이드·TDS 기반 참고 정보이며, 실제 적용 전 공식 TDS/SDS 확인 및 배합 적합성 테스트가 필요합니다. 제품 정보·상표는 각 권리자에게 있습니다.
