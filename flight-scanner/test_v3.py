import os, sys, json, time, re
os.environ['LD_LIBRARY_PATH']='/workspace/chromedeps/usr/lib/x86_64-linux-gnu:/workspace/.tools/libs/usr/lib/x86_64-linux-gnu'
os.environ['FONTCONFIG_FILE']='/workspace/tmp/fonts.conf'
from playwright.sync_api import sync_playwright

BASE=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8127/index.html'
SHOT=sys.argv[2] if len(sys.argv)>2 else '/workspace/browser'
IPHONE_UA=("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 "
           "(KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")
report={'base':BASE,'steps':[],'errors':[],'console_bad':[],'csp':[]}

def step(name, ok, detail=''):
    report['steps'].append({'name':name,'ok':bool(ok),'detail':str(detail)[:400]})
    print(('PASS ' if ok else 'FAIL ')+name+' :: '+str(detail)[:260])

with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2,
        is_mobile=True, has_touch=True, locale='ko-KR', user_agent=IPHONE_UA,
        accept_downloads=True, extra_http_headers={'Accept-Language':'ko-KR,ko;q=0.9'})
    pg=ctx.new_page()
    pg.on('pageerror', lambda e: report['errors'].append(str(e)[:500]))
    def onmsg(m):
        if m.type=='error': report['console_bad'].append(m.text[:300])
        if 'Content Security' in m.text or 'violat' in m.text.lower(): report['csp'].append(m.text[:300])
    pg.on('console', onmsg)
    r=pg.goto(BASE, wait_until='load', timeout=60000)
    time.sleep(2.6)
    step('HTTP 200', bool(r) and r.status==200, r.status if r else None)
    step('no JS error on load', len(report['errors'])==0, report['errors'])

    # ---------- keyless estimate: scan -> best card + top10 ----------
    pg.tap('#scanBtn'); time.sleep(1.5)
    step('estimate band shown (no key)', '예상 요금대' in pg.inner_text('#estWrap'), pg.inner_text('#estWrap')[:80])
    bc=pg.inner_text('#bestCard')
    step('best-fare card #1 rendered', ('최저가 1위' in bc) and ('₩' in bc), bc[:140])
    step('best card labelled estimate', '추정' in bc, bc[:60])
    step('best card has out times + direct/stops', ('→' in bc) and ('직항' in bc or '경유' in bc), '')
    step('best card has check link', pg.eval_on_selector_all('#bestCard a[href^="https://"]','e=>e.length')>=2,
         pg.eval_on_selector_all('#bestCard a','e=>e.map(a=>a.href.slice(0,50))'))
    n=pg.eval_on_selector_all('#resList .toprow','e=>e.length')
    step('Top 10 list (10 rows)', n==10, n)
    ranks=pg.eval_on_selector_all('#resList .toprow .rk','e=>e.map(x=>x.textContent.trim())')
    step('ranks 1..10 in order', ranks==[str(i) for i in range(1,11)], ranks)
    prices=pg.eval_on_selector_all('#resList .pricebtn .p','e=>e.map(x=>+x.textContent.replace(/[^0-9]/g,""))')
    step('prices ascending', all(prices[i]<=prices[i+1] for i in range(len(prices)-1)), prices[:4])
    step('each row has clickable price button', pg.eval_on_selector_all('#resList .pricebtn','e=>e.length')==10, '')
    step('each row shows baggage summary', pg.eval_on_selector_all('#resList .bagline','e=>e.length')==10, '')
    step('row shows flight times', pg.eval_on_selector_all('#resList .toprow .time','e=>e.length')>=10, '')

    # ---------- metric: click 3rd price -> detail modal ----------
    pg.eval_on_selector_all('#resList .pricebtn','e=>e[2].scrollIntoView({block:"center"})'); time.sleep(0.3)
    pg.tap('#resList .pricebtn >> nth=2'); time.sleep(0.7)
    shown=pg.eval_on_selector('#detailModal','e=>e.classList.contains("show")')
    step('modal opens on price tap', shown, '')
    dm=pg.inner_text('#dmBody')
    step('modal has outbound leg block', '가는 편' in dm, dm[:100])
    step('modal has flight number', bool(re.search(r'[A-Z][A-Z0-9]\d{2,4}', dm)), dm[:160])
    step('modal has fare breakdown (base+tax)', ('기본 운임' in dm) and ('세금' in dm), '')
    step('modal has baggage + rules', ('수하물' in dm) and ('변경·환불' in dm), '')
    step('modal has booking links (airline+google+3 sites)',
         pg.eval_on_selector_all('#dmBody .dm-acts a','e=>e.length')>=4,
         pg.eval_on_selector_all('#dmBody .dm-acts a','e=>e.map(a=>a.href.slice(0,46))'))
    step('modal labelled not-real fare', '실제 판매가 아님' in dm or '실제 요금 아님' in dm or '추정' in dm, '')
    ov=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('no horizontal overflow with modal', ov<=1, ov)
    pg.screenshot(path=os.path.join(SHOT,'fs_v3_detail_modal.png'))
    # close via X
    pg.tap('#dmClose'); time.sleep(0.5)
    step('modal closes with X', not pg.eval_on_selector('#detailModal','e=>e.classList.contains("show")'), '')
    step('body scroll restored', not pg.eval_on_selector('body','e=>e.classList.contains("modal-open")'), '')
    # reopen via row tap, close via backdrop
    pg.tap('#resList .toprow >> nth=0'); time.sleep(0.5)
    step('row tap opens modal too', pg.eval_on_selector('#detailModal','e=>e.classList.contains("show")'), '')
    pg.tap('#dmBg', position={'x':195,'y':40}); time.sleep(0.5)
    step('background tap closes modal', not pg.eval_on_selector('#detailModal','e=>e.classList.contains("show")'), '')
    # reopen via best card detail button, close via Escape
    pg.tap('#bestCard button[data-ti="0"]'); time.sleep(0.5)
    step('best-card details button opens modal', pg.eval_on_selector('#detailModal','e=>e.classList.contains("show")'), '')
    step('best-card modal shows rank #1', '1위' in pg.inner_text('#dmKicker'), pg.inner_text('#dmKicker'))
    pg.keyboard.press('Escape'); time.sleep(0.4)
    step('Escape closes modal', not pg.eval_on_selector('#detailModal','e=>e.classList.contains("show")'), '')
    # modal scroll inside sheet
    pg.tap('#bestCard button[data-ti="0"]'); time.sleep(0.4)
    pg.eval_on_selector('#dmBody','e=>e.scrollTop=e.scrollHeight')
    sc=pg.eval_on_selector('#dmBody','e=>e.scrollTop>10')
    step('detail sheet scrolls on touch device', sc, pg.eval_on_selector('#dmBody','e=>e.scrollTop'))
    pg.screenshot(path=os.path.join(SHOT,'fs_v3_detail_modal_scrolled.png'))
    pg.tap('#dmClose'); time.sleep(0.3)

    # ---------- sample preview ----------
    pg.tap('#sampleBtn'); time.sleep(1.3)
    step('sample rows render as top10', pg.eval_on_selector_all('#resList .toprow','e=>e.length')>=5,
         pg.eval_on_selector_all('#resList .toprow','e=>e.length'))
    step('sample badge on best card', '샘플' in pg.inner_text('#bestCard'), pg.inner_text('#bestCard')[:60])
    step('estimate band hidden on sample', pg.eval_on_selector('#estWrap','e=>e.classList.contains("hide")'), '')
    pg.screenshot(path=os.path.join(SHOT,'fs_v3_list_mobile.png'), full_page=True)
    pg.tap('#resList .pricebtn >> nth=1'); time.sleep(0.6)
    step('sample detail modal opens', pg.eval_on_selector('#detailModal','e=>e.classList.contains("show")'), '')
    step('sample detail says not a real fare', '실제 요금 아님' in pg.inner_text('#dmBody'), '')
    step('sample detail has return leg (round trip)', '오는 편' in pg.inner_text('#dmBody'), '')
    pg.tap('#dmClose'); time.sleep(0.4)

    # ---------- filters ----------
    pg.tap('#lccSeg button[data-lcc="fsc"]'); time.sleep(0.7)
    fscl=pg.eval_on_selector_all('#resList .toprow','e=>e.length')
    lccb=pg.eval_on_selector_all('#resList .toprow .badge.lccb','e=>e.length')
    step('FSC filter excludes LCC', fscl>0 and lccb==0, f'{fscl}/{lccb}')
    step('best card follows filter', 'FSC' in pg.inner_text('#bestCard'), pg.inner_text('#bestCard')[:80])
    pg.tap('#lccSeg button[data-lcc="all"]'); time.sleep(0.4)
    n2=pg.eval_on_selector_all('#resList .toprow','e=>e.length')
    step('back to all carriers', n2>=5, n2)

    # ---------- scan button (keyless) ----------
    pg.tap('#scanBtn'); time.sleep(1.5)
    step('scan without key keeps top10 + estimate', pg.eval_on_selector_all('#resList .toprow','e=>e.length')==10 and '예상 요금대' in pg.inner_text('#estWrap'), '')
    step('multi-scan banner', '다중 스캔' in pg.inner_text('#banner'), pg.inner_text('#banner')[:80])

    ov2=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
    step('no horizontal overflow (mobile)', ov2<=1, ov2)
    step('no CSP violations', len(report['csp'])==0, report['csp'][:3])
    step('no JS errors total', len(report['errors'])==0, report['errors'][:3])
    ctx.close()

    # ---------- C: Amadeus-shaped live offers (mock response) ----------
    ctx3=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2,
        is_mobile=True, has_touch=True, locale='ko-KR', user_agent=IPHONE_UA)
    pg3=ctx3.new_page()
    e3=[]
    pg3.on('pageerror', lambda e: e3.append(str(e)[:400]))
    pg3.goto(BASE, wait_until='load', timeout=60000); time.sleep(2.2)
    mock={"data":[{
      "id":"1","validatingAirlineCodes":["KE"],"numberOfBookableSeats":4,
      "itineraries":[
        {"duration":"PT3H45M","segments":[{"carrierCode":"KE","flightNumber":"123",
          "departure":{"iataCode":"ICN","at":"2026-12-20T09:20:00","terminal":"2"},
          "arrival":{"iataCode":"HKG","at":"2026-12-20T12:05:00","terminal":"1"},
          "duration":"PT3H45M","aircraft":{"code":"789"}}]},
        {"duration":"PT3H55M","segments":[{"carrierCode":"KE","flightNumber":"124",
          "departure":{"iataCode":"HKG","at":"2026-12-26T13:30:00","terminal":"1"},
          "arrival":{"iataCode":"ICN","at":"2026-12-26T18:25:00","terminal":"2"},
          "duration":"PT3H55M","aircraft":{"code":"789"}}]}],
      "price":{"currency":"KRW","total":"612000","base":"480000","grandTotal":"612000"},
      "travelerPricings":[{"fareDetailsBySegment":[{"cabin":"ECONOMY","includedCheckedBags":{"quantity":1}}]}]
    },{
      "id":"2","validatingAirlineCodes":["7C"],"numberOfBookableSeats":2,
      "itineraries":[{"duration":"PT4H5M","segments":[{"carrierCode":"7C","flightNumber":"2101",
        "departure":{"iataCode":"ICN","at":"2026-12-20T07:10:00","terminal":"1"},
        "arrival":{"iataCode":"HKG","at":"2026-12-20T10:15:00","terminal":"1"},
        "duration":"PT4H5M","aircraft":{"code":"738"}}]},
        {"duration":"PT4H5M","segments":[{"carrierCode":"7C","flightNumber":"2102",
        "departure":{"iataCode":"HKG","at":"2026-12-26T11:20:00","terminal":"1"},
        "arrival":{"iataCode":"ICN","at":"2026-12-26T16:25:00","terminal":"1"},
        "duration":"PT4H5M","aircraft":{"code":"738"}}]}],
      "price":{"currency":"KRW","total":"398000","base":"300000","grandTotal":"398000"},
      "travelerPricings":[{"fareDetailsBySegment":[{"cabin":"ECONOMY"}]}]
    }]}
    pg3.evaluate("m=>{const list=parseOffers(m); window.__mock=list.length; applyResult(list,false,'amadeus');}", mock)
    time.sleep(0.9)
    step('Amadeus mock parsed (2 offers)', pg3.evaluate('window.__mock')==2, pg3.evaluate('window.__mock'))
    step('live best card badge', '실시간' in pg3.inner_text('#bestCard'), pg3.inner_text('#bestCard')[:90])
    step('live best price is lowest (7C)', '398,000' in pg3.inner_text('#bestCard') or '₩398,000' in pg3.inner_text('#bestCard'), pg3.inner_text('#bestCard')[:120])
    step('live list shows both offers with LIVE badge', pg3.eval_on_selector_all('#resList .toprow','e=>e.length')==2 and '실시간' in pg3.inner_text('#resList'), '')
    pg3.tap('#resList .pricebtn >> nth=1'); time.sleep(0.6)
    dm3=pg3.inner_text('#dmBody')
    step('live modal uses real segments (KE123 · terminal)', 'KE123' in dm3 and 'T2' in dm3, dm3[:220])
    step('live modal real fare split (480,000 + 132,000)', '480,000' in dm3 and '132,000' in dm3, '')
    step('live modal baggage from includedCheckedBags', '1개 포함' in dm3, '')
    step('live modal return leg', '오는 편' in dm3 and 'KE124' in dm3, '')
    step('no JS errors in live-offer path', len(e3)==0, e3)
    pg3.screenshot(path=os.path.join(SHOT,'fs_v3_live_offer_modal.png'))
    ctx3.close(); b.close()

report['ok']=all(s['ok'] for s in report['steps'])
print('\n=== failed:', [s['name'] for s in report['steps'] if not s['ok']])
print('RESULT', 'PASS' if report['ok'] else 'FAIL')
open(os.path.join(SHOT,'fs_v3_report.json'),'w').write(json.dumps(report,ensure_ascii=False,indent=1))
