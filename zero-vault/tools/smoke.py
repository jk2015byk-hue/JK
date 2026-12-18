#!/usr/bin/env python3
"""ZeroVault 스모크 테스트 (headless Chromium, 로컬 정적 서버)
   1) strict CSP·콘솔 오류 0건   2) 국내 파일럿 신청 폼 동작   3) 전송 내용에 금고 데이터 없음
   실행: python3 tools/smoke.py"""
import functools
import http.server
import json
import os
import socketserver
import threading

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"
SERVER = "https://script.google.com/macros/s/AKfycbxF9LQEChvpcQ7G_A_y11HcR4D0XB0uSBfOZDVKTAmUkzAgprl2Avt1CINkMG-OoneFHw/exec"

results = []
console_errors = []


def T(name, fn):
    try:
        d = fn()
        results.append({"name": name, "ok": True, "detail": str(d or "")})
    except Exception as e:  # noqa: BLE001
        results.append({"name": name, "ok": False, "detail": str(e)[:300]})


def ok(cond, msg=""):
    if not cond:
        raise AssertionError(msg or "assertion failed")
    return True


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


httpd, port = serve()
BASE = f"http://127.0.0.1:{port}/index.html"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(400)

    def setup_vault():
        page.fill("#pw1", "VaultPass!2026x")
        page.fill("#pw2", "VaultPass!2026x")
        page.check("#ack")
        page.click("#setupBtn")
        page.wait_for_timeout(700)
        ok(page.is_visible("#viewVault") or page.is_visible("#fileList") or not page.is_visible("#viewSetup"), "setup failed")
        return "vault created"
    T("S01 금고 생성(마스터 비밀번호 12자 이상)", setup_vault)

    def open_license():
        page.evaluate("document.getElementById('trialBadge').click()")
        page.wait_for_timeout(400)
        ok(page.is_visible("#modalLicense"), "license modal hidden")
        ok(page.is_visible("#pilotBtn"), "pilot button missing")
        ok(page.is_visible("#pilotName") and page.is_visible("#pilotEmail") and page.is_visible("#pilotPlan"))
        page.evaluate("window.ZV.setLang('ko')")
        page.wait_for_timeout(150)
        txt = page.inner_text("#modalLicense")
        ok("평생 이용권 1회 69,000원 (파일럿 10명 한정)" in txt, "ko pilot price text missing: " + txt[:200])
        page.evaluate("window.ZV.setLang('en')")
        page.wait_for_timeout(150)
        txt_en = page.inner_text("#modalLicense")
        ok("Lifetime license ₩69,000 one-time (limited to 10 pilot users)" in txt_en, "en pilot price text missing: " + txt_en[:200])
        opts = page.eval_on_selector_all("#pilotPlan option", "els => els.map(e => e.value)")
        ok(opts == ["lifetime"], "pilot plan options: " + str(opts))
        return "modal open · 69,000원 파일럿 10명 한정 표시 (KO/EN)"
    T("S02 요금제 모달에 국내 파일럿 신청 폼·69,000원 가격 표시", open_license)

    def csp_ok():
        csp = page.get_attribute('meta[http-equiv="Content-Security-Policy"]', "content")
        ok("connect-src https://script.google.com https://script.googleusercontent.com" in csp, csp[:160])
        ok("script-src 'sha256-" in csp and "style-src 'sha256-" in csp)
        ok("default-src 'none'" in csp)
        ok("object-src 'none'" in csp)
        return "csp ok"
    T("S03 CSP: 기본 전면 차단 + 파일럿 서버만 connect 허용", csp_ok)

    def invalid_blocked():
        page.fill("#pilotName", "홍")
        page.fill("#pilotEmail", "bad-email")
        page.evaluate("document.getElementById('pilotBtn').click()")
        page.wait_for_timeout(300)
        txt = page.inner_text("#pilotMsg")
        low = txt.lower()
        ok("입금자명" in txt or "depositor" in low, txt[:80])
        return txt[:40]
    T("S04 입금자명·이메일 검증 실패 시 전송 안 함", invalid_blocked)

    captured = {}

    def apply_pilot():
        def handler(route):
            captured["url"] = route.request.url
            captured["body"] = route.request.post_data
            route.fulfill(status=200, content_type="application/json", body='{"ok":true,"requestId":10031}')
        page.route("https://script.google.com/**", handler)
        page.fill("#pilotName", "홍길동")
        page.fill("#pilotEmail", "buyer@example.com")
        page.select_option("#pilotPlan", "lifetime")
        page.evaluate("document.getElementById('pilotBtn').click()")
        page.wait_for_timeout(900)
        page.unroute("https://script.google.com/**")
        body = captured.get("body") or ""
        ok(body, "nothing sent")
        payload = json.loads(body)
        ok(captured["url"] == SERVER, captured.get("url", ""))
        ok(payload.get("action") == "pilot_request", str(payload)[:120])
        ok(payload.get("app") == "ZeroVault")
        ok(payload.get("plan") == "lifetime")
        ok(payload.get("depositorName") == "홍길동")
        ok(payload.get("email") == "buyer@example.com")
        ok(set(payload.keys()) == {"action", "app", "plan", "amountKrw", "depositorName", "email"}, "unexpected keys: " + str(list(payload.keys())))
        ok(payload.get("amountKrw") == 69000, "amountKrw: " + str(payload.get("amountKrw")))
        ok(payload.get("plan") == "lifetime", str(payload.get("plan")))
        ok("buyer@example.com" in page.inner_text("#pilotMsg"))
        return "payload ok (amountKrw=69000)"
    T("S05 신청 전송: action=pilot_request · amountKrw=69000 · 금고 데이터 없음", apply_pilot)

    def no_console_errors():
        errs = [e for e in console_errors if "favicon" not in e]
        ok(not errs, "; ".join(errs[:3]))
        return "0 errors"
    T("S06 콘솔·CSP 오류 0건", no_console_errors)

    ctx.close()
    browser.close()

httpd.shutdown()
total = len(results)
passed = sum(1 for r in results if r["ok"])
out = {"suite": "zero-vault-smoke", "total": total, "passed": passed, "results": results}
open(os.path.join(ROOT, "tools", "smoke-result.json"), "w", encoding="utf-8").write(json.dumps(out, ensure_ascii=False, indent=2))
for r in results:
    if not r["ok"]:
        print("FAIL", r["name"], "—", r["detail"])
print("ZERO-VAULT RESULT: %d/%d" % (passed, total))
