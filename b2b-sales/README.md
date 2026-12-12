# B2B 영업 스튜디오 (b2b-sales)

B2B 영업 담당자를 위한 단일 HTML PWA. 리드 파이프라인과 AI 맞춤 영업 문서(콜드메일·팔로업·1페이지 제안·반론 대응)를 한 화면에서 만듭니다.

- 라이브: https://jk2015byk-hue.github.io/JK/b2b-sales/
- 데이터: 브라우저 `localStorage`에만 저장 (서버 전송 없음)
- AI: 사용자가 넣은 Groq 키(`openai/gpt-oss-20b`)로 생성, 키가 없으면 내장 템플릿 엔진으로 동작
- 발송: 자동·대량 발송 없음. 모든 메일은 사람이 검토·승인 후 발송
- 보안: strict CSP + `<script>`/`<style>` SHA-256 해시, `textContent` 기반 렌더링(XSS 차단)
- 내보내기: `.ics`(팔로업 캘린더) · `.csv`(파이프라인) · `.md`/`.doc`(문서) · JSON 백업

## 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 본체(단일 파일, 스타일·스크립트 인라인 + CSP 해시) |
| `manifest.json` | PWA 매니페스트 |
| `sw.js` | 오프라인 셸 캐시(앱 자산만, API 미가로챔) |
| `icon-192.png` · `icon-512.png` · `icon-maskable-512.png` · `apple-touch-icon.png` | 아이콘 |

## 법률·운영 원칙

- 실제 고객 명단·단가표·API 키는 코드/저장소에 넣지 않습니다. 샘플은 가상 데이터로 표시됩니다.
- 견적·가격·외부 발송은 담당자 최종 검토·승인 후 진행합니다(화면 상단 상시 안내).
- 정보통신망법·CAN-SPAM 대응으로 수신거부 안내 문구를 기본 포함합니다.
