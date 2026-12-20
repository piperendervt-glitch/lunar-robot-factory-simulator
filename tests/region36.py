"""Exercise K, visit, travel and Esc through Chrome. QA exposes readings
and a redraw only. No commands, vehicle state or camera poses are injected."""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = Path(os.getenv('QA_HTML', 'play/qa.html')).resolve().as_uri() + '?manual'
locations = {2:(24,-11), 3:(168,-244), 4:(-10,-490), 6:(-1,650), 8:(200,360), 7:(0,200)}

def explore(browser, locale):
    page = browser.new_page(locale=locale, offline=True, viewport={'width':1280,'height':720})
    errors = []
    page.set_default_timeout(15000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:200]) if m.type=='error' else None)
    page.goto(url)
    press = page.keyboard.press
    def read():
        return page.evaluate("""() => {
            lab.adapt()
            const {az,alt,dist,follow,mode,pin}=lab.u
            const r=lab.w.rovers[0]
            return {open:lab.atlas.open,modal:lab.modal,view:[az,alt,dist,follow,mode],
                pin:pin&&[pin.x,pin.y],pos:[r.x,r.y],goal:r.goal&&[r.goal.x,r.goal.y]}
        }""")
    press('Space')
    if read()['modal']=='tutorial':
        page.locator('#modal [data-key="close"]:visible').first.click()
    press('1')
    start=read()
    assert start['view'][-1]=='drive' and not start['modal'],start
    for index, expected in locations.items():
        press('k')
        group=page.locator('#modal .guideGroup').first
        group.locator('summary').first.click()
        card=group.locator(f'[data-key="pin:area{index}"]')
        assert ('行ってみる' if locale.startswith('ja') else 'Visit on map') in card.inner_text()
        card.click()
        state=read()
        assert state['open'] and not state['modal'] and state['pin']==list(expected),state
        assert not state['goal'] and state['pos']==start['pos'] and state['view']==start['view'],state
        plot=page.locator('#mini .atlasPlot canvas')
        rect=plot.bounding_box()
        x,y=(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
        page.mouse.move(x,y)
        info=page.locator('#mini .atlasPlot output').inner_text()
        print(locale,index,json.dumps(info,ensure_ascii=False),flush=True)
        for coord in expected:
            assert f'{coord:.1f} m' in info,info
        if index==7:
            page.mouse.click(x,y)
            move=page.locator('#fieldMenu [data-key="menuOrder:move"]:visible')
            assert move.inner_text()==('ここへ移動' if locale.startswith('ja') else 'Move here')
            pending=read()
            assert pending['open'] and not pending['goal'] and pending['pos']==start['pos'],pending
            move.click()
            order=read()
            assert order['open'] and order['goal'] and math.dist(order['goal'],expected)<.8,order
        press('Escape')
        after=read()
        assert not after['open'] and not after['modal'] and after['view']==start['view'],after
        if index==7:
            assert after['goal']==order['goal']
            print(locale,'Esc',json.dumps(after),flush=True)
    assert not errors,errors
    page.close()

with sync_playwright() as api:
    browser=api.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist'])
    for locale in ['ja-JP','en-US']:
        explore(browser, locale)
    browser.close()
print('PASS K, visit all six sites, inspect, optional left-click and Move here, Esc keeps the route and camera')
