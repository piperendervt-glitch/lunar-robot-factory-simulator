"""The hopper's "Show unloading position" button on the built QA page.
Build QA first. usage: python tests/unload-pin.py [screenshot folder]"""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright

shots=Path(sys.argv[1]) if len(sys.argv)>1 else None
with sync_playwright() as p:
    browser=p.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                              args=['--enable-webgl','--ignore-gpu-blocklist'])
    page=browser.new_page(locale='ja-JP',offline=True,viewport={'width':1280,'height':720})
    page.set_default_timeout(60000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    ev=page.evaluate
    ev('lab.home()')
    for key in ['liftoff','skip']:
        page.locator(f'[data-key="{key}"]:visible').first.click()
    ev("lab.cmd('machine:hopper')")
    ev('lab.adapt()')
    button=page.locator('[data-key="pinDock"]')
    for fold in page.locator('details:not([open]):has([data-key="pinDock"]) > summary').all():
        fold.click()
    button.click()
    ev('lab.adapt()')
    assert not errors,errors
    lesson=page.locator('#lesson')
    dock=ev('({...lab.u.pin})')
    assert lesson.is_visible() and '砂を降ろす位置' in lesson.inner_text(),lesson.inner_text()
    assert dock['cmd']=='rover:0' and not ev('!!lab.u.selected')
    if shots:
        shots.mkdir(parents=True,exist_ok=True);page.screenshot(path=str(shots/'unload-pin.png'))
    # The text follows the language while the place stays marked.
    ev("lab.cmd('lang')");ev('lab.adapt()')
    assert 'Unloading position' in lesson.inner_text() and ev('[lab.u.pin.x,lab.u.pin.y]')==[dock['x'],dock['y']]
    lesson.locator('[data-key="unpin"]').click()
    ev('lab.adapt()')
    assert not ev('!!lab.u.pin') and lesson.is_hidden()
    assert not errors,errors
    browser.close()
print('PASS unloading position from the hopper panel, in Japanese and English')
