"""Run with python tests/future72-graphics.py after node build.mjs --qa.

Exercise the four tour starts and the inspection cameras on real WebGL2.
The final preset enters a simulated WebXR session with two native views.
"""
import os
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright


# Classify the rendered pixels, including meshes created lazily by layout.
# Suppress only a model's colour draws. Its depth in the solar maps, the
# lamps and the other models stay put. A shadow alone cannot pass this test.
exercise = r"""async level => {
 const f=lab.future, v=f.view, r=v.renderer, gl=r.getContext(), m=v.models
 const xr=level==='xr', x=fakeHeadset, u=f.u, p=f.plan
 if(xr){
  if(!r.xr.isPresenting||!u.graphics.tourVR)throw Error('missing headset')
  x.step()
 }else{
  f.seek(1,0)
  await f.photo(null,level,1)
  if(u.graphics.level!==level)throw Error('wrong quality')
 }
 const draw=v.draw,direct=r.renderBufferDirect
 const counts={}, seen=[], eyes=xr?2:1
 let hidden=null, locate
 r.renderBufferDirect=function(cam,scene,geo,mat,obj,...args){
  if(hidden?.has(obj) && cam.isPerspectiveCamera && scene===v.scene)return
  return direct.call(this,cam,scene,geo,mat,obj,...args)
 }
 // Reset the clock inside the compositor callback, after the tour tick.
 // This preserves both asymmetric eye projections and the headset path.
 if(xr)v.draw=()=>{locate();draw(u,0)}
 function frame(){
  const n=v.frameCount()
  if(xr)x.step()
  else draw(u,0)
  if(n===v.frameCount())throw Error(level+' '+seen.at(-1)+' missed frame')
  const error=gl.getError()
  if(error||gl.isContextLost())throw Error(level+' '+seen.at(-1)+' GL '+error)
 }
 function pixels(){
  const old=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  const w=xr?2*x.layer.w:gl.drawingBufferWidth,h=xr?x.layer.h:gl.drawingBufferHeight
  const data=new Uint8Array(4*w*h)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,xr?x.layer.framebuffer:null)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old)
  return {data,w,h}
 }
 function probe(name,targets){
  if(!targets.length||targets.some(o=>!o?.isMesh))throw Error('missing '+name)
  // Bracket the hidden frame with two controls. Reject changing pixels
  // from freshly populated terrain, the light meter or moving particles.
  function capture(mask){
   // Both upper presets average pictures on the ride. Clear that
   // history with a camera cut. The marked camera then starts at the
   // same subpixel phase for all three reads, without blending any of
   // the hidden frame into a control.
   if(level==='photoreal'||level==='high'){
    const camera=u.camera
    const raise=([x,y,z])=>[x,y,z+4]
    u.camera={...camera,eye:raise(camera.eye),target:raise(camera.target)}
    frame()
    u.camera=camera
   }
   hidden=mask
   frame()
   hidden=null
   return pixels()
  }
  const {data:a,w}=capture(null)
  const b=capture(new Set(targets)).data
  const c=capture(null).data
  const delta=(u,v,i)=>Math.max(Math.abs(u[i]-v[i]),Math.abs(u[i+1]-v[i+1]),Math.abs(u[i+2]-v[i+2]))
  const changed=Array(eyes).fill(0)
  for(let i=0;i<a.length;i+=4)if(delta(a,c,i)<4 && Math.min(delta(a,b,i),delta(c,b,i))>12)
   changed[Math.floor((i/4%w)*eyes/w)]++
  counts[name]=changed
  if(Math.min(...changed)<32)throw Error(level+' '+name+' changed pixels '+changed)
 }
 const at=(p,[x,y,z])=>[p.x+x,p.y+y,p.z+z]
 const shot=(name,eye,target,fov=55,focus=eye)=>{
  seen.push(name)
  u.camera={eye,target,fov,focus}
  const [a,b,c]=eye,[i,j,k]=target,pitch=Math.atan2(k-c,Math.hypot(a-i,b-j))
  u.az=Math.atan2(a-i,j-b)
  x.pose=()=>({yaw:0,pitch,x:0,y:0,z:0})
  frame()
 }
 const local=(name,p,a,b,fov)=>shot(name,at(p,a),at(p,b),fov)
 const mark=(n,t)=>{locate=()=>f.seek(n,t);return locate()}
 const road=s=>{locate=()=>f.distance(s);return locate()}
 try{
  mark(1,0)
  local('airlock',p.airlock,[-5,1.65,1.64],[0,1.65,1.3])
  mark(1,4.5)
  local('door',p.airlock,[-3.25,-1.85,1.73],[10,0,1])
  mark(1,9)
  local('threshold',p.airlock,[6.1,.08,1.72],[23,0,1.45])
  const seat=road(0).rear
  shot('airlock-seat',seat,at(p.airlock,[9,.3,1.3]))
  road(10)
  local('exit',p.airlock,[24,4.65,2.14],[9,.1,2.12],35)
  const car=road(23).car
  local('car',car,[5.6,-5.8,2.5],[0,0,1.13],38)
  // Use only the visible frame, excluding occupants, axles and wheels.
  probe('car',[m.car.children.find(o=>o.visible).children.find(o=>o.isMesh)])
  local('driver',car,[2.36,2.54,2.11],[.6,.49,1.65],37)
  for(const [key,s,dx,dy,h,fov] of [
   ['road-behind',395,-15,1.65,1.45,32],['road-arc',395,-5.4,-2.5,.91,28],
   ['road-hill',546,-8,-4,1.57,46],['road-shadow',592,-5.4,-2.5,.97,29],
   ['road-sun',613,-1.1,9.6,1.54,24]]){
   const q=road(s).car,c=Math.cos(q.yaw),b=Math.sin(q.yaw)
   const a=q.x+dx*c-dy*b,y=q.y+dx*b+dy*c
   const t=f.rideAt(s+(key==='road-hill'?5:key==='road-behind'?1:0))
   const shift=['road-arc','road-shadow'].includes(key)?1.53:0
   shot(key,[a,y,f.futureGround(a,y)+h],at(t,[-shift*c,-shift*b,shift?.43:1.35]),fov)
  }
  shot('growing factories',mark(2,0).rear,at(p.stages[0],[0,0,4]))
  shot('growth',[936,-2002,-127],[852,-2203,-213],43,[858,-2213,-213])
  p.stages.forEach((q,i)=>local('stage'+(i+1),q,[[6.7,15,3.9],[7.4,10.8,4.2],
    [14,19.8,4],[43,41,23]][i],[0,1,3],42))
  shot('assembly hall',mark(3,0).rear,at(p.factory,[0,0,7]))
  local('factory exterior',p.factory,[71,140,21],[0,28,10])
  local('factory interior',p.factory,[6,76,4.9],[0,26,6.9])
  const stop=mark(4,0).rear
  shot('stop',stop,[652,-2280,-193])
  mark(4,43)
  shot('43s',stop,[stop[0]-3,stop[1]+100,stop[2]+10])
  shot('wide',[663,-2282,-169],[592,-2043,-181],33,[640,-2170,-199])
  const z=f.futureGround(637.7,-2209.5)
  shot('yard',[637.7,-2209.5,z+1.65],[637.7,-2205.5,z])
  shot('yard-top',[637.7,-2206,-196.4],[637.7,-2205.6,-201.7],50)
  const centre=p.pairs[0],zz=f.futureGround(centre.x+2.8,centre.y-1.4)
  shot('walkers',[centre.x+5.3,centre.y-5.6,zz+1.45],[centre.x+2.8,centre.y-1.4,zz+1],33)
  probe('person',m.crew.children.filter(o=>o.isSkinnedMesh))
  const signal=p.pairs[1],base=f.futureGround(signal.x,signal.y)
  shot('spotters',[signal.x-3.26,signal.y+.22,base+1.2],[signal.x-.27,signal.y,base+1.09],29)
  shot('rail',[624,-2202,-198.6],[644,-2189,-200],41)
  shot('print-hall',[636,-2211,-198.8],[640,-2086,-178],21)
  probe('hall',m.shells.getObjectByName('hall').children)
  local('hall interior',p.hall,[4,-41,3.3],[0,-4,8],68)
  shot('print-near',[696,-2074,-187.35],[700,-2066,-185.45],68)
  shot('hatch-near',[694.15,-2075.45,-187.27],[699.65,-2068.7,-186.74],43)
  shot('rover-way',[688,-2194,-166],[704,-2060,-185],26)
  shot('garage',[676,-2124,-191.7],[683,-2098,-189],32)
  shot('terrace-right',[713,-2169,-176],[714,-2057,-187],32)
  shot('terrace-left',[533,-2127,-159],[438,-1958,-162],32)
  shot('left-near',[471,-1992,-157],[467,-1967,-158],50)
  shot('dome-stop',stop,[587,-2149,-195],32)
  shot('dome-near',[605,-2184,-193.8],[596,-2146,-194.7],31)
  shot('dome-garden',[602,-2166,-193.7],[598,-2148,-194.9],27)
  shot('tower-stop',stop,[173,-1355,-77],8)
  shot('tower-near',[194,-1448,-93],[147,-1342,-84],25)
  shot('tower-view',[112.44,-1272.98,-54.5],[192,-1400,-92],43)
  const pad=p.pads[p.lander.pad]
  mark(4,46)
  local('landing',pad,[57,-106,38],[9,0,18],41)
  mark(4,54)
  local('landing-near',pad,[22,-56,14],[8,0,9],49)
  // Probe the actual airframes separately. Keep the exhaust, dust,
  // loading vehicle and surface markers visible throughout.
  for(const [key,parent,pattern] of [
   ['lander','lander',/^supply/],['descending','approach',/^approach-/]]){
   const ship=m.field.getObjectByName(parent)
   probe(key,ship.children.filter(o=>o.visible&&pattern.test(o.name)))
  }
  mark(4,100)
  local('unloading',pad,[31,-34,6],[24,0,5],48)
  mark(4,120)
  local('cargo transfer',pad,[51,22,7],[32,9,5],50)
  probe('tug',[m.field.getObjectByName('apron-tug').getObjectByName('bed')])
  for(const program of r.info.programs){
   if(program.diagnostics?.runnable===false || !gl.getProgramParameter(program.program,gl.LINK_STATUS))
    throw Error(level+' shader '+gl.getProgramInfoLog(program.program))
  }
  return {views:seen.length,programs:r.info.programs.length,changed:counts}
 }finally{
  r.renderBufferDirect=direct
  v.draw=draw
 }
}"""


def main():
    start = monotonic()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=os.getenv('PW_CHANNEL', 'chrome'),
            args=['--enable-webgl', '--ignore-gpu-blocklist', '--enable-gpu'])
        page = browser.new_page(viewport=dict(width=640, height=360))
        page.set_default_timeout(120000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text[:1800]) if
                m.type == 'error' or 'GL_INVALID_' in m.text or 'Shader Error' in m.text else None)
        page.add_init_script('window.fakeLayers=true;\n' + Path('tests/fake-headset.js').read_text('utf8')
                             + '\nObject.assign(fakeHeadset,{width:448,height:480,manual:true})')
        try:
            page.goto(Path('play/qa.html').resolve().as_uri())
            page.locator('[data-key="homePage:visit"]').click()
            page.locator('[data-key=future]').click()
            page.wait_for_function('()=>lab.future.ready')
            page.locator('[data-key="future:flat"]').click()
            page.wait_for_function('()=>lab.future.entered')
            for level in ('low', 'medium', 'high', 'ultra', 'photoreal', 'xr'):
                if level == 'xr':
                    page.keyboard.press('Escape')
                    page.locator('[data-key="homePage:visit"]').click()
                    page.locator('[data-key=future]').click()
                    page.locator('[data-key="future:vr"]').click()
                    page.wait_for_function('()=>fakeHeadset.step && lab.future.entered')
                report = page.evaluate(exercise, level)
                print(level, round(monotonic() - start, 2), report, flush=True)
                assert not errors, errors[:3]
            page.evaluate('()=>fakeHeadset.session.end()')
            page.wait_for_function('()=>!lab.future.active')
        finally:
            browser.close()
            if errors:
                print(errors[:3])
    assert not errors, errors[:3]
    print('PASS tour cameras, WebGL programs and visible models in five presets and simulated XR')


if __name__ == '__main__':
    main()
