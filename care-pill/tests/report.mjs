#!/usr/bin/env node
/* 두 시뮬레이션 결과(JSON)를 사람이 읽는 검증 보고서로 합친다.
   실행: node tests/report.mjs  → tests/RESULT.md */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

function load(name) {
  try { return JSON.parse(readFileSync(join(here, name), 'utf8')); } catch (e) { return null; }
}

const node = load('results-node.json');
const browser = load('results-browser.json');
const live = load('results-live.json');
const stamp = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

const GROUP_TITLES = {
  A: 'A. 약봉지 OCR 파싱',
  B: 'B. 복약 스케줄 · 중복 복용 방지 · 리필 D-day',
  C: 'C. 응급 · 보호자 알림 · 내보내기 · 라이선스',
  D: 'D. 보안 · CSP · XSS · 키 노출 · PWA 구성',
  E: 'E. headless Chromium E2E (390px / 768px / iOS UA / 오프라인)',
  L: 'L. 배포된 라이브 앱 E2E (GitHub Pages 실서버)'
};

const rows = [];
function section(group) {
  const items = [];
  if (node) items.push(...node.results.filter((r) => r.group === group));
  if (browser) items.push(...browser.results.filter((r) => r.group === group));
  if (live) items.push(...live.results.filter((r) => r.group === group));
  if (!items.length) return '';
  const pass = items.filter((r) => r.ok).length;
  let s = `\n## ${GROUP_TITLES[group] || group} — ${pass}/${items.length}\n\n`;
  s += '| # | 항목 | 결과 | 비고 |\n| --- | --- | --- | --- |\n';
  items.forEach((r, i) => {
    const detail = String(r.detail || '').replace(/\|/g, '\\|').slice(0, 90);
    s += `| ${String(i + 1).padStart(2, '0')} | ${r.name.replace(/\|/g, '\\|')} | ${r.ok ? '✅ 통과' : '❌ 실패'} | ${detail} |\n`;
  });
  return s;
}

['A', 'B', 'C', 'D', 'E', 'L'].forEach((g) => { rows.push(section(g)); });

const totalNode = node ? node.total : 0;
const passNode = node ? node.passed : 0;
const totalBr = browser ? browser.total : 0;
const passBr = browser ? browser.passed : 0;
const totalLive = live ? live.total : 0;
const passLive = live ? live.passed : 0;
const total = totalNode + totalBr + totalLive;
const pass = passNode + passBr + passLive;

let md = `# CarePill 시뮬레이션 검증 결과

- 실행: ${stamp}
- 대상: \`index.html\` (단일 파일 PWA, strict CSP)
- 도구: Node 22 + jsdom 24 (로직·정적 검사), Playwright 1.65 + headless Chromium 1255 (실브라우저 E2E)
- **합계: ${pass}/${total} 통과** — Node ${passNode}/${totalNode}, 로컬 브라우저 ${passBr}/${totalBr}, 라이브 E2E ${passLive}/${totalLive}
- 라이브 URL: ${live ? live.url : '-'}
- 브라우저 콘솔 오류: ${browser ? (browser.consoleErrors || []).length : '-'}건 · 페이지 오류: ${browser ? (browser.pageErrors || []).length : '-'}건
`;

md += rows.join('');

md += `

## 재현 방법

\`\`\`bash
node tools/build.mjs
node tests/logic.test.mjs
python3 tests/browser_sim.py
python3 tests/live_e2e.py
node tests/report.mjs
\`\`\`
`;

writeFileSync(join(here, 'RESULT.md'), md, 'utf8');
const failed = [];
if (node) failed.push(...node.results.filter((r) => !r.ok));
if (browser) failed.push(...browser.results.filter((r) => !r.ok));
if (live) failed.push(...live.results.filter((r) => !r.ok));
console.log('RESULT.md written — ' + pass + '/' + total + ' passed' + (failed.length ? ', failed: ' + failed.map((f) => f.name).join(' / ') : ''));
process.exit(failed.length ? 1 : 0);
