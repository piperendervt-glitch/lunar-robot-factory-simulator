// Only a completed render counts. Three draws the two views together for
// the sign and the remote camera. The helmet submits them separately.
import {xrDiagnostics} from './xr-diagnostics.mjs'
const monitors=new WeakMap()
// Share the existing callback. Never request a second XR frame.
export function yieldToSign(renderer){return monitors.get(renderer)?.nextSign()}
export function xrPicture(renderer,pose,eye){
 const watch=monitors.get(renderer)
 if(!watch||!pose||!renderer.xr.isPresenting)return
 if((!eye||eye==='sign')&&renderer.xr.getCamera().cameras.length!==2)return
 watch.picture(pose,eye)
}

// From the Quest entry brief: five uninterrupted seconds visible, measured
// on the PC clock. A headset may never deliver even the first XR callback.
const silence=5000
export function watchFrames(renderer,{warning,waiting,diagnostics}={},clock=performance){
 const start=clock.now(),errors=Object.create(null)
 const qa=typeof __QA__!=='undefined'&&__QA__
 const stats={times:{},errors,callbacks:0,sign:0,scene:0}
 if(qa)globalThis.__xrFrames=stats
 function mark(name,detail=''){
  const ms=Math.round(clock.now()-start)
  diagnostics?.mark(name,detail)
  stats.times[name]=ms
  console.info('[XR +'+ms+'ms]',name,detail)
 }
 mark('request')
 let session,request,own,loop,pending,timer,last,alert=false,active=false,stopped=false
 let eyes=0,sign=false,drawing=false,failed=false
 let resume,showing=false
 function nextSign(){
  if(!showing||!active||session.visibilityState!=='visible')return
  // No more than one display interval if the stream stalls. The
  // fallback is the minimum rate requested by remote-view (72 Hz).
  return new Promise(resolve=>{
   const timeout=setTimeout(()=>{showing=false;resume=null;resolve()},1000/(session.frameRate||72))
   resume=()=>{clearTimeout(timeout);resume=null;resolve()}
  })
 }
 function show(value){
  if(value===alert)return
  alert=value
  if(value)mark('missing',waiting?.()?'sign':'scene')
  warning?.(value)
 }
 function check(){
  if(stopped||session.visibilityState!=='visible')return
  const remaining=last+silence-clock.now()
  if(remaining>0)timer=setTimeout(check,remaining)
  else show(true)
 }
 function visible(){
  showing=false;resume?.()
  clearTimeout(timer)
  mark('visibility',session.visibilityState)
  show(false)
  if(session.visibilityState==='visible'){
   last=clock.now()
   timer=setTimeout(check,silence)
  }
 }
 function picture(pose,eye){
  if(!drawing)return
  const p=pose.transform?.position
  if(!p||!Number.isFinite(p.x+p.y+p.z))return
  if(stats.times.pose===undefined)mark('pose')
  const v=pose.views
  if(v.length!==2||!(v[0].eye==='left'&&v[1].eye==='right'||v[1].eye==='left'&&v[0].eye==='right'))return
  if(eye==='sign'){sign=true;eyes=3}
  else if(!eye)eyes=3
  else if(eye==='left')eyes|=1
  else if(eye==='right')eyes|=2
 }
 function complete(sign){
  if(eyes!==3||!active||session.visibilityState!=='visible'||!sign&&waiting?.())return
  last=clock.now()
  if(sign){showing=true;resume?.()}
  const name=sign?'sign':'scene'
  if(stats.times[name]===undefined)mark(name)
  if(qa)stats[name]++
  if(alert||failed){
   mark('recovered',name)
   failed=false
   if(alert){show(false);timer=setTimeout(check,silence)}
  }
  return name
 }
 function frame(time,xrFrame){
  pending=undefined
  if(stopped)return
  diagnostics?.frame()
  let result
  if(stats.times.callback===undefined)mark('callback')
  if(qa)stats.callbacks++
  eyes=0
  drawing=true
  try{
   sign=false
   // Record the first valid pose even if the first draw itself fails.
   if(stats.times.pose===undefined&&xrFrame.getViewerPose){
    const p=xrFrame.getViewerPose(renderer.xr.getReferenceSpace())?.transform?.position
    if(p&&Number.isFinite(p.x+p.y+p.z))mark('pose')
   }
   loop(time,xrFrame)
   result=complete(sign)||'incomplete'
  }catch(error){
   const kind=error?.name||'Error'
   if(!errors[kind])mark('exception',qa?error:kind)
   errors[kind]=(errors[kind]||0)+1
   if(!failed&&!stopped)session.dispatchEvent(new Event('trackinglost'))
   failed=true
   // WebGLAnimation schedules its successor after the callback. If
   // getViewerPose or the game threw, that line was never reached.
   if(!stopped&&pending===undefined)schedule(loop)
  }finally{
   drawing=false
   diagnostics?.finish(result||'exceptions')
  }
 }
 function schedule(fn){
  if(stopped)return 0
  loop??=fn
  if(fn!==loop)return request.call(session,fn)
  return pending=request.call(session,frame)
 }
 function attach(value){
  session=value
  mark('response')
  if(diagnostics){
   diagnostics.attach(session,renderer)
   xrDiagnostics?.set(renderer,diagnostics)
  }
  own=Object.getOwnPropertyDescriptor(session,'requestAnimationFrame')
  request=session.requestAnimationFrame
  session.requestAnimationFrame=schedule
  monitors.set(renderer,{picture,nextSign})
 }
 function ready(){
  active=true
  mark('configured',typeof XRWebGLLayer!=='undefined'&&renderer.xr.getBaseLayer() instanceof XRWebGLLayer?'XRWebGLLayer':'projection')
  session.addEventListener('visibilitychange',visible)
  visible()
 }
 function stop(){
  if(stopped)return
  active=false
  stopped=true
  resume?.()
  clearTimeout(timer)
  show(false)
  mark('stop',{...errors})
  if(!session)return
  if(diagnostics)xrDiagnostics?.delete(renderer)
  monitors.delete(renderer)
  session.removeEventListener('visibilitychange',visible)
  if(pending!==undefined)session.cancelAnimationFrame(pending)
  // end may fire synchronously inside the frame. Leave the guard up
  // until the animation loop has returned to its caller.
  queueMicrotask(()=>{
   if(session.requestAnimationFrame!==schedule)return
   if(own)Object.defineProperty(session,'requestAnimationFrame',own)
   else delete session.requestAnimationFrame
  })
 }
 return {attach,ready,stop,mark}
}
