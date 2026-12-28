"""Offline QA. Run after node build.mjs --qa. Desk of the fusion works."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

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
    unit = lambda kind: page.evaluate("k=>lab.w.heavy.find(t=>t.kind===k)", kind)
    desk = page.locator('#heavyDesk')
    click = lambda name: desk.locator(f'[data-heavy="{name}"]').first.click()
    entry = lambda name: desk.locator(f'[name="{name}"]')
    def snap(name, scroll=0):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.evaluate("y=>{for(const e of document.querySelectorAll('#modal,#modal *'))if(e.scrollHeight>e.clientHeight+8&&/auto|scroll/.test(getComputedStyle(e).overflowY))e.scrollTop=y}", scroll)
            page.screenshot(path=str(shots / f'{name}.png'))
    def open_desk():
        cmd('fleet'); page.locator('#modal [data-key="heavy"]').first.click()
    def show(kind):
        click('list'); click('unit:'+str(unit(kind)['id']))
    def finish(kind, state):
        page.evaluate("""([k,s])=>{const w=lab.w,t=w.heavy.find(t=>t.kind===k);for(const r of w.rovers)r.service=null;w.lineWork=null
          Object.assign(t,{ready:true,phase:'ready',progress:1,wait:'',installedKg:t.kg},s);w.rev++;lab.run(.1)}""", [kind, state])
    page.evaluate("()=>{lab.render(9);lab.cmd('m:base');lab.w.credits=200000;lab.w.free=true;lab.w.rev++;lab.run(.1)}")
    open_desk(); click('build')
    # The plant cannot be ordered until the hypothesis is chosen.
    entry('kind').select_option('fusionPlant'); entry('x').fill('-200'); entry('y').fill('150')
    text = desk.inner_text()
    assert '仮説' in text and '世界に一つもありません' in text, text[:1500]
    assert desk.locator('[data-heavy=order]').is_disabled()
    snap('plant-off'); click('assumeOn')
    assert page.evaluate("()=>lab.w.hypothesis") is True
    assert desk.locator('[data-heavy=order]').is_enabled(), desk.inner_text()[:1500]
    snap('plant-build', 300); click('order')
    assert unit('fusionPlant')['box']
    finish('fusionPlant', dict(core='cold', charge=0, start=0, helium=200, deuterium=1000, berm=900000, ran=0, made=0, used=0, net=0))
    for kind, x, y in (('fusionLab', -45, -45), ('heliumMill', 45, -60)):
        click('build'); entry('kind').select_option(kind); entry('x').fill(str(x)); entry('y').fill(str(y))
        assert desk.locator('[data-heavy=order]').is_enabled(), desk.inner_text()[:1500]
        snap(kind+'-build'); click('order'); assert unit(kind), kind
    finish('fusionLab', dict(on=False, cold=0, charge=0, shots=0, last=None, best=None, used=0, kw=0))
    finish('heliumMill', dict(on=False, soil=9000, done=0, helium=130, used=0, kw=0))
    show('fusionLab'); assert desk.locator('[data-heavy=shot]').is_disabled()
    click('powerOn'); page.evaluate("()=>{const t=lab.w.heavy.find(t=>t.kind==='fusionLab');t.cold=1;t.charge=.0926;lab.w.rev++;lab.run(.1)}")
    show('fusionLab'); entry('shotField').fill('1.2'); click('shot')
    assert unit('fusionLab')['shots'] == 1 and unit('fusionLab')['last']['field'] == 1.2
    text = desk.inner_text(); assert 'keV' in text and '0 W' in text, text[:1500]
    desk.locator('details', has_text='世界の実績').first.evaluate("e=>e.open=true")
    assert '会社の発表' in desk.inner_text()
    snap('lab'); snap('lab2', 420)
    show('heliumMill'); click('powerOn'); snap('mill')
    assert '地球から買う方がずっと安く' in desk.inner_text()
    show('fusionPlant'); click('ignite'); assert unit('fusionPlant')['core'] == 'charging'
    page.evaluate("()=>{const t=lab.w.heavy.find(t=>t.kind==='fusionPlant');t.core='on';t.start=1;t.made=1200;lab.w.rev++;lab.run(1)}")
    show('fusionPlant'); text = desk.inner_text()
    assert '553 kW' in text and '運転中' in text, text[:1500]
    snap('plant-on'); snap('plant-on2', 400)
    show('heliumMill'); click('bottle:'+str(unit('heliumMill')['id'])); assert unit('fusionPlant')['refit']
    cmd('ledger'); assert '仮説の核融合' in page.locator('#modal').inner_text()
    cmd('power'); page.locator('#modal [data-key="easy:face:detail"]').first.click()
    assert '核融合の発電炉（仮説）' in page.locator('#modal').inner_text()
    if shots: page.screenshot(path=str(shots / 'power.png'))
    open_desk(); show('heliumMill'); click('pileFor:'+str(unit('heliumMill')['id'])); snap('dig')
    show('fusionPlant'); click('assumeOff')
    assert unit('fusionPlant')['core'] == 'cold' and page.evaluate("()=>lab.w.hypothesis") is False
    assert not errors, errors[:3]
    browser.close()
print('PASS fusion desk - hypothesis switch, laboratory shot, helium-3, plant, ledger and power page')
