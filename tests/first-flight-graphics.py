"""Start from the original title, with no visit shortcut or manual simulation."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

release='--release' in sys.argv
name='LunarRobotFactorySimulator.html' if release else 'qa.html'
out=Path('logs/first-flight')
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio'])
    page=browser.new_page(offline=True,locale='ja-JP',viewport=dict(width=1440,height=900))
    page.set_default_timeout(120000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:300]))
    page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
    def shot(label):
        page.screenshot(path=out/(('' if release else 'qa-')+label+'.jpg'),quality=92)
        print(label,errors,flush=True)
    def key(k,scope='#planner'):
        return page.locator(f'{scope} [data-key="{k}"]:visible').first
    def check():
        assert page.evaluate("JSON.parse(localStorage['lrfs40.graphics']).cinematic")
        if not release:
            assert page.evaluate("lab.u.graphics.cinematic && lab.u.graphics.preset==='cinematic'")
    page.goto((Path('play')/name).resolve().as_uri()+('' if release else '?easy'))
    key('planFlight','#home').wait_for()
    assert key('planFlight','#home').inner_text().strip()=='詳細設定'
    if release:
        page.locator('#loading').wait_for(state='hidden')
        page.wait_for_timeout(1200)
    else:
        key('graphics','#home').press('Enter')
        key('gPreset:cinematic','#modal').wait_for()
        assert page.locator('#home').evaluate('e=>e.inert')
        key('close','#modal').click()
        assert not page.locator('#home').evaluate('e=>e.inert')
    shot('title')
    key('planFlight','#home').click()
    film=key('planQuality:cinematic')
    start=key('launch')
    film.click()
    assert film.get_attribute('aria-pressed')=='true' and start.is_enabled()
    check()
    shot('first-flight')
    for width in [320,390,768]:
        page.set_viewport_size(dict(width=width,height=720))
        assert page.locator('#planBody').evaluate('m=>m.scrollWidth<=m.clientWidth+1'), width
        assert film.evaluate('e=>e.getBoundingClientRect().bottom<document.querySelector("#checkout").getBoundingClientRect().top')
        if width==390: shot('phone')
    page.set_viewport_size(dict(width=1440,height=900))
    if not release:
        key('details').click()
        seed=page.locator('#planSeed')
        seed.fill('')
        key('planQuality:low').click()
        assert start.is_disabled() and seed.input_value()==''
        seed.fill('716')
        page.locator('#mult-budget').fill('1.2')
        key('minus:furnace').click()
        cargo=page.locator('#first-furnace').input_value()
        key('settings').click()
        key('settingsMore','#modal').click()
        key('graphics','#modal').click()
        key('gPreset:high','#modal').click()
        assert not key('cinematic','#modal').count()
        key('close','#modal .gfx').click()
        assert key('planQuality:high').get_attribute('aria-pressed')=='true'
        key('planQuality:auto').click()
        film.click()
        check()
        assert start.is_enabled() and seed.input_value()=='716'
        assert page.locator('#first-furnace').input_value()==cargo
        assert page.locator('#mult-budget').input_value()=='1.2'
    start.click()
    page.wait_for_selector('#phase')
    page.wait_for_timeout(3600)
    check()
    shot('launch')
    if not release:
        assert page.evaluate('lab.w.seed===716 && lab.w.realism.multipliers.budget===1.2')
        assert page.evaluate('lab.w.plan.items.furnace')==int(cargo)
    if release:
        key('begin','#intro').wait_for(timeout=230000)
        check()
        key('begin','#intro').click()
    else:
        key('skip','#intro').click()
    page.wait_for_selector('#firstSteps .firstHaul button')
    page.wait_for_timeout(1400)
    check()
    page.locator('#loading').wait_for(state='hidden')
    shot('landing')
    key('rover:0','#firstSteps').click()
    key('collect','#firstSteps').click()
    page.wait_for_selector('#firstSteps [data-key=unload]',timeout=75000)
    check()
    if not release:
        page.reload()
        key('resume','#home').wait_for()
        assert page.locator('#homeQuality').inner_text()=='シネマティック'
        key('planFlight','#home').click()
        assert film.get_attribute('aria-pressed')=='true'
        saved=page.evaluate("localStorage['lrfs40.world']")
        assert saved
        start.click()
        key('confirmLaunch','#modal').wait_for()
        key('close','#modal').click()
        assert page.evaluate("localStorage['lrfs40.world']")==saved
        assert start.is_enabled() and not page.locator('#planner').evaluate('e=>e.inert')
    assert not errors,errors
    print('PASS',name,'first launch, landing and mining with cinematic graphics',flush=True)
    browser.close()
