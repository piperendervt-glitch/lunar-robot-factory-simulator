"""Offline QA. Run after node build.mjs --qa. Fixtures exercise UI only."""
import json
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

fixtures = """
import {initializeChassis} from './src/heavy.mjs'
import {initializeShop} from './src/heavy-shop.mjs'
const shop={kind:'shop',id:801,x:-34,y:-24,a:0,progress:1,ready:true,phase:'ready'}
initializeShop(shop)
shop.soil=2000
const t=initializeChassis({kind:'excavator',id:802,x:29,y:-18,a:0})
console.log(JSON.stringify([shop,t]))
"""
units = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', fixtures]))
out = Path('logs/heavy68') / os.getenv('HEAVY_UI_SHOTS', 'ui')
out.mkdir(exist_ok=True)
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
    def cmd(token):
        page.evaluate("key=>lab.cmd(key)", token)
    def shot(label):
        page.wait_for_timeout(350)
        page.screenshot(path=out/(label+'.png'))
        print(label, errors, flush=True)
        assert not errors
    desk = page.locator('#heavyDesk')
    def click(name):
        desk.locator(f'[data-heavy="{name}"]').first.click()
    def entry(name):
        return desk.locator(f'[name="{name}"]')
    def cab(name):
        page.locator(f'#finder [data-key="{name}"]').click()
    page.evaluate("()=>{lab.render(9);lab.cmd('m:base');lab.w.free=true}")
    cmd('fleet')
    page.locator('#modal [data-key="heavy"]').first.click()
    assert desk.locator('.parkNav [data-heavy]').count() == 3
    assert desk.locator('select').count() == 2
    assert desk.locator('input[type=number]').count() == 2
    assert desk.locator('.heavyBill tbody tr').count() == 9
    entry('x').fill('25')
    entry('y').fill('25')
    assert desk.locator('[data-heavy=order]').is_enabled()
    shot('workshop-plan')
    entry('kind').select_option('excavator')
    assert desk.locator('.heavyBill tbody tr').count() == 10
    assert '1,602 kg' in desk.inner_text()
    desk.locator('[data-key=supply]').first.click()
    assert '重機の計画に 84 個' in page.locator('#parkNeed-pack').text_content()
    for key in ('pack', 'drumDrive'):
        assert page.locator('#parkNeed-'+key).is_visible()
        assert page.locator('#qty-'+key).is_editable()
    cmd('back')
    assert entry('x').input_value() == '25'
    assert not page.evaluate('lab.w.heavy.length')
    click('order')
    assert page.evaluate('lab.w.heavy[0].kind') == 'excavator'
    desk.locator('[data-key=supply]').first.click()
    assert 'あと 84 個' in page.locator('#parkNeed-pack').text_content()
    assert page.locator('#parkNeed-pack').is_visible()
    cmd('close')
    page.evaluate('units=>{lab.w.heavy=units;lab.w.rev++;lab.render(9)}', units)
    cmd('heavy:801')
    click('smelt')
    assert page.evaluate('lab.w.heavy[0].job.work') == 'smelt'
    click('pause')
    assert page.evaluate('lab.w.heavy[0].paused')
    shot('workshop')
    click('unit:802')
    shot('excavator')
    click('goBase')
    assert page.evaluate('lab.w.heavy[1].goal') == {'x':0, 'y':12}
    click('stop')
    click('dig')
    canvas=desk.locator('canvas')
    bounds=canvas.bounding_box()
    for x,y in [(18,24),(28,24),(-16,16)]:
        canvas.click(position={'x':bounds['width']/2+x*bounds['height']/100,'y':bounds['height']*(.5-y/100)})
    assert '往復回数' in desk.inner_text()
    assert 19 < float(entry('width').input_value()) < 21
    entry('width').fill('20')
    entry('shape').select_option('ramp')
    assert entry('height').is_visible()
    entry('shape').select_option('circle')
    entry('destination').select_option('shop:801')
    assert entry('dump.rise').count()==0
    entry('destination').select_option('berm')
    assert entry('dump.rise').is_visible()
    assert not entry('recharge').is_checked()
    entry('recharge').check()
    assert '15 m' in desk.inner_text()
    shot('estimate')
    for width,height in [(390,844),(320,600),(1280,720)]:
        page.set_viewport_size({'width':width,'height':height})
        shot('estimate-'+str(width))
        assert desk.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    click('start')
    assert page.evaluate("lab.w.heavy[1].phase") == 'approach'
    assert page.evaluate("lab.w.heavy[1].job.recharge")
    assert page.evaluate("lab.w.heavy[1].job.dock") == {'x':0, 'y':12}
    click('stop')
    desk.locator('[data-key="heavyDrive:802"]').click()
    page.evaluate('()=>lab.render()')
    shot('controls')
    x=page.evaluate('lab.w.heavy[1].x')
    page.keyboard.down('w')
    page.evaluate('lab.run(2)')
    assert page.evaluate('lab.w.heavy[1].x') > x
    page.keyboard.up('w')
    page.evaluate('lab.run(3)')
    assert abs(page.evaluate('lab.w.heavy[1].v')) < .01
    cab('heavyTool:lift')
    page.evaluate('lab.run(7)')
    assert page.evaluate('lab.w.heavy[1].lift') < .01
    page.keyboard.press('e')
    page.evaluate('()=>{lab.run(4);lab.render()}')
    assert page.evaluate('lab.w.heavy[1].load') > 0
    shot('dig')
    page.keyboard.press('z')
    page.evaluate('lab.run(4)')
    assert page.evaluate('lab.w.heavy[1].load') < .01
    cab('heavyTool:idle')
    cab('heavyExit')
    assert page.evaluate('lab.modal') == 'heavy'
    page.evaluate('()=>lab.render()')
    cmd('close')
    cmd('lang')
    cmd('heavy:802')
    assert 'Large excavator' in desk.inner_text()
    shot('english')
    browser.close()
    assert not errors, errors
    print('PASS heavy equipment - build, supply, map, workshop and cab')
