"""Offline QA. Run after node build.mjs --qa. Desk of the fission plants."""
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
    unit = lambda: page.evaluate("()=>lab.w.heavy.at(-1)")
    desk = page.locator('#heavyDesk')
    click = lambda name: desk.locator(f'[data-heavy="{name}"]').first.click()
    entry = lambda name: desk.locator(f'[name="{name}"]')
    def snap(name, scroll=0):
        if shots:
            shots.mkdir(parents=True, exist_ok=True)
            page.evaluate("y=>{for(const e of document.querySelectorAll('#modal,#modal *'))if(e.scrollHeight>e.clientHeight+8&&/auto|scroll/.test(getComputedStyle(e).overflowY))e.scrollTop=y}", scroll)
            page.screenshot(path=str(shots / f'{name}.png'))
    page.evaluate("()=>{lab.render(9);lab.cmd('m:base');lab.w.credits=90000;lab.w.free=true;lab.w.rev++;lab.run(.1)}")
    cmd('fleet')
    page.locator('#modal [data-key="heavy"]').first.click()
    click('build'); entry('kind').select_option('nuclear')
    entry('x').fill('-300'); entry('y').fill('-300')
    text = desk.inner_text()
    assert '月で動いた原子炉はまだありません' in text, text[:1500]
    assert 'さえぎる範囲の中' in text, text[:1500]
    assert entry('angle').input_value() == '45', entry('angle').input_value()
    snap('build'); snap('build2', 330)
    # Turned away, the base stands in the open side of the shield.
    entry('angle').fill('200')
    assert 'さえぎる範囲の外' in desk.inner_text()
    snap('away')
    click('aimBase'); assert entry('angle').input_value() == '45'
    entry('kw').select_option('100'); entry('cycle').select_option('brayton')
    assert '517 kW' in desk.inner_text()
    desk.locator('details', has_text='発電方法を比べる').first.evaluate("e=>e.open=true")
    snap('ways', 620)
    entry('kw').select_option('40'); entry('cycle').select_option('stirling')
    entry('x').fill('-900'); entry('y').fill('-500')
    assert '950 m' in desk.inner_text()
    entry('x').fill('-300'); entry('y').fill('-300')
    assert desk.locator('[data-heavy=order]').is_enabled()
    click('order')
    assert unit()['kind'] == 'nuclear' and unit()['box'] and unit()['kw'] == 40
    # Stand it up at once, then start and stop it from its page.
    page.evaluate("""()=>{const w=lab.w,t=w.heavy.at(-1);for(const r of w.rovers)r.service=null;w.lineWork=null
      Object.assign(t,{ready:true,phase:'ready',progress:1,wait:'',installedKg:t.kg,core:'cold',start:0,aux:4,ran:0,made:0,offAt:null,net:0,level:1});w.rev++;lab.run(.1)}""")
    click('list'); click('unit:'+str(unit()['id']))
    snap('cold'); click('react')
    page.evaluate("()=>lab.run(2)")
    assert unit()['core'] == 'starting'
    assert '起動中' in desk.inner_text(); snap('start')
    page.evaluate("()=>{const t=lab.w.heavy.at(-1);t.core='on';t.start=1;lab.w.rev++;lab.run(1)}")
    click('list'); click('unit:'+str(unit()['id']))
    text = desk.inner_text()
    assert '運転中' in text and '4 / 4' in text, text[:1500]
    snap('on')
    cmd('power'); page.locator('#modal [data-key="easy:face:detail"]').first.click(); text = page.locator('#modal').inner_text()
    assert '核分裂炉' in text, text[:1500]
    if shots: page.screenshot(path=str(shots / 'power.png'))
    cmd('fleet'); page.locator('#modal [data-key="heavy"]').first.click()
    click('list'); click('unit:'+str(unit()['id'])); click('quench')
    page.evaluate("()=>lab.run(1)")
    assert unit()['core'] == 'off'
    assert not errors, errors[:3]
    browser.close()
print('PASS fission plant desk - site, sector, comparison, start, power page and stop')
