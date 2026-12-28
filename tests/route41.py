"""Offline Chrome checks on the shipped controls, both languages."""
import os,re
from pathlib import Path
from playwright.sync_api import sync_playwright

folder=Path(os.getenv('SHOT_DIR','logs/ryugu41'))
folder.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=os.getenv("PW_CHANNEL","chrome"),args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    for lang,width in (('ja',1280),('en',390)):
        page=browser.new_page(locale=lang,offline=True,viewport={'width':width,'height':820})
        page.set_default_timeout(90000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        # This run works the single controls, so windows open on that side.
        page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri())
        def btn(k):
            page.locator('[data-key="'+k+'"]:visible').first.click()
        def get(k):
            return page.locator('input[name="'+k+'"]').first.input_value()
        def plot(k,x,y,right=False,move=False):
            c=page.locator(k)
            c.scroll_into_view_if_needed()
            b=c.bounding_box()
            x=b['x']+1+(b['width']-2)*x
            y=b['y']+1+(b['height']-2)*y
            if move:
                page.mouse.move(x,y)
                page.mouse.down()
                page.mouse.move(x+14,y+9,steps=2)
                page.mouse.up()
            else:
                page.mouse.click(x,y,button='right' if right else 'left')
        def check():
            assert page.locator('.ryDesk').evaluate("""e=>e.scrollWidth<=e.clientWidth+1 &&
              [...e.querySelectorAll('canvas')].every(c=>Math.abs(c.clientHeight/c.clientWidth-c.height/c.width)<.01 &&
              c.getBoundingClientRect().bottom<=c.parentElement.getBoundingClientRect().bottom)""")
            assert not errors,errors
        btn('homePage:more')
        btn('startBase:ready')
        page.wait_for_selector('#elapsed b')
        t=page.locator('#elapsed b').inner_text()
        page.keyboard.press('k')
        page.locator('[data-section=ryGuide] > summary').click()
        btn('ryugu')
        plot('#ryDates',(42+57*418/180)/480,(10+111*211/300)/256)
        print('Selected',lang,get('day'),get('days'),errors,flush=True)
        page.screenshot(path=folder/('selection-'+lang+'.png'))
        assert get('day')=='1494' and get('days')=='369'
        check()
        for k in ['#ryOrbit','#ryDates']:
            plot(k,.35,.48,move=True)
            plot(k,.35,.48,right=True)
            assert get('day')=='1494' and get('days')=='369'
        assert t==page.locator('#elapsed b').inner_text()
        btn('ryRoute:earth')
        for tier in ['small','medium','large','heavy']:
            btn('ryTier:'+tier)
            assert page.locator('[data-key="ryDo:launch"]').is_enabled()
        btn('ryRoute:lander')
        btn('ryScroll:craft')
        page.locator('[name="craft.pack"]').select_option('1.2')
        assert page.locator('[name="craft.pack"]').input_value()=='1.2'
        btn('ryTab:back')
        assert get('backDay')==''
        assert not page.locator('#rySite').count()
        assert not re.search(r'NaN|685,711|22,147|帰還燃料不足',page.locator('.ryDesk').inner_text())
        btn('ryTab:out')
        btn('ryDo:launch')
        check()
        assert page.locator('#modal [data-key^="ryWarp:"]').count()>=2
        assert t==page.locator('#elapsed b').inner_text()
        assert ('01' in page.locator('.ryDesk').inner_text())
        page.reload()
        btn('homePage:more')
        btn('startBase:direct')
        assert not page.locator('#home article').is_visible()
        page.screenshot(path=folder/('replace-'+lang+'.png'))
        btn('confirmLaunch')
        page.wait_for_selector('.ryDesk')
        check()
        btn('ryTab:back')
        # Direct now arrives on day 1859. The date axis starts five days earlier.
        plot('#ryDates',(42+(1887-1854)*418/180)/480,(10+130*211/220)/256)
        print('Return',lang,get('backDay'),get('backDays'),errors,flush=True)
        assert get('backDay')=='1887' and get('backDays')=='250'
        plot('#rySite',.5,.5)
        assert get('x')=='-12' and get('y')=='-25'
        plot('#rySite',.5,.5,move=True)
        plot('#rySite',.35,.6,right=True)
        assert get('x')=='-12' and get('y')=='-25'
        check()
        page.close()
        print('PASS',lang,width,'charts, manual configuration, booking, save, replacement, direct start and Moon site',flush=True)
    browser.close()
