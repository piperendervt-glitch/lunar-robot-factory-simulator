"""Offline QA. Run after node build.mjs --qa. Desk of the large spaceport."""
import json, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

fixtures = """
import {init} from './src/sim.mjs'
import {initializeChassis} from './src/heavy.mjs'
import {initializeCrane} from './src/crane-work.mjs'
import {initializePaver} from './src/paver-work.mjs'
import {initializeDepot} from './src/depot.mjs'
import {slabPlan} from './src/slabs.mjs'
const w=init();w.uid=900
const e={...slabPlan({x:0,y:-140,width:54,core:12},w),id:700,stage:'done'};e.lane=e.lanes
const make=(kind,id,x,y)=>{const t=initializeChassis({kind,id,x,y,a:0});w.heavy.push(t);return t}
initializeCrane(make('crane',801,40,-40));initializePaver(make('paver',803,60,-70))
make('excavator',804,60,-40)
w.heavy.push(initializeDepot({id:805,kind:'depot',x:-40,y:-60,a:0,ready:true,phase:'ready',pad:{x:0,y:-140,r:27,id:700}}))
Object.assign(w.heavy.at(-1),{hydrogen:1200,oxygen:9600})
console.log(JSON.stringify({heavy:w.heavy,uid:w.uid,slab:e,landers:[{x:0,y:-140,tier:'giant',items:{}}]}))
"""
world = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', fixtures]))
shots = Path(sys.argv[1]) if len(sys.argv) > 1 else None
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
    modal = page.locator('#modal')
    click = lambda name: desk.locator(f'[data-heavy="{name}"]').first.click()
    entry = lambda name: desk.locator(f'[name="{name}"]')
    def snap(name):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots / f'{name}.png'))
    def at(x, y):
        entry('x').fill(str(x)); entry('y').fill(str(y))
    page.evaluate("""d=>{lab.render(9);lab.cmd('m:base');const {slab,...rest}=d;Object.assign(lab.w,rest)
      lab.w.terrain.slabs=[slab];lab.w.terrain.workRev=1;lab.w.terrain.rev++;lab.w.credits=9000;lab.w.free=true;lab.w.rev++;lab.run(.1)}""", world)
    cmd('fleet')
    page.locator('#modal [data-key="heavy"]').first.click()
    click('build')
    for kind, x, y, kg in (('depot', -70, -40, '2,910 kg'), ('tower', -70, -100, '3,114 kg'), ('lights', 5, -135, '258 kg')):
        entry('kind').select_option(kind); at(x, y)
        text = desk.inner_text()
        assert kg in text, (kind, text[:900])
        snap('build-'+kind)
        if kind != 'lights':
            assert desk.locator('[data-heavy=order]').is_enabled(), (kind, text[:900])
    entry('kind').select_option('lights'); at(300, 300)
    assert '着陸場を舗装機で' in desk.inner_text()
    # The plant holds one charge. A free rover is sent with the hose.
    click('list'); click('unit:805')
    assert '100%' in desk.inner_text()
    snap('depot'); click('fuel')
    page.evaluate("()=>lab.run(2)")
    assert unit(805)['fill']['need'] > 10000
    assert unit(805)['fill']['rover'] is not None
    click('fuelOff')
    assert unit(805)['fill'] is None
    click('dig'); click('berm:700')
    assert abs(float(entry('dump.y').input_value()) + 100) < .2
    snap('berm')
    click('list'); click('unit:803'); click('task'); click('padPreset')
    assert entry('width').input_value() == '54'
    click('roadPreset:700')
    assert entry('shape').input_value() == 'rect'
    snap('road')
    # The port page lists what the pad still lacks and books the pad.
    cmd('spaceport'); modal.locator('[data-key="easy:face:detail"]').first.click()
    text = modal.inner_text()
    assert '超大型船の着陸場' in text, text[:1500]
    modal.locator('details', has_text='超大型船の着陸場').first.evaluate("e=>e.open=true")
    text = modal.inner_text()
    assert '○ 管制塔なし' in text and '✓ 推進剤工場' in text, text[:1500]
    snap('port')
    page.evaluate("()=>{lab.w.landers[0].fuelled=10400;lab.w.rev++;lab.run(.1)}")
    cmd('spaceport'); cmd('landing:slab-700'); cmd('tier:giant')
    text = modal.inner_text()
    assert '超大型' in text, text[:600]
    snap('supply')
    page.evaluate("()=>lab.run(1)")
    cmd('close'); cmd('lang'); cmd('spaceport')
    assert 'Pads for giant landers' in modal.inner_text()
    assert not errors, errors[:3]
    browser.close()
print('PASS large spaceport - plant, tower, lamps, bank, road and booking')
