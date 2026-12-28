"""Open historical local saves in the production HTML, one clean profile per version.

Run after node build.mjs. These optional archived saves are not campaign inputs.
"""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

paths = ['metal21/beam', 'glass22/coat', 'machine23/double', 'winter24/fuel-end',
         'controls25/intro-align', 'lines26/grid', 'town27/empty', 'crew28/landing',
         'port29/control', 'deep30/adit-town']
factory = Path('logs/pass31/all/intro/factory.json')
if factory.exists() and json.loads(factory.read_text(encoding="utf8"))["v"] == 29:
    paths.append('pass31/all/intro/factory')
versions=list(enumerate(paths,start=19))
archived30=Path('logs/33/teach31/intro/factory.json')
if archived30.exists():
    versions.append((30,'33/teach31/intro/factory'))
url = Path('play/LunarRobotFactorySimulator.html').resolve().as_uri()
with sync_playwright() as sw:
    browser = sw.chromium.launch(channel='chrome', args=['--enable-webgl', '--ignore-gpu-blocklist'])
    for v, name in versions:
        data = Path('logs', name + '.json').read_text(encoding='utf8')
        old = json.loads(data)
        assert old['v'] == v, (name, 'archive no longer contains the original version')
        errors = []
        page = browser.new_page(viewport=dict(width=390, height=844) if v < 22 else dict(width=1280, height=720))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
        slot = f'lrfs{v}.world'
        page.add_init_script(f"""
            localStorage.setItem('lrfs40.ja','true')
            if (!localStorage.getItem('{slot}')) localStorage.setItem('{slot}',{json.dumps(data)})
        """)
        page.goto(url)
        if v < 22:
            page.locator('[data-key="homePage:more"]').click()
            page.locator('[data-key="planFlight"]').click()
            warning = page.locator('#planner p.caution[role=alert]')
            warning.wait_for()
            assert f'保存版 {v} は移行できません' in warning.inner_text()
            assert warning.evaluate('e => e.getBoundingClientRect().right <= innerWidth && e.scrollWidth <= e.clientWidth')
            assert page.evaluate("localStorage.getItem('lrfs40.world')") is None
        else:
            page.locator('[data-key="resume"]').click()
            page.wait_for_selector('#game')
            def clock():
                return page.evaluate("""()=>{
                    const w=JSON.parse(localStorage.getItem('lrfs40.world'))
                    if(!w||w.v!==40)throw Error('Missing v40 save')
                    return w.t
                }""")
            start = clock()
            assert start >= old['t']
            page.reload()
            page.locator('[data-key="resume"]').click()
            page.wait_for_selector('#game')
            assert clock() >= start
        assert page.evaluate("key=>localStorage.getItem(key)", slot) == data
        assert not errors, (name, errors[:3])
        page.close()
        print('PASS', v, name, 'warning' if v < 22 else 'migration + reload', 'original preserved', flush=True)
    browser.close()
