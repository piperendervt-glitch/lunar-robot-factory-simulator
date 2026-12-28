"""Two vehicles on each flight. Only visible controls, including for travel."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

folder = Path('logs/rover38/config')
folder.mkdir(parents=True, exist_ok=True)
url = Path(os.getenv('QA_HTML', 'play/qa.html')).resolve().as_uri()

if '--shots' in sys.argv:
    steps = [{'click': selector} for selector in [
        '#intro [data-key=skip]', '#modal [data-key=close]', '#tabs [data-key=earth]',
        '#modal [data-key=supply]', '#modal [data-section=class]>summary',
        '#modal [data-key="tier:medium"]', '#modal [data-section=cargo]>summary',
        '#modal [data-key="plus:rover"]', '#modal [data-key="plus:rover"]',
        '#modal [data-key="supplyDesign:1"]'
    ]]
    steps += [
        {'click': '#roverEditor [data-fit=haul]', 'shot': 'editor'},
        {'click': '#roverEditor [data-apply]', 'shot': 'supply-1280'},
        {'viewport': [390, 760], 'shot': 'supply-390'}
    ]
    subprocess.run([sys.executable, 'tests/shot.py', str(folder), json.dumps(steps)], check=True)


def check(browser, locale):
    page = browser.new_page(locale=locale, offline=True, viewport={'width': 1440, 'height': 900})
    page.set_default_timeout(60000)
    errors, actions = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    find = page.locator

    def click(k, scope=''):
        actions.append('btn:' + k)
        find(f'{scope} [data-key="{k}"]:visible').first.click()

    def shot(name):
        actions.append('shot:' + name)
        page.screenshot(path=folder / (locale + '-' + name + '.png'))

    def select(name, value):
        actions.append('select:' + name + '=' + value)
        find(f'#roverEditor select[name="{name}"]').select_option(value)

    def apply(all_rovers=False):
        if all_rovers:
            actions.append('click:apply to all')
            find('#roverEditor [data-all]').check()
        actions.append('click:apply')
        find('#roverEditor [data-apply]').click()

    def small():
        select('size', 'small')
        select('mount', 'none')

    def large():
        select('size', 'large')
        select('cap', '300')
        select('width', '0')
        select('pack', '2.4')
        select('pmax', '800')

    def quantity(k, n):
        expect(find(k)).to_have_value(str(n))

    def fold(k):
        actions.append('click:' + k)
        find(f'#modal [data-section="{k}"]>summary').first.click()

    def check_list(selector):
        rows = find(selector + ' .flightDesign')
        expect(rows).to_have_count(2)
        for i, (kg, size, price) in enumerate([('145.5', '0.9', '84.47'), ('225', '1.6', '130.63')]):
            expect(rows.nth(i)).to_contain_text(f'{kg} kg · {size} m³ · {price} Cr')
        for width, height in [(320, 600), (844, 390), (1440, 900)]:
            page.set_viewport_size({'width': width, 'height': height})
            assert find(selector).evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            if selector == '#firstDesign':
                assert find('#loadout label').evaluate_all(
                    'labels=>labels.every(l=>l.clientHeight<=l.parentNode.clientHeight+1)')

    for key in ('homePage:more', 'planFlight', 'preset:minimum', 'rocket:heavy', 'plus:reactor',
                'plus:battery', 'plus:rover', 'configureRover'):
        click(key)
    small()
    apply()
    click('plus:rover')
    click('configureRover:1')
    quantity('#roverEditor [name=cap]', 200)
    large()
    apply()
    click('copyRover:0')
    quantity('#first-rover', 3)
    expect(find('#firstDesign .flightDesign').nth(2)).to_contain_text('145.5 kg')
    click('minus:rover')
    check_list('#firstDesign')
    expect(find('#limits')).to_contain_text('1,970.5 kg')
    expect(find('#limits')).to_contain_text('4.66 / 7 m³')
    expect(find('#planCost')).to_contain_text('443.1 Cr')
    shot('first')
    click('launch')
    click('skip')
    click('close', '#modal')
    for number, mass in [('1', '145.5'), ('2', '225')]:
        actions.append('key:' + number)
        page.keyboard.press(number)
        click('details35', '#action')
        expect(find('#inspect .roverKit')).to_contain_text(mass + ' kg')
        click('pointForm', '#inspect')
        actions.append('key:Y=-8')
        find('#to-y').click()
        page.keyboard.press('Control+a')
        page.keyboard.type('-8')
        click('point:xy', '#modal')
        expect(find('#inspect')).to_contain_text(re.compile(r'Y -7\.9\d m'), timeout=60000)
        expect(find('#action [data-key=collect]')).to_be_visible(timeout=30000)
        actions.append('body:' + ' '.join(find('#inspect').inner_text().split()))
        find('#inspect .roverKit').scroll_into_view_if_needed()
        shot('rover-' + number)

    click('earth', '#tabs')
    click('supply', '#modal')
    fold('class')
    click('tier:medium', '#modal')
    fold('cargo')
    click('plus:rover', '#modal')
    click('plus:rover', '#modal')
    click('supplyDesign', '#modal')
    small()
    apply(True)
    expect(find('#supplyDesigns .flightDesign').nth(1)).to_contain_text('145.5 kg')
    click('supplyDesign:1', '#modal')
    select('mount', 'side')
    select('panels', '3')
    large()
    apply()
    check_list('#supplyDesigns')
    expect(find('#shipping')).to_contain_text('370.5')
    expect(find('#shipping')).to_contain_text('215.10 Cr')
    shot('supply')
    click('order', '#modal')
    click('earth', '#tabs')
    click('supply', '#modal')
    expect(find('#modal')).to_contain_text('370.5 kg')
    shot('in-flight')
    assert not errors, errors
    (folder / (locale + '.txt')).write_text('\n'.join(actions) + '\n', encoding='utf-8')
    print('PASS', locale, 'first flight, two drives and mixed supply booking', flush=True)
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--enable-webgl', '--ignore-gpu-blocklist'])
    for language in ['ja-JP', 'en-US']:
        check(browser, language)
    browser.close()
