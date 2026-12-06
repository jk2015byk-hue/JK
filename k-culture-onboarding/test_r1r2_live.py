import sys, time
from playwright.sync_api import sync_playwright

BASE = 'https://jk2015byk-hue.github.io/JK/k-culture-onboarding/'
KO_REFUND = ['업체 귀책 시 100% 환불', '대체 업체를 1회 제안', '전액 환불 또는 일정 이월']
KO_CONSENT = ['인원·희망 코스·희망 날짜·선호 언어']
EN_REFUND = 'If the partner is at fault, we refund 100% and offer one alternative provider'
EN_FA = ['If the partner is at fault, we refund 100% and offer one alternative provider',
         'for force majeure, you choose a full refund or a rescheduled date']
EN_CONSENT = 'group size, preferred course, preferred date, preferred language'

res = []
def ck(n, ok, d=''): res.append((n, ok, d))

# 배포 반영 대기 (최대 5분)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(); pg = ctx.new_page()
    live = None
    for i in range(30):
        pg.goto(BASE + '?lang=ko', wait_until='domcontentloaded')
        txt = pg.locator('[data-i18n="tr3.d"]').first.text_content() or ''
        if KO_REFUND[0] in txt:
            live = i
            break
        time.sleep(10)
    ck('라이브 배포 반영(R1·R2)', live is not None, f'{live}회 시도')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(BASE + '?lang=ko', wait_until='networkidle')
    get = lambda k: pg.locator(f'[data-i18n="{k}"]').first.text_content() or ''
    tr3, f5, cons = get('tr3.d'), get('f5.a'), get('fm.consent')
    for s in KO_REFUND:
        ck(f'라이브 KO 운영기준 "{s}"', s in tr3)
        ck(f'라이브 KO FAQ "{s}"', s in f5)
    ck('라이브 KO 동의문 4항목', all(x in cons for x in KO_CONSENT))
    pg.locator('details').nth(4).click(); pg.wait_for_timeout(200)
    ck('라이브 KO FAQ 펼침', '업체 귀책 시 100% 환불' in pg.locator('[data-i18n="f5.a"]').first.inner_text())
    sw = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
    ck('라이브 390 가로 스크롤 0', sw <= 0, f'{sw}px')
    page_html = pg.content()
    ck('라이브 소스에 R1 반영', '인원·희망 코스·희망 날짜·선호 언어' in page_html)
    ctx.close()

    # EN
    for width, tag in [(390, '390'), (1440, '1440')]:
        ctx = b.new_context(viewport={'width': width, 'height': 900}); pg = ctx.new_page()
        e2 = []
        pg.on('pageerror', lambda e: e2.append(str(e)))
        pg.on('console', lambda m: e2.append(m.text) if m.type == 'error' else None)
        pg.goto(BASE + '?lang=en', wait_until='networkidle')
        tr3 = pg.locator('[data-i18n="tr3.d"]').first.text_content() or ''
        f5 = pg.locator('[data-i18n="f5.a"]').first.text_content() or ''
        cons = pg.locator('[data-i18n="fm.consent"]').first.text_content() or ''
        ck(f'라이브 EN{tag} 운영기준', EN_REFUND in tr3)
        ck(f'라이브 EN{tag} FAQ', all(s in f5 for s in EN_FA))
        ck(f'라이브 EN{tag} 동의문', EN_CONSENT in cons)
        ck(f'라이브 EN{tag} html lang', pg.get_attribute('html', 'lang') == 'en')
        ck(f'라이브 EN{tag} 콘솔 오류 0', len(e2) == 0, str(e2[:2]))
        if width == 390:
            sw = pg.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            ck('라이브 EN390 가로 스크롤 0', sw <= 0, f'{sw}px')
        ctx.close()

    # sw.js
    ctx = b.new_context(); pg = ctx.new_page()
    pg.goto(BASE + 'sw.js', wait_until='networkidle')
    body = pg.text_content('body') or ''
    ck('라이브 sw 캐시 v3', 'kculture-onboarding-v3' in body, body.splitlines()[3] if body else '')
    ctx.close()
    b.close()

for n, ok, d in res:
    print(('PASS ' if ok else 'FAIL ') + n + ('' if ok else f'  [{d}]'))
print(f'{sum(1 for r in res if r[1])}/{len(res)} 통과')
sys.exit(0 if all(r[1] for r in res) else 1)
