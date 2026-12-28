"""Chrome, real animation loop and simulation worker. No manual stepping."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright

out = Path(os.getenv('SHOT_DIR', 'logs/clock41'))
out.mkdir(parents=True, exist_ok=True)
url = Path(os.getenv('QA_HTML', 'play/qa.html')).resolve().as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    page = browser.new_page(offline=True, locale='ja-JP', viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(45000)
    page.goto(url)

    def click(name, parent=''):
        page.locator(parent + ' [data-key="' + name + '"]:visible').first.click()

    click('homePage:more')
    click('startBase:arrival')
    click('ryView:ryuguMap', '#modal')
    page.locator('#ryWork').wait_for()
    assert page.evaluate('lab.worker')
    assert page.locator('#rates [data-key="pause"].sel').count()
    # Pick a controlled descent, jump and subsequent actions without
    # changing the base, clock, reported position or flight computer.
    click('ryAdd:touch', '#ryWork')
    click('ryTools:fly', '#ryWork')
    for k, v in zip(('east', 'north', 'up'), ('.014', '-.001', '.043')):
        page.locator('#ryWork input[name="' + k + '"]').fill(v)
    click('ryAdd:hop', '#ryWork')
    click('ryTools:tools', '#ryWork')
    click('ryAdd:grip-691', '#ryWork')
    for task in ['mine', 'seal', 'heat']:
        click('ryAdd:' + task, '#ryWork')
    assert page.locator('#ryWork li').count() == 6
    assert '真下' in page.locator('#ryWork li').nth(1).inner_text()
    click('rySend', '#ryWork')
    page.wait_for_function('()=>lab.u.ryugu?.sent?.some(row=>row.path.length>1&&row.target)')
    assert page.locator('#ryWork [data-ry-step]').count() == 6
    assert page.locator('#ryWork [data-reported=false]').count() == 6
    assert page.evaluate('lab.u.observe') == 'ryuguMap'

    def run_rate(view, interval, speed=1000):
        click('ryView:' + view, '#finder')
        page.wait_for_timeout(750)
        result = page.evaluate("""async ([interval,speed])=>{
          const frames=[],phases=new Set(),rates=new Set()
          const game=lab.w.t
          document.querySelector('#rates [data-key="speed:'+speed+'"]').click()
          const start=performance.now()
          let last=start,now=start,z=0
          while(now-start<interval){
            await new Promise(requestAnimationFrame)
            now=performance.now()
            const s=lab.u.ryugu.mission.surface
            phases.add(s.phase); rates.add(lab.speed)
            if(s.phase==='hop')z=Math.max(z,s.z)
            frames.push(now-last)
            last=now
          }
          const elapsed=(now-start)/1000,seconds=lab.w.t-game
          const data={view:lab.u.observe,speed,elapsed,seconds,rate:seconds/elapsed,
            rates:[...rates],phases:[...phases],z,frames:frames.length}
          frames.sort((a,b)=>a-b)
          data.medianMs=frames[Math.floor(frames.length*.5)]
          data.p95Ms=frames[Math.floor(frames.length*.95)]
          document.querySelector('#rates [data-key="pause"]').click()
          return data
        }""", [interval, speed])
        print(result, flush=True)
        assert result['view'] == view and result['rates'] == [speed], result
        assert not errors, errors
        return result

    results = [run_rate('ryuguMap', 7000), run_rate('ryugu', 4200), run_rate('ryuguBody', 4200)]
    (out / 'speed.json').write_text(json.dumps(dict(browser=browser.version, results=results), indent=2))
    assert 'hop' in results[0]['phases'] and results[0]['z'] > 0
    for sample in results:
        assert .90 < sample['rate'] / sample['speed'] < 1.10, sample
    assert page.locator('#ryWork [data-reported=true]').count() >= 2
    assert page.evaluate('lab.u.ryugu.sent.some(row=>row.reported)')
    # The assigned duration is a fixed tick, including through a long batch.
    click('ryAdd:wait', '#ryWork')
    click('rySend', '#ryWork')
    warp = page.locator('#ryWork [data-key^="ryWarp:"]').first
    target = float(warp.get_attribute('data-key').split(':')[1])
    assert 'まで進める' in warp.inner_text()
    warp.click()
    page.wait_for_function("""t=>lab.w.t===t&&document.querySelector('#rates [data-key="pause"].sel')""", arg=target)
    page.wait_for_timeout(700)
    assert page.evaluate('lab.w.t') == target
    assert page.evaluate('lab.u.observe') == 'ryuguBody'

    click('stopOptions', '#ryWork')
    click('stop:ryuguTime', '#modal')
    click('close', '#modal')
    page.wait_for_function("""()=>document.querySelector('#ryWork').innerText.includes('過ぎても')""")
    again = page.locator('#ryWork [data-key^="ryWarp:"]').first
    beyond = float(again.get_attribute('data-key').split(':')[1])
    again.click()
    page.wait_for_function('t=>lab.w.t>t', arg=beyond)
    assert page.evaluate('lab.speed') == 1000000
    click('pause', '#rates')
    assert page.evaluate('lab.w.t') > beyond
    assert not errors, errors
    print('PASS exact pause and opt-out', target, beyond, page.evaluate('lab.w.t'))
    browser.close()
