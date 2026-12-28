"""Break the first section, order parts, repair it, replace the cart, fire again.

PW_CHANNEL=chrome python tests/shot.py logs/haul44 '[{"hands":"haul44"}]'
The title's present advanced start does not break, so its former save is put in
the browser's storage first. After that only visible controls are used.
"previous":true plays the archived build whose title still has that start.
"""
import gzip
import json
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect


def run(p, screenshot, previous=False):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(30000)
    start = monotonic()

    def log(*entry):
        print(round(monotonic()-start, 2), *entry, flush=True)

    def button(k, root=''):
        return p.locator(f'{root} button[data-key="{k}"]:visible').first

    def click(k, root=''):
        b = button(k, root)
        log('click', k, ' '.join(b.inner_text().split()))
        b.click()

    def key(k):
        log('key', k)
        p.keyboard.press(k)

    def hud():
        return ' '.join((p.locator('#elapsed').inner_text()+' '+p.locator('#eta').inner_text()).split())

    def shot(name):
        p.wait_for_timeout(380)
        screenshot(name)
        log('shot', name, hud())

    def choose(name, index, value):
        field = p.locator(f'#modal select[name="{name}"]')
        log('select', name, value)
        field.click()
        key('Home')
        for _ in range(index):
            key('ArrowDown')
        key('Enter')
        expect(field).to_have_value(value)

    def number(el, value):
        field = p.locator(el)
        log('edit', el, value)
        field.click()
        key('Control+a')
        p.keyboard.type(str(value))
        key('Tab')
        expect(field).to_have_value(str(value))

    def unfold(name):
        if p.locator(f'#modal [data-section="{name}"][open]').count():
            return
        log('open', name)
        p.locator(f'#modal [data-section="{name}"]:not([open]) > summary').click()

    def driver():
        key('c')
        click('category:spaceport', '#modal')
        click('driver', '#modal')
        expect(p.locator('#modal')).to_contain_text('走路 700 m')

    def work(repair):
        click('route:driver', '#modal')
        click('driverMap', '#inspect')
        if repair:
            choose('work', 2, 'repair')
            expect(p.locator('#modal select[name=at]')).to_have_value('0')
            number('#modal input[name=supports]', 2)
        else:
            choose('work', 3, 'bucket')
            # 130 kg head plus the 60 kg builder B fit the 200 kg deck.
            # A (78 kg) does not. Numeric options precede Auto (-1).
            choose('who', 1, '1')
            expect(p.locator('#modal input[name=bucket]')).to_have_value('10')
        log('quote', ' '.join(p.locator('#modal .railDraft aside').inner_text().split()))

    def fire():
        expect(p.locator('#modal')).to_contain_text('目標 '+('保持試射' if previous else '試射（荷物は戻ります）'))
        for name, value in (('kg', '10'), ('g', '30'), ('speed', '120')):
            expect(p.locator(f'#shotPlan input[name="{name}"]')).to_have_value(value)
        click('shot:fire', '#modal')
        click('speed:100')

    def wait_notice(label, seconds, count=1, snapshot=None):
        until = monotonic()+seconds
        if not p.locator('#workList').is_visible():
            click('workList', '#workSummary')
        rows = p.locator('#workList')
        done = rows.locator('button').filter(has_text=label)
        while monotonic()<until:
            assert not errors, errors
            if done.count() and (count==1 or '×'+str(count) in done.first.inner_text()):
                log('notice', ' '.join(done.first.inner_text().split()), hud())
                return
            log('wait', hud(), ' '.join(rows.inner_text().split())[:220])
            if snapshot and '計算上限' in hud():
                shot(snapshot)
                snapshot = None
            p.wait_for_timeout(500 if seconds<60 else 3000)
        raise TimeoutError(label)

    def close_list():
        key('Escape')
        expect(p.locator('#workList')).to_be_hidden()

    try:
        folder = 'logs/starts44/before' if previous else 'play'
        # This run works the single controls, so windows open on that side.
        p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        if not previous:
            old = gzip.decompress(Path('tests/advanced33.json.gz').read_bytes()).decode('utf8')
            p.add_init_script(f"localStorage.setItem('lrfs{json.loads(old)['v']}.world',{json.dumps(old)})")
        p.goto(Path(folder,'LunarRobotFactorySimulator.html').resolve().as_uri(), timeout=90000)
        if previous: click('homePage:more')
        click('startBase:advanced' if previous else 'resume')
        expect(p.locator('#elapsed')).to_contain_text('861', timeout=60000)
        for k in ('hideMouse', 'hideFirst'):
            if button(k).count():
                click(k)
        driver()
        unfold('shot')
        choose('target', 0, 'test')
        shot('01-test')
        fire()
        wait_notice('レール破損', 45)
        click('speed:1')
        shot('02-broken')
        # Opening the previous title save can also replay the previous
        # section/catch/return notifications. Start counting here.
        click('workClear', '#workList')
        expect(p.locator('#workList')).to_be_hidden()
        driver()
        work(True)
        shot('03-repair-quote')
        click('earth', '#modal')
        click('supply', '#modal')
        expect(p.locator('#flightSummary')).to_contain_text('X 2 m Y -18 m')
        log('initial', ' '.join(p.locator('#flightSummary').inner_text().split()))
        shot('03b-default')
        unfold('class')
        click('tier:large', '#modal')
        unfold('cargo')
        p.locator('#townCargo > summary').click()
        for part, qty in (('coilKit', 10), ('pulser', 1), ('rotorBank', 1), ('driverHead', 1)):
            number('#qty-'+part, qty)
        expect(p.locator('#flightSummary')).to_contain_text('X 2 m Y -19 m')
        log('manifest', ' '.join(p.locator('#flightSummary').inner_text().split()))
        button('order').hover()
        shot('04-order')
        click('order')
        click('speed:10000')
        wait_notice('地球からの補給便が着陸', 600)
        shot('05-arrival')
        wait_notice('補給品を搬入しました', 1200, 7)
        p.wait_for_timeout(1200)
        click('speed:1')
        shot('06-stock')
        close_list()
        driver()
        work(True)
        expect(button('routeLay', '#modal')).to_be_enabled()
        shot('07-repair')
        click('routeLay', '#modal')
        click('speed:10000')
        wait_notice('マスドライバーの区間が完成', 7200, snapshot='08-haul')
        click('speed:1')
        shot('09-complete')
        close_list()
        driver()
        work(False)
        shot('10-cart')
        click('routeLay', '#modal')
        click('speed:10000')
        wait_notice('マスドライバーの区間が完成', 600, 2)
        click('speed:1')
        shot('11-installed')
        close_list()
        driver()
        unfold('shot')
        shot('12-retry')
        before = p.locator('#stats').inner_text()
        fire()
        wait_notice('バケットを回収' if previous else '荷物は台車に載ったまま戻りました', 45)
        click('speed:1')
        log('stock at retry and recovery', before, p.locator('#stats').inner_text())
        shot('13-recovered')
        assert not errors, errors
        log('PASS Chrome · impact, supply flight, repair, replace cart and recover')
    except Exception:
        shot('check')
        log('visible', ' '.join(p.locator('body').inner_text().split())[-1500:], errors)
        raise
