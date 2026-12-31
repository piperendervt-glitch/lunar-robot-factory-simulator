"""After node build.mjs --qa, render all saved starts in an isolated PC profile."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

trials = ['survey', 'workshop', 'moonwalk']
saves = ['advanced', 'ready', 'arrival', 'direct']
tasks = ['dig', 'rescue', 'fleet', 'metal', 'ice', 'visitor', 'plume', 'night', 'crew', 'orbit']
out = Path('logs/cinematic-starts')
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
        args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'])
    page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=1900, height=898))
    page.set_default_timeout(180000)
    errors = []
    page.on('pageerror', lambda e: errors.append(e.stack[:700]))
    page.on('console', lambda m: errors.append(m.text[:700])
            if m.type == 'error' or 'GL_INVALID' in m.text else None)
    page.goto(Path('play/qa.html').resolve().as_uri() + '?manual&easy')
    value = page.evaluate

    def cmd(key):
        value('async k=>{await lab.cmd(k)}', key)

    def press(key):
        page.locator(f'[data-key="{key}"]:visible').first.click()

    def check():
        assert value("lab.u.graphics.preset==='cinematic' && lab.u.graphics.level==='photoreal' && lab.u.graphics.cinematic")
        assert value("JSON.parse(localStorage['lrfs40.graphics']).preset==='cinematic'")
        assert not errors, errors[:3]

    def capture(name):
        value("""async()=>{
            if(!lab.u.clean)lab.cmd('clean')
            await lab.prepareView()
            for(let k=0;k<3;k++){lab.adapt(1);await new Promise(requestAnimationFrame)}
        }""")
        page.screenshot(path=out/(name+'.jpg'), quality=96)
        check()
        print('PASS', name, value('lab.u.observe'), flush=True)
        if value('lab.u.clean'):
            cmd('clean')

    def control(scope):
        item = page.locator(scope+' [data-start-picture]')
        item.wait_for(state='visible')
        assert item.input_value() == 'cinematic'
        return item

    value('()=>lab.home()')
    press('homePage:visit')
    page.locator('#home [data-start-picture]').select_option('cinematic')
    check()
    press('homePage')
    assert page.locator('#homeQuality').inner_text() == 'シネマティック'
    press('challenges')
    control('#modal').select_option('high')
    press('challenge:open:dig')
    page.locator('#modal [data-start-picture]').select_option('cinematic')
    check()
    press('back')
    control('#modal')
    cmd('close')
    for name in sys.argv[1:] or trials+saves+tasks:
        assert name in trials+saves+tasks
        if name in tasks:
            mission = value("localStorage.getItem('lrfs40.world')")
            press('challenges')
            control('#modal')
            press('challenge:open:'+name)
            control('#modal')
            press('challenge:start:'+name)
            page.wait_for_function("()=>lab.modal==='challengeInfo'")
            assert value('lab.w.challenge.id') == name
        else:
            press('homePage:'+('visit' if name in trials else 'more'))
            control('#home')
            cmd('startBase:'+name)
            if value("lab.modal==='replace'"):
                cmd('confirmLaunch')
            page.wait_for_function('()=>!!lab.w&&!document.querySelector("#home")')
            if name == 'moonwalk':
                cmd('vrDemo:flat')
        cmd('close')
        if name in ['arrival', 'direct']:
            cmd('ryView:ryugu')
        capture(name)
        if name == 'workshop':
            cmd('walk:66')
            assert value("lab.u.observe==='walk'")
            capture('inside')
            cmd('resetCam')
        if name == 'dig':
            cmd('challenge:leave')
            control('#modal')
            press('challenge:resume')
            page.wait_for_function("()=>lab.modal==='challengeInfo'")
            check()
            assert value("lab.w.challenge.id==='dig'")
        if name in tasks:
            assert value("localStorage.getItem('lrfs40.world')") == mission
        value('()=>lab.home()')
    browser.close()
    assert not errors, errors[:3]
