"""Keyboard and pointing on the built QA page. Only the clock is stepped."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel=os.getenv("PW_CHANNEL","chrome"),
                                args=['--enable-webgl','--ignore-gpu-blocklist'])
    for locale in ['ja-JP','en-US']:
        page=browser.new_page(locale=locale,viewport={'width':1280,'height':720})
        page.set_default_timeout(12000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda e:errors.append(e.text[:300]) if e.type=='error' else None)
        page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
        ev=page.evaluate
        actions=[]
        def click(key,root='#hud'):
            page.locator(f'{root} [data-key="{key}"]:visible').first.click()
            actions.append(key)
        def tick(t=0):
            ev('(t)=>{if(t)lab.run(t);lab.adapt()}',t)
        def press(k):
            page.keyboard.press(k)
            actions.append(k)
            tick()
        ev('lab.home()')
        click('liftoff')
        click('skip')
        assert ev('lab.modal')=='tutorial'
        instructions=page.locator('#modal').inner_text()
        assert all(k in instructions for k in ['1','E','Z','K','M','W'])
        click('close','#modal')
        tick()
        def measure():
            return ev("""()=>{
              const p=lab.projection.post(-2.7,-1.54,1.245)
              const b=document.querySelector('.objectPin.inlet').getBoundingClientRect()
              return Math.hypot(b.x+b.width/2-p[0],b.y+b.height/2-p[1])
            }""")
        diffs=[measure()]
        press('1')
        assert ev("lab.u.follow&&lab.u.mode==='drive'")
        diffs.append(measure())
        press('e')
        tick(6)
        assert ev('lab.w.rovers[0].load>0&&lab.w.rovers[0].cutDepth>0')
        tick(10)
        assert ev('lab.w.rovers[0].load===200&&!lab.w.rovers[0].lift')
        press('z')
        tick(6)
        assert ev("lab.w.rovers[0].operation==='park'")
        tick(7)
        diffs.append(measure())
        tick(5)
        assert ev('lab.w.raw===200&&!lab.w.rovers[0].load')
        assert max(diffs)<.1,diffs
        assert len(actions)==6
        print(locale,actions,'hopper kg',ev('lab.w.raw'),'pin delta px',diffs,flush=True)
        click('details35')
        panel=page.locator('#inspect')
        assert not panel.locator('[data-key="supplySwitch:sieve"]').count()
        assert panel.locator('[data-key="teachMenu"]').count()
        click('pointForm','#inspect')
        page.locator('#to-x').fill('45000')
        click('point:xy','#modal')
        msg=page.locator('#toast').inner_text()
        assert ('測量範囲' in msg or 'Outside' in msg),msg
        click('deselect','#inspect')
        page.mouse.click(385,505,button='right')
        tick()
        assert ev("lab.w.rovers[0].goal&&document.querySelector('.groundPath .track').points.length>=2")
        assert 'm' in page.locator('.objectPin.destination').inner_text()
        click('stop','#action')
        tick(1)
        assert not ev('lab.w.rovers[0].goal')
        press('m')
        assert ev("lab.atlas.open")
        press('m')
        assert not ev("lab.atlas.open")
        press('k')
        page.locator('#modal details:has([data-key="pin:buildfilm"]) > summary').last.click()
        click('pin:buildfilm','#modal')
        tick()
        assert ev("lab.u.pin.id==='buildfilm'&&lab.u.pin.placement.k==='film'")
        click('m:build','#lesson')
        tick()
        assert ev("lab.u.mode==='build'&&lab.u.k==='film'&&!lab.u.preview.err")
        assert not errors,errors
        page.close()
    browser.close()
print('PASS free landing, selection, cutting, unloading, projection, route, cancellation and optional guide')

