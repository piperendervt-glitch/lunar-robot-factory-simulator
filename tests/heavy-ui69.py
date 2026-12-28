"""Offline QA. Run after node build.mjs --qa. Desk and cab of the three giants."""
import json, os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

fixtures = """
import {init} from './src/sim.mjs'
import {initializeChassis} from './src/heavy.mjs'
import {initializeCrane} from './src/crane-work.mjs'
import {initializeCarrier} from './src/carrier-work.mjs'
import {initializePaver} from './src/paver-work.mjs'
import {newPallet} from './src/pallets.mjs'
const w=init();w.uid=900
const make=(kind,id,x,y)=>{const t=initializeChassis({kind,id,x,y,a:0});w.heavy.push(t);return t}
initializeCrane(make('crane',801,30,-40));initializeCarrier(w,make('carrier',802,60,-40));initializePaver(make('paver',803,30,-70))
newPallet(w,{x:30,y:-28,items:{heavyWinch:80}})
console.log(JSON.stringify({heavy:w.heavy,pallets:w.pallets,uid:w.uid}))
"""
world = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', fixtures]))
with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
        args=['--enable-webgl', '--ignore-gpu-blocklist', '--disable-background-networking'])
    page = browser.new_page(locale='ja-JP', offline=True, viewport=dict(width=1280, height=720))
    page.add_init_script("localStorage.setItem('lrfs40.menus','\"easy\"')")
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:200]) if m.type == 'error' else None)
    page.goto(Path('play/qa.html').resolve().as_uri()+'?manual')
    page.wait_for_function("()=>!!window.lab&&!!performance.getEntriesByName('surface images ready').length", timeout=90000)
    page.set_default_timeout(9000)
    cmd = lambda token: page.evaluate("key=>lab.cmd(key)", token)
    unit = lambda i: page.evaluate("id=>lab.w.heavy.find(t=>t.id===id)", i)
    desk = page.locator('#heavyDesk')
    click = lambda name: desk.locator(f'[data-heavy="{name}"]').first.click()
    entry = lambda name: desk.locator(f'[name="{name}"]')
    def at(x, y):
        entry('x').fill(str(x)); entry('y').fill(str(y))
    page.evaluate("d=>{lab.render(9);lab.cmd('m:base');Object.assign(lab.w,d);lab.w.free=true;lab.w.rev++;lab.run(.1)}", world)
    cmd('fleet')
    page.locator('#modal [data-key="heavy"]').first.click()
    click('build')
    for kind, kg in (('crane', '1,590 kg'), ('carrier', '1,370 kg'), ('paver', '3,400 kg')):
        entry('kind').select_option(kind); at(-60, 60)
        assert kg in desk.inner_text(), kind
        assert desk.locator('[data-heavy=order]').is_enabled()
    # An unballasted crane may be ordered to do what it can't hold.
    click('list'); click('unit:801'); click('task'); at(41, -34)
    assert '倒れます' in desk.inner_text()
    assert desk.locator('[data-heavy=giant]').is_enabled()
    click('giant')
    assert unit(801)['move']['stage'] == 'over'
    click('unit:802'); click('task'); at(80, -20); click('giant')
    assert unit(802)['phase'] == 'carry'
    click('unit:803'); click('task'); at(40, -90)
    entry('shape').select_option('rect'); entry('length').fill('16'); entry('width').fill('8')
    assert '128 m²' in desk.inner_text()
    click('giant')
    assert unit(803)['pave']['stage'] == 'reach'
    page.evaluate("()=>lab.run(2)")
    assert not errors, errors[:3]
    click('unit:801'); click('stop'); cmd('heavyDrive:801')
    page.locator('#finder [data-key="heavyTool:mode"]').click()
    before = unit(801)['slew']
    page.keyboard.down('a'); page.evaluate("()=>{for(let i=0;i<8;i++)lab.frame(.5)}"); page.keyboard.up('a')
    assert unit(801)['slew'] > before + .02, unit(801)['slew']
    page.evaluate("()=>lab.frame(.5)")
    cmd('heavyExit'); cmd('close'); cmd('heavyDrive:802')
    page.locator('#finder [data-key="heavyTool:dump"]').click()
    before = unit(802)['height']
    page.evaluate("()=>{for(let i=0;i<8;i++)lab.frame(.5)}")
    assert unit(802)['height'] > before
    cmd('heavyExit'); cmd('lang'); cmd('heavy')
    assert 'Six-legged carrier' in desk.inner_text()
    assert not errors, errors[:3]
    browser.close()
print('PASS giant machines - build, lift, carry, pave and both cabs')
