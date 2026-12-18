#!/usr/bin/env python3
"""배포된 라이브 앱 E2E 검증 (GitHub Pages 실서버)
   실행: python3 tests/live_e2e.py [URL]  → tests/results-live.json"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = (sys.argv[1] if len(sys.argv) > 1 else "https://jk2015byk-hue.github.io/JK/care-pill/").rstrip("/") + "/"
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"

results, console_errors, page_errors = [], [], []


def T(name, fn):
    try:
        d = fn()
        results.append({"group": "L", "name": name, "ok": True, "detail": str(d or "")})
    except Exception as e:
        results.append({"group": "L", "name": name, "ok": False, "detail": str(e)[:300]})
        print("FAIL", name, "—", str(e)[:200])


def ok(c, m=""):
    if not c:
        raise AssertionError(m or "assertion failed")


def no_hscroll(page):
    sw = page.evaluate("document.documentElement.scrollWidth")
    cw = page.evaluate("document.documentElement.clientWidth")
    ok(sw <= cw + 1, f"{sw}>{cw}")
    return f"{sw}/{cw}"


def download_of(page, sel):
    with page.expect_download(timeout=15000) as info:
        page.click(sel)
    return info.value


with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"], executable_path=CHROME)
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                        locale="ko-KR", timezone_id="Asia/Seoul", accept_downloads=True)
    pg = ctx.new_page()
    pg.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: page_errors.append(str(e)))
    resp = pg.goto(URL, wait_until="load")
    pg.wait_for_timeout(1200)

    T("L01 라이브 URL HTTP 200 · CarePill 제목", lambda: (
        ok(resp.status == 200, str(resp.status)),
        ok("CarePill" in pg.title(), pg.title()),
        f"{resp.status} {pg.title()}"))

    T("L02 라이브 콘솔 오류·CSP 위반 0건", lambda: (
        ok(not page_errors, str(page_errors[:2])),
        ok(not [e for e in console_errors if "Content Security Policy" in e],
           str([e for e in console_errors if "Content Security Policy" in e][:2])),
        f"console={len(console_errors)} pageerror={len(page_errors)}"))

    T("L03 라이브 인라인 스크립트 실행(CSP 해시 일치)", lambda: (
        ok(pg.evaluate("typeof window.CarePillCore") == "object"),
        ok(pg.inner_text("#heroDate").strip() != ""),
        pg.inner_text("#heroDate")))

    def manifest_live():
        m = pg.request.get(URL + "manifest.json")
        ok(m.status == 200, m.status)
        ok(m.json()["start_url"] == "./")
        ok(any(i["sizes"] == "512x512" for i in m.json()["icons"]))
        return "manifest ok"
    T("L04 manifest·아이콘 200", manifest_live)

    def icons_live():
        a = pg.evaluate("() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'icon-192.png'; })")
        b2 = pg.evaluate("() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'icon-512.png'; })")
        ok(a == 192, a)
        ok(b2 == 512, b2)
        return "icons ok"
    T("L05 아이콘 192/512 실제 로드", icons_live)

    T("L06 서비스워커 등록·활성 (실서버 범위)", lambda: (
        pg.evaluate("() => navigator.serviceWorker.ready.then(() => true)"),
        pg.wait_for_function("() => navigator.serviceWorker.controller !== null", timeout=15000),
        pg.evaluate("navigator.serviceWorker.controller.scriptURL")))

    T("L07 설치 버튼 노출(beforeinstallprompt) 후 prompt 호출", lambda: (
        pg.evaluate("""() => { window.__p=0; const e=new Event('beforeinstallprompt');
            e.prompt=()=>{window.__p++;}; e.userChoice=Promise.resolve({outcome:'accepted'});
            window.dispatchEvent(e); }"""),
        pg.wait_for_timeout(200),
        ok(pg.is_visible("#btnInstall"), "hidden"),
        pg.click("#btnInstall"),
        pg.wait_for_timeout(250),
        ok(pg.evaluate("window.__p") == 1, "prompt not called"),
        "prompted"))

    def live_add_take():
        pg.click("#btnAddManual")
        pg.wait_for_timeout(300)
        pg.fill("#dn0", "라이브검증정 5mg")
        pg.click("#btnSaveDrugs")
        pg.wait_for_timeout(500)
        pg.click("#btnTake")
        pg.wait_for_timeout(400)
        st = json.loads(pg.evaluate("localStorage.getItem('carepill.state.v1')"))
        ok(len(st["meds"]) == 1, f"meds={len(st['meds'])}")
        ok(len(st["taken"]) > 0, "no record")
        return pg.inner_text("#heroSub")
    T("L08 라이브 등록 → 먹었어요 → 기록 저장", live_add_take)

    def live_exports():
        pg.click('.tabbar button[data-view="meds"]')
        pg.wait_for_timeout(300)
        d1 = download_of(pg, "#btnCsv")
        ok(d1.suggested_filename.endswith(".csv"), d1.suggested_filename)
        d2 = download_of(pg, "#btnIcs")
        ok(d2.suggested_filename.endswith(".ics"), d2.suggested_filename)
        return d1.suggested_filename + " / " + d2.suggested_filename
    T("L09 라이브 CSV·ICS 다운로드", live_exports)

    T("L10 라이브 오프라인 재방문", lambda: (
        pg.evaluate("() => navigator.serviceWorker.ready.then(() => true)"),
        pg.reload(wait_until="load"),
        pg.wait_for_timeout(600),
        ctx.set_offline(True),
        pg.reload(wait_until="domcontentloaded"),
        pg.wait_for_timeout(800),
        ok(pg.is_visible("#view-home"), "offline home missing"),
        ctx.set_offline(False),
        "offline ok"))

    T("L11 390px 가로 스크롤 없음", lambda: no_hscroll(pg))

    def live_gumroad_link():
        pg.click('.tabbar button[data-view="guard"]')
        pg.wait_for_timeout(250)
        pg.click("#btnBuyUsd")
        pg.wait_for_timeout(300)
        ok(pg.is_visible("#modalPay"), "modalPay hidden")
        href = pg.get_attribute("#btnGumroad", "href")
        ok(href == "https://jkstudio2026.gumroad.com/l/carepill-plus", str(href))
        pg.click("#modalPay [data-close='modalPay']")
        pg.wait_for_timeout(200)
        return href
    T("L12 라이브 결제 모달 → Gumroad 상품 링크", live_gumroad_link)

    b.close()

total, passed = len(results), sum(1 for r in results if r["ok"])
out = {"suite": "live-e2e", "url": URL, "total": total, "passed": passed,
       "failed": total - passed, "consoleErrors": console_errors[:5], "pageErrors": page_errors[:5],
       "results": results}
with open(os.path.join(ROOT, "tests", "results-live.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
print(f"LIVE RESULT: {passed}/{total} — {URL}")
sys.exit(0 if passed == total else 1)
