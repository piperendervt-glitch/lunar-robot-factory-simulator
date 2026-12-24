"""Offline Chrome, production renderer. Use the recorded 3.2 km engineering run."""
import json
import os
from pathlib import Path
from statistics import median
from playwright.sync_api import sync_playwright

out = Path('logs/driver43')
state = (out / 'scale-1000.json').read_text(encoding='utf8')
record = json.loads(state)
assert record['driver']['length'] == 3200
slot = 'lrfs' + str(record['v']) + '.world'
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
                                 args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    page = browser.new_page(offline=True, locale='ja-JP', viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script('localStorage.setItem(' + json.dumps(slot) + ',' + json.dumps(state) + ')')
    page.add_init_script("""{
      localStorage.setItem('lrfs40.graphics',JSON.stringify({level:'high',preset:'high'}))
      let submitted=false
      const gl=WebGL2RenderingContext.prototype,bind=gl.bindFramebuffer
      gl.bindFramebuffer=function(target,fb){
        if(this.canvas.id==='surface'&&!fb)submitted=true
        return bind.call(this,target,fb)
      }
      window.submissions=[]
      function paint(t){
        if(submitted)submissions.push(t)
        submitted=false
        requestAnimationFrame(paint)
      }
      requestAnimationFrame(paint)
    }""")
    # This run works the single controls, so windows open on that side.
    page.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
    page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri(), timeout=90000)

    def click(key):
        page.locator(f'[data-key="{key}"]:visible').first.click(timeout=50000)

    def sample():
        page.wait_for_timeout(4000)
        page.evaluate('submissions.length=0')
        page.wait_for_timeout(10000)
        marks = page.evaluate('submissions.splice(0)')
        dt = sorted(b-a for a, b in zip(marks, marks[1:]))
        assert len(dt) > 10 and not errors, (len(dt), errors)
        return dict(n=len(dt), median=round(median(dt), 2), p95=round(dt[int(len(dt)*.95)], 2),
                    maximum=round(max(dt), 2), over80=sum(x > 80 for x in dt))

    click('resume')
    page.locator('#elapsed').wait_for(state='visible', timeout=60000)
    for key in ('hideMouse', 'hideFirst'):
        if page.locator(f'[data-key="{key}"]:visible').count():
            click(key)
    click('speed:1')
    report = dict(chrome=browser.version, base=sample())
    page.keyboard.press('c')
    click('category:spaceport')
    click('driver')
    click('watchDriver')
    report['launcher'] = sample()
    (out / 'frames-track.json').write_text(json.dumps(report, indent=2), encoding='utf8')
    print(report)
    browser.close()
