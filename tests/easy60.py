"""The two sides of the game, 「かんたん」 and 「詳細」, in offline Chrome.
Build QA first. usage: python tests/easy60.py [ja|en] [width height] [live]
`live` runs the page's own loop with its worker instead of the manual clock."""
import os
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if a != 'live']
live = 'live' in sys.argv
lang = args[0] if args else 'ja'
size = [int(a) for a in args[1:3]] or ([800, 500] if live else [1440, 810])
out = Path('logs/easy60'); out.mkdir(parents=True, exist_ok=True)
T = (lambda ja, en: ja) if lang == 'ja' else (lambda ja, en: en)
windows = ['production', 'catalog', 'power', 'fleet', 'supply', 'earth', 'ryugu', 'spaceport', 'people', 'polar', 'driver', 'fission', 'industry', 'station', 'ops']

with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    page = browser.new_page(offline=True, locale='ja-JP' if lang == 'ja' else 'en-US', viewport=dict(width=size[0], height=size[1]))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.set_default_timeout(30000)
    page.add_init_script('''localStorage.setItem('lrfs40.mix','{"music":0,"effects":0,"voice":0}')''')
    page.goto(Path('play/qa.html').resolve().as_uri() + ('?easy' if live else '?manual&easy'))
    value = page.evaluate
    cmd = lambda *keys: [value('k=>lab.cmd(k)', k) for k in keys] and value('lab.run(0)')
    face = lambda: value("document.querySelector('#modal').dataset.face||null")
    buttons = lambda: value('''[...document.querySelectorAll('#modal button')].filter(b=>b.getClientRects().length).length''')
    running = lambda: value("(lab.w.operator?.easy?.runs||[]).map(r=>r.id)")
    pressed = lambda key: (page.locator(f'[data-key="{key}"]:visible').first.click(), value('lab.run(0)'))

    def shot(name):
        if value("document.querySelector('#modal').hidden"):
            value('lab.render()')
        page.screenshot(path=str(out / f'{lang}-{size[0]}-{name}.jpg'), type='jpeg', quality=75)

    def fits(where='#modal .modal'):
        # Nothing runs out of the window sideways, and no button is cut off.
        bad = value('''s=>{const m=document.querySelector(s),b=m.getBoundingClientRect(),list=[]
          if(b.left<-1||b.right>innerWidth+1)list.push('window '+b.left+' '+b.right)
          for(const e of m.querySelectorAll('.windowHead button,.screenList button,.easyCard,.easyCard button,.easyTiles button')){
            const r=e.getBoundingClientRect()
            if(!r.width)continue
            if(r.left<b.left-1||r.right>b.right+1||e.scrollWidth>e.clientWidth+1)list.push(e.innerText)}
          // The row of neighbours may scroll, but shows the open screen whole.
          const row=m.querySelector('.neighbours'),open=row?.querySelector('.sel')
          if(open){const a=row.getBoundingClientRect(),r=open.getBoundingClientRect()
            if(r.left<a.left-1||r.right>a.right+1)list.push('neighbour '+open.innerText)}
          return list}''', where)
        assert not bad, (where, bad)

    value('lab.home()')
    if live:
        value("lab.quality('low',{scale:30})")
    for key in ['liftoff', 'skip']:
        page.locator(f'[data-key="{key}"]:visible').first.click()

    if live:
        # The page's own loop: orders go out between two worker batches.
        page.wait_for_function('lab.w&&lab.worker')
        cells = value('lab.w.cells.length')
        cmd('easy:start:frames')
        assert running() == ['frames']
        cmd('speed:1000')
        start = time.time()
        page.wait_for_function('n=>lab.w.cells.length===n&&!lab.w.operator.easy.runs.length', arg=cells + 3, timeout=100000)
        print('live: three frames in', round(value('lab.w.t') / 3600, 1), 'h of the base and', round(time.time() - start), 's of the player')
        assert value('lab.w.operator.easy.last[0].id') == 'frames'
        # A running job is part of the save.
        cmd('easy:start:soil', 'pause', 'menu', 'store')
        saved = value('''Object.keys(localStorage).filter(k=>k.includes('world')).map(k=>localStorage.getItem(k)).join('')''')
        assert '"soil"' in saved or 'soil' in value('JSON.stringify(lab.w.operator)')
        assert not errors, errors
        browser.close()
        sys.exit()

    value("lab.quality('low',{scale:30});lab.render(9)")
    # The simple side has one tab for its jobs, and nothing above Earth Control's
    # button until a job runs.
    tabs = lambda: value("[...document.querySelectorAll('#tabs button')].map(b=>b.dataset.key).join()")
    simple = 'm:base,m:drive,m:build,easy,easy:default:easy,easy:default:detail'
    assert tabs() == simple, tabs()
    assert not page.locator('#call .easyChip').count()
    pressed('easy')
    assert value('lab.modal') == 'easy' and page.locator('.easyTiles button').count() == 10
    fits(); shot('hub')

    # Every window opens on the simple side with a handful of buttons.
    for key in windows:
        cmd('close', key)
        assert face() == 'easy', (key, face())
        # Closed folds do not count, the two tabs and close do.
        few = buttons()
        assert few <= 13 or key == 'ops', (key, few)
        fits()
        if key == 'ops':
            pressed('detail:ops')
        else:
            pressed('easy:face:detail')
        assert face() == 'detail', key
        assert buttons() >= 3 and not page.locator('#modal .easyCard').count(), key
        fits()
        # Its neighbours open on the same side. The list holds every screen.
        if key == 'ops':
            assert page.locator('.screenList button').count() > 25
        else:
            assert page.locator('.neighbours [aria-pressed=true], .neighbours .sel').count() == 1, key
            page.locator('.neighbours button:not(.sel)').first.click(); value('lab.run(0)')
            assert value("document.querySelector('#modal').dataset.side") == 'detail', key
            pressed('back')
            assert value('lab.modal') and face() == 'detail', key
        # Back leads to the simple screen, and so does its link. The visit ends
        # with the window.
        pressed('back')
        assert face() == 'easy', key
        cmd('close', key)
        assert face() == 'easy', key
        if key != 'ops':
            pressed('easy:face:detail'); pressed('easy:face:easy')
            assert face() == 'easy', key
    for key in ['contracts', 'settings', 'guide', 'schedule', 'notices']:
        cmd('close', key)
        assert face() is None, key

    # A link to one certain control opens the side that has it, once.
    cmd('close', 'metals:0')
    assert value('lab.modal') == 'production' and face() == 'detail'
    cmd('close', 'item:film')
    assert value('lab.modal') == 'supply' and face() == 'detail' and page.locator('#qty-film').is_visible()
    cmd('close', 'supply')
    assert face() == 'easy'
    # Back returns to the side it came from.
    cmd('close', 'easy'); pressed('easy:open:power')
    assert value('lab.modal') == 'power' and face() == 'easy'
    pressed('back')
    assert value('lab.modal') == 'easy'

    # One switch, on the screen and in the settings, decides for every window.
    cmd('close', 'settings'); pressed('easy:default:detail')
    assert face() is None
    cmd('close', 'fleet')
    assert face() == 'detail'
    cmd('close')
    assert tabs().startswith('m:base,m:drive,m:build,production,fleet,earth,ops,'), tabs()
    pressed('easy:default:easy')
    assert tabs() == simple and page.locator('#modal').is_hidden()
    cmd('fleet')
    assert face() == 'easy'

    # Start, watch and stop a job. The rover really drives.
    pressed('easy:start:soil')
    assert running() == ['soil']
    assert page.locator('.easyCard.on [data-key="easy:stop:soil"]').is_visible()
    shot('running')
    cmd('close')
    # Orders leave a few times a second of real time, so let some of it pass.
    load = [0, 0]
    for _ in range(80):
        value('lab.advance(60)')
        load = value('m=>[Math.max(m,lab.w.rovers[0].load),lab.w.raw]', load[0])
        if load[1] > 50:
            break
        page.wait_for_timeout(30)
    value('lab.run(0)')
    assert load[0] > 50 and load[1] > 50, load
    assert T('砂を集め続ける', 'Keep collecting soil') in page.locator('#call .easyChip').inner_text()
    shot('chip')
    # The rover's own panel has the job first and the single controls folded.
    cmd('rover:0', 'details35')
    assert page.locator('#inspect [data-key="easy:stop:soil"]').is_visible()
    assert not page.locator('#inspect [data-key="tool:align"]').is_visible()
    page.locator('#inspect [data-section=hands] summary').click()
    assert page.locator('#inspect [data-key="tool:align"]').is_visible()
    shot('rover')
    cmd('m:base', 'easy'); pressed('easy:stop:soil')
    assert running() == []

    # Buying needs the price on the button, and money.
    cmd('close', 'supply')
    credits = value('lab.w.credits')
    label = page.locator('[data-key="easy:start:bring/film"]').inner_text()
    price = float(label.split('・' if lang == 'ja' else '·')[-1].replace('Cr', '').replace(',', ''))
    pressed('easy:start:bring/film')
    value('lab.advance(60);lab.run(0)')
    assert abs(credits - value('lab.w.credits') - price) < .01, (label, credits, value('lab.w.credits'))
    assert value('lab.w.order.items.film') == 4
    cmd('close', 'supply')
    fits(); shot('supply')

    # Ryugu, seen from the robot: one button, and the full desk behind the tab.
    page.evaluate('localStorage.clear()'); page.reload(); value('lab.home()')
    page.locator('[data-key="homePage:more"]').first.evaluate('e=>e.click()')
    page.locator('[data-key="startBase:arrival"]').first.evaluate('e=>e.click()')
    # Leaving the page saved the world again, so the title may ask first.
    page.wait_for_function('lab.w?.t>1000||!!document.querySelector(\'[data-key="confirmLaunch"]\')', timeout=90000)
    if page.locator('[data-key="confirmLaunch"]').count():
        page.locator('[data-key="confirmLaunch"]').first.evaluate('e=>e.click()')
        page.wait_for_function('lab.w?.t>1000', timeout=90000)
    value("lab.quality('low',{scale:30});lab.run(1)")
    cmd('ryugu')
    assert face() == 'easy' and page.locator('#modal [data-key="easy:start:ryTrip"]').is_visible()
    shot('ryugu')
    cmd('close', 'ryView:ryugu')
    value('lab.render()')
    desk = lambda: value('''[...document.querySelectorAll('#ryWork button,#ryWork input')].filter(b=>b.getClientRects().length).length''')
    few = desk()
    page.locator('#ryWork [data-key="easy:face:detail"]').click(); value('lab.run(0)')
    many = desk()
    assert page.locator('#ryWork input[name=kg]').is_visible() and few <= 6 < 20 < many, (few, many)
    page.locator('#ryWork [data-key="easy:face:easy"]').click(); value('lab.run(0)')
    page.locator('#ryWork [data-key="easy:start:ryTrip"]').click(); value('lab.run(0)')
    assert running() == ['ryTrip']
    value('lab.advance(60);lab.run(0)')
    assert value("lab.w.ryuguReport.pending||lab.w.ryuguReport.schedule?.length"), 'the plan was sent'
    fits('#ryWork'); shot('desk')
    assert not errors, errors
    print('easy60', lang, size, 'ok, Ryugu desk', many, '->', few, 'controls')
    browser.close()
