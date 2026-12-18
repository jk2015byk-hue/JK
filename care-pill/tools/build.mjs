#!/usr/bin/env node
/* CarePill build — src/ → index.html with an exact strict-CSP hash.
   Usage: node tools/build.mjs  (writes ../index.html) */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const css = readFileSync(join(root, 'src/style.css'), 'utf8');
const body = readFileSync(join(root, 'src/body.html'), 'utf8');
const js = readFileSync(join(root, 'src/app.js'), 'utf8');

/* inline element content is hashed exactly as the browser sees it:
   the text between <style>…</style> and <script>…</script> */
const styleContent = '\n' + css.replace(/\s+$/, '') + '\n';
const scriptContent = '\n' + js.replace(/\s+$/, '') + '\n';

const sha = (s) => createHash('sha256').update(s, 'utf8').digest('base64');
const styleHash = sha(styleContent);
const scriptHash = sha(scriptContent);

/* frame-ancestors / report-uri are ignored in a <meta> policy and only log
   console errors there, so they are set as a server header instead. */
const CSP = [
  "default-src 'none'",
  `script-src 'sha256-${scriptHash}'`,
  `style-src 'sha256-${styleHash}'`,
  "img-src 'self' data: blob:",
  "connect-src https://api.groq.com https://generativelanguage.googleapis.com https://script.google.com https://script.googleusercontent.com https://api.gumroad.com",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'"
].join('; ');

const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#0d9b74">
<meta name="description" content="CarePill — 어르신 약·건강 도우미. 약봉지 사진으로 복약 알람을 자동 등록하고, 복약 기록·리필 알림·보호자 알림·응급 카드·맞춤 건강 정보를 한 화면에서. 설치형 PWA, 한국어/English.">
<meta name="color-scheme" content="light">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="CarePill">
<meta name="application-name" content="CarePill">
<title>CarePill — 어르신 약·건강 도우미</title>
<link rel="manifest" href="manifest.json">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<style>${styleContent}</style>
</head>
<body>
${body}
<script>${scriptContent}</script>
</body>
</html>
`;

writeFileSync(join(root, 'index.html'), html, 'utf8');
console.log(JSON.stringify({
  ok: true,
  bytes: Buffer.byteLength(html, 'utf8'),
  scriptHash: 'sha256-' + scriptHash,
  styleHash: 'sha256-' + styleHash
}, null, 2));
