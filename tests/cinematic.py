"""Desktop walk and scene handoff. Run after node build.mjs --qa.
No real headset, network, user profile or saved game needed. For the uncapped
timing pass keep the GPU idle and run only one browser at a time.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import os
import time

root = Path(__file__).resolve().parents[1]
out = root / 'logs/cinematic'
out.mkdir(parents=True, exist_ok=True)
errors = []
results = []
# Keep screenshots, teleports between sites and shader warm-up out of measurements.
sample = """seconds=>new Promise(resolve=>{
 const v=T.view,e=T.walk.e
 const start=performance.now(),f=v.frameCount(),d=e.distance,ox=e.x,oy=e.y
 let prev=start,dt=[],slow=0
 function step(){
  const now=performance.now()
  dt.push(now-prev)
  if(now-prev>1000/60)slow++
  prev=now
  if(now-start<seconds*1000)return requestAnimationFrame(step)
  dt.sort((a,b)=>a-b)
  const ms=now-start,frames=v.frameCount()-f
  resolve({ms,frames,fps:frames*1000/ms,median:dt[Math.floor(dt.length*.5)],
   p95:dt[Math.ceil(dt.length*.95)-1],max:dt.at(-1),slow,metres:e.distance-d,
   offset:Math.hypot(e.x-ox,e.y-oy),eye:T.u.frame.eye,
   calls:v.renderer.info.render.calls,triangles:v.renderer.info.render.triangles})
 }
 requestAnimationFrame(step)
})"""

def visit(browser):
    p = browser.new_page(locale='ja-JP', viewport=dict(width=1920,height=1080))
    p.set_default_timeout(180000)
    p.on('pageerror',lambda e: errors.append(e.stack[:600]))
    p.on('console',lambda m: errors.append(m.text[:600]) if m.type=='error' or 'texture units' in m.text else None)
    p.goto((root/'play/qa.html').as_uri())
    def click(key):
        p.locator('[data-key="'+key+'"]:visible').first.click()
    click('homePage:visit')
    p.evaluate("""()=>{window.saved=localStorage.getItem('lrfs40.world');window.oldWorld=lab.w;
     window.T=lab.trial;window.settings=JSON.stringify(lab.u.graphics)}""")
    start=time.monotonic()
    click('cinematic')
    p.wait_for_function('()=>T.entered&&T.ready')
    initial=p.evaluate("""()=>{
      const v=T.view,r=v.renderer,gl=r.getContext(),s=v.scene.userData.sunSurvey.light
      return {renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
       w:gl.drawingBufferWidth,h:gl.drawingBufferHeight,sun:[Math.atan2(s.u,s.v)*180/Math.PI,s.el*180/Math.PI],
       fov:v.camera.fov,mode:T.u.graphics.preset,stage:T.trial.stage,eye:T.u.frame.eye}
    }""")
    initial['load']=time.monotonic()-start
    print(initial,flush=True)
    assert initial['mode']=='cinematic' and initial['stage']=='foot'
    assert (initial['w'],initial['h'])==(1920,1080)
    assert abs(initial['fov']-94.43441)<.001
    assert abs(initial['sun'][0]-131)<.001 and abs(initial['sun'][1]-20.5)<.001
    assert 'SwiftShader' not in initial['renderer']
    def settle():
        p.wait_for_function('()=>!T.view.ground.busy()')
        p.wait_for_timeout(1800)
    def shot(name):
        p.screenshot(path=out/(name+'.jpg'),quality=96)
    def run(site,key,seconds):
        p.keyboard.down(key)
        try:
            r=p.evaluate(sample,seconds)
        finally:
            p.keyboard.up(key)
        results.append(dict(site=site,**r))
        print(site,r,flush=True)
        (out/'timings.json').write_text(json.dumps(dict(initial=initial,runs=results),indent=2),encoding='utf8')
    def place(x,y,yaw,alt):
        p.evaluate("""([x,y,yaw,alt])=>{
         T.walk.put(T.u,{x,y,z:T.futureGround(x,y),yaw});T.u.alt=alt
        }""",[x,y,yaw,alt])
        p.wait_for_timeout(1200)
        settle()
    settle()
    shot('lookout')
    p.keyboard.press('f')
    p.wait_for_function("()=>document.querySelector('.visitFps')?.textContent.includes('1920')")
    shot('meter')
    p.keyboard.press('f')
    p.keyboard.press('t')
    assert not p.locator('.visitFps').count()
    p.wait_for_timeout(3200)
    run('lookout','s',7)
    p.mouse.move(1100,570)
    p.mouse.down()
    p.mouse.move(956,537,steps=15)
    p.mouse.up()
    assert abs(p.evaluate('()=>T.u.az')+1.570796-.626)<.02
    settle()
    shot('hangar-view')
    run('hangars','a',7)
    # Stand clear of the parked haul truck at the south apron.
    place(445,-2066,1.12,-.06)
    shot('works')
    run('works','d',7)
    place(350,-1995,1.05,.1)
    shot('approach')
    run('approach','w',7)
    print('warnings/errors',len(errors),errors[:2],flush=True)
    assert p.evaluate('()=>T.view.renderer.getContext().getError()')==0
    assert not errors, errors[:3]
    p.keyboard.press('f')
    p.keyboard.press('Escape')
    p.wait_for_function("()=>!T.active&&!!document.getElementById('home')")
    assert p.evaluate("""()=>!document.querySelector('.visitFps')&&lab.w===oldWorld&&
     localStorage.getItem('lrfs40.world')===saved&&settings===JSON.stringify(lab.u.graphics)""")
    click('homePage:visit')
    click('trial')
    click('trial:flat')
    p.wait_for_function('()=>T.entered&&T.ready')
    print('standard',p.evaluate('()=>[T.u.graphics.preset,T.view.camera.fov,T.trial.stage]'),flush=True)
    assert p.evaluate("""()=>!T.view.cinematic&&!T.u.graphics.cinematic&&T.view.camera.fov===60&&
     T.trial.stage==='lock'&&Math.abs(T.u.frame.eye[0]-810)<1""")
    p.keyboard.press('Escape')
    p.wait_for_function('()=>!T.active')
    # The ordinary tour retains its existing sampler split across shader
    # stages. Match the pre-existing arrival96 check on that path only.
    assert not [e for e in errors if not e.startswith('THREE.WebGLTextures: Trying to use ')],errors[:3]
    print('standard sampler warnings',len(errors),flush=True)
    assert p.evaluate('()=>T.view.renderer.getContext().getError()')==0
    p.close()
    assert min(r['offset'] for r in results)>1,results

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),
        args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu','--mute-audio',
              '--disable-gpu-vsync','--disable-frame-rate-limit'])
    try:
        visit(browser)
    finally:
        browser.close()
