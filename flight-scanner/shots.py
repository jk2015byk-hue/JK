import os,sys,time,json
os.environ['LD_LIBRARY_PATH']='/workspace/chromedeps/usr/lib/x86_64-linux-gnu:/workspace/.tools/libs/usr/lib/x86_64-linux-gnu'
os.environ['FONTCONFIG_FILE']='/workspace/tmp/fonts.conf'
from playwright.sync_api import sync_playwright
UA="Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
BASE='https://jk2015byk-hue.github.io/JK/flight-scanner/'
KEY=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=3,
        is_mobile=True, has_touch=True, locale='ko-KR', user_agent=UA,
        extra_http_headers={'Accept-Language':'ko-KR,ko;q=0.9'})
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE+'#groq_key='+KEY, wait_until='load', timeout=60000); time.sleep(3)
    pg.tap('#scanBtn'); time.sleep(1.8)
    pg.evaluate("var b=document.querySelector('#banner'); if(b) b.style.display='none';")
    # 1) results / estimate on a phone screen
    pg.evaluate("var e=document.querySelector('#resCard'); window.scrollTo(0, e.getBoundingClientRect().top+window.scrollY-190);")
    time.sleep(0.8)
    pg.screenshot(path='/workspace/browser/flight_scanner_v2_mobile.png')
    # 2) AI plan
    pg.tap('#tabs button[data-tab="plan"]'); time.sleep(0.8)
    pg.select_option('#planDays','3'); time.sleep(0.4)
    pg.tap('#aiBtn'); time.sleep(3)
    for i in range(40):
        if not pg.evaluate("document.querySelector('#aiBtn').disabled"): break
        time.sleep(1)
    time.sleep(1.5)
    pg.evaluate("var b=document.querySelector('#banner'); if(b) b.style.display='none';")
    pg.evaluate("var e=document.querySelector('#aiOut'); window.scrollTo(0, e.getBoundingClientRect().top+window.scrollY-150);")
    time.sleep(0.8)
    pg.screenshot(path='/workspace/browser/flight_scanner_v2_plan.png')
    print('diag', json.dumps(pg.evaluate('window.__fsDiag'), ensure_ascii=False))
    print('errors', errs[:3])
    ctx.close(); b.close()
