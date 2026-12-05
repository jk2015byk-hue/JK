import os, sys, json, time, datetime
os.environ['LD_LIBRARY_PATH']='/workspace/chromedeps/usr/lib/x86_64-linux-gnu:/workspace/.tools/libs/usr/lib/x86_64-linux-gnu'
os.environ['FONTCONFIG_FILE']='/workspace/tmp/fonts.conf'
from playwright.sync_api import sync_playwright

BASE=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8125/index.html'
GROQ=sys.argv[2] if len(sys.argv)>2 else ''
IPHONE_UA=("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
           "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")
report={'base':BASE,'steps':[],'errors':[],'console_bad':[],'csp':[],'popups':[],'downloads':[]}

def step(name, ok, detail=''):
    report['steps'].append({'name':name,'ok':bool(ok),'detail':str(detail)[:300]})
    print(('PASS ' if ok else 'FAIL ')+name+' :: '+str(detail)[:200])

with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage'])
    # ---------- A: no key ----------
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2,
        is_mobile=True, has_touch=True, locale='ko-KR', user_agent=IPHONE_UA,
        accept_downloads=True, extra_http_headers={'Accept-Language':'ko-KR,ko;q=0.9'})
    pg=ctx.new_page()
    pg.on('pageerror', lambda e: report['errors'].append(str(e)[:400]))
    def mk(pgx):
        def h(m):
            if m.type=='error': report['console_bad'].append(m.text[:300])
            if 'Content Security' in m.text or 'violat' in m.text.lower(): report['csp'].append(m.text[:300])
        return h
    pg.on('console', mk(pg))
    ctx.on('page', lambda np: (report['popups'].append(np.url), np.close()))
    pg.on('download', lambda d: report['downloads'].append(d.suggested_filename))
    r=pg.goto(BASE, wait_until='load', timeout=60000)
    time.sleep(2.5)
    step('HTTP 200', r and r.status==200, r.status if r else None)
    step('no JS error on load', len(report['errors'])==0, report['errors'])

    # estimate on first open (no key)
    est=pg.inner_text('#estWrap')
    step('keyless estimate shown on open', ('예상 요금대' in est) and ('₩' in est), est[:90])
    step('estimate labelled not live', '추정' in pg.inner_text('#resSource'), pg.inner_text('#resSource'))
    step('best price is estimate', '₩' in pg.inner_text('#bestPrice'), pg.inner_text('#bestPrice'))

    # scan button -> estimate scan + banner
    pg.tap('#scanBtn'); time.sleep(1.4)
    ban=pg.inner_text('#banner')
    step('scan without key works (multi-scan banner)', '다중 스캔' in ban, ban[:100])
    step('no Amadeus-key dead end', '키가 없어' not in ban, ban[:80])

    # multi scan: next site opens a popup
    before=len(report['popups'])
    pg.tap('#multiScanBtn'); time.sleep(1.2)
    lo=pg.evaluate("window.__fsDiag.lastOpen||null")
    step('multi-scan opens next site in new tab', bool(lo and lo.get('ok')), lo)
    step('next-site anchor points to the next site', pg.eval_on_selector('#msNext','e=>!e.classList.contains("hide")&&/^https:/.test(e.href)&&e.target==="_blank"'), pg.eval_on_selector('#msNext','e=>e.href'))
    step('multi-scan position advanced', '2/' in pg.inner_text('#multiInfo'), pg.inner_text('#multiInfo'))

    # sample preview
    pg.tap('#sampleBtn'); time.sleep(1.2)
    rows=pg.eval_on_selector_all('#resList .toprow','e=>e.length')
    step('sample rows render', rows>0, rows)
    step('estimate hidden when sample shown', pg.eval_on_selector('#estWrap','e=>e.classList.contains("hide")'), '')
    step('sample badge shown', '샘플' in pg.inner_text('#resSource'), pg.inner_text('#resSource'))

    # LCC filter
    pg.tap('#lccSeg button[data-lcc="lcc"]'); time.sleep(0.6)
    n1=pg.eval_on_selector_all('#resList .toprow','e=>e.length'); n2=pg.eval_on_selector_all('#resList .toprow .badge.lccb','e=>e.length')
    step('LCC-only filter', n1>0 and n1==n2, f'{n1}/{n2}')
    pg.tap('#lccSeg button[data-lcc="all"]'); time.sleep(0.3)

    # deep links
    hrefs=pg.eval_on_selector_all('#deepLinks a','e=>e.map(a=>a.href)')
    step('9 metasearch deep links', len(hrefs)==9, len(hrefs))
    step('deep link carries route+date', any('2026-12-19' in h and 'HKG' in h for h in hrefs), [h[:70] for h in hrefs][:1])
    step('deep links target blank + noopener', pg.eval_on_selector_all('#deepLinks a','e=>e.every(a=>a.target=="_blank"&&/noopener/.test(a.rel))'), '')

    # deals tab
    pg.tap('#tabs button[data-tab="deals"]'); time.sleep(0.9)
    air=pg.eval_on_selector_all('#dealList .airline','e=>e.length')
    step('airline list rendered', air>0, air)
    step('metasearch 9 sites in deals', pg.eval_on_selector_all('#metaList a','e=>e.length')==9, pg.eval_on_selector_all('#metaList a','e=>e.length'))
    step('deal hubs', pg.eval_on_selector_all('#hubList a','e=>e.length')>=6, pg.eval_on_selector_all('#hubList a','e=>e.length'))
    # watchlist: add, check (estimate), delete
    pg.fill('#wlTarget','250000'); pg.tap('#wlAddBtn'); time.sleep(0.4)
    step('watchlist added', pg.inner_text('#wlCount').strip()=='1', pg.inner_text('#wlCount'))
    pg.tap('#wlList [data-wlcheck]'); time.sleep(1.2)
    wl=pg.inner_text('#wlList')
    step('watchlist check works without key (estimate)', '추정' in wl and '₩' in wl, wl[:110])
    pg.tap('#wlList [data-wldel]'); time.sleep(0.4)
    step('watchlist deleted', pg.inner_text('#wlCount').strip()=='0', pg.inner_text('#wlCount'))

    # autocomplete on touch + destination sync (iOS pointer events)
    pg.tap('#tabs button[data-tab="search"]'); time.sleep(0.4)
    pg.tap('#toInput'); pg.fill('#toInput','ZUH'); time.sleep(0.8)
    n=pg.eval_on_selector_all('#toAc button','e=>e.length')
    step('autocomplete suggests on touch', n>0, n)
    pg.tap('#toAc button[data-c="ZUH"]'); time.sleep(0.9)
    step('destination picked via touch', 'ZUH' in pg.input_value('#toInput'), pg.input_value('#toInput'))
    step('estimate recomputed for new destination', 'ZUH' in pg.inner_text('#resRoute'), pg.inner_text('#resRoute'))
    pg.tap('#toInput'); pg.fill('#toInput','HKG'); time.sleep(0.8); pg.tap('#toAc button[data-c="HKG"]'); time.sleep(0.6)

    # transport
    pg.tap('#tabs button[data-tab="transport"]'); time.sleep(0.8)
    step('transport panel for HKG', '홍콩' in pg.inner_text('#tpHead'), pg.inner_text('#tpHead')[:60])
    step('payment chips', pg.eval_on_selector_all('#payList .pill','e=>e.length')>=6, pg.eval_on_selector_all('#payList .pill','e=>e.length'))

    # hotel
    pg.tap('#tabs button[data-tab="hotel"]'); time.sleep(0.7)
    step('hotel types', pg.eval_on_selector_all('#htList .tpopt','e=>e.length')>=3, pg.eval_on_selector_all('#htList .tpopt','e=>e.length'))
    step('hotel links with dates', any('agoda' in h and '2026-12-19' in h for h in pg.eval_on_selector_all('#htLinks a','e=>e.map(a=>a.href)')), '')

    # plan (rule based) + ics
    pg.tap('#tabs button[data-tab="plan"]'); time.sleep(0.6)
    step('AI card present', pg.eval_on_selector('#aiCard','e=>!!e'), '')
    pg.select_option('#planDays','3'); time.sleep(0.3)
    pg.tap('#planBtn'); time.sleep(1.0)
    days=pg.eval_on_selector_all('#planOut .pday','e=>e.length')
    step('rule-based itinerary 3 days', days==3, days)
    pg.tap('#planSaveBtn'); time.sleep(0.5)
    step('itinerary saved', pg.eval_on_selector_all('#savedList .wlrow','e=>e.length')>=1, pg.eval_on_selector_all('#savedList .wlrow','e=>e.length'))
    pg.tap('#planIcsBtn'); time.sleep(1.0)
    step('ics export triggered', len(report['downloads'])>0, report['downloads'])
    # AI without key -> routes to settings with guidance
    pg.tap('#aiBtn'); time.sleep(1.0)
    step('AI without key guides to settings', 'Groq' in pg.inner_text('#banner') or 'gsk' in pg.inner_text('#banner'), pg.inner_text('#banner')[:90])

    # settings content
    pg.tap('#tabs button[data-tab="settings"]'); time.sleep(0.6)
    st=pg.inner_text('#view-settings')
    step('Amadeus explanation present', '설치하는 프로그램이 아닙니다' in st and 'GDS' in st, '')
    step('free API evaluation table', '샌드박스' in st and '테스트(무료)' in st, '')
    step('Groq key UI present', pg.eval_on_selector('#groqKey','e=>!!e'), '')
    pg.fill('#amId','dummy_client'); pg.fill('#amSecret','dummy_secret'); pg.tap('#amTestBtn'); time.sleep(3.5)
    am=pg.inner_text('#amStatus')
    step('Amadeus endpoint reachable from browser (401, not CORS)', '401' in am or ('실패' in am and '네트워크' not in am), am[:120])
    pg.tap('#amClearBtn'); time.sleep(0.4)

    # EN toggle + overflow
    pg.tap('#langBtn'); time.sleep(0.9)
    step('EN labels applied', 'Flights' in pg.inner_text('#tabs'), pg.inner_text('#tabs')[:50])
    ov=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('no horizontal overflow (EN)', ov<=1, ov)
    pg.tap('#langBtn'); time.sleep(0.6)
    ov2=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('no horizontal overflow (KO)', ov2<=1, ov2)
    step('no CSP violations', len(report['csp'])==0, report['csp'][:3])
    step('no JS errors total', len(report['errors'])==0, report['errors'][:3])
    ctx.close()

    # ---------- B: Groq key via #groq_key= ----------
    ctx2=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2,
        is_mobile=True, has_touch=True, locale='ko-KR', user_agent=IPHONE_UA,
        accept_downloads=True, extra_http_headers={'Accept-Language':'ko-KR,ko;q=0.9'})
    pg2=ctx2.new_page()
    pg2.on('pageerror', lambda e: report['errors'].append('B:'+str(e)[:400]))
    pg2.on('console', mk(pg2))
    url=BASE+('#groq_key='+GROQ if GROQ else '')
    pg2.goto(url, wait_until='load', timeout=60000); time.sleep(2.5)
    step('groq key from hash connected', pg2.evaluate("(window.__fsDiag&&1)&&document.querySelector('#aiTag').textContent.includes('GROQ')"), pg2.inner_text('#aiTag'))
    step('hash stripped after key read', 'groq_key' not in pg2.url, pg2.url[-60:])

    pg2.tap('#tabs button[data-tab="plan"]'); time.sleep(0.6)
    pg2.select_option('#planDays','3'); time.sleep(0.3)
    pg2.tap('#aiBtn'); time.sleep(3)
    # wait for AI to finish (button re-enabled)
    for i in range(40):
        if not pg2.evaluate("document.querySelector('#aiBtn').disabled"): break
        time.sleep(1)
    time.sleep(1.5)
    diag=pg2.evaluate("window.__fsDiag")
    aiout=pg2.inner_text('#aiOut')
    step('Groq HTTP 200', bool(diag and diag['groq'] and diag['groq'].get('status')==200), diag.get('groq') if diag else None)
    step('AI itinerary rendered', pg2.eval_on_selector_all('#aiOut .aiday','e=>e.length')>=3, pg2.eval_on_selector_all('#aiOut .aiday','e=>e.length'))
    step('AI budget rendered', '예산표' in aiout, aiout[:70])
    step('AI content not empty', len(aiout)>200, len(aiout))
    pg2.screenshot(path='/workspace/browser/flight_scanner_v2_plan.png', full_page=True)

    # back to search for the main mobile screenshot
    pg2.tap('#tabs button[data-tab="search"]'); time.sleep(0.5)
    pg2.tap('#scanBtn'); time.sleep(1.6)
    pg2.evaluate("window.scrollTo(0,0)"); time.sleep(0.4)
    pg2.screenshot(path='/workspace/browser/flight_scanner_v2_mobile.png', full_page=True)
    ov3=pg2.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('no overflow (key context)', ov3<=1, ov3)
    step('no JS errors (key context)', len([e for e in report['errors'] if e.startswith('B:')])==0, report['errors'][:3])
    ctx2.close(); b.close()

# desktop sanity
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1280,'height':900}, locale='ko-KR')
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    pg.goto(BASE, wait_until='load', timeout=60000); time.sleep(2)
    ov=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('desktop no overflow', ov<=1, ov)
    step('desktop no JS errors', len(errs)==0, errs)
    ctx.close(); b.close()

report['ok']=all(s['ok'] for s in report['steps'])
print('\n=== failed:', [s['name'] for s in report['steps'] if not s['ok']])
print('=== errors:', report['errors'][:5], 'csp:', report['csp'][:3])
json.dump(report, open('/workspace/tmp/flight_v2_report.json','w'), ensure_ascii=False, indent=1)
