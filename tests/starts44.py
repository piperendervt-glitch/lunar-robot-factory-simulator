"""Offline Chrome. Title to launch panel through visible buttons and keyboard only."""
from pathlib import Path
from time import monotonic
import re

from playwright.sync_api import expect


# The title and HUD display whole days and whole credit balances.
OLD = {'advanced': (861, 7790), 'ready': (1439, 7570),
       'arrival': (1863, 7715), 'direct': (1863, 7229)}
CURRENT = {'advanced': (866, 7790), 'ready': (1439, 7570),
           'arrival': (1859, 7715), 'direct': (1859, 7230)}


def run(p, screenshot, previous=False):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(60000)
    start = monotonic()
    data = OLD if previous else CURRENT
    modal = p.locator('#modal')
    stock = p.locator('#stats .binRead b')

    def log(*entry):
        print(round(monotonic()-start, 2), *entry, flush=True)

    def click(k, root=''):
        b = p.locator(f'{root} button[data-key="{k}"]:visible').first
        log('click', k, ' '.join(b.inner_text().split()))
        b.click()

    def key(k):
        log('key', k)
        p.keyboard.press(k)

    def shot(name):
        p.wait_for_timeout(380)
        screenshot(name)
        log('shot', name)

    def select(target):
        p.locator('#shotPlan [name=target]').click()
        key('Home')
        if target == 'orbit':
            key('ArrowDown')
            key('ArrowDown')
        key('Enter')
        expect(p.locator('#shotPlan [name=target]')).to_have_value(target)

    def edit(name, value):
        field = p.locator(f'#shotPlan [name={name}]')
        log('edit', name, value)
        field.click()
        key('Control+a')
        p.keyboard.type(str(value))
        key('Tab')
        expect(field).to_have_value(str(value))

    def inspect(line, mode):
        expected = {'target': 'test' if mode == 'test' else 'orbit',
                    'kg': '5' if mode == 'saved' else '10',
                    'g': '260' if mode == 'saved' else '30',
                    'speed': '120' if mode == 'test' else '1680'}
        for name, value in expected.items():
            expect(p.locator(f'#shotPlan [name={name}]')).to_have_value(value)
        text = modal.inner_text()
        assert ('保存時の条件では次の射出で壊れる見込み' in text) == previous, text
        assert ('壊れる見込み' in text) == previous, text
        assert '破損・修理が必要' not in text, text
        fire = p.locator('#modal [data-key="shot:fire"]')
        if mode == 'orbit':
            # The UI defaults to 30 g, which needs 4941 m for lunar orbit.
            expect(modal).to_contain_text('加速・制動の長さが不足')
            expect(fire).to_be_disabled()
        else:
            expect(fire).to_be_enabled()
        log(line, expected, 'warning', '壊れる見込み' in text)
        shot(line+'-'+mode)

    def launch():
        # Confirm restoration of this cargo even if a historical "returned"
        # event reappears on the first tick of the old mission.
        before = int(re.search(r'焼結材 ([\d,]+) kg', stock.inner_text())[1].replace(',', ''))
        click('shot:fire', '#modal')
        # 10 kg and the 1.39 kg shell leave the store. The shell stays fired.
        expect(stock).to_contain_text(f'焼結材 {before-12:,} kg')
        log('loaded', stock.inner_text())
        shot('advanced-loaded')
        click('speed:100')
        expect(stock).to_contain_text(f'焼結材 {before-2:,} kg', timeout=45000)
        click('speed:1')
        click('workList', '#workSummary')
        expect(p.locator('#workList')).to_contain_text('荷物は台車に載ったまま戻りました')
        assert 'レール破損' not in p.locator('#workList').inner_text()
        log('recovered', stock.inner_text(), p.locator('#workList').inner_text())
        shot('advanced-recovered')

    try:
        folder = 'logs/starts44/before' if previous else 'play'
        # This run works the single controls, so windows open on that side.
        p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        p.goto(Path(folder, 'LunarRobotFactorySimulator.html').resolve().as_uri(), timeout=90000)
        click('homePage:more')
        for name, (day, _) in data.items():
            expect(p.locator(f'#home [data-key="startBase:{name}"]')).to_contain_text(f'{day} 日目')
        log('title', p.locator('#home article').inner_text())
        shot('title')
        for index, name in enumerate(('ready', 'arrival', 'direct', 'advanced')):
            day, credits = data[name]
            click('startBase:'+name)
            if index:
                click('confirmLaunch')
            expect(p.locator('#elapsed')).to_contain_text(f'{day:,}日', timeout=90000)
            expect(p.locator('#stats .fundRead')).to_contain_text(f'{credits:,} Cr')
            log(name, p.locator('#elapsed').inner_text(), p.locator('#stats').inner_text())
            if name in ('arrival', 'direct'):
                expect(modal).to_contain_text('上空で待機中')
                shot(name+'-hover')
                click('close', '#modal')
            shot(name+'-base')
            key('c')
            click('category:spaceport', '#modal')
            click('driver', '#modal')
            expect(modal).to_contain_text('走路 700 m')
            p.locator('#modal [data-section="shot"] > summary').click()
            inspect(name, 'orbit')
            edit('kg', 5)
            edit('g', 260)
            inspect(name, 'saved')
            select('test')
            edit('g', 30)
            edit('kg', 10)
            inspect(name, 'test')
            if name == 'advanced':
                if not previous:
                    launch()
                break
            # Restore the selected orbit target before returning to the title.
            select('orbit')
            click('close', '#modal')
            click('menu')
            click('title', '#modal')
            if p.locator('[data-key="confirm:title"]:visible').count():
                click('confirm:title')
        assert not errors, errors
        log('PASS', 'old warnings' if previous else 'new title, four launch panels and captive recovery')
    except Exception:
        shot('check')
        log('visible', ' '.join(p.locator('body').inner_text().split())[-1200:], errors)
        raise
