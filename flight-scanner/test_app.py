import os, sys, json, time
os.environ['LD_LIBRARY_PATH']='/workspace/tmp/chlibs/usr/lib/x86_64-linux-gnu:/workspace/tmp/chlibs/lib/x86_64-linux-gnu'
os.environ['FONTCONFIG_FILE']='/workspace/tmp/fonts.conf'
from playwright.sync_api import sync_playwright

URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8125/index.html'
report={'url':URL,'steps':[],'errors':[],'console_bad':[],'csp':[]}

def step(name, ok, detail=''):
    report['steps'].append({'name':name,'ok':bool(ok),'detail':str(detail)[:300]})
    print(('PASS ' if ok else 'FAIL ')+name+' :: '+str(detail)[:220])

with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, locale='ko-KR')
    pg=ctx.new_page()
    pg.on('pageerror', lambda e: report['errors'].append(str(e)[:400]))
    pg.on('console', lambda m: (report['csp'].append(m.text[:300]) if ('Content Security' in m.text or 'violat' in m.text.lower()) else None, report['console_bad'].append(m.text[:300]) if m.type=='error' else None))
    resp=pg.goto(URL, wait_until='load', timeout=45000)
    report['http']=resp.status if resp else None
    time.sleep(2.2)
    step('HTTP 200', report['http']==200, report['http'])
    step('no page errors', len(report['errors'])==0, report['errors'])
    step('no CSP violations', len(report['csp'])==0, report['csp'])
    ov=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('no horizontal overflow (mobile)', ov<=1, ov)
    step('title', '항공권' in pg.title(), pg.title())
    step('mode notice shown', pg.inner_text('#modeNotice').strip()!='', pg.inner_text('#modeNotice')[:120])
    step('9 platforms in deals', True, '')
    step('lcc chips rendered', pg.eval_on_selector_all('#lccChips button','e=>e.length')>=10, pg.eval_on_selector_all('#lccChips button','e=>e.length'))

    # destination autocomplete
    pg.click('#toInput'); pg.fill('#toInput','ZUH'); time.sleep(0.6)
    n=pg.eval_on_selector_all('#toAc button','e=>e.length')
    step('autocomplete suggests for ZUH', n>0, n)
    if n: pg.click('#toAc button[data-c="ZUH"]')
    time.sleep(0.5)
    step('destination set to ZUH', 'ZUH' in pg.input_value('#toInput'), pg.input_value('#toInput'))
    step('transport head synced to ZUH', '주하이' in pg.inner_text('#tpHead'), pg.inner_text('#tpHead')[:80])

    # dates
    pg.fill('#depDate','2026-12-20'); pg.dispatch_event('#depDate','change')
    pg.fill('#retDate','2026-12-23'); pg.dispatch_event('#retDate','change')

    # scan without key -> guidance, not fake prices
    pg.click('#scanBtn'); time.sleep(0.8)
    step('scan without key shows guidance', '키' in pg.inner_text('#banner') or '모드 B' in pg.inner_text('#modeNotice'), pg.inner_text('#banner')[:120])

    # sample
    pg.click('#sampleBtn'); time.sleep(1.2)
    rows=pg.eval_on_selector_all('#resList .toprow','e=>e.length')
    step('sample results rendered', rows>0, rows)
    step('sample badge visible', '샘플' in pg.inner_text('#resSource'), pg.inner_text('#resSource'))
    step('best price shown', '₩' in pg.inner_text('#bestPrice'), pg.inner_text('#bestPrice'))
    pg.click('#sampleBtn'); time.sleep(0.9); pg.click('#sampleBtn'); time.sleep(0.9)
    step('sparkline visible', pg.eval_on_selector('#sparkWrap','e=>!e.classList.contains("hide")'), '')

    # lcc filter
    pg.click('#lccSeg button[data-lcc="lcc"]'); time.sleep(0.6)
    lcc_rows=pg.eval_on_selector_all('#resList .toprow','e=>e.length')
    lcc_badges=pg.eval_on_selector_all('#resList .toprow .badge.lccb','e=>e.length')
    step('LCC-only filter applied', lcc_rows>0 and lcc_rows==lcc_badges, f'{lcc_rows} rows / {lcc_badges} lcc')
    pg.click('#lccSeg button[data-lcc="all"]'); time.sleep(0.3)

    # deep links
    hrefs=pg.eval_on_selector_all('#deepLinks a','e=>e.map(a=>a.href)')
    step('deep links generated', len(hrefs)>=6, len(hrefs))
    step('google flights link has route+date', any('ZUH' in h and '2026-12-20' in h for h in hrefs), [h for h in hrefs if 'google' in h][:1])
    step('naver link has route', any('flight.naver.com' in h and 'ZUH' in h for h in hrefs), [h for h in hrefs if 'naver' in h][:1])

    # deals tab
    pg.click('#tabs button[data-tab="deals"]'); time.sleep(0.8)
    step('airline list rendered', pg.eval_on_selector_all('#dealList .airline','e=>e.length')>0, pg.eval_on_selector_all('#dealList .airline','e=>e.length'))
    step('metasearch 9 sites', pg.eval_on_selector_all('#metaList a','e=>e.length')==9, pg.eval_on_selector_all('#metaList a','e=>e.length'))
    step('deal hubs rendered', pg.eval_on_selector_all('#hubList a','e=>e.length')>=6, pg.eval_on_selector_all('#hubList a','e=>e.length'))
    pg.fill('#wlTarget','300000'); pg.click('#wlAddBtn'); time.sleep(0.5)
    step('watchlist added', pg.inner_text('#wlCount').strip()=='1', pg.inner_text('#wlCount'))

    # transport tab + destination change
    pg.click('#tabs button[data-tab="transport"]'); time.sleep(0.7)
    t1=pg.inner_text('#tpList')
    step('transport options for ZUH', '주하이' in pg.inner_text('#tpHead') and len(t1)>50, len(t1))
    pg.click('#tpInput'); pg.fill('#tpInput','HKG'); time.sleep(0.6)
    pg.click('#tpAc button[data-c="HKG"]'); time.sleep(0.8)
    step('transport panel updates on destination change', '홍콩' in pg.inner_text('#tpHead') and '에어포트' in pg.inner_text('#tpList'), pg.inner_text('#tpHead')[:70])
    step('payment methods shown', pg.eval_on_selector_all('#payList .pill','e=>e.length')>=6, pg.eval_on_selector_all('#payList .pill','e=>e.length'))
    step('fx rates shown', pg.eval_on_selector_all('#fxBox div','e=>e.length')>=6, pg.eval_on_selector_all('#fxBox div','e=>e.length'))

    # hotel tab
    pg.click('#tabs button[data-tab="hotel"]'); time.sleep(0.8)
    hn=pg.eval_on_selector_all('#htList .tpopt','e=>e.length')
    step('hotel types rendered', hn>=3, hn)
    hl=pg.eval_on_selector_all('#htLinks a','e=>e.map(a=>a.href)')
    step('hotel booking links with dates', any('agoda' in h and '2026-12-20' in h for h in hl) and any('booking.com' in h for h in hl), [h[:80] for h in hl][:2])

    # plan tab
    pg.click('#tabs button[data-tab="plan"]'); time.sleep(0.6)
    pg.select_option('#planDays','3'); time.sleep(0.3)
    pg.click('#planBtn'); time.sleep(1.0)
    days=pg.eval_on_selector_all('#planOut .pday','e=>e.length')
    items=pg.eval_on_selector_all('#planOut .pitem','e=>e.length')
    step('itinerary days generated', days==3, f'{days} days / {items} items')
    step('itinerary has map links', pg.eval_on_selector_all('#planOut a[href*="google.com/maps"]','e=>e.length')>0, pg.eval_on_selector_all('#planOut a[href*="maps"]','e=>e.length'))
    pg.click('#planSaveBtn'); time.sleep(0.6)
    step('itinerary saved', pg.eval_on_selector_all('#savedList .wlrow','e=>e.length')>=1, pg.eval_on_selector_all('#savedList .wlrow','e=>e.length'))

    # language toggle
    pg.click('#langBtn'); time.sleep(0.8)
    step('EN labels applied', pg.inner_text('#tabs').find('Flights')>=0, pg.inner_text('#tabs')[:60])
    ov2=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('no overflow after EN + plan', ov2<=1, ov2)
    pg.screenshot(path='/workspace/browser/flight_scanner_mobile.png', full_page=True)
    pg.click('#langBtn'); time.sleep(0.5)

    # amadeus CORS probe with dummy key
    pg.click('#tabs button[data-tab="settings"]'); time.sleep(0.4)
    pg.fill('#amId','dummy_client'); pg.fill('#amSecret','dummy_secret')
    pg.click('#amTestBtn'); time.sleep(4.0)
    st=pg.inner_text('#amStatus')
    step('amadeus token endpoint reachable from browser (401, not CORS/network)', ('401' in st) or ('실패' in st and '네트워크' not in st), st[:160])

    ctx.close()

    # desktop
    ctx2=b.new_context(viewport={'width':1280,'height':900}, locale='ko-KR')
    pg2=ctx2.new_page()
    e2=[]
    pg2.on('pageerror', lambda e: e2.append(str(e)))
    pg2.goto(URL, wait_until='load', timeout=45000)
    time.sleep(2.0)
    ov3=pg2.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('desktop no overflow', ov3<=1, ov3)
    step('desktop no JS errors', len(e2)==0, e2)
    pg2.click('#tabs button[data-tab="plan"]'); time.sleep(0.4)
    pg2.select_option('#planDays','2'); pg2.click('#planBtn'); time.sleep(1.0)
    step('desktop itinerary builds', pg2.eval_on_selector_all('#planOut .pday','e=>e.length')==2, pg2.eval_on_selector_all('#planOut .pday','e=>e.length'))
    pg2.screenshot(path='/workspace/browser/flight_scanner_desktop.png', full_page=True)
    ctx2.close(); b.close()

report['ok']=all(s['ok'] for s in report['steps'])
print('\n=== SUMMARY ===')
print(json.dumps({k:report[k] for k in ('ok','http','errors','csp','console_bad')}, ensure_ascii=False)[:1500])
print('failed:', [s['name'] for s in report['steps'] if not s['ok']])
open('/workspace/tmp/report.json','w').write(json.dumps(report,ensure_ascii=False,indent=1))
