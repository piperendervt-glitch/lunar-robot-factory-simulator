"""Offline Chrome. Install one earned start save, then only mouse/keys and visible UI."""
import json, os, subprocess, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

folder = Path('logs/driver43')
folder.mkdir(exist_ok=True, parents=True)
start = time.monotonic()

# This is the normal intro factory, with both shipments collected. No
# inventory changes, free power, prebuilt track, lab hooks or time edits.
stock = folder / 'hands-stock.json'
subprocess.run(['node', '--input-type=module', '-e', """
import assert from 'node:assert/strict'
import {workflow} from './tests/workflow.mjs'
import {advanceTicks,executeCommand} from './src/sim.mjs'
import {writeFileSync} from 'node:fs'
const w=workflow('intro',false,w=>w)
for(const [n,x] of [[1,6],[2,-12]]){
 const items={...(n===1?{driverHead:1,feeder:4}:{}),coilKit:10,pulser:1,rotorBank:1}
 assert.equal(executeCommand(w,{cmd:'order',args:['large',items,null,{x,y:-16}]}),'')
 const ready=()=>w.equipment.rotorBank>=n&&w.equipment.pulser>=n&&w.equipment.coilKit>=10*n&&!w.rovers[0].recharging
 advanceTicks(w,30*600000,undefined,ready)
 assert.ok(ready())
}
writeFileSync('logs/driver43/hands-stock.json',JSON.stringify(w))
"""],check=True)


def log(*args):
    print(round(time.monotonic()-start, 1), *args, flush=True)


def click(k, root=''):
    log('click', root, k)
    p.locator(f'{root} [data-key="{k}"]:visible').first.click()


def key(k):
    log('key', k)
    p.keyboard.press(k)


def shot(name):
    p.wait_for_timeout(380)
    p.screenshot(path=folder/(name+'.png'), timeout=60000)
    log(name, p.locator('#elapsed').inner_text(), errors)


def point(el, x, y):
    b = p.locator(el).bounding_box()
    return b['x'] + b['width']*x, b['y'] + b['height']*y


def pick(x, y):
    # Initial map is centred near the dock and north-up.
    a, b = point('#railMap', .5+(x+2.7)*4/550, .5+(-12-y)*4/238)
    log('map', a, b)
    p.mouse.click(a, b)
    p.wait_for_timeout(360)


def catalog(order):
    key('c')
    click('category:spaceport', '#modal')
    click(order, '#modal')


def build(n):
    catalog('route:driver')
    click('driverMap', '#inspect')
    if n == 1:
        pick(-5, -18)
        pick(13, -36)
        log('azimuth', p.locator('#modal [name=az]').input_value())
        assert abs(float(p.locator('#modal [name=az]').input_value())-135)<1
        expect(p.locator('#modal [name=x]')).to_have_value('-5')
        expect(p.locator('#modal [name=y]')).to_have_value('-18')
        # Zoom, pan, turn and reset the map without moving the selected head.
        x, y = point('#railMap', .5, .5)
        p.mouse.move(x, y)
        p.mouse.wheel(0, -200)
        p.wait_for_timeout(280)
        for button in ('left', 'middle'):
            log('drag', button, x, y, x+45, y)
            p.mouse.move(x, y)
            p.mouse.down(button=button)
            p.mouse.move(x+45, y, steps=5)
            p.mouse.up(button=button)
        expect(p.locator('#modal [name=x]')).to_have_value('-5')
        p.locator('[data-map="far"]').click()
    else:
        # Right-clicking the built stage quotes a retrofit. Right-clicking
        # the next one returns to the extension, without placing either.
        p.mouse.click(*point('#railProfile', .2, .5), button='right')
        expect(p.locator('#modal [name=work]')).to_have_value('upgrade')
        shot('03-upgrade')
        p.mouse.click(*point('#railProfile', .5, .5), button='right')
        expect(p.locator('#modal [name=work]')).to_have_value('extend')
    shot('01-plan' if n == 1 else '04-extend')
    click('routeLay', '#modal')
    click('speed:10000')
    expect(p.locator('#workSummary .workCount')).to_be_visible(timeout=35000)
    click('workList', '#workSummary')
    done = p.locator('#workList button').filter(has_text='マスドライバーの区間が完成')
    until = time.monotonic()+600
    while done.count()==0 or n==2 and '×2' not in done.first.inner_text():
        assert not errors and time.monotonic()<until, errors
        log('waiting', p.locator('#elapsed').inner_text(), p.locator('#workList').inner_text()[:220])
        p.wait_for_timeout(6500)
    click('speed:1')
    shot('02-first' if n == 1 else '05-second')
    key('Escape')


with sync_playwright() as sw:
    browser = sw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),args=['--enable-webgl','--ignore-gpu-blocklist'])
    p = browser.new_page(offline=True,viewport={'width':1600,'height':900},locale='ja-JP')
    errors = []
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(20000)
    initial = stock.read_text(encoding='utf8')
    version = json.loads(initial)['v']
    p.add_init_script('localStorage.setItem("lrfs'+str(version)+'.world",'+json.dumps(initial)+')')
    p.goto(Path('play/qa.html').resolve().as_uri(),timeout=90000)
    try:
        click('resume')
        expect(p.locator('#elapsed')).to_be_visible()
        for k in ('hideMouse','hideFirst'):
            if p.locator(f'[data-key="{k}"]:visible').count():
                click(k)
        build(1)
        build(2)
        catalog('driver')
        expect(p.locator('#modal')).to_contain_text('200 m')
        shot('06-rate')
        click('shot:fire', '#modal')
        click('speed:100')
        click('workList', '#workSummary')
        expect(p.locator('#workList')).to_contain_text('荷物は台車に載ったまま戻りました',timeout=35000)
        click('speed:1')
        shot('07-return')
        assert not errors, errors
        log('PASS Chrome · plan, lay, extend, fire and recover')
    except Exception:
        shot('hands-check')
        raise
    finally:
        browser.close()

