#!/usr/bin/env node
/* CarePill 시뮬레이션 A·B·C 그룹 + 정적 보안 검사 (Node + jsdom)
   실행: node tests/logic.test.mjs   → tests/results-node.json */
import { JSDOM } from 'jsdom';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const htmlPath = join(root, 'index.html');
const html = readFileSync(htmlPath, 'utf8');

const results = [];
let group = 'A';
function T(name, fn) {
  try {
    const r = fn();
    if (r === false) results.push({ group, name, ok: false, detail: 'returned false' });
    else results.push({ group, name, ok: true, detail: typeof r === 'string' ? r : '' });
  } catch (e) {
    results.push({ group, name, ok: false, detail: String(e && e.message || e) });
  }
}
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), b = JSON.stringify(expected);
  if (a !== b) throw new Error((label || '') + ' expected ' + b + ' got ' + a);
  return true;
}
function ok(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); return true; }
async function TA(name, fn) {
  try {
    const r = await fn();
    if (r === false) results.push({ group, name, ok: false, detail: 'returned false' });
    else results.push({ group, name, ok: true, detail: typeof r === 'string' ? r : '' });
  } catch (e) {
    results.push({ group, name, ok: false, detail: String(e && e.message || e) });
  }
}

/* ---------- boot the app in jsdom ---------- */
const dom = new JSDOM(html, { url: 'https://jk2015byk-hue.github.io/JK/care-pill/', runScripts: 'dangerously' });
await new Promise((r) => setTimeout(r, 300));
const w = dom.window;
const C = w.CarePillCore;
if (!C) { console.error('CarePillCore missing'); process.exit(2); }

/* ================= A. 약봉지 OCR 파싱 ================= */
group = 'A';
const SAMPLE = C.SAMPLE_LABEL;

T('A01 한 줄 약봉지: 이름·횟수·식후·일수·정수 추출', () => {
  const r = C.parsePrescription('아모디핀정 5mg 1일 1회 1정 아침 식후 30분 30일분');
  eq(r.drugs.length, 1, 'count');
  eq(r.drugs[0].name, '아모디핀정');
  eq(r.drugs[0].timesPerDay, 1);
  eq(r.drugs[0].timing, 'after');
  eq(r.drugs[0].days, 30);
  eq(r.drugs[0].dosePerTime, 1);
  return 'name=' + r.drugs[0].name;
});

T('A02 1일 2회 + 아침·저녁 표기', () => {
  const r = C.parsePrescription('메트포르민정 500mg 1일 2회 1정 아침·저녁 식후 30분 30일분');
  eq(r.drugs[0].timesPerDay, 2);
  eq(r.drugs[0].days, 30);
});

T('A03 용법만 있는 줄은 약 이름으로 읽지 않는다', () => {
  const r = C.parsePrescription('1일 3회 1회 1정 식후 30분 7일분');
  eq(r.ok, false);
  eq(r.drugs.length, 0);
  eq(C.detectTimesPerDay('1일 3회 1회 1정 식후 30분 7일분'), 3);
  eq(C.detectDays('1일 3회 1회 1정 식후 30분 7일분'), 7);
});

T('A04 하루 3번·한번에 2정·5일', () => {
  const r = C.parsePrescription('타이레놀정 500mg 하루 3번 한번에 2정 식후 5일');
  eq(r.drugs[0].timesPerDay, 3);
  eq(r.drugs[0].dosePerTime, 2);
  eq(r.drugs[0].days, 5);
  eq(r.drugs[0].timing, 'after');
});

T('A05 캡슐·취침 전·60일분', () => {
  const r = C.parsePrescription('오메가3 1일1회 1캡슐 취침 전 60일분');
  eq(r.drugs[0].timesPerDay, 1);
  eq(r.drugs[0].timing, 'bed');
  eq(r.drugs[0].days, 60);
  eq(r.drugs[0].dosePerTime, 1);
});

T('A06 식전 판별', () => {
  const r = C.parsePrescription('암로디핀정 5mg 1일 1회 아침 식전 28일');
  eq(r.drugs[0].timing, 'before');
  eq(r.drugs[0].days, 28);
});

T('A07 영문 처방: 2 times a day / after meals / 30 days', () => {
  const r = C.parsePrescription('Metformin 500mg 2 times a day after meals for 30 days');
  eq(r.drugs[0].timesPerDay, 2);
  eq(r.drugs[0].timing, 'after');
  eq(r.drugs[0].days, 30);
  ok(r.drugs[0].name.indexOf('Metformin') === 0, 'name=' + r.drugs[0].name);
});

T('A08 영문 용법만 있는 줄은 이름 없음', () => {
  const r = C.parsePrescription('1 tablet 3 times a day after meals 7 days');
  eq(r.ok, false);
  eq(C.detectTimesPerDay('1 tablet 3 times a day after meals 7 days'), 3);
  eq(C.detectDays('1 tablet 3 times a day after meals 7 days'), 7);
});

T('A09 once daily at bedtime 90 days', () => {
  const r = C.parsePrescription('Atorvastatin 10mg once daily at bedtime 90 days');
  eq(r.drugs[0].timesPerDay, 1);
  eq(r.drugs[0].timing, 'bed');
  eq(r.drugs[0].days, 90);
});

T('A10 365일분 상한', () => {
  const r = C.parsePrescription('아스피린장용정 100mg 1일 1회 1정 식후 365일분');
  eq(r.drugs[0].days, 365);
});

T('A11 1일 4회 판별', () => {
  eq(C.detectTimesPerDay('1일 4회 1정 매 식후와 취침 전 5일분'), 4);
  eq(C.detectDays('1일 4회 1정 매 식후와 취침 전 5일분'), 5);
});

T('A12 여러 줄 약봉지 3건 파싱', () => {
  const r = C.parsePrescription(SAMPLE);
  eq(r.ok, true);
  eq(r.drugs.length, 3);
  eq(r.drugs.map((d) => d.timesPerDay), [1, 2, 3]);
  eq(r.drugs.map((d) => d.days), [30, 30, 5]);
});

T('A13 일수만 있는 줄: 14일분', () => {
  eq(C.detectDays('1일 3회 식후 30분 14일분'), 14);
});

T('A14 이름만 있고 용법이 없으면 null로 남긴다', () => {
  const r = C.parsePrescription('아모디핀정');
  eq(r.drugs.length, 1);
  eq(r.drugs[0].timesPerDay, null);
  eq(r.drugs[0].days, null);
});

T('A15 빈 문자열', () => {
  const r = C.parsePrescription('');
  eq(r.ok, false);
  eq(r.drugs.length, 0);
  ok(r.warnings.indexOf('EMPTY') >= 0);
});

T('A16 하루 두 번(한글 수사)·10일', () => {
  eq(C.detectTimesPerDay('하루 두 번 아침 저녁 식후 10일'), 2);
  eq(C.detectDays('하루 두 번 아침 저녁 식후 10일'), 10);
});

T('A17 1회 2정 + 식전 + 7일분', () => {
  const r = C.parsePrescription('아모디핀정 5mg 1일 2회 1회 2정 식전 7일분');
  eq(r.drugs[0].timesPerDay, 2);
  eq(r.drugs[0].dosePerTime, 2);
  eq(r.drugs[0].timing, 'before');
  eq(r.drugs[0].days, 7);
});

T('A18 영문 twice daily with food for 2 weeks → 14일', () => {
  const r = C.parsePrescription('Take 1 tablet twice daily with food for 2 weeks');
  eq(C.detectTimesPerDay('Take 1 tablet twice daily with food for 2 weeks'), 2);
  eq(C.detectTiming('Take 1 tablet twice daily with food for 2 weeks'), 'after');
  eq(C.detectDays('Take 1 tablet twice daily with food for 2 weeks'), 14);
});

T('A19 처방전 표 형태(약품명/용법/일수 줄)', () => {
  const r = C.parsePrescription('약품명: 아모디핀정 5mg\n1일 1회 1정 식후 30분\n30일분\n약품명: 메트포르민정 500mg\n1일 2회 1정 아침·저녁 식후\n30일분');
  eq(r.drugs.length, 2);
  eq(r.drugs[0].name, '아모디핀정');
  eq(r.drugs[0].timesPerDay, 1);
  eq(r.drugs[1].name, '메트포르민정');
  eq(r.drugs[1].timesPerDay, 2);
});

T('A20 "30정"을 1회 복용량으로 오인하지 않는다', () => {
  const dNone = C.detectDosePerTime('아모디핀정 500mg 30정 1일 1회 식후');
  ok(dNone === null || dNone === 1, 'dose=' + JSON.stringify(dNone));
  eq(C.detectDosePerTime('1회 2정 식후'), 2);
});

/* ================= B. 복약 스케줄·중복 방지·리필 ================= */
group = 'B';
const TODAY = C.todayKey(new Date());
function mkMed(o) {
  return Object.assign({
    id: 'm1', name: '테스트정', timesPerDay: 3, timing: 'after', days: 7,
    dosePerTime: 1, startDate: TODAY
  }, o || {});
}
function baseState(meds, extra) {
  const st = C.blankState();
  st.meds = meds || [];
  st.taken = (extra && extra.taken) || {};
  st.guardians = (extra && extra.guardians) || [];
  st.trialStart = (extra && extra.trialStart) || new Date().toISOString();
  st.license = (extra && extra.license) || null;
  return st;
}
function at(hh, mm) {
  const d = new Date();
  d.setHours(hh, mm || 0, 0, 0);
  return d;
}

T('B01 하루 1·2·3·4회 기본 시각', () => {
  eq(C.slotTimes(1, 'any'), ['08:00']);
  eq(C.slotTimes(2, 'any'), ['08:00', '19:00']);
  eq(C.slotTimes(3, 'any'), ['08:00', '12:30', '18:30']);
  eq(C.slotTimes(4, 'any'), ['08:00', '12:30', '18:30', '22:00']);
});

T('B02 식전은 30분 앞당긴다', () => {
  eq(C.slotTimes(3, 'before'), ['07:30', '12:00', '18:00']);
});

T('B03 하루 3회 약 → 오늘 3건, 시각 오름차순', () => {
  const st = baseState([mkMed()]);
  const list = C.dosesForDate(st, TODAY);
  eq(list.length, 3);
  eq(list.map((d) => d.time), ['08:00', '12:30', '18:30']);
  eq(list[0].key, 'm1#0');
});

T('B04 하루 4회는 취침 슬롯 포함', () => {
  const st = baseState([mkMed({ timesPerDay: 4 })]);
  const list = C.dosesForDate(st, TODAY);
  eq(list.length, 4);
  eq(list[3].time, '22:00');
  eq(list[3].label, 'bed');
});

T('B05 복용 기간이 끝난 약은 오늘 목록에 없다', () => {
  const y = C.addDaysKey(TODAY, -1);
  const st = baseState([mkMed({ startDate: y, days: 1 })]);
  eq(C.dosesForDate(st, TODAY).length, 0);
});

T('B06 첫 복용은 허용', () => {
  const st = baseState([mkMed({ timesPerDay: 3 })]);
  const r = C.canTake(st, 'm1', 0, at(8, 5));
  eq(r.ok, true);
  eq(r.code, 'OK');
});

T('B07 같은 슬롯 재복용은 차단(ALREADY_TAKEN)', () => {
  const st = baseState([mkMed({ timesPerDay: 3 })]);
  C.takeDose(st, 'm1', 0, at(8, 5));
  const r = C.canTake(st, 'm1', 0, at(8, 10));
  eq(r.ok, false);
  eq(r.code, 'ALREADY_TAKEN');
});

T('B08 90분 안 다른 슬롯 복용은 차단(TOO_SOON)', () => {
  const st = baseState([mkMed({ timesPerDay: 3 })]);
  C.takeDose(st, 'm1', 0, at(8, 0));
  const r2 = C.canTake(st, 'm1', 1, at(8, 30));
  eq(r2.ok, false);
  eq(r2.code, 'TOO_SOON');
  eq(r2.minutes, 60);
});

T('B09 90분이 지나면 다음 슬롯 허용', () => {
  const st = baseState([mkMed({ timesPerDay: 3 })]);
  C.takeDose(st, 'm1', 0, at(8, 0));
  eq(C.canTake(st, 'm1', 1, at(13, 0)).ok, true);
});

T('B10 다른 약은 같은 시각에 각각 복용 가능', () => {
  const st = baseState([mkMed({ id: 'm1' }), mkMed({ id: 'm2', name: '다른정' })]);
  eq(C.takeDose(st, 'm1', 0, at(8, 0)).ok, true);
  eq(C.canTake(st, 'm2', 0, at(8, 5)).ok, true);
});

T('B11 어제 기록은 오늘 복용을 막지 않는다', () => {
  const st = baseState([mkMed({ timesPerDay: 1 })]);
  const y = C.addDaysKey(TODAY, -1);
  st.taken[y] = { 'm1#0': at(8, 0).getTime() };
  eq(C.canTake(st, 'm1', 0, at(8, 5)).ok, true);
});

T('B12 오늘 진행률 계산', () => {
  const st = baseState([mkMed({ timesPerDay: 3 })]);
  C.takeDose(st, 'm1', 0, at(8, 0));
  const s = C.dayStats(st, TODAY);
  eq(s.total, 3);
  eq(s.done, 1);
  eq(s.pct, 33);
});

T('B13 다음 복약은 남은 가장 이른 시간', () => {
  const st = baseState([mkMed({ timesPerDay: 3 })]);
  C.takeDose(st, 'm1', 0, at(8, 0));
  const nd = C.nextDose(st, at(9, 0));
  eq(nd.time, '12:30');
  eq(nd.slot, 1);
});

T('B14 오늘 모두 복용하면 내일 첫 복약을 안내', () => {
  const st = baseState([mkMed({ timesPerDay: 2, days: 7 })]);
  C.takeDose(st, 'm1', 0, at(8, 0));
  C.takeDose(st, 'm1', 1, at(19, 0));
  const nd = C.nextDose(st, at(19, 5));
  eq(!!nd.tomorrow, true);
  eq(nd.time, '08:00');
});

T('B15 리필: 7일 3회 중 6회 복용 → 5일치', () => {
  const st = baseState([mkMed({ timesPerDay: 3, days: 7 })]);
  st.taken[TODAY] = { 'm1#0': 1, 'm1#1': 2, 'm1#2': 3 };
  st.taken[C.addDaysKey(TODAY, -1)] = { 'm1#0': 1, 'm1#1': 2, 'm1#2': 3 };
  const r = C.refillInfo(st.meds[0], st, new Date());
  eq(r.totalDoses, 21);
  eq(r.daysLeft, 5);
  eq(r.level, 'soon');
});

T('B16 리필: 기록이 없어도 처방 일수는 줄어든다(달력 기준)', () => {
  const st = baseState([mkMed({ timesPerDay: 1, days: 14, startDate: C.addDaysKey(TODAY, -10) })]);
  const r = C.refillInfo(st.meds[0], st, new Date());
  eq(r.calendarLeft, 4);
  eq(r.daysLeft, 4);
  eq(r.level, 'soon');
});

T('B17 리필: 기간이 끝나면 end', () => {
  const st = baseState([mkMed({ timesPerDay: 1, days: 3, startDate: C.addDaysKey(TODAY, -5) })]);
  const r = C.refillInfo(st.meds[0], st, new Date());
  eq(r.daysLeft, 0);
  eq(r.level, 'end');
});

T('B18 미복용 판정: 1시간 지난 약만 포함', () => {
  const st = baseState([mkMed({ timesPerDay: 3 })]);
  const early = C.overdueDoses(st, at(8, 40), 60);
  eq(early.length, 0);
  const late = C.overdueDoses(st, at(9, 5), 60);
  eq(late.length, 1);
  eq(late[0].time, '08:00');
});

T('B19 등록되지 않은 약은 복용 기록 불가', () => {
  const st = baseState([]);
  const r = C.canTake(st, 'nope', 0, at(8, 0));
  eq(r.ok, false);
  eq(r.code, 'NO_MED');
});

T('B20 하루 4회 약의 복약 시각과 키', () => {
  const st = baseState([mkMed({ timesPerDay: 4 })]);
  const list = C.dosesForDate(st, TODAY);
  eq(list.map((d) => d.key), ['m1#0', 'm1#1', 'm1#2', 'm1#3']);
  eq(list.map((d) => d.time), ['08:00', '12:30', '18:30', '22:00']);
});

/* ================= C. 비상·보호자·내보내기·라이선스 ================= */
group = 'C';
T('C01 보호자 알림 문구(한국어)에 약·보호자·시간 포함', () => {
  C.setLang('ko');
  const st = baseState([mkMed({ name: '아모디핀정' })], { guardians: [{ name: '아들', email: 'a@b.c' }] });
  const dose = C.dosesForDate(st, TODAY)[0];
  const msg = C.ownerMessage(st, dose, at(9, 30));
  ok(msg.indexOf('아모디핀정') >= 0, '약 이름');
  ok(msg.indexOf('아들') >= 0, '보호자');
  ok(msg.indexOf('08:00') >= 0, '예정 시간');
  ok(msg.indexOf('보호자 알림') >= 0, '안내');
});

T('C02 보호자 알림 문구(영어) 전환', () => {
  C.setLang('en');
  const st = baseState([mkMed({ name: 'Amlodipine' })], { guardians: [{ name: 'Son' }] });
  const msg = C.ownerMessage(st, C.dosesForDate(st, TODAY)[0], at(9, 30));
  ok(/guardian alert/i.test(msg));
  ok(msg.indexOf('Amlodipine') >= 0);
  C.setLang('ko');
});

T('C03 발급한 라이선스 코드는 통과', () => {
  const code = C.makeLicense('PILOT');
  const r = C.validateLicense(code);
  eq(r.ok, true);
  eq(r.normalized, code);
});

T('C04 체크섬이 틀린 코드는 거절', () => {
  const code = C.makeLicense('PILOT');
  const broken = code.slice(0, -1) + (code.slice(-1) === 'A' ? 'B' : 'A');
  const r = C.validateLicense(broken);
  eq(r.ok, false);
  eq(r.code, 'CHECKSUM');
});

T('C05 소문자·접두사 없이 입력해도 정규화', () => {
  const code = C.makeLicense('PLUS');
  const r = C.validateLicense(code.toLowerCase().replace('cp-', ''));
  eq(r.ok, true);
  eq(r.normalized, code);
});

T('C06 형식이 아닌 코드는 FORMAT', () => {
  eq(C.validateLicense('hello').code, 'FORMAT');
  eq(C.validateLicense('').code, 'FORMAT');
});

T('C06b Gumroad 라이선스 키(8-8-8-8) 형식 인식', () => {
  const r = C.validateLicense('a1b2c3d4-e5f60718-9abcdef0-1234abcd');
  eq(r.ok, true);
  eq(r.kind, 'gumroad');
  eq(r.normalized, 'A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD');
  eq(C.gumroadKey(' A1B2C3D4_E5F60718_9ABCDEF0_1234ABCD '), 'A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD');
  eq(C.gumroadKey('CP-AAAA-AAAB'), '');
});

T('C06c Gumroad purchase 상태 판정: 환불·종료 거절, 유지 중 구독 허용', () => {
  eq(C.checkGumroadPurchase({ refunded: false, disputed: false }).ok, true);
  eq(C.checkGumroadPurchase({ refunded: true }).reason, 'revoked');
  eq(C.checkGumroadPurchase({ disputed: true }).reason, 'revoked');
  const future = new Date(Date.now() + 3 * 86400000).toISOString();
  const past = new Date(Date.now() - 3 * 86400000).toISOString();
  eq(C.checkGumroadPurchase({ subscription_cancelled_at: future }).ok, true);
  eq(C.checkGumroadPurchase({ subscription_cancelled_at: past }).reason, 'ended');
  eq(C.checkGumroadPurchase({ subscription_ended_at: past }).reason, 'ended');
  eq(C.checkGumroadPurchase({ subscription_failed_at: past }).reason, 'ended');
  eq(C.checkGumroadPurchase(null).reason, 'invalid');
});

await TA('C06d Gumroad 라이선스 API 검증: 성공 응답 + 요청 본문 확인', async () => {
  ok(C.GUMROAD_PRODUCT_ID && C.GUMROAD_PRODUCT_ID.indexOf('REPLACE') !== 0, 'product id not set');
  let seen = null;
  const fake = (url, opt) => {
    seen = { url, opt };
    return Promise.resolve({ json: () => Promise.resolve({ success: true, purchase: { email: 'buyer@example.com', refunded: false, disputed: false, subscription_cancelled_at: null } }) });
  };
  const r = await C.verifyGumroadLicense('a1b2c3d4-e5f60718-9abcdef0-1234abcd', fake);
  eq(r.ok, true);
  eq(r.email, 'buyer@example.com');
  eq(seen.url, 'https://api.gumroad.com/v2/licenses/verify');
  ok(seen.opt.body.indexOf('product_id=' + encodeURIComponent(C.GUMROAD_PRODUCT_ID)) === 0, 'product_id in body');
  ok(seen.opt.body.indexOf('license_key=A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD') > 0, 'license_key in body');
  ok(seen.opt.body.indexOf('increment_uses_count=false') > 0, 'no use count increment');
  eq(C.GUMROAD_URL, 'https://jkstudio2026.gumroad.com/l/carepill-plus');
  return 'ok';
});

await TA('C06e Gumroad 라이선스 API 검증: 잘못된 키·환불·네트워크 오류 구분', async () => {
  const invalid = () => Promise.resolve({ json: () => Promise.resolve({ success: false, message: 'That license does not exist for the provided product.' }) });
  eq((await C.verifyGumroadLicense('A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD', invalid)).reason, 'invalid');
  const refunded = () => Promise.resolve({ json: () => Promise.resolve({ success: true, purchase: { refunded: true } }) });
  eq((await C.verifyGumroadLicense('A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD', refunded)).reason, 'revoked');
  const offline = () => Promise.reject(new Error('network down'));
  eq((await C.verifyGumroadLicense('A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD', offline)).reason, 'network');
  eq((await C.verifyGumroadLicense('not-a-key', invalid)).reason, 'format');
});

T('C07 라이선스가 있으면 프리미엄', () => {
  const st = baseState([], { license: { key: 'CP-AAAA-AAAA', ok: true } });
  st.trialStart = new Date(Date.now() - 40 * 86400000).toISOString();
  eq(C.isPremium(st, new Date()), true);
});

T('C08 무료 체험 3일 사용 → 4일 남음', () => {
  const st = baseState([]);
  st.trialStart = new Date(Date.now() - 3 * 86400000).toISOString();
  const t = C.trialInfo(st, new Date());
  eq(t.daysLeft, 4);
  eq(t.active, true);
});

T('C09 체험 8일 경과 → 무료(체험 종료)', () => {
  const st = baseState([]);
  st.trialStart = new Date(Date.now() - 8 * 86400000).toISOString();
  eq(C.trialInfo(st, new Date()).daysLeft, 0);
  eq(C.isPremium(st, new Date()), false);
});

T('C10 CSV: 머리글·행 수·쉼표 인용', () => {
  const st = baseState([mkMed({ name: '아모디핀, 5mg', timesPerDay: 2, days: 2 })]);
  const csv = C.toCSV(st, new Date());
  const lines = csv.split('\r\n');
  ok(lines[0].indexOf('약이름') === 0, '헤더');
  eq(lines.length, 1 + 4);
  ok(csv.indexOf('"아모디핀, 5mg"') >= 0, '쉼표 인용');
});

T('C11 ICS: 이벤트 수·RRULE·VALARM', () => {
  const st = baseState([mkMed({ timesPerDay: 3, days: 5 })]);
  const ics = C.toICS(st, new Date());
  ok(ics.indexOf('BEGIN:VCALENDAR') === 0);
  ok(ics.indexOf('END:VCALENDAR') >= 0);
  eq((ics.match(/BEGIN:VEVENT/g) || []).length, 3);
  ok(ics.indexOf('RRULE:FREQ=DAILY;COUNT=5') >= 0);
  ok(ics.indexOf('BEGIN:VALARM') >= 0);
  ok(/DTSTART;TZID=Asia\/Seoul:\d{8}T080000/.test(ics));
});

T('C12 건강정보: 고혈압 맞춤 항목', () => {
  const tips = C.healthTips(['bp'], 'ko');
  eq(tips.length, 1);
  eq(tips[0].label, '고혈압');
  ok(tips[0].avoid.length >= 3);
  ok(tips[0].good.length >= 3);
  ok(tips[0].move.length >= 3);
});

T('C13 escapeHtml: 스크립트 문자열 무력화', () => {
  eq(C.escapeHtml('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  ok(C.escapeHtml('a"b\'c').indexOf('&quot;') >= 0);
});

T('C14 약이 없으면 ICS·CSV는 빈 문자열', () => {
  const st = baseState([]);
  eq(C.toICS(st, new Date()), '');
  eq(C.toCSV(st, new Date()), '');
});

/* ================= D. 정적 보안 검사 ================= */
group = 'D';
const manifest = readFileSync(join(root, 'manifest.json'), 'utf8');
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const appJs = readFileSync(join(root, 'src/app.js'), 'utf8');
const bodyHtml = readFileSync(join(root, 'src/body.html'), 'utf8');
function csp() {
  const m = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  return m ? m[1] : '';
}
function inlineOf(tag) {
  const re = new RegExp('<' + tag + '>([\\s\\S]*?)</' + tag + '>');
  const m = html.match(re);
  return m ? m[1] : '';
}

T('D01 innerHTML 대입 없음', () => {
  ok(!/\.innerHTML\s*=/.test(appJs), 'innerHTML assignment');
  ok(!/outerHTML\s*=/.test(appJs), 'outerHTML assignment');
  ok(!/insertAdjacentHTML/.test(appJs), 'insertAdjacentHTML');
});

T('D02 eval / new Function / document.write 없음', () => {
  ok(!/\beval\s*\(/.test(appJs));
  ok(!/new\s+Function\s*\(/.test(appJs));
  ok(!/document\.write/.test(appJs));
});

T('D03 인라인 이벤트 핸들러(on*=) 없음', () => {
  const all = html;
  const m = all.match(/\son[a-z]+\s*=/gi);
  ok(!m, 'found ' + (m || []).join(','));
});

T('D04 style 속성 인라인 스타일 없음', () => {
  ok(!/\sstyle="/.test(html), 'inline style attr');
});

T('D05 CSP에 unsafe-inline/eval 없음', () => {
  const c = csp();
  ok(c.length > 0, 'CSP missing');
  ok(c.indexOf("'unsafe-inline'") < 0);
  ok(c.indexOf("'unsafe-eval'") < 0);
  ok(/default-src 'none'/.test(c), "default-src none");
});

T('D06 script SHA-256 해시가 실제 인라인 스크립트와 일치', () => {
  const c = csp();
  const m = c.match(/script-src 'sha256-([^']+)'/);
  ok(m, 'script hash missing');
  const actual = createHash('sha256').update(inlineOf('script'), 'utf8').digest('base64');
  eq(actual, m[1]);
});

T('D07 style SHA-256 해시가 실제 인라인 스타일과 일치', () => {
  const c = csp();
  const m = c.match(/style-src 'sha256-([^']+)'/);
  ok(m, 'style hash missing');
  const actual = createHash('sha256').update(inlineOf('style'), 'utf8').digest('base64');
  eq(actual, m[1]);
});

T('D08 코드·문서에 API 키 평문 없음', () => {
  const all = html + manifest + sw;
  const pats = [/gsk_[A-Za-z0-9]{10,}/, /AIza[0-9A-Za-z_-]{20,}/, /sk-[A-Za-z0-9]{20,}/, /AKIA[0-9A-Z]{12,}/, /xoxb-[0-9]/];
  pats.forEach((p) => ok(!p.test(all), 'key pattern ' + p));
});

T('D09 BYK 등 회사명 노출 없음', () => {
  const all = (html + manifest + sw).toUpperCase();
  ok(all.indexOf('BYK') < 0, 'BYK found');
});

T('D10 http:// 외부 리소스·외부 스크립트 없음', () => {
  ok(!/src="http:/.test(html));
  ok(!/<script[^>]+src=/.test(html), 'external script');
  const c = csp();
  const cs = (c.match(/connect-src ([^;]+)/) || [])[1] || '';
  const allowedHosts = cs.split(/\s+/).filter((x) => x.indexOf('https://') === 0).map((x) => x.slice(8));
  const links = (html.match(/https?:\/\/[^"'\s]+/g) || []).map((u) => u.replace(/[;,)\]]+$/, ''));
  links.forEach((u) => {
    const host = u.replace(/^https?:\/\//, '').split('/')[0];
    const okHost = allowedHosts.indexOf(host) >= 0 || host === 'gumroad.com' || host.endsWith('.gumroad.com') || host === 'www.w3.org';
    ok(okHost, 'unexpected url ' + u);
  });
});

T('D11 저장 키 이름이 앱 접두사로 묶여 있음', () => {
  ok(/carepill\.state\.v1/.test(appJs));
  ok(/carepill\.apikey\.v1/.test(appJs));
  ok(!/localStorage\.setItem\('token/.test(appJs));
});

T('D12 CSP에 base-uri/form-action/object-src 차단', () => {
  const c = csp();
  ok(c.indexOf("base-uri 'none'") >= 0);
  ok(c.indexOf("form-action 'none'") >= 0);
  ok(c.indexOf("object-src 'none'") >= 0);
});

T('D13 API 키는 기기 저장소에서만 읽는다', () => {
  ok(/localStorage\.getItem\(LS_KEY\)/.test(appJs));
  ok(!/apiKey\s*[:=]\s*['"][A-Za-z0-9_-]{16,}/.test(appJs));
  ok(!/<input[^>]+id="apiKey"[^>]+value=/.test(bodyHtml));
});

T('D14 manifest: 이름·start_url·192/512 아이콘·standalone', () => {
  const m = JSON.parse(manifest);
  eq(m.start_url, './');
  eq(m.display, 'standalone');
  eq(m.theme_color, '#0d9b74');
  const sizes = m.icons.map((i) => i.sizes);
  ok(sizes.indexOf('192x192') >= 0);
  ok(sizes.indexOf('512x512') >= 0);
  ok(m.icons.some((i) => i.purpose && i.purpose.indexOf('maskable') >= 0));
});

T('D15 sw.js: 셸 캐시·앱 범위 제한·외부 요청 미처리', () => {
  ok(/carepill-shell-v\d+/.test(sw));
  ok(sw.indexOf('self.registration.scope') >= 0);
  ok(/url\.origin !== self\.location\.origin/.test(sw));
  ok(/skipWaiting/.test(sw));
});

T('D16 인라인 스크립트는 1개·인라인 스타일 1개뿐', () => {
  eq((html.match(/<script/g) || []).length, 1);
  eq((html.match(/<style/g) || []).length, 1);
});


group = 'C';
T('C15 문자 URI: 번호 정규화 + 본문 인코딩', () => {
  const uri = C.buildContactUri('sms', { phone: '010-1234-5678' }, '', '약 드실 시간이에요');
  ok(uri.indexOf('sms:01012345678?body=') === 0, uri);
  ok(decodeURIComponent(uri.split('body=')[1]) === '약 드실 시간이에요');
});

T('C16 메일 URI: 수신자·제목·본문 인코딩', () => {
  const uri = C.buildContactUri('mail', { email: 'son@example.com' }, '[CarePill] 미복용 알림', '본문 내용');
  ok(uri.indexOf('mailto:son%40example.com?subject=') === 0, uri);
  ok(uri.indexOf('&body=') > 0);
  eq(decodeURIComponent(uri.split('&body=')[1]), '본문 내용');
});

/* ---------- 국내 파일럿 신청 · 보호자 웹훅 기본값 ---------- */
const doc = w.document;
const calls = [];
let fetchImpl = () => Promise.resolve({ json: () => Promise.resolve({ ok: true }) });
w.fetch = (url, opt) => { calls.push({ url, opt }); return fetchImpl(url, opt); };
const tick = () => new Promise((r) => setTimeout(r, 30));

T('C17 파일럿 신청 폼이 요금제 화면에 있다', () => {
  ['pilotName', 'pilotEmail', 'pilotPlan', 'btnPilotSubmit', 'pilotState'].forEach((id) => {
    ok(doc.getElementById(id), 'missing #' + id);
  });
  ok(C.SERVER_URL.indexOf('https://script.google.com/macros/s/') === 0);
  ok(C.SERVER_URL.slice(-5) === '/exec');
  eq(C.PILOT_PLANS[0].amountKrw, 9900);
});

await TA('C18 입금자명·이메일이 틀리면 서버로 보내지 않는다', async () => {
  calls.length = 0;
  doc.getElementById('pilotName').value = '홍';
  doc.getElementById('pilotEmail').value = 'not-an-email';
  doc.getElementById('btnPilotSubmit').click();
  await tick();
  eq(calls.length, 0, 'fetch count');
  ok(doc.getElementById('pilotState').textContent.indexOf('입금자명과 이메일') >= 0);
});

await TA('C19 신청하면 action=pilot_request 로 9,900원을 보낸다', async () => {
  calls.length = 0;
  fetchImpl = () => Promise.resolve({ json: () => Promise.resolve({ ok: true, requestId: 10007 }) });
  doc.getElementById('pilotName').value = '홍길동';
  doc.getElementById('pilotEmail').value = 'buyer@example.com';
  doc.getElementById('btnPilotSubmit').click();
  await tick();
  eq(calls.length, 1, 'fetch count');
  eq(calls[0].url, C.SERVER_URL);
  eq(calls[0].opt.method, 'POST');
  const body = JSON.parse(calls[0].opt.body);
  eq(body.action, 'pilot_request');
  eq(body.app, 'CarePill');
  eq(body.plan, 'monthly');
  eq(body.amountKrw, 9900);
  eq(body.depositorName, '홍길동');
  eq(body.email, 'buyer@example.com');
  ok(doc.getElementById('pilotState').textContent.indexOf('buyer@example.com') >= 0);
  ok(doc.getElementById('pilotState').className.indexOf('ok') >= 0);
});

await TA('C20 서버가 거절하면 오류 문구를 보여 준다', async () => {
  calls.length = 0;
  fetchImpl = () => Promise.resolve({ json: () => Promise.resolve({ ok: false, error: 'AMOUNT_MISMATCH' }) });
  doc.getElementById('pilotName').value = '김철수';
  doc.getElementById('pilotEmail').value = 'kim@example.com';
  doc.getElementById('btnPilotSubmit').click();
  await tick();
  ok(doc.getElementById('pilotState').className.indexOf('err') >= 0);
  ok(doc.getElementById('btnPilotSubmit').disabled === false, 'button re-enabled');
});

await TA('C21 웹훅 칸이 비어 있어도 기본 서버로 보호자 알림을 보낸다', async () => {
  calls.length = 0;
  fetchImpl = () => Promise.resolve({ json: () => Promise.resolve({ ok: true }) });
  const btnAdd = doc.getElementById('btnAddGuardian');
  if (doc.getElementById('guardianForm').hidden) btnAdd.click();
  doc.getElementById('gName').value = '아들';
  doc.getElementById('gEmail').value = 'son@example.com';
  doc.getElementById('btnSaveGuardian').click();
  doc.getElementById('webhook').value = '';
  doc.getElementById('btnTestAlert').click();
  await tick();
  const last = calls[calls.length - 1];
  ok(last, 'no fetch');
  eq(last.url, C.SERVER_URL);
  const body = JSON.parse(last.opt.body);
  eq(body.action, 'caregiver_alert');
  eq(body.to, 'son@example.com');
  ok(body.subject.indexOf('[CarePill]') === 0);
});

await TA('C22 사용자가 넣은 웹훅 주소가 있으면 그 주소를 쓴다', async () => {
  calls.length = 0;
  doc.getElementById('webhook').value = 'https://example.com/hook';
  doc.getElementById('webhook').dispatchEvent(new w.Event('change'));
  doc.getElementById('btnTestAlert').click();
  await tick();
  const last = calls[calls.length - 1];
  ok(last);
  eq(last.url, 'https://example.com/hook');
});

group = 'D';
/* ---------- write results ---------- */
const total = results.length;
const passed = results.filter((r) => r.ok).length;
const groupCounts = {};
results.forEach((r) => {
  groupCounts[r.group] = groupCounts[r.group] || { total: 0, pass: 0 };
  groupCounts[r.group].total++;
  if (r.ok) groupCounts[r.group].pass++;
});
const out = { suite: 'node-logic', total, passed, failed: total - passed, groupCounts, results };
writeFileSync(join(here, 'results-node.json'), JSON.stringify(out, null, 2), 'utf8');

results.forEach((r) => {
  if (!r.ok) console.log('FAIL [' + r.group + '] ' + r.name + ' — ' + r.detail);
});
console.log('NODE RESULT: ' + passed + '/' + total + ' ' + JSON.stringify(groupCounts));
w.close();
process.exit(passed === total ? 0 : 1);
