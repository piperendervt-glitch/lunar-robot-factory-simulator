"""Interaction checks on the QA landing scene. Use the production tour for unmodified play."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

out = Path('logs/controls42')
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'), args=['--enable-webgl','--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width':1280,'height':720},has_touch=True,offline=True,locale='ja-JP')
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    ev, mouse, key = page.evaluate, page.mouse, page.keyboard
    def btn(k):
        return page.locator(f'[data-key="{k}"]:visible').first
    def drag(a,b,c,d,button='left'):
        mouse.move(a,b)
        mouse.down(button=button)
        mouse.move(c,d,steps=8)
        mouse.up(button=button)
        ev('lab.render()')
    def snap(name):
        ev('lab.render()')
        page.screenshot(path=out/(name+'.png'))
    def touch(kind,*coords):
        client.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[
            dict(x=x,y=y,id=i+1) for i,(x,y) in enumerate(coords)]))
        page.wait_for_timeout(65)
    client=page.context.new_cdp_session(page)
    try:
        ev('lab.render(9)')
        # Use one second vehicle to check additive selection, box selection and fan-out.
        ev("""() => {
          const r=lab.w.rovers[0]
          lab.w.rovers.push({...structuredClone(r),x:r.x-4,y:r.y,hold:0})
          lab.w.equipment.rover=2
          lab.render()
        }""")
        before=ev('[lab.u.az,lab.u.alt]')
        drag(540,430,552,460,'middle')
        assert ev('lab.u.az')!=before[0] and ev('lab.u.alt')!=before[1]
        key.down('Alt')
        drag(552,460,540,430)
        key.up('Alt')
        assert abs(ev('lab.u.az')-before[0])<.01
        key.press('Alt+ArrowLeft')
        assert ev('lab.u.az')>before[0]
        key.press('Home')
        ev('lab.render()')
        drag(450,450,480,462)
        assert ev('lab.u.pan.x!==0 && !lab.u.selected')
        old=ev('lab.u.dist')
        mouse.wheel(0,-210)
        page.wait_for_timeout(300)
        assert ev('lab.u.dist')<old
        key.press('Home')
        ev('lab.render()')
        # The first click replaces the old pin, so the second lands at
        # the same coordinates even when its original node has gone away.
        box=btn('machine:rover0').bounding_box()
        mx,my=box['x']+box['width']/2,box['y']+box['height']/2
        mouse.move(mx,my)
        expect(page.locator('#hoverHint')).to_contain_text('採掘ローバー')
        mouse.dblclick(mx,my,delay=30)
        ev('lab.render()')
        assert ev("lab.u.mode==='drive' && lab.u.dist<15")
        key.press('Home')
        ev('lab.render()')
        pts=ev('lab.w.rovers.map(r=>lab.projection.ground(r.x,r.y,.5))')
        print('Rover centres',pts,flush=True)
        btn('machine:rover0').click()
        btn('machine:rover1').click(modifiers=['Shift'])
        snap('multiple')
        assert sorted(ev('lab.u.group'))==[0,1]
        expect(page.locator('.selectedName')).to_have_count(2)
        key.press('Escape')
        ev('lab.render()')
        assert ev('lab.u.mode')=='base'
        key.down('Shift')
        drag(min(x for x,y,_ in pts)-45,min(y for x,y,_ in pts)-40,
             max(x for x,y,_ in pts)+45,max(y for x,y,_ in pts)+40)
        key.up('Shift')
        assert sorted(ev('lab.u.group'))==[0,1]
        mouse.click(635,510)
        expect(page.locator('#fieldMenu')).to_be_visible()
        assert ev('lab.w.rovers.every(r=>!r.goal)')
        key.press('Escape')
        assert ev('lab.u.mode')=='drive'
        expect(page.locator('#fieldMenu')).to_be_hidden()
        mouse.click(635,510,button='right')
        ev('lab.render()')
        print('Orders',ev('lab.w.rovers.map(r=>[r.fieldTask,r.goal])'),flush=True)
        assert ev('lab.w.rovers.every(r=>r.fieldTask?.kind==="dig")')
        btn('machine:hopper').click(button='right',modifiers=['Shift'])
        snap('queued')
        assert ev('lab.w.rovers.every(r=>r.queue[0]?.kind==="unload")')
        page.locator('#orderQueue button').first.click()
        assert ev('lab.w.rovers.filter(r=>r.queue?.length).length')==1
        ev("lab.cmd('stop');lab.render()")
        key.press('m')
        page.locator('[data-atlas="0"]').first.click()
        page.wait_for_timeout(400)
        mouse.click(730,505)
        expect(page.locator('#fieldMenu')).to_be_visible()
        btn('menuOrder:cancel').click(timeout=3000)
        expect(page.locator('#fieldMenu')).to_be_hidden()
        ev("lab.atlas.focus({x:-2.7,y:-1.54},8);lab.render()")
        page.wait_for_timeout(360)
        mb=page.locator('.atlasPlot canvas').bounding_box()
        mapx,mapy=mb['x']+mb['width']/2,mb['y']+mb['height']/2
        mouse.move(mapx,mapy)
        expect(page.locator('.atlasPlot output')).to_contain_text('ホッパー')
        assert ev('lab.w.rovers[0].fieldTask?.kind==="dig" && !lab.w.rovers[0].queue')
        key.down('Shift')
        mouse.click(mapx,mapy,button='right')
        key.up('Shift')
        assert ev('lab.w.rovers[0].queue.at(-1).kind')=='unload'
        assert ev('!lab.w.rovers[1].fieldTask')  # stopped, empty vehicle
        key.press('Escape')
        key.press('Escape')
        ev('lab.render()')
        btn('machine:rover0').click()
        # Remove the previous order's clickable destination marker so a
        # long press here lands on the ground, not the stop button.
        btn('stop').click()
        ev('lab.render()')
        old=ev('[lab.u.az,lab.u.dist]')
        ev("""() => {
          window.pointers=[]
          for(const k of ['pointerdown','pointermove','pointercancel','pointerup'])
            window.addEventListener(k,e=>pointers.push([k,e.pointerId,e.target.tagName,e.target.id,e.clientX,e.clientY]),true)
        }""")
        touch('Start',(475,470),(585,470))
        touch('Move',(420,450),(625,505))
        touch('End')
        print('Pinch',old,ev('[lab.u.az,lab.u.dist,pointers]'),flush=True)
        assert ev('lab.u.dist')<old[1] and ev('lab.u.az')!=old[0]
        key.press('Home')
        ev('lab.render()')
        btn('machine:rover0').click()
        ev('lab.render()')
        assert ev('lab.u.mode')=='drive'
        assert ev('!lab.w.rovers[0].fieldTask && document.elementFromPoint(635,510).id==="surface"')
        touch('Start',(635,510))
        page.wait_for_timeout(700)
        touch('End')
        print('Long press',ev('[lab.u.mode, lab.w.rovers[0].fieldTask, pointers.slice(-2)]'),flush=True)
        assert ev('lab.w.rovers[0].fieldTask?.kind')=='dig'
        touch('Start',(395,480))
        touch('Move',(460,495))
        touch('End')
        assert ev('lab.u.pan && Math.abs(lab.u.pan.x)>0')
        page.set_viewport_size({'width':390,'height':760})
        ev('lab.render()')
        page.touchscreen.tap(175,475)
        expect(page.locator('#fieldMenu')).to_be_visible()
        snap('phone-menu')
        assert ev('(()=>{const a=document.getElementById("fieldMenu").getBoundingClientRect();return a.x>=0&&a.right<=innerWidth&&a.bottom<=innerHeight})()')
        # Without WebGL, the flat chart must keep the same terrain point
        # under the pointer while zooming. Do not bypass picking.
        page.set_viewport_size({'width':1280,'height':720})
        page.add_init_script("""{
          const get=HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            return type.startsWith('webgl')?null:get.call(this,type,...args)
          }
        }""")
        page.reload()
        ev('lab.render(9)')
        assert page.locator('#graphicsAlert').is_visible()
        x,y,_=ev('lab.projection.ground(-.5,-6,0)')
        mouse.move(x,y)
        mouse.wheel(0,-300)
        page.wait_for_timeout(350)
        ev('lab.render()')
        xx,yy,_=ev('lab.projection.ground(-.5,-6,0)')
        assert abs(xx-x)<1 and abs(yy-y)<1 and ev('lab.u.dist')<21
        btn('machine:rover0').click()
        mouse.click(x,y)
        expect(page.locator('#fieldMenu')).to_be_visible()
        btn('menuOrder:move').click()
        ev('lab.render()')
        assert ev('lab.w.rovers[0].fieldTask?.kind')=='move'
        assert not errors,errors
        print('PASS 42 mouse, map, Shift, add/remove orders, pinch, twist, long press and small screen')
    except Exception:
        print('Errors',errors,flush=True)
        snap('field-check')
        raise
    finally:
        browser.close()
