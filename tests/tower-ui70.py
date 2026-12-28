"""Offline QA. Run after node build.mjs --qa. Desk of the tall control tower."""
import json, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

fixtures = """
import {world} from './tests/base71-site.mjs'
import {finishHabitat} from './src/habitat.mjs'
import {settleTower,settleWay} from './src/tower.mjs'
import {serving} from './src/heavy-build.mjs'
const w=world();w.uid=900
for(const [kind,x,y] of [['pod',10,-20],['pod',12,-20],['tunnel',14,-20],['pod',16,-20]])Object.assign(finishHabitat(w,{kind,x,y,mode:'base'}),{inflate:1,pressure:70,tested:true,on:true})
const make=o=>{const t={id:w.uid++,a:0,ready:true,phase:'ready',progress:1,installed:{},installedKg:1,parts:{},...o};w.heavy.push(t);return t}
const t=make({kind:'tower',x:34,y:-34});settleTower(w,t)
const plan=serving(w,{kind:'passage',x:34,y:-34})
console.log(JSON.stringify({heavy:w.heavy,habitats:w.habitats,uid:1000,plan,park:w.park}))
"""
world = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', fixtures]))
plan = world.pop('plan')
tower = world['heavy'][0]['id']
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
    desk = page.locator('#heavyDesk')
    click = lambda name: desk.locator(f'[data-heavy="{name}"]').first.click()
    entry = lambda name: desk.locator(f'[name="{name}"]')
    seen = lambda text: page.wait_for_function("t=>{lab.run(.1);return document.querySelector('#heavyDesk').innerText.includes(t)}", arg=text)
    def snap(name):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(shots / f'{name}.png'))
    page.evaluate("""d=>{lab.render(9);lab.cmd('m:base');Object.assign(lab.w,d)
      lab.w.credits=90000;lab.w.free=true;lab.w.terrain.rev++;lab.w.rev++;lab.run(.1)}""", world)
    cmd('fleet')
    page.locator('#modal [data-key="heavy"]').first.click()
    click('list'); click(f'unit:{tower}')
    text = desk.inner_text()
    assert '640 m' in text and '管制室' in text and '基地への通路を計画' in text, text[:900]
    click('lifeOn')
    assert page.evaluate("id=>lab.w.habitats.filter(h=>h.home===id).every(h=>h.on)", tower)
    snap('tower')
    # The way finds its own route. The desk only names the tower.
    click(f'link:{tower}')
    assert entry('kind').input_value() == 'passage'
    text = desk.inner_text()
    assert '直径2.1 m' in text, text[:900]
    assert desk.locator('[data-heavy=order]').is_enabled(), text[:1200]
    snap('way')
    click('order')
    way = page.evaluate("()=>lab.w.heavy.find(t=>t.kind==='passage')")
    assert way['tower'] == tower and way['points'] == plan['points'], (way['points'], plan['points'])
    # Finished, warm and with somebody at the base, a person is sent up.
    seen('組み立て')
    click(f'unit:{tower}')
    assert '組み立て中' in desk.inner_text()
    assert desk.locator('[data-key^="residents:watch"]').is_disabled()
    click('build'); entry('kind').select_option('passage'); entry('x').fill('34'); entry('y').fill('-34')
    assert 'もう通路があります' in desk.inner_text(), desk.inner_text()[:900]
    cmd('close'); cmd('lang'); cmd('fleet')
    page.locator('#modal [data-key="heavy"]').first.click()
    click('list'); click(f'unit:{tower}')
    assert 'Control room' in desk.inner_text()
    # Every map draws the way as two strips, not as one box.
    cmd('close')
    for view in ('atlas', 'm:map'):
        cmd(view); page.evaluate("()=>lab.run(.2)")
        snap('map-'+view.replace(':', '-'))
    assert not errors, errors[:3]
    browser.close()
print('PASS control tower desk - rooms, way to the base, air switch and errors')
