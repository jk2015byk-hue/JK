import http.server, socketserver, threading, functools
from playwright.sync_api import sync_playwright
PORT = 8768
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory='.')
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', PORT), h)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
res = []
def ck(n, ok, d=''): res.append((n, ok, d))
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}); pg = c.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?lang=ko', wait_until='networkidle')
    pg.click('button[type=submit]'); pg.wait_for_timeout(200)
    ck('빈 제출 시 오류 표시', len(pg.locator('.err:not(:empty)').all()) > 0)
    ck('동의 체크 오류', pg.locator('#eConsent').inner_text().strip() != '')
    pg.fill('#fOrg', 'ALTANA Korea'); pg.fill('#fEmail', 'jk@example.com'); pg.fill('#fHeads', '45')
    pg.click('button[type=submit]'); pg.wait_for_timeout(150)
    ck('인원 41+ 오류', pg.locator('#eHeads').inner_text().strip() != '')
    pg.fill('#fHeads', '18'); pg.select_option('#fCourse', 'craft')
    pg.click('button[type=submit]'); pg.wait_for_timeout(150)
    ck('도자 16~19 경고', '20' in pg.locator('#headsHint').inner_text())
    pg.select_option('#fCourse', 'kimchi'); pg.check('#fDateUnknown')
    ck('미정 체크 시 날짜 비활성', pg.eval_on_selector('#fDate', 'e=>e.disabled'))
    pg.uncheck('#fDateUnknown'); ck('미정 해제 시 날짜 활성', not pg.eval_on_selector('#fDate', 'e=>e.disabled'))
    pg.fill('#fDate', '2027-01-20')
    pg.check('#fConsent'); pg.click('button[type=submit]'); pg.wait_for_timeout(300)
    ck('요약 패널 표시', pg.locator('#sumPanel').is_visible())
    s = pg.locator('#sumText').inner_text()
    ck('요약에 회사명', 'ALTANA Korea' in s); ck('요약에 인원', '18' in s)
    pg.fill('#fOrg', '<img src=x onerror=alert(1)>'); pg.click('button[type=submit]'); pg.wait_for_timeout(200)
    ck('XSS 무해화', pg.locator('#sumText img').count() == 0)
    pg.click('button[type=reset]'); pg.wait_for_timeout(200)
    ck('리셋 후 동의 해제', not pg.is_checked('#fConsent'))
    ck('콘솔/페이지 오류 0', len(errs) == 0, str(errs[:3]))
    c.close(); b.close()
httpd.shutdown()
for n, ok, d in res:
    print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else f'  [{d}]'))
print(f'{sum(1 for r in res if r[1])}/{len(res)} 통과')
