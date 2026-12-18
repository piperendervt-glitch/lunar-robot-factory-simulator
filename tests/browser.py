"""Optional full click-through test. Run python tests/browser.py from the repo root.
Requires Playwright for Python and its Chromium browser. Uses a new temporary context.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as sw:
    options = dict(args=['--enable-unsafe-swiftshader', '--enable-webgl'])
    if 'CHROMIUM' in os.environ:
        options['executable_path'] = os.environ['CHROMIUM']
    browser = sw.chromium.launch(**options)
    page = browser.new_page(viewport={'width': 1140, 'height': 665})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
    page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri())
    page.set_default_timeout(60000)
    def button(name):
        return page.locator('[data-key="' + name + '"]').first
    def click(name):
        print('button', name, flush=True)
        button(name).click()
    def wait_state(test):
        page.wait_for_function("()=>{let w=JSON.parse(localStorage.getItem('lrfs9.world'));return w&&(" + test + ")}", timeout=90000)
    click('lang')
    if button('skip').is_visible():
        click('skip')
    click('settings')
    click('quality')
    click('close')
    click('speed')
    click('speed')
    for _ in range(3):
        click('collect')
        wait_state('w.rovers[0].load>0&&!w.rovers[0].goal')
        click('collect')
        wait_state('!w.rovers[0].load&&!w.raw&&!w.rovers[0].goal')
    click('m:build')
    for i in range(6):
        page.wait_for_function("()=>{let b=document.querySelector('button[data-key=place]');return b&&!b.disabled}")
        click('place')
        wait_state('w.rev>=' + str(i + 1))
    button('close').wait_for(state='visible')
    assert '最初の回収車が完成' in page.locator('#modal').inner_text()
    click('close')
    click('ops')
    click('order:core')
    wait_state('w.free&&w.cores===3')
    click('pause')
    page.reload()
    wait_state('w.free&&w.cores===3')
    assert '自由建設' in page.locator('#objective').inner_text()
    click('m:build')
    click('catalog')
    click('kit:solar')
    for x, y in [(390, 844), (320, 600), (844, 390), (1366, 768)]:
        page.set_viewport_size({'width': x, 'height': y})
        page.wait_for_function('()=>document.getElementById("surface").clientWidth===window.innerWidth')
        clipped = page.evaluate("""()=>[...document.querySelectorAll('button')].filter(b=>b.offsetWidth&&(b.getBoundingClientRect().x<0||b.getBoundingClientRect().right>innerWidth+3)).map(b=>b.textContent)""")
        assert not clipped, (x,y,clipped)
    assert not errors, errors
    browser.close()
    print('PASS end-to-end playthrough and small-screen checks')
