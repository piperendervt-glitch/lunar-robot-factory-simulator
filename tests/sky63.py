"""Looking at the sky, no two panels cover each other. Build QA first.
usage: python tests/sky63.py"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path('logs/sky63'); out.mkdir(parents=True, exist_ok=True)
sizes = [(1920, 1080), (1440, 810), (1100, 700), (900, 600), (800, 500), (390, 844), (844, 390)]
boxes = '''()=>['stats','tools','clock','eta','finder'].map(id=>[id,document.getElementById(id).getBoundingClientRect()])
  .filter(([id,b])=>b.width&&b.height).map(([id,b])=>[id,b.left,b.top,b.right,b.bottom])'''

with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.environ.get('PW_CHANNEL', 'chrome'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    page = browser.new_page(offline=True, locale='ja-JP', viewport=dict(width=1440, height=810))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(Path('play/qa.html').resolve().as_uri() + '?manual')
    page.evaluate('lab.home()')
    for key in ['liftoff', 'skip']:
        page.locator(f'[data-key="{key}"]:visible').first.click()
    for width, height in sizes:
        page.set_viewport_size(dict(width=width, height=height))
        for look in ['earth', '0']:
            page.evaluate("k=>{lab.cmd(k);lab.run(0)}", 'look:' + look)
            shown = page.evaluate(boxes)
            assert {'clock', 'tools', 'finder'} <= {b[0] for b in shown}, shown
            for i, a in enumerate(shown):
                for b in shown[i + 1:]:
                    apart = a[1] >= b[3] - 1 or b[1] >= a[3] - 1 or a[2] >= b[4] - 1 or b[2] >= a[4] - 1
                    assert apart, (width, height, look, a, b)
        page.screenshot(path=str(out / f'{width}x{height}.jpg'), type='jpeg', quality=75)
    # The stores are back with the base view.
    page.set_viewport_size(dict(width=1440, height=810))
    page.evaluate("()=>{lab.cmd('resetCam');lab.run(0)}")
    assert page.locator('#stats').is_visible()
    assert not errors, errors
    browser.close()
print('PASS 63 sky views, no covered panels in', len(sizes), 'window sizes')
