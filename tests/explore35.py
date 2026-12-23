"""Keyboard and pointing on the built QA page. Only the clock is stepped."""
from pathlib import Path
import os, json, sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
with sync_playwright() as p:
    browser = p.chromium.launch(channel=os.getenv("PW_CHANNEL","chrome"),
                                args=['--enable-webgl','--ignore-gpu-blocklist'])
    for locale in ['ja-JP','en-US']:
        page=browser.new_page(locale=locale,offline=True,viewport={'width':1280,'height':720})
        page.set_default_timeout(60000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda e:errors.append(e.text[:300]) if e.type=='error' else None)
        # By default the opening cards close after the first unloaded tray
        # (guide59.py). This run follows them further, so it keeps them.
        page.add_init_script("localStorage.setItem('lrfs40.guideMode','\"all\"')")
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
        tick()
        ja=locale=='ja-JP'
        first=page.locator('#firstSteps')
        assert not ev('lab.modal') and first.is_visible()
        assert ('はじめの一歩' if ja else 'First steps') in first.inner_text()
        assert first.locator('[data-key="where:rover0"]').is_visible()
        assert 1<=first.locator('[data-key^="where:"]').count()<=3
        mouse=['左ドラッグ','左クリック','右クリック'] if ja else ['Drag left','Left-click','Right-click']
        assert all(label in first.inner_text() for label in mouse)
        click('hideMouse','#firstSteps')
        assert first.is_visible() and not first.locator('[data-key="hideMouse"]').count()
        def measure():
            return ev("""()=>{
              const p=lab.projection.post(-2.7,-1.54,1.245)
              const b=document.querySelector('.objectPin.inlet').getBoundingClientRect()
              return Math.hypot(b.x+b.width/2-p[0],b.y+b.height/2-p[1])
            }""")
        diffs=[measure()]
        press('1')
        assert ev("lab.u.follow&&lab.u.mode==='drive'")
        assert first.is_visible() and not ev('lab.modal')
        diffs.append(measure())
        press('e')
        tick(6)
        assert ev('lab.w.rovers[0].load>0&&lab.w.rovers[0].cutDepth>0')
        tick(10)
        assert ev('lab.w.rovers[0].load===200&&!lab.w.rovers[0].lift')
        assert first.locator('[data-key="where:hopper"]').is_visible()
        press('z')
        tick(6)
        assert ev("lab.w.rovers[0].operation==='park'")
        tick(7)
        diffs.append(measure())
        tick(5)
        assert ev('lab.w.raw===200&&!lab.w.rovers[0].load')
        assert first.locator('[data-key^="where:"]').first.get_attribute('data-key')=='where:sieve'
        assert max(diffs)<.1,diffs
        assert len(actions)==6
        print(locale,actions,'hopper kg',ev('lab.w.raw'),'pin delta px',diffs,flush=True)
        click('hideFirst','#firstSteps')
        assert first.is_hidden()
        press('k')
        assert ev('lab.modal')=='guide'
        assert page.locator('#modal .materialFlow').is_visible()
        click('tutorial','#modal')
        assert ev('lab.modal')=='tutorial'
        labels=page.locator('#modal .surfaceKeys kbd').all_text_contents()
        keys=['1 – 9','W A S D / ↑←↓→','Shift','Esc','E / Z','M / K','Space / ]']
        mouse=['左ドラッグ','中 / Alt＋左ドラッグ','左クリック','右クリック','タッチ'] if ja else [
            'Left drag','Middle / Alt + drag','Left-click','Right-click','Touch']
        assert sorted(labels)==sorted(keys+mouse),labels
        print(locale,'surface controls',json.dumps(labels,ensure_ascii=False),flush=True)
        click('close','#modal')
        tick()
        assert not ev('lab.modal') and ev("lab.u.mode==='drive'")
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
        page.mouse.click(385,505,button='left')
        tick()
        menu=page.locator('#fieldMenu')
        assert menu.is_visible() and not ev('lab.w.rovers[0].goal')
        assert menu.locator('[data-key="menuOrder:dig"]').is_visible()
        click('menuOrder:cancel','#fieldMenu')
        assert menu.is_hidden() and not ev('lab.w.rovers[0].goal')
        page.mouse.click(385,505,button='left')
        click('menuOrder:move','#fieldMenu')
        tick()
        assert menu.is_hidden() and ev("lab.w.rovers[0].fieldTask.kind==='move'")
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
print('PASS non-modal first steps, selection, cutting, unloading, projection, controls, move menu, route, cancellation and optional guide')

