# B2B 영업 스튜디오 (b2b-sales)

B2B 영업 담당자를 위한 단일 HTML PWA. 리드 파이프라인과 AI 맞춤 영업 문서(콜드메일·팔로업·1페이지 제안·반론 대응)를 한 화면에서 만듭니다.

- 라이브: https://jk2015byk-hue.github.io/JK/b2b-sales/
- 데이터: 브라우저 localStorage에만 저장 (서버 전송 없음)
- AI: 사용자가 넣은 Groq 키(openai/gpt-oss-20b)로 생성, 키가 없으면 내장 템플릿 엔진으로 동작
- 발송: 자동·대량 발송 없음. 모든 메일은 사람이 검토·승인 후 발송
