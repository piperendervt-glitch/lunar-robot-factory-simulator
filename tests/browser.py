"""Optional full click-through test. Run python tests/browser.py from the repo root.
Requires Playwright for Python and its Chromium browser. Uses a new temporary context.
Set PW_CHANNEL=msedge or PW_CHANNEL=chrome to drive an installed browser instead.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as sw:
    options = dict(args=['--enable-unsafe-swiftshader', '--enable-webgl'])
    if 'CHROMIUM' in os.environ:
        options['executable_path'] = os.environ['CHROMIUM']
    if 'PW_CHANNEL' in os.environ:
        options = dict(channel=os.environ['PW_CHANNEL'], args=['--enable-webgl', '--ignore-gpu-blocklist'])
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
        page.wait_for_function("()=>{let w=JSON.parse(localStorage.getItem('lrfs10.world'));return w&&(" + test + ")}", timeout=90000)
    click('lang')
    if button('skip').is_visible():
        click('skip')
    click('settings')
    click('quality')
    click('close')
    for _ in range(4):
        click('speed')
    assert button('speed').inner_text() == '16×'
    # Three 200 kg hauls sieve to 300 kg of feed: 82 kg of frames, 135 kg of machines, a 60 kg rover kit.
    for trip in range(3):
        click('collect')
        wait_state('w.rovers[0].load>199&&!w.rovers[0].goal&&!w.rovers[0].dig')
        click('collect')
        wait_state('!w.rovers[0].load&&!w.raw&&!w.rovers[0].goal&&Math.abs(w.feed-' + str(100 * (trip + 1)) + ')<1e-6')
    click('m:build')
    height = page.locator('#frameHeight')
    height.fill('1.17')
    click('adjust:1')
    click('advise')
    assert float(height.input_value()) == 1.18, 'Suggest must keep the chosen height'
    assert page.locator('#feet tbody td').count() == 8
    assert 'mrad' in page.locator('#prediction').inner_text()
    for invalid in ('0.29', '1.011', '1.51'):
        height.fill(invalid)
        assert button('place').is_disabled(), invalid
    height.fill('1.00')
    for i in range(6):
        page.wait_for_function("()=>{let b=document.querySelector('button[data-key=place]');return b&&!b.disabled}")
        if i == 2:
            page.wait_for_function("()=>document.querySelector('#prediction').innerText.includes('地面と干渉')")
            assert button('place').is_enabled(), 'A physical warning still permits placement'
            height.fill('0.50')
            assert '地面と干渉' not in page.locator('#prediction').inner_text()
        click('place')
        wait_state('w.rev>=' + str(i + 1))
    wait_state('w.cells[3].h===0.5')
    button('close').wait_for(state='visible')
    assert '最初の回収車が完成' in page.locator('#modal').inner_text()
    click('close')
    click('ops')
    click('order:core')
    wait_state('w.free&&w.cores===3')
    wait_state('w.sun.el>0.21&&w.temp>250&&w.store>19')
    click('pause')
    page.reload()
    wait_state('w.free&&w.cores===3')
    assert '自由建設' in page.locator('#objective').inner_text()
    click('m:drive')
    click('grade')
    for field, value in dict(x='3', y='-2', width='1.2', height='1.2', z='0.03').items():
        page.locator('#gradeForm [name="' + field + '"]').fill(value)
    click('gradeStart')
    wait_state('w.rovers[0].grade&&w.rovers[0].grade.z===0.03')
    click('stop')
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
