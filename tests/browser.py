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
    def wait_state(test, timeout=90000):
        page.wait_for_function("()=>{let w=JSON.parse(localStorage.getItem('lrfs12.world'));return w&&w.v===12&&(" + test + ")}", timeout=timeout)
    def at_speed(rate):
        page.wait_for_selector(f'#rates .sel[data-key="speed:{rate}"]')
    # Plan before ignition. Warnings are advisory, overload and overspending bind.
    page.wait_for_selector('#planner')
    assert button('preset:standard').get_attribute('aria-pressed') == 'true'
    assert button('launch').is_enabled()
    click('rocket:large')
    assert button('launch').is_disabled() and 'TLI' in page.locator('#planErrors').inner_text()
    click('preset:minimum')
    assert button('launch').is_enabled()
    assert page.locator('#outcomes .caution').count() == 4
    click('rocket:heavy')
    mirror = page.locator('#loadout [name="mirror"]')
    mirror.fill('28')
    assert button('launch').is_disabled() and 'budget' in page.locator('#planErrors').inner_text()
    click('preset:standard')
    click('plus:mirror')
    assert button('launch').is_enabled()
    click('minus:mirror')
    assert mirror.input_value() == '0'
    assert page.locator('#loadout [name="film"]').input_value() == '3'
    for width,height in [(320,600),(844,390),(1140,665)]:
        page.set_viewport_size(dict(width=width,height=height))
        assert page.locator('#planner').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert not page.evaluate("localStorage.getItem('lrfs12.world')")
    click('launch')
    # Changing language leaves the flight running.
    assert page.locator('#phase').inner_text()
    assert 'ELAPSED' in page.locator('#telemetry').inner_text()
    click('lang')
    assert '経過時間' in page.locator('#telemetry').inner_text()
    assert '×' in page.locator('#warp').inner_text()
    assert 'm' in page.locator('#altitude').inner_text()
    assert 'm/s' in page.locator('#velocity').inner_text()
    assert not page.evaluate("localStorage.getItem('lrfs12.world')")
    click('skip')
    wait_state("w.plan.tier==='heavy'&&w.plan.landed===4191&&w.cargo.film===3&&!w.cargo.mirror&&w.credits>55&&w.credits<56")
    click('settings')
    click('quality')
    click('close')
    assert '日' in page.locator('#elapsed').inner_text()
    for rate in (10, 100, 1000, 10000):
        page.keyboard.press(']')
        at_speed(rate)
    page.keyboard.press('[')
    at_speed(1000)
    page.keyboard.press('Space')
    assert '一時停止' in page.locator('#elapsed').inner_text()
    click('speed:10')
    # Three 200 kg hauls sieve to 300 kg of feed: 82 kg of frames, 135 kg of machines, a 60 kg rover kit.
    for trip in range(3):
        click('collect')
        wait_state('w.rovers[0].load>199&&!w.rovers[0].goal&&!w.rovers[0].dig')
        if trip == 0:
            at_speed(1)
            assert '1×' in page.locator('#toast').inner_text()
            click('settings')
            click('stop:process')
            click('stop:blocked')
            click('close')
        click('collect')
        if trip == 0:
            page.wait_for_function("()=>document.querySelector('#eta').innerText.includes('ふるい')")
            click('speed:10000')
        wait_state('!w.rovers[0].load&&!w.raw&&!w.rovers[0].goal&&Math.abs(w.feed-' + str(100 * (trip + 1)) + ')<1e-6')
        at_speed(10000)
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
    assert '1時間33分45秒' in page.locator('#prediction').inner_text()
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
    assert '3日' in page.locator('#modal').inner_text()
    click('supply')
    assert page.locator('#tiers button').count() == 3
    assert button('order').is_disabled()
    click('tier:large')
    feed = page.locator('#manifest [name="feed"]')
    for invalid in ('-1', '0.5', '999999'):
        feed.fill(invalid)
        assert button('order').is_disabled(), invalid
    feed.fill('1')
    click('tier:small')
    click('plus:core')
    click('minus:core')
    click('plus:core')
    click('plus:core')
    assert feed.input_value() == '1'
    assert '残予算' in page.locator('#shipping').inner_text()
    click('order')
    wait_state("w.order?.tier==='small'&&w.order.items.core===2&&w.order.items.feed===1")
    click('ops')
    click('supply')
    assert '着陸まで' in page.locator('#modal').inner_text()
    assert button('order').count() == 0
    click('lander:0')
    assert '小型着陸機' in page.locator('#objective').inner_text()
    click('speed:10000')
    # The new collector mines at 30 Hz until blocked by the changing terrain.
    wait_state('w.free&&!w.order&&w.landers.length===1&&w.cores===1', timeout=240000)
    at_speed(1)
    click('m:base')
    # The arrival stops acceleration. Inventory changes only on return to base.
    click('speed:100')
    wait_state('w.free&&w.cores===3')
    wait_state('w.sun.el>0.21&&w.temp>250&&w.store>19')
    click('pause')
    page.reload()
    wait_state('w.free&&w.cores===3')
    assert page.locator('#intro').is_hidden()
    assert page.locator('#planner').count() == 0
    assert page.evaluate("JSON.parse(localStorage.getItem('lrfs12.stopOff')).process")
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
    click('power')
    assert '日没時の蓄電' in page.locator('#modal').inner_text()
    click('schedule')
    furnace = page.locator('[data-circuit="furnace"][data-field="when"]')
    furnace.select_option('day')
    page.locator('[data-circuit="sieve"][data-field="rank"]').select_option('0')
    assert furnace.input_value() == 'day'
    wait_state("w.policy.furnace.when==='day'&&w.policy.sieve.rank===0")
    click('close')
    for x, y in [(390, 844), (320, 600), (844, 390), (1366, 768)]:
        page.set_viewport_size({'width': x, 'height': y})
        page.wait_for_function('()=>document.getElementById("surface").clientWidth===window.innerWidth')
        clipped = page.evaluate("""()=>[...document.querySelectorAll('button')].filter(b=>b.offsetWidth&&(b.getBoundingClientRect().x<0||b.getBoundingClientRect().right>innerWidth+3)).map(b=>b.textContent)""")
        assert not clipped, (x,y,clipped)
        click('power')
        for tab in ('power','schedule'):
            if tab == 'schedule':
                click(tab)
            assert page.locator('#modal .modal').evaluate('(e) => e.scrollWidth <= e.clientWidth+1'), (tab,x,y)
        click('close')
        click('ops')
        click('supply')
        assert page.locator('#modal .modal').evaluate('(e) => e.scrollWidth <= e.clientWidth+1'), ('supply',x,y)
        click('close')
    page.set_viewport_size({'width': 1140, 'height': 665})
    click('settings')
    click('reset')
    click('restart')
    click('preset:standard')
    click('launch')
    button('skip').wait_for(state='visible')
    page.keyboard.press('Space')
    click('power')
    click('kit:film')
    click('place')
    click('speed:10')
    wait_state("w.cells[0].k==='film'&&w.gen>10&&w.cargo.film===2")
    assert '薄膜太陽電池' in page.locator('#desk').inner_text()
    click('settings')
    click('reset')
    click('restart')
    click('preset:minimum')
    click('launch')
    assert '中型' in page.locator('#primary').inner_text()
    click('skip')
    wait_state("w.plan.tier==='medium'&&w.plan.landed===1280&&!w.cells.length&&!w.rovers.length&&!w.equipment.builder")
    assert button('m:drive').is_disabled() and button('m:build').is_disabled()
    assert '回収車がありません' in page.locator('#objective').inner_text()
    click('power')
    click('schedule')
    assert page.locator('[data-circuit="builder0"]').count() == 0
    click('close')
    click('supply')
    click('tier:medium')
    page.locator('#fittings summary').click()
    click('plus:rover')
    click('plus:furnace')
    click('order')
    wait_state('w.order?.items.furnace===1&&w.order.items.rover===1')
    page.reload()
    page.wait_for_selector('#game')
    assert page.locator('#intro').is_hidden() and page.locator('#planner').count() == 0
    wait_state("w.plan.tier==='medium'&&!w.equipment.furnace&&!w.rovers.length&&w.order?.items.rover===1")
    # The mast must precede the impactor. Fly a small crewless observing
    # station, target a later launch and use its saved map to dispatch a rover.
    click('settings')
    click('reset')
    click('restart')
    click('preset:minimum')
    click('rocket:large')
    for part in ('science', 'rover', 'solar', 'battery'):
        click('plus:' + part)
    click('launch')
    click('skip')
    click('ops')
    click('supply')
    assert 'sel' in button('stage:sun').get_attribute('class')
    assert button('stage:moon').is_disabled()
    click('tier:medium')
    click('plus:core')
    click('stage:moon')
    page.locator('#aim-x').fill('5001')
    assert button('order').is_disabled()
    page.locator('#aim-x').fill('3200')
    assert '範囲内に機器なし' in page.locator('#predictionStage').inner_text()
    page.locator('#aim-x').fill('16')
    assert '最大到達距離' in page.locator('#predictionStage').inner_text()
    assert '見通しあり' in page.locator('#predictionStage').inner_text()
    for width in (320, 1140):
        page.set_viewport_size(dict(width=width, height=665))
        assert page.locator('#modal .modal').evaluate('(e) => e.scrollWidth <= e.clientWidth+1')
    click('order')
    wait_state('w.order?.stage?.x===16')
    click('speed:10000')
    wait_state('w.impacts.length===1')
    at_speed(1)
    wait_state('w.impacts[0].observation?.layers?.length===2')
    click('survey:0')
    assert 'He-3' in page.locator('.atlas table').inner_text()
    page.set_viewport_size(dict(width=320, height=600))
    assert page.locator('#modal .modal').evaluate('(e) => e.scrollWidth <= e.clientWidth+1')
    page.reload()
    page.wait_for_selector('#game')
    page.set_viewport_size(dict(width=1140, height=665))
    click('ops')
    click('survey')
    click('digSite:1')
    wait_state('w.rovers[0].dig||w.rovers[0].load>0')
    assert not errors, errors
    browser.close()
    print('PASS end-to-end playthrough and small-screen checks')
