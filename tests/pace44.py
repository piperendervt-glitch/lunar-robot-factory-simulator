"""One-hour drive from the old 861-day start. Use "previous":true after title replacement."""
from pathlib import Path
from statistics import median
from time import monotonic
import re

from playwright.sync_api import expect


def run(p, screenshot, previous=False):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.set_default_timeout(30000)

    def click(k):
        print('click', k, flush=True)
        p.locator(f'button[data-key="{k}"]:visible').first.click()

    def key(k):
        print('key', k, flush=True)
        p.keyboard.press(k)

    def timer():
        current = p.locator('#elapsed').inner_text()
        day, h, m, s = map(int, re.search(r'([\d,]+)日\s+(\d+):(\d+):(\d+)', current.replace(',', '')).groups())
        return ((day*24+h)*60+m)*60+s

    try:
        folder = 'logs/starts44/before' if previous else 'play'
        p.goto(Path(folder,'LunarRobotFactorySimulator.html').resolve().as_uri(), timeout=90000)
        click('startSettings')
        click('graphics')
        click('gPreset:low')
        for _ in range(2):
            if p.locator('#modal:visible').count():
                key('Escape')
        click('homePage:more')
        click('startBase:advanced')
        expect(p.locator('#elapsed')).to_contain_text('861', timeout=60000)
        key('1')
        click('details35')
        click('pointForm')
        for axis, value in [('x', '3600'), ('y', '-60')]:
            field = p.locator('#to-'+axis)
            field.click()
            key('Control+a')
            p.keyboard.type(value)
            print(axis, value, flush=True)
            key('Tab')
            expect(field).to_have_value(value)
        p.wait_for_timeout(700)
        screenshot('01-order')
        click('point:xy')
        expect(p.locator('#action')).to_contain_text('到着まで')
        click('details35')
        p.wait_for_timeout(1200)
        screenshot('02-start')
        print(' '.join(p.locator('#action').inner_text().split()), flush=True)
        clock = timer()
        samples = []
        previous = 0
        start = monotonic()
        click('speed:10000')
        captured = False
        while monotonic()-start < 300:
            p.wait_for_timeout(240)
            elapsed = timer()-clock
            if elapsed >= 3600:
                break
            eta = ' '.join(p.locator('#eta').inner_text().split())
            match = re.search(r'計算上限\s*([\d.]+)×', eta)
            if match and '走行01' in eta and elapsed>previous:
                previous = elapsed
                samples.append(float(match[1]))
                print('sample', round(monotonic()-start, 3), elapsed, eta, flush=True)
                if elapsed>=1200 and not captured:
                    screenshot('03-drive')
                    captured = True
        assert elapsed>=3600 and captured and not errors, (elapsed, samples, errors)
        print('duration', round(monotonic()-start, 3), elapsed, flush=True)
        print('count, min, median, max', len(samples), min(samples), median(samples), max(samples), flush=True)
        screenshot('04-hour')
        click('speed:1')
        print('end', ' '.join(p.locator('#action').inner_text().split()), flush=True)
        assert not errors, errors
    except Exception:
        screenshot('check')
        print(' '.join(p.locator('body').inner_text().split())[-1200:], errors, flush=True)
        raise
