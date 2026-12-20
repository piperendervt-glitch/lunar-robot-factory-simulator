"""Check what the player sees in both languages. The production run is hands36.py."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

def check(browser, locale):
    page = browser.new_page(locale=locale, offline=True, viewport=dict(width=1280,height=720))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(45000)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    ev = page.evaluate
    ev('lab.render(9)')
    def redraw():
        ev('lab.adapt()')
    def press(k):
        page.keyboard.press(k)
        redraw()
    def click(k):
        page.locator('[data-key="'+k+'"]:visible').first.click()
        redraw()
    def mark():
        return ev('lab.projection.post(-2.7,-1.54,1.245)')
    start=mark()
    ja=locale.startswith('ja')
    press('q')
    assert ev("lab.u.mode==='build'")
    assert mark()==start, (start,mark())
    panel=page.locator('#buildSummary')
    assert panel.locator('> div:visible').count()==5
    assert page.locator('#quick button:visible').count()==6
    assert page.locator('#quick button small:visible').count()==12
    assert page.locator('#buildOptions').is_hidden()
    assert not any(s in panel.inner_text() for s in ('mrad','N·m','MJ','+X','−X'))
    def reason(code,word):
        text=panel.locator('.verdict').inner_text()
        assert ev('lab.u.preview.issue')==code and word in text, (code,text)
        assert page.locator('[data-key="place"]:visible').is_disabled()
        print(locale,code,text,flush=True)
    reason('stock','ふるい' if ja else 'sieve')
    assert '0 / 30 kg' in panel.inner_text()
    assert panel.locator('.materialLink').count()==2
    page.mouse.move(430,417)
    page.wait_for_function("lab.u.preview.issue==='detached'")
    redraw()
    reason('detached','支え' if ja else 'support')
    page.mouse.click(430,417)
    assert ev('!lab.w.jobs.length')
    page.mouse.move(895,347)
    page.wait_for_function("lab.u.preview.issue==='stock'")
    redraw()
    for d in [2,1,3,0]:
        press('x')
        assert ev('lab.u.dir')==d
        if d==1:
            reason('ship','着陸船' if ja else 'lander')
    press('2')
    reason('taken','空き' if ja else 'empty')
    press('1')
    click('buildDetails')
    for k in ['chain','register','remove','next','prev','assignBuilder','advise',
              'who:-1','who:0','who:1','adjust:-1','adjust:1',*[f'd:{i}' for i in range(6)]]:
        assert page.locator('#buildOptions [data-key="'+k+'"]').is_visible(),k
    assert page.locator('#feet tbody td').count()==8
    assert page.locator('#frameHeight').is_visible()
    detail=page.locator('#buildOptions').inner_text()
    assert all(x in detail for x in ('N·m','mrad','mm','/4','%','X 0 m','Y 0 m','Z 1.18 m')),detail
    assert mark()==start
    click('buildDetails')
    click('findMachine:sieve')
    assert ev("lab.u.selected.id==='sieve'&&!lab.w.jobs.length")
    press('q')
    click('findMachine:hopper')
    assert ev("lab.u.selected.id==='hopper'&&!lab.w.jobs.length")
    assert not errors,errors
    page.close()

with sync_playwright() as api:
    browser = api.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                                  args=['--enable-webgl','--ignore-gpu-blocklist'])
    for lang in ['ja-JP','en-US']:
        check(browser,lang)
    # Flat canvas projects the top, including the vertical offset for
    # stacked floors. Verify the displayed centre selects the same side.
    page=browser.new_page(locale='ja-JP',offline=True,viewport=dict(width=1280,height=720))
    page.add_init_script("""{
      const context=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(k,...args){
        return k==='webgl2'?null:context.call(this,k,...args)
      }
    }""")
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual',timeout=60000)
    page.evaluate("lab.render(9)")
    page.keyboard.press('q')
    page.evaluate('lab.adapt()')
    assert '地図表示' in page.locator('#graphicsAlert').inner_text()
    for dx,dy,d in [(0,1,2),(-1,0,1),(0,-1,3),(1,0,0)]:
        x,y,*_=page.evaluate('([x,y])=>lab.projection.post(x,y,lab.w.cells[0].z)',[dx,dy])
        page.mouse.move(x,y)
        page.wait_for_function('d=>lab.u.dir===d&&!lab.u.detached',arg=d,timeout=5000)
        page.evaluate('lab.adapt()')
    print('PASS flat map frame alignment')
    browser.close()
print('PASS five rows, four reasons, cursor, rotation, unchanged camera, full details and both links')
