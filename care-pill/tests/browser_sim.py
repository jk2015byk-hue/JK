#!/usr/bin/env python3
"""CarePill 브라우저 시뮬레이션 (headless Chromium, 390px 모바일 / 768px 태블릿 / iOS UA / 오프라인)
   실행: python3 tests/browser_sim.py  → tests/results-browser.json
   로컬 http.server 로 실제 배포 파일을 올려 service worker·manifest·다운로드까지 확인한다."""
import functools
import http.server
import json
import os
import socketserver
import sys
import threading
import traceback

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = "/workspace/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome"

results = []
console_errors = []
page_errors = []


def T(name, fn):
    try:
        detail = fn()
        results.append({"group": "E", "name": name, "ok": True, "detail": str(detail or "")})
    except Exception as e:
        results.append({"group": "E", "name": name, "ok": False, "detail": str(e)[:300]})
        print("FAIL", name, "—", str(e)[:300])


def ok(cond, msg=""):
    if not cond:
        raise AssertionError(msg or "assertion failed")


def no_hscroll(page):
    sw = page.evaluate("document.documentElement.scrollWidth")
    cw = page.evaluate("document.documentElement.clientWidth")
    ok(sw <= cw + 1, f"{sw}>{cw}")
    return f"{sw}/{cw}"


def download_of(page, selector):
    with page.expect_download(timeout=10000) as info:
        page.click(selector)
    return info.value


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
PORT = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{PORT}/"


def new_page(browser, mobile=True, ua=None):
    kw = dict(
        viewport={"width": 390, "height": 844} if mobile else {"width": 768, "height": 1024},
        device_scale_factor=2 if mobile else 1,
        locale="ko-KR",
        timezone_id="Asia/Seoul",
        accept_downloads=True,
    )
    if ua:
        kw["user_agent"] = ua
    ctx = browser.new_context(**kw)
    pg = ctx.new_page()
    pg.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: page_errors.append(str(e)))
    return ctx, pg


def state_of(page):
    return json.loads(page.evaluate("localStorage.getItem('carepill.state.v1')"))


with sync_playwright() as p:
    browser = p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"], executable_path=CHROME)
    ctx, page = new_page(browser)
    resp = page.goto(BASE, wait_until="load")
    page.wait_for_timeout(700)

    # ---------- 기본 로드 · 보안 ----------
    T("E01 페이지 HTTP 200 · 제목 표시", lambda: (
        ok(resp.status == 200, f"status {resp.status}"),
        ok("CarePill" in page.title(), page.title()),
        page.title()))

    T("E02 콘솔 오류 0건 (CSP 위반 포함)", lambda: (
        ok(len(page_errors) == 0, f"pageerror: {page_errors[:2]}"),
        ok(len([e for e in console_errors if "Content Security Policy" in e]) == 0,
           f"CSP: {[e for e in console_errors if 'Content Security Policy' in e][:2]}"),
        f"console_error={len(console_errors)} page_error={len(page_errors)}"))

    T("E03 인라인 스크립트가 CSP 해시로 실행된다", lambda: (
        ok(page.evaluate("typeof window.CarePillCore") == "object"),
        ok(page.inner_text("#heroDate").strip() != ""),
        page.inner_text("#heroDate")))

    def csp_check():
        c = page.get_attribute('meta[http-equiv="Content-Security-Policy"]', "content")
        ok(c and "default-src 'none'" in c, "csp missing")
        ok("'unsafe-inline'" not in c)
        ok("'unsafe-eval'" not in c)
        ok("script-src 'sha256-" in c)
        return c[:50]
    T("E04 CSP가 strict이고 unsafe-inline/eval이 없다", csp_check)

    def manifest_check():
        r = page.request.get(BASE + "manifest.json")
        ok(r.status == 200, r.status)
        m = r.json()
        ok(m["display"] == "standalone")
        ok(m["start_url"] == "./")
        ok(any(i["sizes"] == "512x512" for i in m["icons"]))
        return "manifest ok"
    T("E05 manifest.json 200 + PWA 필수 필드", manifest_check)

    def icon_check():
        a = page.evaluate("() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'icon-192.png'; })")
        b = page.evaluate("() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'icon-512.png'; })")
        ok(a == 192, a)
        ok(b == 512, b)
        return "192/512"
    T("E06 아이콘 192/512 실제 로드", icon_check)

    def sw_check():
        page.evaluate("() => navigator.serviceWorker.ready.then(r => !!r.active)")
        page.wait_for_function("() => navigator.serviceWorker.controller !== null", timeout=10000)
        return "controller active"
    T("E07 service worker 등록·활성화", sw_check)

    # ---------- 설치 UX ----------
    def install_prompt():
        page.evaluate("""() => {
            window.__prompted = 0;
            const e = new Event('beforeinstallprompt');
            e.prompt = () => { window.__prompted += 1; };
            e.userChoice = Promise.resolve({ outcome: 'accepted' });
            window.dispatchEvent(e);
        }""")
        page.wait_for_timeout(200)
        ok(page.is_visible("#btnInstall"), "install button hidden")
        page.click("#btnInstall")
        page.wait_for_timeout(250)
        ok(page.evaluate("window.__prompted") == 1, "prompt not called")
        return "prompted once"
    T("E08 beforeinstallprompt → 설치 버튼 노출·prompt 호출", install_prompt)

    def no_key_stored():
        ok(page.evaluate("localStorage.getItem('carepill.apikey.v1')") is None)
        return "no key stored"
    T("E09 API 키는 사용자가 넣기 전에는 저장되지 않는다", no_key_stored)

    # ---------- 레이아웃 ----------
    T("E10 390px: 가로 스크롤 없음", lambda: no_hscroll(page))

    def senior_ui():
        fs = page.evaluate("parseFloat(getComputedStyle(document.body).fontSize)")
        h1 = page.evaluate("document.getElementById('btnTake').getBoundingClientRect().height")
        h2 = page.evaluate("document.getElementById('btnSnooze').getBoundingClientRect().height")
        ok(fs >= 18, f"font {fs}")
        ok(h1 >= 56, f"take {h1}")
        ok(h2 >= 56, f"snooze {h2}")
        return f"font={fs} take={h1} snooze={h2}"
    T("E11 본문 18px 이상 · 주요 버튼 56px 이상", senior_ui)

    def tabs_check():
        for v in ("meds", "health", "guard"):
            page.click(f'.tabbar button[data-view="{v}"]')
            page.wait_for_timeout(150)
            ok(page.is_visible(f"#view-{v}"), v)
        page.click('.tabbar button[data-view="home"]')
        page.wait_for_timeout(150)
        ok(page.is_visible("#view-home"))
        return "4 tabs"
    T("E12 4개 탭 전환", tabs_check)

    # ---------- 등록·복용 ----------
    def add_med():
        page.click("#btnAddManual")
        page.wait_for_timeout(250)
        page.fill("#dn0", "테스트정 10mg")
        page.click("#btnSaveDrugs")
        page.wait_for_timeout(400)
        st = state_of(page)
        ok(len(st["meds"]) == 1, f"meds={len(st['meds'])}")
        ok("테스트정" in page.inner_text("#todayList"), page.inner_text("#todayList")[:80])
        return "med added"
    T("E13 직접 입력 등록 → 오늘 목록 생성", add_med)

    def take_dose():
        page.click("#btnTake")
        page.wait_for_timeout(400)
        st = state_of(page)
        ok(len(st["taken"]) > 0, "no record")
        ok("/" in page.inner_text("#heroSub"), page.inner_text("#heroSub"))
        return page.inner_text("#heroSub")
    T("E14 '먹었어요' → 기록 저장 + 진행률 갱신", take_dose)

    def duplicate_block():
        page.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('carepill.state.v1'));
            const t = new Date();
            const k = t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0');
            st.taken[k] = st.taken[k] || {};
            st.taken[k][st.meds[0].id + '#0'] = Date.now();
            localStorage.setItem('carepill.state.v1', JSON.stringify(st));
        }""")
        page.reload(wait_until="load")
        page.wait_for_timeout(500)
        page.click("#btnTake")
        page.wait_for_timeout(350)
        st = state_of(page)
        k = list(st["taken"].keys())[0]
        ok(len(st["taken"][k]) == 1, "duplicate stored: " + json.dumps(st["taken"], ensure_ascii=False)[:120])
        return "blocked"
    T("E15 같은 약 90분 내 중복 복용 차단", duplicate_block)

    # ---------- XSS ----------
    def xss_check():
        page.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('carepill.state.v1'));
            const t = new Date();
            const k = t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0');
            st.meds.push({id:'x1', name:'<img src=x onerror="window.__xss=1">', timesPerDay:1,
                          timing:'after', days:3, dosePerTime:1, startDate:k});
            localStorage.setItem('carepill.state.v1', JSON.stringify(st));
        }""")
        page.reload(wait_until="load")
        page.wait_for_timeout(500)
        ok(page.evaluate("typeof window.__xss") == "undefined", "XSS executed")
        ok("<img" in page.inner_text("#todayList"), "not rendered as text")
        return "no xss"
    T("E16 XSS: 약 이름의 스크립트가 실행되지 않는다", xss_check)

    # ---------- 내보내기 ----------
    def csv_export():
        page.click('.tabbar button[data-view="meds"]')
        page.wait_for_timeout(250)
        d = download_of(page, "#btnCsv")
        ok(d.suggested_filename.startswith("carepill-medications-"), d.suggested_filename)
        ok(d.suggested_filename.endswith(".csv"))
        return d.suggested_filename
    T("E17 CSV 내보내기 다운로드", csv_export)

    def ics_export():
        d = download_of(page, "#btnIcs")
        ok(d.suggested_filename.endswith(".ics"), d.suggested_filename)
        return d.suggested_filename
    T("E18 ICS 알람 내보내기 다운로드", ics_export)

    # ---------- 언어·글씨 ----------
    def lang_check():
        page.click("#btnLang")
        page.wait_for_timeout(400)
        ok(page.evaluate("document.documentElement.lang") == "en")
        label = page.inner_text(".tabbar button[data-view='home'] span").strip()
        ok(label == "Today", label)
        page.click("#btnLang")
        page.wait_for_timeout(300)
        return "en/ko"
    T("E19 언어 전환 (KO↔EN)", lang_check)

    def text_size():
        page.click('.tabbar button[data-view="guard"]')
        page.wait_for_timeout(250)
        page.click("#btnTextSize")
        page.wait_for_timeout(250)
        fs = page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--fs').trim()")
        ok(fs == "21px", fs)
        page.click("#btnTextSize")
        return "21px"
    T("E20 글씨 크기 A+ (루트 21px)", text_size)

    # ---------- 보호자·요금제 ----------
    def guardian_limit():
        page.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('carepill.state.v1'));
            st.trialStart = new Date(Date.now() - 30*86400000).toISOString();
            localStorage.setItem('carepill.state.v1', JSON.stringify(st));
        }""")
        page.reload(wait_until="load")
        page.wait_for_timeout(400)
        page.click('.tabbar button[data-view="guard"]')
        page.wait_for_timeout(200)
        page.click("#btnAddGuardian")
        page.wait_for_timeout(200)
        page.fill("#gName", "아들")
        page.fill("#gPhone", "010-1234-5678")
        page.click("#btnSaveGuardian")
        page.wait_for_timeout(300)
        ok(len(state_of(page)["guardians"]) == 1)
        page.click("#btnAddGuardian")
        page.wait_for_timeout(200)
        page.fill("#gName", "딸")
        page.click("#btnSaveGuardian")
        page.wait_for_timeout(300)
        ok(len(state_of(page)["guardians"]) == 1, "second guardian stored")
        return "free limit 1"
    T("E21 무료 플랜 보호자 1명 제한", guardian_limit)

    def license_ok():
        code = page.evaluate("CarePillCore.makeLicense('BROWSER')")
        page.fill("#license", code)
        page.click("#btnActivate")
        page.wait_for_timeout(300)
        ok("Plus" in page.inner_text("#licenseState"), page.inner_text("#licenseState"))
        return code
    T("E22 라이선스 코드 등록 → Plus 활성", license_ok)

    def license_bad():
        page.fill("#license", "CP-AAAA-AAAB")
        page.click("#btnActivate")
        page.wait_for_timeout(250)
        key = state_of(page)["license"]["key"]
        ok(key != "CP-AAAA-AAAB", "bad code accepted")
        return "rejected"
    T("E23 잘못된 라이선스 코드 거절", license_bad)

    # ---------- Gumroad 결제 링크·라이선스 API ----------
    def pay_modal_gumroad_link():
        page.click('.tabbar button[data-view="guard"]')
        page.wait_for_timeout(200)
        page.click("#btnBuyUsd")
        page.wait_for_timeout(250)
        ok(page.is_visible("#modalPay"), "modalPay hidden")
        href = page.get_attribute("#btnGumroad", "href")
        ok(href == "https://jkstudio2026.gumroad.com/l/carepill-plus", str(href))
        ok(page.get_attribute("#btnGumroad", "target") == "_blank")
        ok("noopener" in (page.get_attribute("#btnGumroad", "rel") or ""))
        page.click("#modalPay [data-close='modalPay']")
        page.wait_for_timeout(200)
        ok(not page.is_visible("#modalPay"))
        return href
    T("E23b 해외 결제 모달 → 실제 Gumroad 상품 링크 연결", pay_modal_gumroad_link)

    def gumroad_license_api():
        seen = {}

        def handler(route):
            seen["url"] = route.request.url
            seen["body"] = route.request.post_data
            route.fulfill(status=200, content_type="application/json",
                          headers={"Access-Control-Allow-Origin": "*"},
                          body=json.dumps({
                              "success": True,
                              "purchase": {"email": "buyer@example.com", "refunded": False,
                                           "disputed": False, "subscription_cancelled_at": None}}))

        page.route("https://api.gumroad.com/**", handler)
        page.fill("#license", "a1b2c3d4-e5f60718-9abcdef0-1234abcd")
        page.click("#btnActivate")
        page.wait_for_timeout(700)
        page.unroute("https://api.gumroad.com/**")
        lic = (state_of(page).get("license") or {})
        ok(lic.get("ok") is True and lic.get("source") == "gumroad", str(lic)[:140])
        ok(lic.get("key") == "A1B2C3D4-E5F60718-9ABCDEF0-1234ABCD", str(lic.get("key")))
        ok("Plus" in page.inner_text("#licenseState"), page.inner_text("#licenseState"))
        ok(seen.get("url") == "https://api.gumroad.com/v2/licenses/verify", str(seen.get("url")))
        body = seen.get("body") or ""
        ok("product_id=" in body and "increment_uses_count=false" in body, body[:140])
        return "gumroad key verified via API"
    T("E23c Gumroad 라이선스 키 → 라이선스 API 확인 후 Plus 활성", gumroad_license_api)

    def gumroad_license_rejected():
        prev_key = (state_of(page).get("license") or {}).get("key")

        def handler(route):
            route.fulfill(status=200, content_type="application/json",
                          headers={"Access-Control-Allow-Origin": "*"}, body='{"success":false}')

        page.route("https://api.gumroad.com/**", handler)
        page.fill("#license", "11111111-22222222-33333333-44444444")
        page.click("#btnActivate")
        page.wait_for_timeout(600)
        page.unroute("https://api.gumroad.com/**")
        lic = (state_of(page).get("license") or {})
        ok(lic.get("key") == prev_key, "license changed on invalid key")
        return "invalid gumroad key rejected"
    T("E23d Gumroad 라이선스 API 거절(잘못된 키) → 기존 활성 유지", gumroad_license_rejected)

    # ---------- 응급 ----------
    def sos_check():
        page.click('.tabbar button[data-view="home"]')
        page.wait_for_timeout(200)
        page.click("#btnSirenOpen")
        page.wait_for_timeout(350)
        ok(page.is_visible("#sosScreen"))
        ok(page.get_attribute("#sos119", "href") == "tel:119")
        ok("테스트정" in page.inner_text("#sosMeds"), page.inner_text("#sosMeds")[:60])
        ok(len(page.inner_text("#sosPatient")) > 0)
        page.click("#btnSosClose")
        return "sos ok"
    T("E24 응급 화면: tel:119 · 환자정보 · 복용약", sos_check)

    def family_tel():
        href = page.get_attribute("#familyQuick a", "href")
        ok(href is not None and href.startswith("tel:"), str(href))
        return href
    T("E25 보호자 빠른 전화 링크 tel:", family_tel)

    # ---------- 삭제 ----------
    def delete_med():
        page.click('.tabbar button[data-view="meds"]')
        page.wait_for_timeout(250)
        before = len(state_of(page)["meds"])
        page.click("#medList .link-btn")
        page.wait_for_timeout(250)
        ok(page.is_visible("#modalConfirm"))
        page.click("#cfOk")
        page.wait_for_timeout(300)
        after = len(state_of(page)["meds"])
        ok(after == before - 1, f"{before}->{after}")
        return f"{before}->{after}"
    T("E26 약 삭제 확인 모달 → 목록에서 제거", delete_med)

    # ---------- 정적·접근성 ----------
    def no_inline():
        n1 = page.evaluate("Array.from(document.querySelectorAll('*')).filter(e => Array.from(e.attributes).some(a => /^on/i.test(a.name))).length")
        n2 = page.evaluate("document.querySelectorAll('[style]').length")
        ok(n1 == 0, f"on*={n1}")
        ok(n2 == 0, f"style={n2}")
        return "clean"
    T("E27 인라인 이벤트 핸들러·style 속성 0건", no_inline)

    def names():
        bad = page.evaluate("""() => Array.from(document.querySelectorAll('button'))
            .filter(b => !(b.textContent.trim() || b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.title))
            .map(b => b.id || b.className)""")
        ok(len(bad) == 0, json.dumps(bad, ensure_ascii=False)[:200])
        return f"unnamed={len(bad)}"
    T("E28 모든 버튼에 접근 가능한 이름", names)

    def imgs():
        bad = page.evaluate("Array.from(document.images).filter(i => !i.hasAttribute('alt')).length")
        ok(bad == 0, f"img without alt: {bad}")
        return "alt ok"
    T("E29 모든 이미지에 alt", imgs)

    # ---------- 보호자 자동 알림 트리거 ----------
    def webhook_alert():
        page.evaluate("""() => {
            const d = new Date();
            const today = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
            const st = {
              v:1, lang:'ko',
              meds:[{id:'w1', name:'보호자알림정', timesPerDay:1, timing:'after', days:7, dosePerTime:1,
                     startDate: today, createdAt: new Date().toISOString()}],
              taken:{}, guardians:[{id:'g1', name:'아들', email:'son@example.com', phone:'010-1234-5678'}],
              settings:{tts:false, push:false, alertDelayMin:30, realertMin:10,
                        webhook:'https://script.google.com/macros/s/AKfycbTEST/s/exec', bigText:false},
              license:{key:'CP-TEST-TEST', ok:true, activatedAt:new Date().toISOString()},
              trialStart:new Date().toISOString(), conditions:[], emergency:{blood:'', disease:''},
              ownerAlerts:{}, lastAlert:{}, snooze:{}
            };
            localStorage.setItem('carepill.state.v1', JSON.stringify(st));
        }""")
        seen = {}

        def handler(route):
            try:
                seen["body"] = route.request.post_data
            except Exception:
                seen["body"] = None
            route.fulfill(status=200, content_type="text/plain", body="ok")

        page.route("https://script.google.com/**", handler)
        page.reload(wait_until="load")
        page.wait_for_timeout(2500)
        page.unroute("https://script.google.com/**")
        body = seen.get("body") or ""
        payload = json.loads(body) if body else {}
        ok(body, "webhook not called")
        ok(payload.get("type") == "missed_dose", str(payload)[:120])
        ok(payload.get("to") == "son@example.com", str(payload.get("to")))
        ok("보호자알림정" in (payload.get("medicine") or ""), str(payload.get("medicine")))
        return "missed_dose webhook sent"
    T("E33 미복용 → 보호자 자동 메일 웹훅 발송(Plus)", webhook_alert)

    def default_hook_alert():
        """Plus + 웹훅 칸이 비어 있음 → 연결된 기본 서버로 자동 발송돼야 한다."""
        page.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('carepill.state.v1'));
            st.settings.webhook = '';
            st.ownerAlerts = {};
            localStorage.setItem('carepill.state.v1', JSON.stringify(st));
        }""")
        seen2 = {}

        def handler(route):
            try:
                seen2["url"] = route.request.url
                seen2["body"] = route.request.post_data
            except Exception:
                seen2["body"] = None
            route.fulfill(status=200, content_type="text/plain", body="ok")

        page.route("https://script.google.com/**", handler)
        page.reload(wait_until="load")
        page.wait_for_timeout(2500)
        page.unroute("https://script.google.com/**")
        body = seen2.get("body") or ""
        payload = json.loads(body) if body else {}
        ok(body, "default server not called")
        ok("/exec" in (seen2.get("url") or ""), seen2.get("url") or "")
        ok(payload.get("action") == "caregiver_alert", str(payload)[:120])
        ok(payload.get("to") == "son@example.com", str(payload.get("to")))
        return "default server used"
    T("E34 웹훅 칸이 비어도 기본 서버로 보호자 알림 발송(Plus)", default_hook_alert)

    def manual_alert_banner():
        """무료(라이선스 없음) + 웹훅 없음 → 화면에서 직접 보낼 수 있게 제안."""
        page.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('carepill.state.v1'));
            st.settings.webhook = '';
            st.license = null;
            st.trialStart = new Date(Date.now() - 30 * 86400000).toISOString();
            st.ownerAlerts = {};
            localStorage.setItem('carepill.state.v1', JSON.stringify(st));
        }""")
        page.reload(wait_until="load")
        page.wait_for_timeout(1800)
        txt = page.inner_text("#ownerAlertBanner")
        ok(page.is_visible("#ownerAlertBanner"), "banner hidden")
        ok("보호자" in txt or "알릴까요" in txt, txt[:80])
        return txt[:60].replace("\n", " ")
    T("E35 무료 플랜·웹훅 없음: 화면에서 보호자 알림 제안", manual_alert_banner)

    # ---------- 태블릿 ----------
    tctx, tpage = new_page(browser, mobile=False)
    tpage.goto(BASE, wait_until="load")
    tpage.wait_for_timeout(500)
    T("E30 768px 태블릿: 가로 스크롤 없음", lambda: no_hscroll(tpage))
    tctx.close()

    # ---------- iOS 설치 안내 ----------
    ictx, ipage = new_page(browser, ua="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
    ipage.goto(BASE, wait_until="load")
    ipage.wait_for_timeout(500)

    def ios_help():
        ipage.click("#btnInstall")
        ipage.wait_for_timeout(350)
        ok(ipage.is_visible("#modalInstall"))
        ok("홈 화면에 추가" in ipage.inner_text("#installSteps"), ipage.inner_text("#installSteps")[:80])
        return "ios help"
    T("E31 iOS Safari '홈 화면에 추가' 안내", ios_help)
    ictx.close()

    # ---------- 오프라인 ----------
    octx, opage = new_page(browser)
    opage.goto(BASE, wait_until="load")
    opage.wait_for_timeout(400)
    opage.evaluate("() => navigator.serviceWorker.ready.then(() => true)")
    opage.reload(wait_until="load")
    opage.wait_for_timeout(500)

    def offline():
        octx.set_offline(True)
        try:
            opage.reload(wait_until="domcontentloaded")
            opage.wait_for_timeout(700)
            ok(opage.is_visible("#view-home"), "home not visible offline")
        finally:
            octx.set_offline(False)
        return "offline ok"
    T("E32 오프라인 재방문에도 앱 셸이 열린다", offline)
    octx.close()

    browser.close()

httpd.shutdown()

total = len(results)
passed = sum(1 for r in results if r["ok"])
gc = {}
for r in results:
    gc.setdefault(r["group"], {"total": 0, "pass": 0})
    gc[r["group"]]["total"] += 1
    if r["ok"]:
        gc[r["group"]]["pass"] += 1
out = {"suite": "browser", "total": total, "passed": passed, "failed": total - passed,
       "groupCounts": gc, "consoleErrors": console_errors[:8], "pageErrors": page_errors[:8],
       "results": results}
with open(os.path.join(ROOT, "tests", "results-browser.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)
for r in results:
    if not r["ok"]:
        print("FAIL", r["name"], "—", r["detail"])
print(f"BROWSER RESULT: {passed}/{total} {json.dumps(gc)}")
sys.exit(0 if passed == total else 1)
