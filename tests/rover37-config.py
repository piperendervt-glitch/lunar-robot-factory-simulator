"""Exercise all three configuration screens with Chrome. Read state only."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


def check(browser, locale):
    page = browser.new_page(locale=locale, viewport={'width': 1280, 'height': 720}, offline=True)
    page.set_default_timeout(60000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(Path(os.getenv('QA_HTML', 'play/qa.html')).resolve().as_uri())

    def key(k, prefix=''):
        page.locator(f'{prefix} [data-key="{k}"]:visible').first.click()

    def choose(k):
        page.locator(f'#roverEditor [data-fit="{k}"]').click()

    def install():
        page.locator('#roverEditor [data-apply]').click()

    def fold(k):
        page.locator(f'#modal [data-section="{k}"]>summary').first.click()

    def field(name):
        return page.locator(f'#roverEditor [name="{name}"]')

    def check_widths():
        for width, height in [(320, 540), (844, 390), (1280, 720)]:
            page.set_viewport_size({'width': width, 'height': height})
            editor = page.locator('#roverEditor')
            assert editor.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            assert editor.evaluate('e=>e.closest(".modal").scrollWidth<=e.closest(".modal").clientWidth+1')

    key('homePage:more')
    key('planFlight')
    key('details')
    key('roverDetails')
    assert field('cap').input_value() == '200'
    choose('near')
    assert field('pack').input_value() == '0.6' and field('width').input_value() == '0.8'
    choose('default')
    assert field('pack').input_value() == '1.2' and field('width').input_value() == '0.6'
    choose('ice')
    assert field('pack').input_value() == '5.42'
    assert page.locator('.roverAdvice').inner_text()
    choose('haul')
    assert field('cap').input_value() == '300' and field('width').input_value() == '0'
    field('size').select_option('small')
    assert field('cap').input_value() == '150'
    field('mount').select_option('none')
    assert field('area').is_disabled()
    check_widths()
    page.keyboard.press('Escape')
    assert page.locator('#planner').is_visible()
    assert page.locator('#firstMass').inner_text() == '180', 'Escape must discard the draft'

    key('details')
    key('configureRover')
    field('size').select_option('small')
    field('mount').select_option('none')
    install()
    assert page.locator('#firstMass').inner_text() == '145.5'
    key('launch')
    key('skip')
    key('close', '#modal')
    assert page.evaluate("lab.w.rovers[0].spec.cap===150&&lab.w.rovers[0].spec.mount==='none'")

    key('production', '#tabs')
    fold('factory')
    key('assemblyDesign', '#modal')
    choose('haul')
    check_widths()
    install()
    assert page.evaluate('lab.w.roverSpec.cap===300&&lab.w.roverSpec.width===0')

    # Direct tab switch, retaining the requested quantity through the edit.
    key('earth', '#tabs')
    key('supply', '#modal')
    fold('cargo')
    key('plus:rover', '#modal')
    key('supplyDesign', '#modal')
    choose('ice')
    assert field('size').input_value() == 'medium'
    # A medium frame now fits the small delivery. Recreate the old large
    # tracker to verify that exceeding the packed volume still blocks it.
    field('size').select_option('large')
    field('pmax').select_option('800')
    field('width').select_option('0.6')
    check_widths()
    install()
    assert page.locator('#qty-rover').input_value() == '1'
    assert page.locator('#shipping [data-key=order]').is_disabled()
    fold('class')
    key('tier:medium', '#modal')
    key('order', '#modal')
    assert page.evaluate('lab.w.order.roverSpec.pack===5.42&&lab.w.order.roverSpec.mount==="track"')
    assert page.evaluate('lab.w.rovers[0].spec.pack===1.2&&lab.w.roverSpec.pack===0.6')
    assert not errors, errors
    print('PASS', locale, 'first flight, assembly and delivery designs remain independent', flush=True)
    page.close()


with sync_playwright() as api:
    browser = api.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                  args=['--enable-webgl', '--ignore-gpu-blocklist'])
    for language in ['en-US', 'ja-JP']:
        check(browser, language)
    browser.close()
