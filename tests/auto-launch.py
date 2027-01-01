"""Offline Chrome test, using a fresh profile. QA supports --standard and --realistic.
Use --release to test Intro in the public build. --save=<file> seeds a local
mission, including saves made by the former automatic project handoff.
--housing continues through one confirmed supply order and the five-room habitat.
--expand starts from an occupied site with a finished habitat and approves two
small deliveries one by one to extend the original factory.
--funds checks the next quote on a site that cannot afford another delivery.
"""
import json
import os
import re
from pathlib import Path
import sys
import time
from playwright.sync_api import sync_playwright

release = '--release' in sys.argv
preset = 'realistic' if '--realistic' in sys.argv else 'standard' if '--standard' in sys.argv else 'intro'
assert not release or preset == 'intro'
name = 'LunarRobotFactorySimulator.html' if release else 'qa.html'
out = Path('logs/auto-launch')
out.mkdir(parents=True, exist_ok=True)
label = 'release' if release else preset
save_path = next((a[7:] for a in sys.argv if a.startswith('--save=')), None)
housing = '--housing' in sys.argv
expand = '--expand' in sys.argv
funds = '--funds' in sys.argv
assert not (expand or funds) or (save_path and not housing and not (expand and funds))
if save_path:
    label += '-resume'
if housing:
    label += '-housing'
if expand:
    label += '-expand'
if funds:
    label += '-funds'


def check(page):
    def key(name):
        return page.locator(f'[data-key="{name}"]:visible').first

    def shot(stage):
        page.screenshot(path=out / f'{label}-{stage}.jpg', quality=93)
        assert not errors, errors

    def saved():
        return page.evaluate("""() => {
          const w=JSON.parse(localStorage.getItem('lrfs40.world'))
          const roofs=w.buildings.filter(b=>b.kind==='roof'&&!b.broken&&!b.level)
          return [w.t,w.rovers.length,w.cells.length,w.feed,w.autoBase,w.project,w.realism.preset,
            roofs.length,w.port.paved,w.lines.filter(l=>l.kind==='road'&&l.ready).length,roofs.filter(b=>b.sand>=.08).length,
            w.credits,w.order?.tier,w.habitats.length,w.habitats.filter(h=>h.tested&&!h.broken).length,
            !!w.aprons?.some(p=>p.paved),w.cells.filter(c=>c.k==='film').length]
        }""")

    def ready():
        page.locator('#loading').wait_for(state='hidden')

    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:350]))
    page.on('console', lambda m: errors.append(m.text[:350]) if m.type == 'error' or 'GL_INVALID' in m.text else None)
    page.set_default_timeout(240000)
    start = time.monotonic()

    def log(*args):
        print(round(time.monotonic()-start, 1), *args, flush=True)

    if save_path:
        data = Path(save_path).read_text(encoding='utf-8-sig')
        original = json.loads(data)
        assert original['autoBase'] and original['realism']['preset'] == preset
        page.add_init_script("""if(!sessionStorage.seeded){
          localStorage.setItem('lrfs40.world', %s)
          localStorage.setItem('lrfs40.graphics', JSON.stringify({preset:'cinematic',level:'photoreal',cinematic:true}))
          sessionStorage.seeded='1'
        }""" % json.dumps(data))
    try:
        page.goto((Path('play') / name).resolve().as_uri()+('' if release else '?easy'))
        ready()
        assert page.evaluate('!!window.lab') != release
        if save_path:
            log('before', saved())
            key('resume').click()
        else:
            key('planFlight').click()
            auto = page.locator('#planAutoBase')
            for mode in ['standard', 'realistic', 'intro']:
                key('level:'+mode).click()
                assert auto.is_visible() == (not release or mode == 'intro')
                assert auto.is_enabled() == (not release or mode == 'intro')
            key('level:'+preset).click()
            auto.check()
            orders = page.locator('#planAutoOrders')
            assert orders.is_visible() and not orders.is_checked()
            orders.check()
            key('planQuality:cinematic').click()
            assert auto.is_checked() and orders.is_checked()
            shot('plan')
            key('launch').click()
            key('skip').click()
        ready()
        if key('begin').is_visible():
            key('begin').click()
        key('menu').wait_for()
        ready()
        log('landed', page.locator('#eta').inner_text()[:90])
        assert page.evaluate("JSON.parse(localStorage['lrfs40.graphics']).cinematic")
        if not save_path:
            key('speed:1000').click()
            key('pause').click()
            page.wait_for_timeout(400)
            assert '一時停止' in page.locator('#elapsed').inner_text()
            shot('pause')
        if save_path and not original['autoBase']['enabled']:
            key('autoBase:start').click()
        key('autoBase:stop').wait_for()
        page.evaluate("""() => {
          const perf=window.missionTiming={last:performance.now(),max:0,n:0,leftBase:false}
          function frame(){
            if(document.querySelector('#buildProject, #loading:not([hidden])')||
              !document.querySelector('#game')?.getClientRects().length)perf.leftBase=true
            const now=performance.now()
            perf.max=Math.max(perf.max,Math.round(now-perf.last));perf.last=now;perf.n++
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        }""")
        key('speed:10000').click()
        log('10000x')
        end = time.monotonic()+480
        seen = set()
        approved = False
        deliveries = 0
        if expand or funds:
            initial = saved()
            assert initial[13:15] == [5, 5] and not initial[12]
        while True:
            assert time.monotonic()<end and not errors, errors
            page.wait_for_timeout(900)
            state = page.evaluate("""() => {
              const q=window.lab?.w, m=window.missionTiming
              return [document.querySelector('#elapsed b')?.textContent,
               document.querySelector('#eta')?.innerText?.slice(0,100),m.n,m.max,
               q&&[q.autoBase?.reason,q.cells.length,q.feed,q.rovers.length],m.leftBase]
            }""")
            assert not state[5], state
            if preset == 'realistic' and state[4] and state[4][0]=='blocked':
                before = page.evaluate('window.lab.w.t')
                page.wait_for_function('window.lab.w.t>'+str(before))
                key('menu').click()
                status = page.locator('.autoProgress [role="status"]:visible').first.inner_text(timeout=5000)
                assert '巻線機' in status and '78%' in status, status
                shot('blocked')
                log('PASS', preset, 'clock keeps running', status)
                return
            hud = state[1] or ''
            progress = re.search(r'完成\s*(\d+)/(\d+)', hud)
            marker = hud.split('停止')[0].split('自動 · ')[-1]
            if marker not in seen:
                log('base', state)
                seen.add(marker)
            if expand or funds:
                assert '要確認' not in hud, hud
                if not key('autoSupply').is_visible():
                    continue
                key('autoSupply').click()
                key('store').click()
                report = saved()
                log('expanded', report)
                assert report[1] == initial[1] + deliveries, report
                assert report[16] == initial[16] + deliveries, report
                assert not report[12] and report[8:10] == initial[8:10]
                assert report[7] == initial[7] + (deliveries if original.get('workshop', {}).get('mill') else 0)
                if funds:
                    assert '不足額' in page.locator('#autoFreight').inner_text()
                    assert key('autoOrder').is_disabled()
                    assert report[11] == initial[11]
                    shot('quote')
                    page.keyboard.press('Escape')
                    break
                if deliveries == 2:
                    page.keyboard.press('Escape')
                    break
                shot('quote-'+str(deliveries+1))
                order = key('autoOrder')
                assert order.is_enabled(), page.locator('#autoFreight').inner_text()
                order.click()
                deliveries += 1
                if key('store').is_visible():
                    page.keyboard.press('Escape')
                key('speed:10000').click()
                continue
            if not housing:
                if progress and int(progress[1]) >= 4:
                    break
                continue
            if key('autoSupply').is_visible() and not approved:
                shot('wait')
                key('autoSupply').click()
                order = key('autoOrder')
                assert order.is_enabled() and 'Cr' in order.inner_text()
                shot('quote')
                key('store').click()
                before = saved()
                assert before[11] > 0 and not before[12] and before[15], before
                assert before[7:11]==[18, True, 4, 6]
                order.click()
                approved = True
                if key('store').is_visible():
                    page.keyboard.press('Escape')
                key('speed:10000').click()
                continue
            if approved and '居住区完成' in hud:
                break
        key('pause').click()
        page.wait_for_timeout(400)
        assert '一時停止' in page.locator('#elapsed').inner_text()
        timing = page.evaluate('window.missionTiming')
        assert not timing['leftBase'], timing
        shot('built')
        page.get_by_role('button', name='建設地を見る').first.click()
        page.wait_for_timeout(800)
        shot('site')
        key('menu').click()
        key('store').click()
        assert '保存しました' in page.locator('#menuStatus').inner_text()
        finish = saved()
        log('saved', finish, timing)
        assert finish[0] > (original['t'] if save_path else 0)
        assert finish[1]>=2 and finish[6]==preset and finish[4]['enabled']
        assert finish[5] == (original.get('project') if save_path else None)
        assert finish[7]>=2 and finish[8] and finish[9]>=1 and finish[10]>=1, finish
        if housing:
            assert approved and finish[13:15]==[5,5] and not finish[12], finish
            assert finish[0]>before[0] and finish[15]
        if expand:
            assert deliveries == 2 and not finish[12]
            assert finish[1] == initial[1]+2 and finish[16] == initial[16]+2
        if funds:
            assert finish[11:]==initial[11:] and finish[1]==initial[1]
            assert finish[4]['reason']=='solarSupply'
        assert not page.evaluate('window.missionTiming.leftBase')
        assert page.locator('#game').is_visible()
        shot('menu')
        page.reload()
        ready()
        key('resume').click()
        ready()
        key('autoBase:stop').wait_for()
        assert page.locator('#game').is_visible()
        assert not page.locator('#buildProject').count()
        assert saved()[5:11]==finish[5:11]
        assert saved()[13:]==finish[13:]
        key('autoBase:stop').click()
        key('autoBase:start').wait_for()
        key('autoBase:start').click()
        key('autoBase:stop').wait_for()
        shot('resume')
        assert timing['max'] < 3000, timing
        log('PASS', name, preset, '10000x, local buildings and road, no handoff, reload, stop and resume')
    except Exception:
        log('ERROR',errors, page.evaluate("document.body.innerText.slice(-600)"))
        page.screenshot(path=out/f'{label}-failure.jpg', quality=94)
        raise


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio'])
    check(browser.new_page(offline=True, locale='ja-JP', viewport={'width':1920,'height':1080}))
    browser.close()
