#!/usr/bin/env python3
"""R1/R2 문구 보완 검증 — 로컬 서버 + Playwright (ko/en, ?lang=en, 모바일/데스크톱, 콘솔 오류)"""
import http.server, socketserver, threading, functools, sys
from playwright.sync_api import sync_playwright

PORT = 8766
BASE = f'http://127.0.0.1:{PORT}/index.html'

KO_REFUND = ['업체 귀책 시 100% 환불', '대체 업체를 1회 제안', '전액 환불 또는 일정 이월']
KO_CONSENT = ['인원·희망 코스·희망 날짜·선호 언어']
EN_REFUND = ['If the partner is at fault, we refund 100% and offer one alternative provider',
             'for force majeure, the client chooses a full refund or a rescheduled date']
EN_REFUND_FAQ = ['If the partner is at fault, we refund 100% and offer one alternative provider',
                 'for force majeure, you choose a full refund or a rescheduled date']
EN_CONSENT = ['group size, preferred course, preferred date, preferred language']

results = []
def check(name, ok, detail=''):
    results.append((name, ok, detail))

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory='.')
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

def texts(page):
    get = lambda k: page.locator(f'[data-i18n="{k}"]').first.text_content() or ''
    return get('tr3.d'), get('f5.a'), get('fm.consent')

with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, tag in [(390, 'mobile390'), (414, 'mobile414'), (1440, 'desktop1440')]:
        ctx = browser.new_context(viewport={'width': width, 'height': 900})
        page = ctx.new_page()
        errors = []
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))

        # 한국어 강제
        page.goto(BASE + '?lang=ko', wait_until='networkidle')
        check(f'{tag} KO lang', page.get_attribute('html', 'lang') == 'ko')
        tr3, f5, consent = texts(page)
        for s in KO_REFUND:
            check(f'{tag} KO 운영기준 환불 "{s}"', s in tr3)
            check(f'{tag} KO FAQ 환불 "{s}"', s in f5)
        for s in KO_CONSENT:
            check(f'{tag} KO 동의문 "{s}"', s in consent)
        check(f'{tag} KO 동의문 기존 4항목 유지',
              all(x in consent for x in ['회사명', '담당자명', '이메일', '문의내용']), consent[:80])

        # FAQ 펼쳐서 실제 렌더 확인
        page.locator('details').nth(4).click()
        page.wait_for_timeout(150)
        faq_vis = page.locator('[data-i18n="f5.a"]').first.inner_text()
        check(f'{tag} KO FAQ 펼침 렌더', '업체 귀책 시 100% 환불' in faq_vis)

        sw = page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
        check(f'{tag} 가로 스크롤 0', sw <= 0, f'{sw}px')

        # EN 전환
        page.click('#btnEn')
        page.wait_for_timeout(250)
        tr3e, f5e, conse = texts(page)
        for s in EN_REFUND:
            check(f'{tag} EN 운영기준 환불 "{s[:38]}"', s in tr3e)
        for s in EN_REFUND_FAQ:
            check(f'{tag} EN FAQ 환불 "{s[:38]}"', s in f5e)
        for s in EN_CONSENT:
            check(f'{tag} EN 동의문 "{s}"', s in conse)
        check(f'{tag} EN 전환 html lang', page.get_attribute('html', 'lang') == 'en')
        check(f'{tag} 콘솔 오류 0', len(errors) == 0, str(errors[:3]))
        ctx.close()

    # ?lang=en 첫 화면
    ctx = browser.new_context(viewport={'width': 390, 'height': 844})
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(BASE + '?lang=en', wait_until='networkidle')
    tr3, f5, cons = texts(page)
    check('?lang=en 운영기준 영어', EN_REFUND[0] in tr3)
    check('?lang=en FAQ 영어', EN_REFUND_FAQ[1] in f5)
    check('?lang=en 동의문 영어', EN_CONSENT[0] in cons)
    check('?lang=en html lang', page.get_attribute('html', 'lang') == 'en')
    check('?lang=en 콘솔 오류 0', len(errors) == 0, str(errors[:3]))
    ctx.close()

    # sw.js 캐시 버전
    ctx = browser.new_context()
    page = ctx.new_page()
    page.goto(f'http://127.0.0.1:{PORT}/sw.js')
    body = page.text_content('body') or ''
    check('sw 캐시 v3', 'kculture-onboarding-v3' in body)
    ctx.close()
    browser.close()

httpd.shutdown()
failed = [r for r in results if not r[1]]
for name, ok, detail in results:
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail and not ok else ''))
print(f'\n{len(results)-len(failed)}/{len(results)} 통과')
sys.exit(1 if failed else 0)
