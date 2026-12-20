"""Check v25 import and the crew UI in an isolated, offline browser profile."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

qa = Path('play/qa.html').resolve().as_uri()
def load_fixture(page, name):
    state = json.loads(Path('logs/crew28', name + '.json').read_text(encoding='utf8'))
    page.evaluate("""w => {
        lab.cmd('close')
        const current = lab.w
        for (const key of Object.keys(current)) delete current[key]
        Object.assign(current,w)
        lab.cmd('m:base')
        lab.render(9)
    }""", state)

with sync_playwright() as session:
    browser = session.chromium.launch(channel='chrome', args=['--enable-webgl','--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width':1280,'height':720})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(qa + '?manual')
    page.wait_for_function('() => !!window.lab')
    old = json.loads(Path('logs/town27/intro-ready.json').read_text(encoding='utf8'))['w']
    # Also usable after regenerating the previous campaign in the current build.
    old['v'] = 25
    old.pop('crew', None)
    for key in ('firstCrew','safeMonth','sheltered','suitService','rotation'):
        old['economy']['contracts'].pop(key, None)
    page.evaluate("w => localStorage.setItem('lrfs25.world', JSON.stringify(w))", old)
    page.goto(qa)
    page.locator('[data-key="resume"]').click()
    page.wait_for_function("() => JSON.parse(localStorage.getItem('lrfs35.world'))?.v===35")
    assert page.evaluate("() => JSON.parse(localStorage.getItem('lrfs25.world')).v") == 25
    assert page.evaluate("() => lab.w.credits") == old['credits']
    assert page.evaluate("() => lab.w.crew.people.length") == 0
    assert page.evaluate("() => lab.w.economy.contracts.firstCrew") == 288
    def click(command):
        scope = '#modal ' if page.evaluate('!!lab.modal') else ''
        page.locator(scope+'[data-key="'+command+'"]:visible').first.click(timeout=8000)

    click('ops')
    page.locator('#modal [data-section="people"] > summary').click()
    click('people')
    page.locator('#modal [data-section="booking"] > summary').click()
    page.locator('#crewPlan [name="days"]').fill('30')
    page.locator('#crewPlan [name="backup"]').check()
    page.locator('#crewPlan [name="recycle"]').check()
    assert page.locator('#crewEstimate .red').count() == 0
    click('residents:book')
    assert page.evaluate("lab.w.crew.flight.plan.days") == 30
    assert page.evaluate("lab.w.crew.flight.people.length") == 2
    assert page.evaluate("lab.w.crew.people.length") == 0
    page.reload()
    page.locator('[data-key="resume"]').click()
    page.wait_for_function("() => window.lab?.w?.crew?.flight?.plan?.days===30")
    assert page.evaluate("lab.w.crew.missions") == 1
    page.goto(qa+'?manual')
    page.wait_for_function('() => !!window.lab')
    load_fixture(page, 'outside')
    page.evaluate("lab.cmd('suits')")
    click('helmet')
    page.evaluate('lab.render()')
    initial = page.evaluate("lab.w.crew.eva.suit.oxygen")
    click('comfort:step')
    click('comfort:stereo')
    page.keyboard.down('w')
    page.evaluate('lab.run(0.4);lab.render()')
    page.keyboard.up('w')
    page.evaluate('lab.run(0.1);lab.render()')
    assert page.evaluate("lab.w.crew.eva.suit.oxygen") < initial
    assert page.evaluate("lab.w.crew.eva.distance") > 0
    assert page.evaluate("lab.w.crew.eva.move.x===0 && lab.w.crew.eva.move.y===0")
    click('resetCam')
    assert page.evaluate("lab.w.crew.eva.phase") == 'outside'
    load_fixture(page, 'signs')
    page.evaluate("lab.run(130);lab.cmd('people')")
    assert page.locator('#crewEstimate').count() == 1
    page.set_viewport_size(dict(width=360, height=680))
    assert page.locator('#modal > :first-child').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    click('safety')
    assert page.locator('#modal > :first-child').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert '16.98' in page.locator('.sign28').first.inner_text()
    load_fixture(page, 'report')
    page.evaluate("lab.run(130)")
    # Reports arrive in Notices and the player decides when to read them.
    assert not page.evaluate('lab.modal')
    click('notices')
    report = page.locator('#modal [data-key="jump:inquiry"]').first
    if not report.is_visible():
        page.locator('#modal [data-section="older"] > summary').click()
    assert report.is_visible()
    report.click()
    assert page.evaluate('lab.modal') == 'inquiry'
    assert '180.00 Cr' in page.locator('.inquiry').inner_text()
    click('brief')
    assert page.locator('.inquiry p').count() == 3
    assert page.evaluate("lab.w.crew.reports.length") == 1
    assert not errors, errors
    browser.close()
    print('PASS v25 migration, flight order & reload, helmet input, Earth telemetry and inquiry views')

