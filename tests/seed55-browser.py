"""Play the seed factory trial by hand in offline Chrome: every task of the guide, then leave with the old save intact.
Build QA first. usage: python tests/seed55-browser.py [ja|en]"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('logs/seed55'); out.mkdir(parents=True, exist_ok=True)
url = Path('play/qa.html').resolve().as_uri()


def play(browser, lang, size):
    errors = []
    page = browser.new_page(offline=True, locale='ja-JP' if lang == 'ja' else 'en-US', viewport=dict(width=size[0], height=size[1]))
    page.set_default_timeout(30000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("if(!localStorage.getItem('lrfs40.graphics'))localStorage.setItem('lrfs40.graphics',JSON.stringify({preset:'low',level:'low'}))")
    page.goto(url, timeout=90000)
    def click(key):   # a page that is open covers the same control behind it
        inside = page.locator('#modal [data-key="' + key + '"]:visible')
        (inside if inside.count() else page.locator('[data-key="' + key + '"]:visible')).first.click()
    value = page.evaluate
    shot = lambda name: page.screenshot(path=str(out / f'{lang}-{size[0]}-{name}.png'))
    slot = lambda: value("localStorage.getItem('lrfs40.world')")
    done = lambda: value("[...document.querySelectorAll('.seedTasks button')].map(b=>b.classList.contains('tried'))")

    # An ordinary mission is saved first. The trial must leave it alone.
    click('homePage:more')
    click('startBase:advanced')
    page.wait_for_function('lab.w?.t>866*86400')
    click('menu'); click('store'); click('title')
    page.wait_for_selector('#home')
    kept = slot()
    assert kept and page.locator('#home [data-key=resume]').count() == 1
    assert value("document.querySelector('#home').scrollWidth<=innerWidth+1")
    if size[0] > 700: assert value("document.querySelector('#home article').lastElementChild.getBoundingClientRect().bottom<=innerHeight"), 'every start fits the title'
    shot('title')
    click('homePage:visit')
    click('startBase:workshop')
    page.wait_for_function('lab.w?.t>916*86400&&lab.w.t<917*86400')
    page.wait_for_timeout(800)
    assert slot() == kept and page.locator('#modal').is_hidden()
    pose = value('[lab.u.az,lab.u.alt,lab.u.dist,lab.w.t]')
    if size[0] > 700: shot('start')

    # Where is it? Shows the control. It orders nothing and does not move the view.
    click('seedWhere:split')
    page.wait_for_selector('.guideRing')
    assert value('[lab.u.az,lab.u.alt,lab.u.dist,lab.w.t]') == pose and not value('lab.w.factories?.length')
    assert done() == [False] * 5
    page.locator('.seedGuide').evaluate("e=>e.scrollIntoView({block:'start'})")
    page.wait_for_timeout(400); shot('guide')
    click('factory:connect:0')
    station = value('lab.w.factories[0].id')
    assert not value("document.querySelector('[data-section=connect]').open")
    box = page.locator(f'#station-{station}').bounding_box()
    assert 0 <= box['y'] < size[1] * .5, box
    shot('second')

    # Two different jobs. Both suggestions can be made at once.
    chosen = [value(f"document.querySelector('#batch-{i}').value") for i in (0, station)]
    assert chosen[0] != chosen[1], chosen
    for i in (0, station):
        assert page.locator(f'#order-{i} .seedFlow b').count() >= 2
        click(f'factory:once:{i}')
    assert value('[lab.w,...lab.w.factories].map(f=>f.metal.job?.id)') == chosen
    assert done()[:2] == [True, True] or value("document.querySelector('.seedTasks button').classList.contains('tried')")

    # The plan starts by itself when the workshop is free.
    click('seedWhere:plan')
    page.wait_for_selector('.guideRing')
    page.locator(f'#plan-recipe-{station}').select_option('mold')
    page.locator(f'#plan-target-{station}').fill('2')
    click(f'productionPlan:add:{station}')
    assert value('lab.w.factories[0].schedule.rows') == [dict(recipe='mold', target=2)]
    page.wait_for_timeout(300); shot('plan')
    row = page.locator(f'#plan-row-{station}-0').inner_text()
    assert ('ほかの工場が作っています' if lang == 'ja' else 'Another workshop is making it') in row, row
    assert page.locator(f'#plan-recipe-{station} optgroup').first.locator('option').count() > 5, 'ready products stay listed while it works'

    # The trial starts paused. The clock is in reach above the open page, and
    # the work goes on behind it.
    before = value('lab.w.t'); page.wait_for_timeout(600)
    assert value('lab.w.t') == before
    click('seedWhere:time')
    page.wait_for_selector('.guideRing')
    assert page.locator('#seedDesk').is_visible() and value('lab.w.t') == before
    click('speed:1000')
    page.wait_for_function('(lab.w.metal.stock.mold||0)>=2&&![lab.w,...lab.w.factories].some(f=>f.metal.job)', timeout=120000)
    hours = (value('lab.w.t') - before) / 3600
    page.wait_for_timeout(2500)
    assert value('lab.w.metal.stock.mold') == 2 and not value('lab.w.factories[0].metal.job'), 'the plan stops at its target'
    click('seedWhere:grow')
    page.wait_for_selector('.guideRing')
    page.wait_for_timeout(400); shot('growth')
    days = value("parseFloat(document.querySelector('.growthTable tbody tr td:nth-of-type(2)').innerText.match(/[\\d.]+/)[0])")
    assert 49.9 < days < 50.5, days   # the second workshop came 49.97 days after the first
    click('close')
    click('seedWhere:plan')
    page.locator('.seedGuide').evaluate("e=>e.scrollIntoView({block:'start'})")
    page.wait_for_timeout(300); shot('done')
    assert done() == [True] * 5, done()
    page.locator(f'#station-{station}').evaluate("e=>e.scrollIntoView({block:'start'})")
    page.wait_for_timeout(300); shot('filled')
    for part in ('.modal', '#seedDesk', '.seedGuide', '.seedStation', '.seedPlan'):
        assert value(f"[...document.querySelectorAll('{part}')].every(e=>e.scrollWidth<=e.clientWidth+1)"), part
    click('seedHelp')
    assert page.locator('.seedGuide').count() == 0 and page.locator('.seedArt').count() == 0
    click('seedHelp')
    assert page.locator('.seedGuide').count() == 1
    click('close')

    # Leaving keeps the old mission. Saving on purpose replaces it.
    assert slot() == kept
    click('menu'); shot('menu'); click('title'); shot('leave'); click('discard:title')
    page.wait_for_selector('#home')
    assert slot() == kept
    click('resume')
    page.wait_for_function('lab.w?.t>866*86400&&lab.w.t<867*86400')
    click('menu'); click('title')
    if page.locator('#modal [data-key="discard"]:visible').count(): click('discard')
    page.wait_for_selector('#home')
    click('homePage:visit')
    click('startBase:workshop')
    page.wait_for_function('lab.w?.t>916*86400')
    click('menu'); click('store')
    page.wait_for_function("localStorage.getItem('lrfs40.world')!==" + json.dumps(kept))
    click('title')
    page.wait_for_selector('#home')
    click('resume')
    page.wait_for_function('lab.w?.t>916*86400')
    assert not errors, errors
    print(lang, size, 'both jobs', chosen, '· two molds and the rest after', round(hours, 2), 'h', flush=True)
    page.close()


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel='chrome', args=['--mute-audio', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    for language in sys.argv[1:] or ['ja', 'en']:
        play(chrome, language, (1600, 900))
    if len(sys.argv) < 2: play(chrome, 'ja', (390, 844))
    chrome.close()
print('PASS seed factory trial, guide and untouched save')
