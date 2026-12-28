"""Run after node build.mjs --qa. No live headset, save or server needed."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,time,base64,json,io
from PIL import Image

out=Path('logs/future72')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel=os.getenv('PW_CHANNEL','chrome'),args=['--enable-webgl','--ignore-gpu-blocklist','--enable-gpu','--disable-gpu-vsync','--disable-frame-rate-limit'])
 url=Path('play/qa.html').resolve().as_uri()
 errors=[]
 def open_title():
    p=browser.new_page(locale='ja',viewport=dict(width=1920,height=1080))
    p.set_default_timeout(120000)
    p.on('pageerror',lambda e:errors.append(e.stack[:500]))
    p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    p.add_init_script('window.fakeLayers=true')
    p.add_init_script(path='tests/fake-headset.js')
    p.add_init_script('Object.assign(fakeHeadset,{width:2064,height:2208,manual:true,rate:72})')
    p.goto(url)
    p.wait_for_function('()=>!!window.lab')
    p.evaluate("""()=>{window.saved=localStorage.getItem('lrfs40.world');window.oldWorld=lab.w}""")
    return p
 def same(p):
    assert p.evaluate("()=>lab.w===oldWorld&&localStorage.getItem('lrfs40.world')===saved")
 def enter(p,n):
    p.locator('[data-key="homePage:visit"]').click()
    p.locator('[data-key=future]').click()
    assert '計算で見積もった将来の姿です。まだ遊びでは建てられません' in p.locator('#modal').inner_text()
    if n!=1:p.locator(f'[data-key="future:{n}"]').click()
 def clean(p):
    p.wait_for_function("()=>document.querySelector('#loading').hidden")
    assert not p.locator('#hud').is_visible()
    assert not p.locator('body').inner_text().strip(),p.locator('body').inner_text()[:160]
    same(p)
 def desktop(p):
    enter(p,1)
    t=time.perf_counter()
    p.wait_for_function('()=>lab.future.ready')
    print('Title warm up (s)',round(time.perf_counter()-t,3),flush=True)
    t=time.perf_counter()
    p.locator('[data-key="future:flat"]').click()
    p.wait_for_function('()=>lab.future.state.time>0')
    print('First flat frame (s)',round(time.perf_counter()-t,3),flush=True)
    clean(p)
    assert not p.evaluate('()=>lab.future.state.seated')
    p.keyboard.press('h')
    assert p.locator('.rideHelp').is_visible()
    p.keyboard.press('h')
    p.keyboard.press('Space')
    az=p.evaluate('()=>lab.future.u.az')
    p.evaluate('()=>lab.future.advance(15)')
    assert p.evaluate('()=>{const f=lab.future.state;return f.seated&&f.door===1&&f.car.s>0}')
    p.evaluate('()=>lab.future.advance(55)')
    observe="""async()=>{
      const v=lab.future.view,r=v.renderer,gl=r.getContext()
      const wait=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
      wait()
      const start=performance.now(),frames=v.frameCount(),s=lab.future.state.car.s
      const times=[]
      let last=start
      while(performance.now()-start<4500){
        await new Promise(requestAnimationFrame)
        const t=performance.now();times.push(t-last);last=t
      }
      wait()
      times.sort((a,b)=>a-b)
      return {fps:1000*(v.frameCount()-frames)/(performance.now()-start),p95:times[Math.floor(.95*times.length)],
       worst:times.at(-1),metres:lab.future.state.car.s-s,draws:v.frameCount()-frames,
       pixels:[gl.drawingBufferWidth,gl.drawingBufferHeight],quality:lab.future.u.graphics.level}
    }"""
    print('Flat moving',p.evaluate(observe),flush=True)
    p.evaluate('()=>lab.future.advance(285)')
    assert p.evaluate('()=>lab.future.state.stopped')
    assert az==p.evaluate('()=>lab.future.u.az')
    p.mouse.move(1010,320)
    p.mouse.down()
    p.mouse.move(617,320,steps=4)
    p.mouse.up()
    assert abs(p.evaluate('()=>lab.future.u.az'))<.01
    clean(p)
    p.keyboard.press('Escape')
    p.locator('#home').wait_for()
    same(p)
    for i in [2,3,4]:
        enter(p,i)
        p.locator('[data-key="future:flat"]').click()
        clean(p)
        assert p.evaluate('()=>lab.future.state.seated')
        if i==4:
            assert p.evaluate('()=>lab.future.state.stopped&&Math.abs(lab.future.u.az+Math.PI)<.01')
            p.mouse.move(1030,340)
            p.mouse.down()
            p.mouse.move(245,340,steps=5)
            p.mouse.up()
            fps=p.evaluate(observe)
            print('Flat stop fps / level',fps,flush=True)
            # Match the before/after views in both presets. Use the rear
            # seat and the live clock, including movement and dust.
            for quality in ('high','photoreal'):
                for mark in (1,4):
                    p.evaluate("""async ([level,mark])=>{
                      const f=lab.future,u=f.u
                      u.freeze=true
                      f.seek(mark,9)
                      if(mark===1){
                       f.key({code:'Space',preventDefault(){}})
                       f.advance(58)
                      }
                      const car=f.state.car,face=mark===1?f.rideAt(car.s+13):f.plan.hall
                      u.az=Math.atan2(face.y-car.y,face.x-car.x)-Math.PI/2
                      u.alt=mark===4?.14:-.06
                      await f.photo(null,level)
                      u.freeze=false
                      await new Promise(done=>setTimeout(done,600))
                    }""",[quality,mark])
                    sample=p.evaluate(observe)
                    print('Rear seat',mark,sample,flush=True)
                    assert sample['quality']==quality and sample['pixels']==[1920,1080]
                    assert sample['metres']>0 if mark==1 else sample['metres']==0
                    # Record the actual sun windows, including the first frame
                    # after a delay and two fresh frames for a stationary photo.
                    depth=p.evaluate("""()=>{
                      const f=lab.future,r=f.view.renderer.shadowMap,draw=r.render
                      const log=[]
                      r.render=function(lights,...args){
                        const sun=lights.filter(o=>o.isDirectionalLight)
                        if(sun.length===2){
                          const far=sun.find(o=>!o.intensity).shadow
                          const near=sun.find(o=>o.intensity).shadow
                          log.push([near.autoUpdate,far.autoUpdate])
                        }
                        return draw.call(this,lights,...args)
                      }
                      try{
                        for(const dt of [.1,.014,.014,.014,.1])f.advance(dt)
                        f.u.freeze=true
                        f.advance(.014);f.advance(.014)
                      }finally{r.render=draw;f.u.freeze=false}
                      return log
                    }""")
                    assert depth==[[True,mark!=4 or i not in (1,3)] for i in range(7)],(quality,mark,depth)
        p.keyboard.press('Escape')
        p.locator('#home').wait_for()
        same(p)
 def terrain(p):
    # Reopening the same scene and switching materials used to exhaust
    # fragment samplers. Inspect actual ground pixels, including shadows.
    for levels in [('photoreal','high','smooth'),('high','photoreal')]:
        enter(p,4)
        p.locator('[data-key="future:flat"]').click()
        for level in levels:
            result=p.evaluate("""async level=>{
              const f=lab.future,[x,y,z]=f.seek(4,12).rear
              const stats=await f.photo({eye:[x,y,z],target:[x-3,y+100,z+10],fov:55},level)
              const gl=f.view.renderer.getContext()
              return [gl.getError(),stats.triangles]
            }""",level)
            assert result[0]==0,(level,result)
            picture=Image.open(io.BytesIO(p.screenshot())).convert("L")
            crop=picture.crop((800,920,1180,1040))
            lit=sum(crop.histogram()[15:])
            assert lit>.6*crop.width*crop.height,(level,lit)
        p.keyboard.press('Escape')
        p.locator('#home').wait_for()
        same(p)
 def headset(p):
    enter(p,1)
    p.wait_for_timeout(10000)
    print('Prepared before XR',p.evaluate('()=>lab.future.ready'),flush=True)
    result=p.evaluate("""async()=>{
      const x=fakeHeadset,start=performance.now()
      document.querySelector('[data-key="future:vr"]').click()
      while(!x.step||!lab.future.entered)await new Promise(r=>setTimeout(r,1))
      x.hands()
      x.session.inputSources[1].gamepad.buttons[0].pressed=true
      x.step()
      function wait(){
       const gl=x.gl,old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
       gl.bindFramebuffer(gl.READ_FRAMEBUFFER,x.layer.framebuffer)
       gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
       gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old)
      }
      wait()
      // A callback already queued by the simulated compositor still
      // owns the next frame. Wait until it hands the clock back before
      // seeking, otherwise step() reuses an expired callback and the
      // terrain rebuild for a teleport lands in the timed sample.
      async function pause(){
       const previous=x.step
       x.manual=true
       while(x.step===previous)await new Promise(r=>setTimeout(r,1))
       wait()
      }
      const first=performance.now()-start
      const seated=lab.future.state.seated
      x.session.inputSources[1].gamepad.buttons[0].pressed=false
      x.step()
      lab.future.advance(67)
      x.step();wait()
      const road=lab.future.state.car.s,az=lab.future.u.az
      const t=performance.now(),frames=lab.future.view.frameCount()
      x.log=[];x.manual=false;x.step()
      await new Promise(r=>setTimeout(r,5500))
      await pause()
      const ms=performance.now()-t,moving=lab.future.view.frameCount()-frames
      const travel=lab.future.state.car.s-road
      lab.future.seek(4,6)
      lab.future.u.az=0
      x.step()
      wait()
      const stop=performance.now(),count=lab.future.view.frameCount()
      x.manual=false;x.step()
      await new Promise(r=>setTimeout(r,5500))
      await pause()
      const stopFPS=1000*(lab.future.view.frameCount()-count)/(performance.now()-stop)
      // The 72 Hz schedule cannot show available headroom. Keep the
      // paced figures above and measure both views again without a cap.
      const capacity=[]
      x.rate=0
      for(const stop of [false,true]){
       const f=lab.future
       if(stop){f.seek(4,6);f.u.az=0}
       else{f.distance(road);f.u.az=az}
       x.step();wait()
       const began=performance.now(),before=f.view.frameCount(),s=f.state.car.s
       x.manual=false;x.step()
       await new Promise(r=>setTimeout(r,4500))
       await pause()
       const info=f.view.renderer.info.render
       capacity.push({fps:1000*(f.view.frameCount()-before)/(performance.now()-began),
        metres:f.state.car.s-s,calls:info.calls,triangles:info.triangles,buffer:[rtPicture.target.width,rtPicture.target.height]})
      }
      return {first,seated,road,travel,frames:moving,ms,stopFPS,capacity,size:[x.layer.w,x.layer.h],
       smooth:lab.future.u.graphics.soft===false&&lab.future.u.graphics.density===1&&lab.future.u.graphics.distance===240}
    }""")
    result['fps']=1000*result['frames']/result['ms']
    print('XR',json.dumps(result),flush=True)
    assert result['seated'] and result['smooth']
    assert result['road']>200 and result['travel']>0
    assert result['capacity'][0]['metres']>0 and result['capacity'][1]['metres']==0
    clean(p)
    for i in (0,1):
        data=p.evaluate('i=>fakeHeadset.picture(i)',i).split(',')[1]
        (out/f'xr-{i}.png').write_bytes(base64.b64decode(data))
    p.evaluate('()=>fakeHeadset.session.end()')
    p.wait_for_function('()=>!lab.future.active')
    p.locator('#home').wait_for()
    same(p)
 try:
    for test in [desktop,headset,terrain]:
        p=open_title()
        test(p)
        p.close()
    assert not errors,errors
    print('PASS 72 screen, four marks, stop, gaze, input, title and simulated headset')
 finally:
    print(errors[:4])
    browser.close()
