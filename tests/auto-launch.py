"""Offline Chrome test, using a fresh profile. QA supports --standard and --realistic.
Use --release to test Intro in the public build. --save=<file> seeds a local
mission. --cancel also checks the abort and restart path before construction.
"""
import json
import os
from pathlib import Path
import sys
import time
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

release = '--release' in sys.argv
preset = 'realistic' if '--realistic' in sys.argv else 'standard' if '--standard' in sys.argv else 'intro'
assert not release or preset == 'intro'
name = 'LunarRobotFactorySimulator.html' if release else 'qa.html'
out = Path('logs/auto-launch')
out.mkdir(parents=True, exist_ok=True)
label = 'release' if release else preset
save_path = next((a[7:] for a in sys.argv if a.startswith('--save=')), None)
if save_path:
    label += '-resume'


def check(page):
    def key(name):
        return page.locator(f'[data-key="{name}"]:visible').first

    def shot(stage):
        page.screenshot(path=out / f'{label}-{stage}.jpg', quality=93)
        assert not errors, errors

    def saved():
        return page.evaluate("""() => {
          const w=JSON.parse(localStorage.getItem('lrfs40.world'))
          return [w.t,w.rovers.length,w.cells.length,w.feed,w.autoBase,w.project,w.realism.preset]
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
        assert json.loads(data)['autoBase']['enabled']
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
            key('planQuality:cinematic').click()
            assert auto.is_checked()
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
        page.evaluate("""() => {
          const perf=window.missionTiming={last:performance.now(),max:0,n:0}
          function frame(){
            if(document.querySelector('#buildProject, #loading:not([hidden])'))return
            const now=performance.now()
            perf.max=Math.max(perf.max,Math.round(now-perf.last));perf.last=now;perf.n++
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
        }""")
        key('speed:10000').click()
        log('10000x')
        end = time.monotonic()+360
        seen = set()
        while not page.locator('#buildProject').count():
            assert time.monotonic()<end and not errors, errors
            page.wait_for_timeout(700)
            state = page.evaluate("""() => {
              const q=window.lab?.w, m=window.missionTiming
              return [document.querySelector('#elapsed b')?.textContent,
               document.querySelector('#eta')?.innerText?.slice(0,72),m.n,m.max,
               q&&[q.autoBase?.reason,q.cells.length,q.feed,q.rovers.length]]
            }""")
            log('base', state)
            if preset == 'realistic' and state[4] and state[4][0]=='blocked':
                assert not page.locator('#buildProject').count()
                before = page.evaluate('window.lab.w.t')
                page.wait_for_function('window.lab.w.t>'+str(before))
                key('menu').click()
                page.locator('.autoProgress [role="status"]:visible').wait_for(timeout=5000)
                status = page.locator('.autoProgress [role="status"]:visible').first.inner_text()
                assert '巻線機' in status and '78%' in status, status
                shot('blocked')
                log('PASS', preset, 'clock keeps running', status)
                return
            for stage, marker in [('factory','工場設備'),('rover','ローバー組立'),('ready','準備完了')]:
                if marker in (state[1] or '') and stage not in seen:
                    seen.add(stage)
                    shot(stage)
        source = saved()
        log('transfer', source, page.evaluate('window.missionTiming'))
        shot('handoff')
        assert page.evaluate('window.missionTiming.max') < 3000
        if '--cancel' in sys.argv:
            page.locator('#loading button:visible').first.click()
            ready()
            key('autoBase:start').wait_for()
            cancelled = saved()
            assert not cancelled[4]['enabled'] and cancelled[5] is None
            assert cancelled[3] == source[3]
            shot('cancelled')
            log('kept local stock', cancelled[3])
            key('autoBase:start').click()
            page.locator('#buildProject').wait_for(state='attached')
            source = saved()
            log('restarted', source)
        limit = time.monotonic()+240
        while page.locator('#loading').is_visible():
            assert time.monotonic()<limit and not errors, errors
            log('loading',page.locator('#loading').inner_text()[:80])
            try:
                page.locator('#loading').wait_for(state='hidden',timeout=10000)
            except PlaywrightTimeout:
                pass
        page.wait_for_function("document.querySelector('#projectPhase')?.textContent==='建設中'", timeout=15000)
        init = saved()
        log('project', init)
        assert init[1]>=2 and init[6]==preset and not init[4]['enabled']
        assert init[5]['plan']=='standard' and abs(init[5]['transferKg']-60)<1e-5
        assert abs(source[3]-init[3]-init[5]['transferKg']) < 1e-5
        assert not page.locator('#game').is_visible()
        page.wait_for_timeout(1400)
        shot('site')
        assert page.locator('#toast').is_hidden()
        assert key('project:follow').get_attribute('aria-pressed')=='false'
        key('project:follow').click()
        assert key('project:follow').get_attribute('aria-pressed')=='true'
        key('project:rate:12').click()
        log('tracking', page.locator('#projectTime').inner_text())
        page.wait_for_function("document.querySelector('#projectBar').value>0.28")
        log('progress', page.locator('#projectTime').inner_text())
        key('project:pause').click()
        key('project:report').click()
        assert 'NaN' not in page.locator('#projectNumbers').inner_text()
        assert '60' in page.locator('#projectNumbers').inner_text()
        assert key('project:follow').get_attribute('aria-pressed')=='true'
        key('project:shot:1').click()
        assert key('project:follow').get_attribute('aria-pressed')=='false'
        shot('building')
        log('paused', page.locator('#projectTime').inner_text())
        key('project:report').click()
        key('project:pause').click()
        page.wait_for_function("document.querySelector('#projectPhase').textContent==='完成'")
        finish = saved()
        log('finish', finish)
        assert finish[:4]==init[:4] and finish[5]['months']==161
        assert page.locator('#projectBar').evaluate('e=>e.value')==1
        assert all(k in page.locator('#projectFocus').inner_text() for k in ['発電塔 610','居住棟 12','温室 8'])
        shot('complete')
        key('project:back').click()
        ready()
        key('menu').click()
        key('project').click()
        assert '完成した基地を見る' in key('projectStart').inner_text()
        assert saved()[5]['months']==161
        shot('back')
        page.reload()
        ready()
        key('resume').click()
        ready()
        key('menu').click()
        key('project').click()
        assert '完成した基地を見る' in key('projectStart').inner_text()
        restored = saved()
        assert restored[5]==finish[5]
        assert not page.locator('#buildProject').count()
        log('PASS', name, preset, '10000x, automatic construction, 161 months, return and reload')
    except Exception:
        log('ERROR',errors, page.evaluate("document.body.innerText.slice(-600)"))
        page.screenshot(path=out/f'{label}-failure.jpg', quality=94)
        raise


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio'])
    check(browser.new_page(offline=True, locale='ja-JP', viewport={'width':1920,'height':1080}))
    browser.close()
