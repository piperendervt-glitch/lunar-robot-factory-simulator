"""Offline QA. Run after node build.mjs --qa. The wide mass driver on the planning desk."""
import json, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

fixture = """
import {driverScene} from './tests/driver-scenes.mjs'
import {ground} from './src/sim.mjs'
const w=driverScene(3200,38,{x:17,y:-14,z0:ground(17,-14),follow:true,rc:2100,levelAt:2900,pitch:-2,bore:4,bucket:2464,supports:30,banks:270,feeds:4})
console.log(JSON.stringify(w.driver))
"""
line = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', fixture]))
shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
        args=['--enable-webgl', '--ignore-gpu-blocklist', '--disable-background-networking'])
    page = browser.new_page(locale='ja-JP', offline=True, viewport=dict(width=1280, height=720))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    page.wait_for_function("()=>!!window.lab&&!!performance.getEntriesByName('surface images ready').length", timeout=90000)
    page.set_default_timeout(9000)
    cmd = lambda token: page.evaluate("key=>lab.cmd(key)", token)
    modal = page.locator('#modal')
    def snap(name):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots / f'{name}.png'))
    def fill(name, value):
        box = modal.locator(f'[name="{name}"]').first
        box.fill(str(value)); box.press('Tab')
        page.evaluate("()=>lab.run(.1)")
    page.evaluate("()=>{lab.render(9);lab.cmd('m:base');lab.w.free=true;lab.w.driver=null;lab.w.rev++;lab.run(.1)}")
    cmd('route:driver'); cmd('driverMap')
    page.evaluate("()=>lab.run(.1)")
    fill('x', 17); fill('y', -14); fill('az', 38)
    assert modal.locator('[name="bore"]').input_value() == '1'
    fill('bore', 4)
    text = modal.inner_text()
    assert '内径 2.8 m' in text and '9600 kg' in text and '128 kW 給電系統' in text and '−8 m 以下' in text, text[:1500]
    assert page.evaluate("()=>lab.w.driver") is None
    modal.locator('#shotPlan [name="target"]').select_option('escape')
    page.evaluate("()=>lab.run(.1)")
    fill('kg', 10000)
    assert '1.44 × 4.2 m' in modal.inner_text(), modal.inner_text()[-1800:]
    snap('plan')
    fill('bore', 1)
    assert '太い線路なら短く' in modal.inner_text()
    fill('bore', 1.5)
    assert '1 以上の整数' in modal.inner_text()
    # A finished wide line: its own figures, and no size to change any more.
    cmd('close')
    page.evaluate("d=>{lab.w.driver=d;lab.w.feed=30000;lab.w.rev++;lab.run(.1)}", line)
    cmd('driver'); page.evaluate("()=>lab.run(.1)")
    assert '3200 m' in modal.inner_text(), modal.inner_text()[:600]
    snap('panel')
    cmd('close'); cmd('route:driver'); cmd('driverMap'); page.evaluate("()=>lab.run(.1)")
    assert modal.locator('[name="bore"]').count() == 0
    snap('extend')
    cmd('close')
    for view in ('atlas', 'm:map'):
        cmd(view); page.evaluate("()=>lab.run(.2)")
        snap('map-'+view.replace(':', '-'))
    assert not errors, errors[:3]
    browser.close()
print('PASS wide mass driver desk - size, parcel, limits and maps')
