"""Call Earth Control, follow its advice, and let it notice hesitation, in offline Chrome.
Build QA first. usage: python tests/guide59.py [ja|en] [width height]"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

lang = sys.argv[1] if len(sys.argv) > 1 else 'ja'
size = [int(a) for a in sys.argv[2:4]] or [1440, 810]
out = Path('logs/guide59'); out.mkdir(parents=True, exist_ok=True)
T = (lambda ja, en: ja) if lang == 'ja' else (lambda ja, en: en)

with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    page = browser.new_page(offline=True, locale='ja-JP' if lang == 'ja' else 'en-US', viewport=dict(width=size[0], height=size[1]))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(20000)
    # Real time passes in one step where the test would only wait.
    # Clips would still take their own time, so this run is silent.
    page.add_init_script('''{const now=performance.now.bind(performance);window.delta=0;performance.now=()=>now()+window.delta}
      localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')''')
    page.goto(Path('play/qa.html').resolve().as_uri() + '?manual')
    value = page.evaluate
    read = lambda: value('lab.run(0)')
    cmd = lambda *keys: [value('k=>lab.cmd(k)', k) for k in keys] and read()
    text = lambda: page.locator('#call').inner_text()
    click = lambda key: (page.locator(f'#call [data-key="{key}"]').click(), read())
    has = lambda key: page.locator(f'#call [data-key="{key}"]:visible').count() > 0
    shots = 0

    def wait(seconds, step=1):
        # The game reads its clock about ten times a second. Once a second is enough here.
        value('([n,step])=>{for(let i=0;i<n;i+=step){window.delta+=1000*step;lab.run(0)}}', [seconds, step])

    def shot(name):
        value('lab.render()')
        page.screenshot(path=str(out / f'{lang}-{size[0]}-{name}.jpg'), type='jpeg', quality=75)
        fits()

    def fits():
        # The gold button for whole jobs stands above Earth Control's own.
        for part in page.locator('#call>*:visible').all():
            clear(part.bounding_box())

    def clear(box):
        assert box['x'] >= 0 and box['y'] >= 0 and box['x'] + box['width'] <= size[0] and box['y'] + box['height'] <= size[1], box
        # It never covers the tabs or the buttons of the current mode.
        for other in ['#tabs', '#action', '#quick'] + (['#inspect', '#desk', '#mini', '#lesson', '#trail', '#steps'] if has('call') else []):
            b = page.locator(other).bounding_box() if page.locator(other).is_visible() else None
            if b:
                assert box['x'] + box['width'] <= b['x'] + 1 or b['x'] + b['width'] <= box['x'] + 1 or \
                    box['y'] + box['height'] <= b['y'] + 1 or b['y'] + b['height'] <= box['y'] + 1, (other, box, b)

    value('lab.home()')
    for key in ['liftoff', 'skip']:
        page.locator(f'[data-key="{key}"]:visible').first.click()
    value("lab.quality('low',{scale:40});lab.render(9)")
    assert has('call')
    shot('landing')

    # Nothing is explained just because it was touched for the first time.
    wait(36)
    cmd('machine:hopper'); shot('hopper')
    cmd('m:build'); shot('building'); cmd('m:base')
    cmd('machine:hopper', 'deselect', 'rover:0', 'm:build', 'm:base')
    wait(3)
    spoken = value('lab.w.operator.spoken.concat(lab.w.operator.pending)')
    assert not [i for i in spoken if i in ('guide-rover', 'guide-hopper', 'lesson-14', 'guide-first')], spoken

    # Called: one sentence, then more on request.
    page.keyboard.press('y'); read()
    assert page.locator('#call .said').count() == 1 and T('砂を集め', 'collect some soil') in text(), text()
    shot('answer')
    click('ask:how'); assert page.locator('#call .said').count() == 2 and T('右クリック', 'right-click') in text()
    click('ask:where'); assert value("lab.u.pin?.id") == 'rover0'
    shot('where')
    click('ask:why'); assert page.locator('#call .said').count() == 3
    # The player follows the advice. Control notices, and waits to be asked.
    cmd('rover:0', 'collect'); value('lab.run(2)'); wait(1)
    assert T('次は？', 'What’s next?') in text(), text()
    shot('done')
    wait(16); assert has('call')

    # A goal in the player's own words.
    page.keyboard.press('y'); read()
    click('ask:menu'); shot('menu')
    assert '=>' not in text() and 'undefined' not in text()
    click('ask:aim:rover')
    assert T('ローバーを増やしたい', 'Get more rovers') in text() and T('フレーム', 'frames') in text(), text()
    click('ask:menu'); click('ask:aim:power'); click('ask:how')
    page.locator('#call [data-key="ask:open"]').click(); read()
    assert value('lab.u.mode') == 'build' and page.locator('.guideRing').count() == 1
    shot('build')
    page.keyboard.press('y'); read()
    cmd('m:base')

    # After the first unloaded tray the opening cards put themselves away.
    # The step they would have shown next is one call away.
    assert page.locator('#firstSteps').is_visible()
    value('lab.run(16)'); cmd('rover:0', 'unload'); value('lab.run(30)'); cmd('m:base')
    assert value('lab.w.raw') > 0 and not page.locator('#firstSteps').is_visible()
    page.keyboard.press('y'); read()
    if has('ask:menu'): click('ask:menu')
    click('ask:aim:none')
    if has('ask:next'): click('ask:next')
    assert T('ふるい', 'sieve') in text(), text()
    click('ask:close')

    # An open window is explained when the player asks there.
    cmd('production'); assert has('call')
    page.keyboard.press('y'); read()
    assert T('物の流れ', 'how material flows') in text(), text()
    shot('window')
    click('ask:close'); cmd('close')
    cmd('settingsMore:play'); assert not page.locator('#call').is_visible()
    label = lambda: page.locator('#modal [data-key="guideMode"]').inner_text()
    assert T('迷っている時だけ', 'Only when I seem lost') in label()
    page.locator('#modal [data-key="guideMode"]').click()
    assert T('呼んだ時だけ', 'Only when I call') in label() and value("localStorage.getItem('lrfs40.guideMode')") == '"call"'
    cmd('close')

    # Set to answer only when called, it stays silent however long nothing happens.
    cmd('m:base', 'stop'); value('lab.run(60)')
    wait(300, 5); assert has('call')
    cmd('guideMode', 'guideMode')
    # Three refusals in a row bring an offer, and the reason.
    wait(300, 5)
    if has('ask:no'): click('ask:no')
    wait(900, 5)
    if has('ask:no'): wait(30)
    wait(130, 5)
    value("lab.w.rovers[0].load=0")
    cmd('rover:0')
    for _ in range(3): cmd('unload'); wait(2)
    wait(4)
    offer = text()
    shot('offer')
    assert has('ask:yes'), offer
    click('ask:yes'); shot('refused')
    assert T('荷台が空', 'tray is empty') in text(), text()
    click('ask:close')
    assert not errors, errors
    print('PASS', lang, size, offer.replace('\n', ' | '))
    browser.close()
