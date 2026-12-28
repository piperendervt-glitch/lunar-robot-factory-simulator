"""Arrange a chassis repair, a route repair, a removal and another site rover with the mouse, in offline Chrome.
Build QA first. usage: python tests/review58.py [ja|en]"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('logs/review58'); out.mkdir(parents=True, exist_ok=True)
url = Path('play/qa.html').resolve().as_uri()


def play(browser, lang, size):
    errors = []
    page = browser.new_page(offline=True, locale='ja-JP' if lang == 'ja' else 'en-US', viewport=dict(width=size[0], height=size[1]))
    page.set_default_timeout(20000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
    page.goto(url, timeout=60000)
    value = page.evaluate
    click = lambda key, scope='#modal': page.locator(f'{scope} [data-key="{key}"]:visible').first.click()
    shot = lambda name: page.screenshot(path=str(out / f'{lang}-{size[0]}-{name}.png'))

    def unfold(name):
        # An open section stays open when its window is shown again.
        if not page.locator(f'details[data-section="{name}"]').evaluate('e=>e.open'): page.locator(f'[data-section="{name}"]>summary').click()

    def look(point):
        # Close enough to judge one support of the route on the ground.
        value(f'(p=>{{lab.u.inspectFocus={{x:p.x,y:p.y,z:p.z}};lab.u.dist=3.5;lab.u.alt=.35;lab.u.snap=true}})({point})')
        page.wait_for_timeout(1500)

    page.locator('[data-key="homePage:more"]:visible').first.click()
    page.locator('[data-key="startBase:advanced"]:visible').first.click()
    page.wait_for_function('lab.w?.t>866*86400')

    # A wrecked rover says so, and its panel offers the repair.
    value('lab.w.rovers[4].damage=1')
    value("lab.cmd('fleet')")
    fold = page.locator('[data-section="rover4"]>summary')
    fold.click()
    card = page.locator('article', has=page.locator('[data-section="rover4"]'))
    assert ('走行不能' if lang == 'ja' else 'Wrecked') in card.inner_text()
    assert card.locator('[data-key$=":mend"]').count() >= 1
    card.scroll_into_view_if_needed(); shot('damage')

    # Another rover takes over the site jobs.
    unfold('rover1')
    click('siteLead:1')
    page.wait_for_function('lab.w.lead===1')
    assert page.locator('[data-key="siteLead:1"]').is_disabled()
    unfold('rover0')
    click('siteLead:0')
    page.wait_for_function('lab.w.lead==null')

    # The base starts with a pipe on a sunken support.
    unfold('network')
    pipe = value("lab.w.lines.find(l=>l.fault==='foundation').id")
    button = page.locator(f'[data-key="dispatchLine:{pipe}:repair:0"]')
    button.scroll_into_view_if_needed(); shot('routes')
    text = page.locator('article', has=button).inner_text()
    assert ('修理' if lang == 'ja' else 'Repair') in text, text
    assert page.locator(f'[data-key="dispatchLine:{pipe}:strip:0"]').count() == 1

    # The crew sets blocks below the sunken supports, then the route comes
    # up again from its far end. The pictures show both on the ground.
    line = f"lab.w.lines.find(l=>l.id==={pipe})"
    page.wait_for_function(f'!document.querySelector(\'[data-key="dispatchLine:{pipe}:repair:0"]\').disabled')
    button.click()
    page.wait_for_function('lab.w.lineWork?.replace')
    click('speed:1000', '#clock')
    if any(s in page.locator('#elapsed').inner_text() for s in ('一時停止', 'PAUSED')): page.keyboard.press('Space')
    page.wait_for_function(f'!{line}.fault&&!lab.w.lineWork', timeout=60000)
    assert value(f'{line}.points.some(p=>p.shim>0)')
    value(f"lab.cmd('locate:line:{pipe}')")
    page.wait_for_timeout(1500); shot('locate')
    look(f'{line}.points.find(p=>p.shim>0)'); shot('blocks')
    value("lab.cmd('fleet')")
    unfold('network')
    page.wait_for_function(f'document.querySelector(\'[data-key="dispatchLine:{pipe}:strip:0"]\')?.disabled===false')
    page.locator(f'[data-key="dispatchLine:{pipe}:strip:0"]').click()
    page.wait_for_function(f'{line}.built<{line}.length-8', timeout=60000)
    click('speed:1', '#clock')
    value(f"lab.cmd('locate:line:{pipe}')")
    look(f'{line}.points.find(p=>p.s>={line}.built)'); shot('strip')
    value("lab.cmd('speed:1000')")
    page.wait_for_function(f'!{line}&&!lab.w.lineWork', timeout=60000)
    assert not errors, errors
    page.close()


with sync_playwright() as p:
    browser = p.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'), args=['--mute-audio'] + (['--disable-webgl', '--disable-gpu'] if os.getenv('FLAT') else ['--enable-webgl', '--ignore-gpu-blocklist']))
    for lang in sys.argv[1:] or ['ja', 'en']:
        play(browser, lang, (1440, 900))
        print('PASS', lang)
    browser.close()
