"""Offline production Chrome. Fixed graphics, no simulation hooks or game state edits."""
import json
import statistics
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

tag = sys.argv[1]
out = Path('logs/luna47')
out.mkdir(parents=True, exist_ok=True)
game = Path('play/LunarRobotFactorySimulator.html')
record = dict(bytes=game.stat().st_size, graphics='high', runs=[])
compare = tag == 'compare'
if compare:
    # Optional alternating launch benchmark. Pass the earlier release as argv[2].
    previous = Path(sys.argv[2])
    record['previous_bytes'] = previous.stat().st_size
    order = 'AB' + 'ABBA' * 4  # two warm-ups, then eight runs per build
else:
    order = 'BBB'
with sync_playwright() as sw:
    b = sw.chromium.launch(channel='chrome', args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
    record['chrome'] = b.version
    for build in order:
        p = b.new_page(viewport={'width': 1600, 'height': 900}, offline=True, locale='ja-JP')
        p.set_default_timeout(90000)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        # Same submission criterion as frame43. Mark clicks and the paint
        # following the target DOM change using the page's monotonic clock.
        p.add_init_script("""{
          localStorage.setItem('lrfs40.graphics',JSON.stringify({level:'high',preset:'high'}))
          let submitted=false, waiting=null
          const gl=WebGL2RenderingContext.prototype,bind=gl.bindFramebuffer
          gl.bindFramebuffer=function(target,fb){
            if(this.canvas.id==='surface'&&!fb) submitted=true
            return bind.call(this,target,fb)
          }
          window.submissions=[]
          window.times={}
          addEventListener('click',e=>{
            const button=e.target.closest('button')
            if (!button) return
            const key=button.dataset.key||button.dataset.lu
            if(['liftoff','luna','next','stats'].includes(key)){
              waiting={key,start:performance.now()}
            }
          },true)
          function paint(t){
            if(submitted) submissions.push(t)
            submitted=false
            if(!times.title&&document.querySelector('#home [data-key=liftoff]')) times.title=performance.now()
            if(waiting){
              const {key,start}=waiting
              const el=document.querySelector({liftoff:'#firstSteps',luna:'#luna[data-ready]',next:'#lu-case',stats:'#lu-summary'}[key])
              if(el&&el.getClientRects().length){
                waiting=null
                requestAnimationFrame(()=>{times[key]=performance.now()-start})
              }
            }
            requestAnimationFrame(paint)
          }
          requestAnimationFrame(paint)
        }""")
        target = previous if build=='A' else game
        # This run works the single controls, so windows open on that side.
        p.add_init_script("localStorage.setItem('lrfs40.menus','\"detail\"')")
        p.goto(target.resolve().as_uri(), timeout=90000)
        def click(k):
            p.locator(f'[data-key="{k}"]:visible').first.click()
        def timed(k):
            p.evaluate('k=>delete times[k]', k)
            p.locator(f'[data-lu="{k}"]:visible').first.click()
            return round(p.wait_for_function("k=>times[k]", arg=k).json_value(), 1)
        click('liftoff')
        click('skip')
        p.wait_for_function('()=>times.liftoff')
        if compare:
            record['runs'].append(dict(build=build, times=p.evaluate('times')))
            (out/(tag+'.json')).write_text(json.dumps(record, indent=2),encoding='utf8')
            print(record['runs'][-1], flush=True)
            assert not errors, errors
            p.close()
            continue
        p.wait_for_timeout(4000)
        p.evaluate('submissions.length=0')
        p.wait_for_timeout(8000)
        marks = p.evaluate('submissions.splice(0)')
        dt = sorted(y-x for x,y in zip(marks,marks[1:]))
        assert len(dt)>10 and not errors, (len(dt), errors)
        row = dict(n=len(dt), median=round(statistics.median(dt),2), p95=round(dt[int(.95*len(dt))],2),
                   times=p.evaluate('times'))
        print(row, flush=True)
        if tag!='before':
            click('production')
            p.locator('details[data-section=processes] > summary').click()
            session = p.context.new_cdp_session(p)
            def heap():
                session.send('HeapProfiler.collectGarbage')
                h = session.send('Runtime.getHeapUsage')
                return {k:h[k] for k in ['usedSize','backingStorageSize']}
            row['empty'] = heap()
            click('luna')
            row['first'] = round(p.wait_for_function('()=>times.luna').json_value(),1)
            row['view'] = heap()
            row['switch'] = [timed('next') for _ in range(5)]
            row['stats'] = timed('stats')
            row['done'] = heap()
            p.keyboard.press('Escape')
            p.locator('[data-lu=close]').click()
            p.wait_for_timeout(500)
            row['closed'] = heap()
            print(row, flush=True)
        record['runs'].append(row)
        (out/(tag+'.json')).write_text(json.dumps(record, indent=2),encoding='utf8')
        assert not errors, errors
        p.close()
    b.close()
