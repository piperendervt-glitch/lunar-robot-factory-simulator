"""Frames on uneven ground, and the picture behind the controls in full screen.
Build the test page first: node build.mjs --qa. Then: python tests/frames97.py [folder for pictures]"""
import sys
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

shots=Path(sys.argv[1]) if len(sys.argv)>1 else None
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist'])
    page=b.new_page(locale='ja-JP',offline=True,viewport=dict(width=1600,height=850))
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(45000)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    ev=page.evaluate
    ev('lab.render(9)')
    def shot(name):
        if shots:page.screenshot(path=str(shots/(name+'.png')))
    def click(k):
        page.locator('[data-key="'+k+'"]:visible').first.click();ev('lab.adapt()')
    def aim(d):
        ev('d=>{lab.u.sel=lab.w.cells.at(-1).id;lab.u.dir=d;delete lab.u.detached;lab.adapt()}',d)
    def finish():
        for _ in range(30):
            ev('lab.run(600)')
            if ev('!lab.w.jobs.length'):return
        raise AssertionError(ev('JSON.stringify([lab.w.t,lab.w.store,lab.w.jobs.map(j=>[j.phase,j.p,j.q,j.s,j.h]),lab.u.preview.issue])'))
    cells=lambda:ev('lab.w.cells.length')

    # The height stays as the player left it. The game says what would happen.
    page.keyboard.press('q');ev('lab.w.feed=5000;lab.w.store=20;lab.adapt()')
    for n in range(2):
        aim(0);click('place');finish();assert cells()==n+2,(n,cells())
    aim(0)
    assert ev('lab.u.h===1&&lab.u.preview.dest.h===1') and '折れ' in page.locator('#buildSummary .verdict').inner_text()
    ev('lab.render()');shot('warned')
    # Details offer a height that clears the ground. It is set only when picked.
    click('buildDetails');offer=page.locator('#buildOptions [data-key^="h:"]')
    tall=float(offer.get_attribute('data-key')[2:]);assert .3<=tall<.95,tall
    shot('details');offer.click();ev('lab.adapt()')
    assert ev('lab.u.h')==tall and page.locator('#frameHeight').input_value()=='%.2f'%tall and offer.count()==0
    assert '折れ' not in page.locator('#buildSummary .verdict').inner_text()
    page.locator('#frameHeight').fill('1.00');page.locator('#frameHeight').press('Tab');ev('lab.adapt()');assert ev('lab.u.h')==1
    click('buildDetails')
    click('place');text=page.locator('#modal .modal').inner_text()
    assert ev('!lab.w.jobs.length') and '崩れ' in text and 'cm 高く' in text,text
    print(text.replace('\n',' / '));shot('asked')
    page.locator('#modal [data-key=close]:visible').last.click();ev('lab.adapt()')
    assert ev('!lab.w.jobs.length') and page.locator('#modal').is_hidden()
    click('place');page.locator('#modal [data-key^=placeFit]').click();ev('lab.adapt()')
    assert ev('lab.w.jobs.length===1&&lab.w.jobs[0].h')==tall and ev('lab.u.h')==1,ev('lab.w.jobs')
    finish();assert cells()==4 and ev('!lab.w.debris.length&&lab.w.stress<.5')
    print('PASS the frame is',tall,'m high and stands, peak load',round(100*ev('lab.w.stress')),'%')

    # The world still does not protect the base from an order the player insists on.
    # Take the short one away again and set a full one in its place.
    ev("()=>{const w=lab.w;w.cells.pop();w.rev++;lab.u.h=1}");aim(0)
    click('place');click('placeAnyway');assert ev('lab.w.jobs[0].h')==1
    finish();fallen=ev('lab.w.debris.map(d=>d.carriage!=null)')
    assert cells()==1 and fallen.count(False)==3 and fallen.count(True)==1,fallen
    print('PASS an order given anyway breaks the base as forecast')

    # Full screen: no step in brightness where the controls begin.
    page.keyboard.press('Escape');ev('lab.adapt()')
    page.evaluate("()=>{const b=document.createElement('button');b.id='full';b.style='position:fixed;left:50%;top:50%;z-index:9999';b.onclick=()=>document.documentElement.requestFullscreen();document.body.append(b)}")
    page.click('#full');page.wait_for_function('!!document.fullscreenElement');ev("document.querySelector('#full').remove()")
    page.wait_for_timeout(500);ev('lab.adapt();lab.render()')
    top=ev("document.querySelector('#hud').getBoundingClientRect().top");assert top==74,top
    # Against a plain white picture only the tint itself is left.
    ev("()=>{document.querySelector('#surface').style.visibility='hidden';document.body.style.background='white'}")
    im=Image.open(BytesIO(page.screenshot())).convert('L');x=im.width//2
    rows=[im.getpixel((x,y)) for y in range(60,90)]
    assert rows[0]<200 and max(abs(a-b) for a,b in zip(rows,rows[1:]))<=3,rows
    ev("()=>{document.querySelector('#surface').style.visibility='';document.body.style.background=''}")
    shot('full')
    print('PASS no line below the exit button in full screen')
    assert not errors,errors
    b.close()
