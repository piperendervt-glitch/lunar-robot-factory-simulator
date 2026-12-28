"""Production HTML. New launch, persisted settings and explicit slot replacement."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                                 args=['--enable-webgl','--ignore-gpu-blocklist'])
    page = browser.new_page(offline=True,locale='en-US',viewport={'width':1280,'height':720})
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri())
    def button(k):
        return page.locator(f'[data-key="{k}"]:visible').first
    def click(k):
        button(k).click()
    def expand(section):
        panel = page.locator(f'#modal details[data-section="{section}"]')
        if panel.get_attribute('open') is None:
            panel.locator(':scope > summary').click()
    def store(k):
        return page.evaluate("k=>JSON.parse(localStorage.getItem('lrfs31.'+k))",k)
    expect(page.locator('#home article button')).to_have_count(2)
    click('startSettings')
    expand('sound')
    for group, val in [('voice',17),('effects',24),('music',63)]:
        page.locator(f'[data-mix="{group}"]').fill(str(val))
    assert store('mix')==dict(music=.63,voice=.17,effects=.24)
    click('lang')
    expand('sound')
    assert '音量' in page.locator('#mix').inner_text()
    click('close')
    click('liftoff')
    click('skip')
    page.locator('#modal [data-key=close]').first.click()
    click('menu')
    click('settings')
    expand('sound')
    assert '音量' in page.locator('#mix').inner_text()
    expand('input')
    click('tutorial')
    expect(page.locator('#modal .surfaceKeys')).to_contain_text('ドラッグ')
    page.reload()
    expect(button('resume')).to_be_visible()
    assert store("mix")['music']==.63
    previous=store('world')
    assert previous['v']==31 and previous['fieldControl']
    click('liftoff')
    expect(button('confirmLaunch')).to_be_visible()
    click('close')
    click('homePage:more')
    click('planFlight')
    click('preset:minimum')
    click('launch')
    expect(button('confirmLaunch')).to_be_visible()
    assert store('world')==previous
    click('confirmLaunch')
    click('skip')
    page.locator('#modal [data-key=close]').first.click()
    expect(button('m:drive')).to_be_disabled()
    assert not store('world')['rovers']
    assert not errors, errors
    print('PASS title, independent audio settings, language, tutorial review, slot replacement and plan choice')
    browser.close()
