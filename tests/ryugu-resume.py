"""Exercise a delayed return order across a real production-page reload."""
import gzip
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = Path('play/LunarRobotFactorySimulator.html').resolve().as_uri()
with gzip.open('tests/ryugu34.json.gz', 'rt', encoding='utf8') as f:
    source = json.dumps(json.load(f)['water'], separators=(',', ':'))
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--enable-webgl', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720}, offline=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(30000)
    page.add_init_script("""if (!localStorage.getItem('lrfs34.world')) {
        localStorage.setItem('lrfs34.world', """ + json.dumps(source) + """)
    }""")
    # This run works the single controls, so windows open on that side.
    page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    page.goto(url)

    def click(name):
        if name == 'ryugu':
            page.locator('#modal [data-section="ryugu"] > summary').click()
            page.locator('#modal [data-key="ryugu"]').first.click()
            return
        page.locator('[data-key="' + name + '"]:visible').first.click()

    def saved():
        return page.evaluate("JSON.parse(localStorage.getItem('lrfs40.world'))")

    click('resume')
    click('earth')
    click('ryugu')
    click('ryTab:back')
    assert page.locator('#modal .ryPrompt').is_visible()
    assert page.locator('#modal [name="backDay"]').input_value() == ''
    assert '685,711' not in page.locator('#modal').inner_text()
    click('ryPick:1032,440,1')
    click('ryDo:return')
    assert page.locator('#modal .ryDesk').is_visible()
    original = saved()
    assert original['v'] == 40 and not original['ryugu']['back']
    assert original['ryuguReport']['pending']['action'] == 'return'
    order = original['ryugu']['uplink'][0]
    assert order['day'] == 1032 and order['days'] == 440 and order['due'] > original['t'] + 800
    page.reload()
    click('resume')
    click('ops')
    click('ryugu')
    assert saved()['ryugu']['uplink'] == [order]
    warp = page.locator('#modal [data-key^="ryWarp:"]').first
    target = float(warp.get_attribute('data-key').split(':')[1])
    assert target > order['due'] + 800
    assert ':' in warp.inner_text()
    warp.click()
    # The worker delivers the acknowledgement and stops exactly at the
    # advertised time, even though an ordinary speed button would continue.
    page.wait_for_function("""target => {
        const clock=document.querySelector('#elapsed b')?.textContent
        const parts=clock?.replaceAll(',', '').match(/\\d+/g)?.map(Number)
        return parts?.length===4 && parts[0]*86400+parts[1]*3600+parts[2]*60+parts[3] === target &&
            !!document.querySelector('#rates [data-key="pause"].sel')
    }""", arg=target)
    click('menu')
    click('store')
    current = saved()
    assert current['t'] == target
    assert current['t'] > order['due'] + 800, current['t']
    assert current['ryuguReport']['mission']['back']['start'] == 1032 * 86400
    assert current['ryuguReport']['mission']['back']['site'] == {'x': -24, 'y': -38}
    assert 'pending' not in current['ryuguReport']
    assert not errors, errors
    print('PASS v34 → v40 production save, pending plan, reload, worker warp and acknowledgement',
          original['t'], order['due'], current['t'])
    browser.close()
