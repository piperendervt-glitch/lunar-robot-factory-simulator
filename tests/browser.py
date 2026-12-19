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
        # Some shortcuts are repeated on the HUD underneath a dialog.
        scope = '#modal' if page.locator('#modal').is_visible() else '#hud'
        return page.locator(f'{scope} [data-key="{name}"]:visible').first
    def click(name):
        print('button', name, flush=True)
        button(name).click()
    def open_supply():
        click('earth')
        assert '打ち上げ記録' in page.locator('#modal').inner_text()
        click('supply')
    def wait_state(test, world_seconds=60000, *, since=None, reject="false"):
        # Read the production save. Accelerated physics has a per-batch
        # time budget (48 ms on the worker). A fixed elapsed-time
        # limit on the whole trip would also depend on rendering cost.
        # Wait for a new saved world time (or the condition). Playwright's
        # timeout is only a watchdog for a frozen clock / missing save.
        # Autosave is every 3 real seconds and also on events and actions.
        last = None
        read = """last=>{
            const w=JSON.parse(localStorage.getItem('lrfs29.world'))
            if(!w||w.v!==29)return false
            const done=!!(""" + test + """), failed=!!(""" + reject + """)
            if(!done&&!failed&&last===w.t)return false
            return {done,failed,t:w.t}
        }"""
        try:
            while True:
                change = page.wait_for_function(read, arg=last, polling=100)
                state = change.json_value()
                change.dispose()
                now = state['t']
                if since is None:
                    since = now
                assert now >= (since if last is None else last), ('World clock reversed', last, now)
                assert not state['failed'], ('Invalid state', reject, now)
                assert now - since <= world_seconds, ('World deadline', test, since, now, world_seconds)
                if state['done']:
                    return now
                last = now
        except Exception:
            print('Waiting for', test, 'from', since, page.evaluate("""()=>{
                const w=JSON.parse(localStorage.getItem('lrfs29.world'))
                return w&&{time:w.t, speed:document.querySelector('#rates .sel')?.dataset.key,
                    modal:!document.querySelector('#modal')?.hidden, flight:w.order?.left,
                    ships:w.landers.map(l=>l.items), grid:w.grid, cable:w.equipment.cable,
                    rovers:w.rovers.map(r=>({x:r.x, y:r.y, goal:r.goal, charge:r.kwh,
                        load:r.load, freight:r.freight, wait:r.waitDock, fitting:r.installing,
                        stalled:r.stalled}))}
            }"""), flush=True)
            raise
    def at_speed(rate):
        page.wait_for_selector(f'#rates .sel[data-key="speed:{rate}"]')
    # A pre-polar save must remain intact. Show the reason for a missing
    # resume option in both languages before starting another flight.
    page.wait_for_selector('#planner')
    page.evaluate("localStorage.setItem('lrfs21.world', JSON.stringify({v:21}))")
    page.reload()
    warning = page.locator('#planner p.caution[role=alert]')
    warning.wait_for()
    assert 'Cannot resume save v21' in warning.inner_text()
    click('lang')
    assert '保存版 21 は移行できません' in warning.inner_text()
    click('lang')
    assert page.evaluate("localStorage.getItem('lrfs21.world')") == '{"v":21}'
    page.evaluate("localStorage.removeItem('lrfs21.world')")
    page.reload()
    # Plan before ignition. Warnings are advisory, overload and overspending bind.
    page.wait_for_selector('#planner')
    assert button('preset:standard').get_attribute('aria-pressed') == 'true'
    assert button('level:intro').get_attribute('aria-pressed') == 'true'
    click('level:standard')
    click('details')
    assert page.locator('[data-feature="excavate"]').is_checked()
    assert page.locator('[data-feature="structure"]').is_checked()
    assert not page.locator('[data-feature="scatter"]').is_checked()
    assert page.locator('[data-feature="wear"]').is_checked()
    assert not page.locator('[data-feature="radio"]').is_checked()
    assert not page.locator('[data-feature="earthOnly"]').is_checked()
    assert page.locator('#first-tie').input_value() == '0'
    assert not page.locator('[data-feature="battery"]').is_checked()
    page.locator('[data-feature="battery"]').check()
    assert page.locator('[data-feature="battery"]').is_checked()
    assert '1,350 Cr' in page.locator('#planEconomy').inner_text()
    page.locator('#mult-price').fill('1.1')
    assert button('launch').is_disabled() and 'Adjusted' in page.locator('#planEconomy').inner_text()
    page.locator('#mult-budget').fill('1.2')
    page.locator('#mult-income').fill('1.5')
    assert button('launch').is_enabled() and '187.5 Cr' in page.locator('#planEconomy').inner_text()
    assert '1,620 Cr' in page.locator('#planCost').inner_text()
    assert page.locator('[data-price="core"]').inner_text() == '38.5'
    for width in (320, 1140):
        page.set_viewport_size(dict(width=width, height=665))
        assert page.locator('#planner').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    click('resetEconomy')
    assert 'Adjusted' not in page.locator('#planEconomy').inner_text()
    assert page.locator('[data-feature="battery"]').is_checked()
    page.locator('#mult-income').fill('0.5')
    click('level:intro')
    assert page.locator('#mult-income').input_value() == '1'
    assert page.locator('#features input:checked').count() == 0
    page.locator('#robotsOnly').check()
    assert page.locator('#robotsOnly').is_checked()
    page.locator('#robotsOnly').uncheck()
    click('details')
    assert button('launch').is_enabled()
    click('rocket:large')
    assert button('launch').is_disabled() and 'TLI' in page.locator('#planErrors').inner_text()
    click('preset:minimum')
    assert button('launch').is_enabled()
    assert page.locator('#outcomes .caution').count() == 4
    click('rocket:heavy')
    mirror = page.locator('#loadout [name="mirror"]')
    mirror.fill('34')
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
    assert not page.evaluate("localStorage.getItem('lrfs29.world')")
    click('launch')
    # Changing language leaves the flight running.
    assert page.locator('#phase').inner_text()
    assert 'ELAPSED' in page.locator('#telemetry').inner_text()
    click('lang')
    assert '経過時間' in page.locator('#telemetry').inner_text()
    assert '×' in page.locator('#warp').inner_text()
    assert 'm' in page.locator('#altitude').inner_text()
    assert 'm/s' in page.locator('#velocity').inner_text()
    assert not page.evaluate("localStorage.getItem('lrfs29.world')")
    click('skip')
    wait_state("w.plan.tier==='heavy'&&w.plan.landed===4191&&w.cargo.film===3&&!w.cargo.mirror&&Math.abs(w.credits-238.00625)<1e-7&&!w.accounts.adjusted")
    page.keyboard.press('v')
    assert button('look:mast').is_disabled()
    assert page.locator('[data-optic]').count() == 3
    click('optic:photo')
    assert page.evaluate("JSON.parse(localStorage.getItem('lrfs29.optics')).photo")
    click('optic:eye')
    click('lamp:all:0:false')
    click('lamp:work:0:true')
    wait_state('!w.lights.base&&!w.rovers[0].lights.head&&w.rovers[0].lights.work')
    click('look:0')
    wait_state('w.camera===0')
    page.reload()
    page.wait_for_selector('#finder')
    wait_state('w.camera===0&&!w.lights.base&&!w.rovers[0].lights.head&&w.rovers[0].lights.work')
    page.keyboard.press('h')
    assert page.locator('#hud').is_hidden()
    page.mouse.click(400,250)
    assert page.locator('#finder').is_visible()
    page.keyboard.press('v')
    click('lamp:all:0:linked')
    click('look:zenith')
    assert 'EL 79' in page.locator('#finder').inner_text()
    page.mouse.move(400,350)
    page.mouse.down()
    page.mouse.move(400,230)
    page.mouse.up()
    page.wait_for_function("()=>document.querySelector('#finder').innerText.includes('EL 90.0')")
    page.locator('#finder [data-key="clean"]').click()
    assert page.locator('#hud').is_hidden()
    page.keyboard.press('h')
    page.locator('#finder [data-key="resetCam"]').click()
    wait_state("w.camera===-1&&w.lights.base&&w.rovers[0].lights.head==='linked'")
    click('settings')
    click('graphics')
    click('gPreset:low')
    page.locator('#modal [data-key="settings"]').click()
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
            click('notices')
            click('stopOptions')
            click('stop:process')
            click('stop:blocked')
            page.keyboard.press('Escape')
            assert button('stopOptions').is_visible()
            click('close')
        click('collect')
        if trip == 0:
            wait_state("document.querySelector('#eta').innerText.includes('ふるい')")
            click('speed:10000')
        wait_state('!w.rovers[0].load&&!w.raw&&!w.rovers[0].goal&&Math.abs(w.feed-' + str(100 * (trip + 1)) + ')<1e-6')
        if trip == 0:
            assert '+42.00 Cr' in page.locator('#toast').inner_text()
        at_speed(10000)
    click('m:build')
    assert button('shapes').count() == 0
    assert '最大曲げ' in page.locator('#actual').inner_text()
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
        wait_state("document.querySelector('button[data-key=place]')?.disabled===false")
        if i == 2:
            page.wait_for_function("()=>document.querySelector('#prediction').innerText.includes('地面と干渉')")
            assert button('place').is_enabled(), 'A physical warning still permits placement'
            height.fill('0.50')
            assert '地面と干渉' not in page.locator('#prediction').inner_text()
        click('place')
        wait_state('w.rev>=' + str(i + 1))
    wait_state('w.cells[3].h===0.5')
    wait_state('w.free&&w.made===1&&w.rovers.length===2')
    button('close').wait_for(state='visible')
    assert '最初の回収車が完成' in page.locator('#modal').inner_text()
    assert '+150.00 Cr' in page.locator('#modal').inner_text()
    click('park')
    wait_state('w.rovers[0].goal?.x===-7||w.rovers[0].x<-6')
    click('ops')
    assert '3日' in page.locator('#modal').inner_text()
    open_supply()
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
    open_supply()
    assert '着陸まで' in page.locator('#modal').inner_text()
    assert button('order').count() == 0
    click('lander:0')
    assert '小型着陸機' in page.locator('#objective').inner_text()
    click('speed:10000')
    # The new collector mines at 30 Hz until blocked by the changing terrain.
    wait_state('w.free&&!w.order&&w.landers.length===1&&w.cores===1', world_seconds=265440)
    at_speed(1)
    click('m:base')
    # The arrival stops acceleration. Inventory changes only on return to base.
    click('speed:100')
    wait_state('w.free&&w.cores===3')
    wait_state('w.sun.el>0.02&&w.sun.el<0.04&&w.temp>155&&w.temp<180&&w.store>19')
    click('pause')
    page.reload()
    wait_state('w.free&&w.cores===3')
    assert page.locator('#intro').is_hidden()
    assert page.locator('#planner').count() == 0
    assert page.evaluate("JSON.parse(localStorage.getItem('lrfs29.stopOff')).process")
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
    click('category:power')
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
        page.keyboard.press('v')
        assert page.locator('#modal .modal').evaluate('(e) => e.scrollWidth <= e.clientWidth+1'), ('sky',x,y)
        click('close')
        click('power')
        for tab in ('power','schedule'):
            if tab == 'schedule':
                click(tab)
            assert page.locator('#modal .modal').evaluate('(e) => e.scrollWidth <= e.clientWidth+1'), (tab,x,y)
        click('close')
        click('ops')
        open_supply()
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
    click('level:standard')
    click('details')
    page.locator('#mult-budget').fill('1.2')
    page.locator('#mult-income').fill('1.5')
    page.locator('#mult-price').fill('1.1')
    click('details')
    assert '調整あり' in page.locator('#planEconomy').inner_text()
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
    open_supply()
    assert '調整あり' in page.locator('.economySummary').inner_text()
    assert '54.21 Cr' in button('tier:small').inner_text()
    assert '38.5 Cr' in page.locator('label[for="qty-core"]').inner_text()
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
    wait_state("w.accounts.adjusted&&w.realism.multipliers.price===1.1&&w.economy.budget===1620")
    click('ops')
    click('contracts')
    assert '調整あり' in page.locator('.economySummary').inner_text()
    assert '+187.5 Cr' in page.locator('#modal').inner_text()
    page.locator('#modal [data-key="ledger"]').click()
    assert '調整あり' in page.locator('.economySummary').inner_text()
    assert '1,620.00 Cr' in page.locator('#modal').inner_text()
    page.locator('#modal [data-key="port"]').click()
    assert '22.5 Cr' in page.locator('#modal').inner_text() and '0.15 Cr/kg' in page.locator('#modal').inner_text()
    page.locator('#modal [data-key="industry"]').click()
    assert '0.0000042857 Cr/kWh' in page.locator('#modal').inner_text()
    click('close')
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
    page.keyboard.press('v')
    click('look:mast')
    assert '分光カメラ' in page.locator('#finder').inner_text()
    page.keyboard.press('Home')
    assert page.locator('#finder').is_hidden()
    click('ops')
    open_supply()
    assert 'sel' in button('stage:sun').get_attribute('class')
    assert button('stage:moon').is_enabled()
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
    wait_state('w.impacts.length===1', world_seconds=265440)
    at_speed(1)
    wait_state('w.impacts[0].observation?.layers?.length===2')
    click('survey:0')
    assert 'FeTiO₃' in page.locator('.atlas table').inner_text()
    page.set_viewport_size(dict(width=320, height=600))
    assert page.locator('#modal .modal').evaluate('(e) => e.scrollWidth <= e.clientWidth+1')
    page.reload()
    page.wait_for_selector('#game')
    page.set_viewport_size(dict(width=1140, height=665))
    click('ops')
    click('survey')
    click('digSite:1')
    wait_state('w.rovers[0].dig||w.rovers[0].load>0')
    # Verify the same chain at physical rates, with the onboard pack.
    click('settings')
    click('reset')
    click('restart')
    click('level:realistic')
    for feature in ['wear','radio','life','charged','meteor','radiation','failures']:
        assert page.locator('[data-feature="'+feature+'"]').is_checked()
    assert page.locator('[data-feature="structure"]').is_checked()
    assert page.locator('[data-feature="scatter"]').is_checked()
    # First verify the delayed operator's view, including real, queued
    # control. The separate original onboard inspection below makes exact
    # assertions at a physical assembly tick before a report could arrive.
    assert page.locator('[data-feature="earthOnly"]').is_checked()
    click('launch')
    click('skip')
    page.wait_for_selector('#earthReadout')
    page.keyboard.press('t')
    assert page.locator('#pilotSetup [name=delay]').is_checked()
    assert page.locator('#pilotSetup [name=delay]').is_disabled()
    click('pilotApply')
    page.wait_for_function("()=>document.querySelector('#pilHud').innerText.includes('640')")
    click('viewMode:D')
    click('waypoint')
    wait_state("w.teleop.active&&w.pilot?.waypoint>0&&w.downlink.report.t<w.t")
    click('viewMode:C')
    click('stereo')
    click('lab:errors')
    assert page.locator('.pilTable tbody tr').count()==28
    click('lab:tasks')
    assert page.locator('.pilTable tbody tr').count()==13
    click('close')
    click('leavePilot')
    page.wait_for_selector('#earthReadout')
    click('settings')
    click('reset')
    click('restart')
    click('level:realistic')
    click('details')
    page.locator('[data-feature="earthOnly"]').uncheck()
    click('details')
    click('launch')
    click('skip')
    wait_state("w.realism.preset==='realistic'&&w.realism.battery&&w.credits>45&&w.credits<46&&!w.accounts.adjusted")
    # Explicitly opt out of interruptions for the long near-reactor run.
    # Arrival remains armed. Each group defaults on and is checked in run.mjs.
    click('notices')
    click('stopOptions')
    for group in ['incident', 'link', 'maintenance']:
        assert '✓' in button('stop:'+group).inner_text()
        click('stop:'+group)
    click('close')
    click('ops')
    page.locator('#modal [data-key="station:health"]').click()
    assert '残り寿命' in page.locator('#station').inner_text()
    page.locator('#station [data-key="station:radio"]').click()
    assert '中継衛星' in page.locator('#station').inner_text()
    click('close')
    click('ops')
    click('polar')
    assert '永久影' in page.locator('#modal').inner_text()
    click('fission')
    page.locator('#fissionForm [name=x]').fill('-3')
    page.locator('#fissionForm [name=y]').fill('-12')
    assert 'mGy/h' in page.locator('#fissionForecast').inner_text()
    click('fissionJob:deploy')
    click('speed:10000')
    wait_state('w.fission?.ready&&!w.fission.work')
    click('ops')
    click('fission')
    click('fissionJob:start')
    wait_state('w.fission.running')
    click('speed:10000')
    for trip in range(3):
        site = '1' if trip < 2 else '2'
        click('inspect:site:' + site)
        assert '採掘点 #' + site in page.locator('#inspect').inner_text()
        click('rock:' + site)
        wait_state('w.rovers[0].load>199&&!w.rovers[0].dig')
        click('collect')
        wait_state('!w.rovers[0].load&&!w.raw&&!w.rovers[0].goal&&Math.abs(w.feed-'+str((trip+1)*100)+')<1e-6')
    click('m:build')
    click('pause')
    click('shapes')
    assert page.locator('#shapeList img').count() == 8
    page.wait_for_function("()=>[...document.querySelectorAll('#shapeList img')].every(img=>img.complete&&img.naturalWidth>0)")
    assert page.locator('#shapeList img').evaluate_all('imgs=>new Set(imgs.map(img=>img.src)).size') == 8
    assert '安全率' in button('shape:frame').inner_text()
    assert '目地' in button('shape:arch').inner_text()
    for width, height in [(320,600),(844,390),(1140,665)]:
        page.set_viewport_size(dict(width=width,height=height))
        assert page.locator('#modal .modal').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    click('shape:arch')
    assert '目地' in page.locator('#stress').inner_text()
    assert button('place').is_enabled(), 'Missing arch support must remain an advisory warning'
    click('shapes')
    click('shape:lintel')
    assert '引張' in page.locator('#stress').inner_text() and '安全率' in page.locator('#stress').inner_text()
    assert 'くさび' in page.locator('#stress').inner_text()
    for width, height in [(320,600),(844,390),(1140,665)]:
        page.set_viewport_size(dict(width=width,height=height))
        assert page.locator('#desk .panel').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    click('tie')
    assert button('place').is_disabled() and 'タイロッド' in page.locator('#prediction').inner_text()
    click('tie')
    click('shapes')
    click('shape:frame')
    click('pause')
    for i in range(6):
        wait_state("document.querySelector('button[data-key=place]')?.disabled===false")
        if i == 2:
            page.locator('#frameHeight').fill('0.50')
        click('place')
        wait_state('w.cells.length-1+w.cells.filter(c=>c.k).length>=' + str(i+1))
    finished = wait_state('w.free&&w.made===1&&w.rovers.length===2')
    button('close').wait_for(state='visible')
    # Keep both collectors active for the entire supply run. The completion
    # dialog stops the world on the assembly tick. Pause on that same tick
    # before dismissing it, so the UI's 10,000x speed cannot turn click latency
    # into a different dispatch time relative to the automatic collector.
    # tests/delivery.mjs reproduces a blocked return with a 3,600 s delay.
    page.keyboard.press('Space')
    click('park')
    assert '一時停止' in page.locator('#elapsed').inner_text()
    wait_state("w.t===w.finish&&!w.rovers[0].goal&&w.radio.queue.some(c=>c.cmd==='target'&&c.args[3].x===-7)", since=finished, world_seconds=0)
    click('ops')
    click('contracts')
    assert page.locator('.milestone.done').count() >= 3
    assert '0.08 Cr/kg' in page.locator('.economySummary').inner_text()
    page.locator('#modal [data-key="ledger"]').click()
    assert '277 kg' in page.locator('.highlights').inner_text()
    click('close')
    open_supply()
    page.locator('#fittings summary').click()
    click('plus:cable')
    click('order')
    wait_state("!w.order&&w.radio.queue.some(c=>c.cmd==='order'&&c.args[0]==='small'&&c.args[1].cable===1)&&!w.equipment.cable",
               since=finished, world_seconds=0)
    click('speed:10000')
    wait_state("w.order?.tier==='small'&&w.order.items.cable===1&&!w.equipment.cable&&w.history.some(c=>c.type==='command'&&c.id==='target'&&c.t>=w.finish+1.29)&& (w.rovers[0].goal?.x===-7||w.rovers[0].x<-6)",
               since=finished, world_seconds=265440)
    landed = wait_state("w.port&&!w.order&&w.landers.length===1&&w.landers[0].items.cable===1&&!w.equipment.cable",
                        since=finished, world_seconds=265440)
    at_speed(1)
    click('speed:1000')
    at_speed(1000)
    # This 500 m route takes about 8,513 world seconds in a tick-by-tick
    # run. Include room for dock traffic and the next saved frame.
    installed = wait_state("""w.equipment.cable===1&&w.landers[0].items.cable===0&&
                              w.unpacked.cable===0&&!w.rovers.some(r=>r.freight?.cable||r.installing?.includes('cable'))""",
                           since=landed, world_seconds=12000,
                           reject="w.tip||w.rovers[0].stalled||w.rovers[0].kwh===0")
    print('Cable installed, world seconds from touchdown', round(installed - landed, 2), flush=True)
    page.reload()
    page.wait_for_selector('#game')
    wait_state("w.realism.battery&&w.equipment.cable===1&&w.accounts.paid.robot.cr===125")
    assert not errors, errors
    browser.close()
    print('PASS end-to-end playthrough and small-screen checks')
