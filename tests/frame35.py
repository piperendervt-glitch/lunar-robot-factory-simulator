"""Production frame intervals, including HUD, simulation and saves, at 1x."""
import json
import os
import statistics
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
                              args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu'])
    page=browser.new_page(offline=True,locale='ja-JP',viewport={'width':1280,'height':720})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""{
        let submitted=false
        const gl=WebGL2RenderingContext.prototype, bind=gl.bindFramebuffer
        gl.bindFramebuffer=function(target,fb){
          if(this.canvas.id==='surface'&&!fb)submitted=true
          return bind.call(this,target,fb)
        }
        // Keep the quality fixed even if shader compilation affects auto.
        localStorage.setItem('lrfs31.graphics',JSON.stringify({level:'high',preset:'high'}))
        window.submissions=[]
        window.compiles=[]
        const info=gl.getProgramInfoLog
        gl.getProgramInfoLog=function(...args){
          const t=performance.now(),v=info.apply(this,args),dt=performance.now()-t
          if(dt>10)compiles.push([Math.round(t),Math.round(dt)])
          return v
        }
        function paint(t){
          if(submitted)submissions.push(t)
          submitted=false
          requestAnimationFrame(paint)
        }
        requestAnimationFrame(paint)
    }""")
    page.goto(Path('play/LunarRobotFactorySimulator.html').resolve().as_uri())
    def click(key):
        page.locator(f'[data-key="{key}"]:visible').first.click()
    def sample():
        marks=page.evaluate("submissions.splice(0)")
        dt=[b-a for a,b in zip(marks,marks[1:])]
        assert len(dt)>10
        return dict(n=len(dt),median=round(statistics.median(dt),2),
                    p95=round(sorted(dt)[int(len(dt)*.95)],2),maximum=round(max(dt),2),
                    slow=[[round(t),round(d)] for t,d in zip(marks,dt) if d>80])
    click('liftoff')
    click('skip')
    page.locator('#modal [data-key=close]:visible').first.click()
    page.keyboard.press('1')
    page.wait_for_timeout(3000)
    page.evaluate("submissions.length=0")
    page.keyboard.press('e')
    page.wait_for_function("""()=>{
      const w=JSON.parse(localStorage.getItem('lrfs31.world'))
      return w && w.rovers[0].load===200 && !w.rovers[0].lift
    }""",timeout=90000,polling=200)
    dig=sample()
    page.keyboard.press('z')
    page.wait_for_function("""()=>{
      const w=JSON.parse(localStorage.getItem('lrfs31.world'))
      return w && w.raw===200 && w.rovers[0].load===0
    }""",timeout=90000,polling=200)
    unload=sample()
    assert not errors,errors
    settings=page.evaluate("JSON.parse(localStorage.getItem('lrfs31.graphics'))")
    report=dict(browser=browser.version,settings=settings,dig=dig,unload=unload,
                compiles=page.evaluate("compiles"))
    out=Path(os.getenv('FRAME_LOG_DIR','logs/35'))
    out.mkdir(exist_ok=True,parents=True)
    (out/'frames.json').write_text(json.dumps(report,indent=2),encoding='utf8')
    print(report)
    browser.close()

