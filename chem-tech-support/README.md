# ChemTech Support — 화학제품 기술지원 PWA

공개된 코팅·잉크·플라스틱·접착제 첨가제 공학 지식과 BYK 공개 제품군 소개를 바탕으로 현장 기술지원의 1차 정리를 돕는 단일 HTML PWA입니다.

- 라이브: https://jk2015byk-hue.github.io/JK/chem-tech-support/
- 버전: v1.0.0 (2026-12-12)

## 기능

| 영역 | 내용 |
|---|---|
| 다국어 | KO / EN — UI·진단 결과·고객 초안 모두 전환 |
| 진단 입력 | 시스템(수계·용제계·무용제/UV·플라스틱) × 적용 분야(6종) × 증상(11종, 최대 3개) + 자유 입력 |
| 진단 출력 | 추정 원인 → 권장 첨가제 계열(공식 byk.com 링크) → 투입량·투입 순서 주의사항 → 랩 테스트 체크리스트 |
| AI 상담 | 사용자 기기 localStorage에 저장한 Groq 키(`openai/gpt-oss-20b`)로 심층 분석. 키가 없으면 내장 규칙 엔진이 즉시 동작(폴백) |
| 고객 응대 | 한·영 초안 원클릭 생성·복사 |
| 이력 | localStorage 저장(최대 60건), `.md` / `.doc` / `.txt` 다운로드 |

## 파일

```
index.html      단일 HTML(인라인 CSS/JS, strict CSP + SHA-256 해시)
manifest.json   PWA 매니페스트
sw.js           오프라인 앱 셸(네트워크 우선 화면)
icon-192.png    아이콘
icon-512.png    아이콘(any maskable)
```

## 보안·데이터 원칙

- 공개 정보만 사용합니다. 사내 비공개 자료·내부 TDS/SDS 원문·고객사 정보·가격 정보는 포함하지 않습니다.
- CSP: `default-src 'none'` + script/style SHA-256 해시, `connect-src https://api.groq.com`만 허용.
- 모든 동적 출력은 `textContent` 사용(XSS 0건).
- API 키는 기기 localStorage에 XOR+base64로 저장하고 화면에 다시 표시하지 않습니다. 키는 AI 분석 시 Groq로만 전송됩니다.
- 진단 이력은 기기를 떠나지 않습니다.

## 검증

```bash
python3 build_csp.py                    # CSP 해시 재계산
cd test && node sim.cjs                 # jsdom 시뮬레이션 107건
cd test && python3 e2e.py               # 실브라우저 E2E(데스크톱+390px) 22건
```

## 면책

본 앱은 공개 기술정보 기반의 참고 가이드이며, 실제 적용 전 공식 TDS/SDS 확인 및 배합 적합성 테스트가 필요합니다. 제품 정보·상표는 각 권리자에게 있습니다.
