#!/usr/bin/env node
/**
 * ZeroVault 는 단일 HTML 로 손으로 관리한다. <style>·<script> 내용이 바뀌면
 * strict CSP 의 sha256 해시를 다시 계산해 메타 태그에 넣는다.
 * 실행: node tools/csp-hash.mjs  (index.html 을 제자리에서 고친다)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const file = join(here, '..', 'index.html');
let html = readFileSync(file, 'utf8');

const style = html.match(/<style>([\s\S]*?)<\/style>/);
const script = html.match(/<script>([\s\S]*?)<\/script>/);
if (!style || !script) {
  console.error('style 또는 script 블록을 찾지 못했습니다.');
  process.exit(2);
}
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('base64');
const styleHash = sha(style[1]);
const scriptHash = sha(script[1]);

const before = html;
html = html
  .replace(/style-src 'sha256-[A-Za-z0-9+/=]+'/, `style-src 'sha256-${styleHash}'`)
  .replace(/script-src 'sha256-[A-Za-z0-9+/=]+'/, `script-src 'sha256-${scriptHash}'`);

if (html !== before) writeFileSync(file, html, 'utf8');
console.log(JSON.stringify({ ok: true, changed: html !== before, styleHash: 'sha256-' + styleHash, scriptHash: 'sha256-' + scriptHash }, null, 2));
