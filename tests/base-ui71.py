"""Offline QA. Run after node build.mjs --qa. Desk of the crewed base."""
import json, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

fixtures = """
import {world,home,shell,add,supply} from './tests/base71-site.mjs'
const w=world();w.uid=900
home(w,60,-60);home(w,0,-60)
const e=shell(w,{x:60,y:-60}),c=add(w,'crane',60,-45.5,{id:950}),d=add(w,'excavator',90,-30,{id:951}),r=add(w,'cruiser',60,-90,{id:952})
e.soil=60000;supply(w,10)
console.log(JSON.stringify({heavy:w.heavy,habitats:w.habitats,uid:1000,park:w.park}))
"""
world = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', fixtures]))
homes = [t['id'] for t in world['heavy'] if t['kind'] == 'home']
shelter = next(t['id'] for t in world['heavy'] if t['kind'] == 'shelter')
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
    seen = lambda text: page.wait_for_function("t=>{lab.run(.1);return document.querySelector('#heavyDesk').innerText.includes(t)}", arg=text)
    def snap(name):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots / f'{name}.png'))
    page.evaluate("""d=>{lab.render(9);lab.cmd('m:base');Object.assign(lab.w,d)
      Object.assign(lab.w.equipment,{magnetron:7,cableReel:1});lab.w.credits=90000;lab.w.free=true;lab.w.terrain.rev++;lab.w.rev++;lab.run(.1)}""", world)
    cmd('detail:ops')
    page.locator('#modal [data-key="detail:heavy"]').first.click()
    click('build')
    entry('kind').select_option('home')
    click(f'beside:{homes[1]}:1')
    assert entry('x').input_value() == '10'
    text = desk.inner_text()
    assert '4,762 kg' in text and 'NASA' in text, text[:900]
    assert desk.locator('[data-heavy=order]').is_enabled(), text[:900]
    snap('build-home')
    entry('kind').select_option('shelter'); click(f'over:{homes[1]}')
    text = desk.inner_text()
    assert desk.locator('[data-heavy=order]').is_enabled(), text[:900]
    snap('build-shelter')
    entry('x').fill('300')
    assert '完成した家を' in desk.inner_text()
    entry('kind').select_option('cruiser'); entry('x').fill('30'); entry('y').fill('-90')
    assert '着陸場と家のあいだ' in desk.inner_text()
    snap('build-cruiser')
    # Air and heating of all four rooms go on with one press.
    click('list'); click(f'unit:{homes[0]}')
    assert '/ 30' in desk.inner_text() and 'エアロック' in desk.inner_text()
    click('lifeOn')
    assert page.evaluate("id=>lab.w.habitats.filter(h=>h.home===id).every(h=>h.on)", homes[0])
    snap('home')
    # The shell page leads to the digger, the crane page fits the head.
    click(f'unit:{shelter}')
    assert '60 t / 120 t' in desk.inner_text(), desk.inner_text()[:1200]
    snap('shelter'); click(f'soilFor:{shelter}')
    assert entry('destination').input_value() == f'shelter:{shelter}'
    click('list'); click('unit:950'); click('head')
    assert unit(950)['refit'] is True
    page.evaluate("()=>{const t=lab.w.heavy.find(t=>t.id===950);delete t.refit;t.head=2275;t.ballast=0;lab.w.rev++;lab.run(.1)}")
    # The desk redraws only once in a while, on the clock of the wall.
    seen('クレーンが倒れます')
    snap('print-tips')
    page.evaluate("()=>{lab.w.heavy.find(t=>t.id===950).ballast=9000;lab.w.rev++;lab.run(.1)}")
    page.wait_for_function("()=>{lab.run(.1);return !document.querySelector('#heavyDesk .heavyAlert')}")
    text = desk.inner_text()
    assert '安定' in text and 'MWh' in text, text[:1600]
    snap('print'); click(f'print:{shelter}')
    assert unit(950)['print']['shelter'] == shelter
    click('unprint')
    assert 'print' not in unit(950)
    click('unit:952')
    assert 'この電池で走れる距離' in desk.inner_text()
    snap('cruiser')
    cmd('rooms:0')
    panel = page.locator('#inspect').inner_text()
    assert '1階・仕事場' in panel or page.locator('#inspect').inner_html().count('仕事場'), panel[:800]
    cmd('lang'); cmd('detail:ops')
    page.locator('#modal [data-key="detail:heavy"]').first.click()
    assert 'Crew rover' in desk.inner_text()
    assert not errors, errors[:3]
    browser.close()
print('PASS crewed base - home, shell, printing head, rover and rooms')
