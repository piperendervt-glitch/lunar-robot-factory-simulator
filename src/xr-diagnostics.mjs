/* Local, explicitly enabled from ?xrdiag=1. Keep the latest attempt only.
 * Never retain a pose, input, URL, identifier, wall date or exception text.
 * The UTC time of day aligns the request with a separate runtime trace. */
import {xrGpu} from './xr-gpu.mjs'
export const xrDiagnosticsEnabled=new URLSearchParams(globalThis.location?.search).get('xrdiag')==='1'
export const xrDiagnostics=xrDiagnosticsEnabled?new WeakMap():null
const round=n=>Math.round(n*100)/100
const hz=n=>Number.isFinite(n)&&n>0?round(n):null
function distribution(list){
 if(!list.length)return null
 const sorted=list.slice().sort((a,b)=>a-b)
 const at=q=>round(sorted[Math.ceil(q*sorted.length)-1])
 return {n:list.length,mean:round(list.reduce((s,n)=>s+n,0)/list.length),p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)}
}
function summary({intervals,costs,...counts}){
 return {...counts,intervalMs:distribution(intervals),callbackMs:distribution(costs)}
}

// A delayed result updates its original bucket even after a window closes.
function snapshot({gpu,...data}){
 return {...data,gpuMs:gpu.n?{n:gpu.n,mean:round(gpu.total/gpu.n),max:round(gpu.max)}:null}
}
export function xrReport(clock=performance,rayTracing){
 let timer,renderer
 const start=clock.now(),events=[],segments=[]
 let state='starting',session,previous,segment,begin,prepared=false,requestUTC,stoppedMs
 let rates=[],eyes=[],count=0
 function close(){
  if(segment)segments.push(summary(segment))
  segment=null
 }
 function mark(name,detail){
  const ms=round(clock.now()-start)
  const event={ms,name}
  if(name==='request')requestUTC=new Date().toISOString().slice(11,23)
  if(name==='visibility'||name==='stop'){
   state=name==='stop'?'stopped':['visible','hidden','visible-blurred'].includes(detail)?detail:'unknown'
   if(name==='visibility')event.state=state
   timer?.discard()
   previous=begin=undefined
   close()
   if(name==='stop'){session=renderer=null;stoppedMs=ms}
  }
  if(name==='configured')event.layer=detail==='XRWebGLLayer'?detail:'projection'
  if(name==='prepared')prepared=true
  if(name==='rateRequested')event.hz=hz(detail)
  events.push(event)
 }
 function attach(value,source){
  renderer=source
  session=value
  rates=Array.from(session.supportedFrameRates||[],hz).filter(Boolean)
 }
 function frame(){
  if(state!=='visible')return
  // XR setup may replace the context after the session response.
  timer??=xrGpu(renderer,rayTracing)
  timer.begin()
  begin=clock.now()-start
  count=0
 }
 function target(viewport,width,height,samples,fxaa){
  if(begin===undefined||count>=2)return
  const eye=eyes[count]
  if(!eye||eye.width!==width||eye.height!==height||eye.samples!==samples||eye.fxaa!==fxaa||
    eye.viewportWidth!==viewport.width||eye.viewportHeight!==viewport.height)
   eyes[count]={viewportWidth:viewport.width,viewportHeight:viewport.height,width,height,samples,fxaa}
  count++
 }
 function finish(picture){
  if(begin===undefined)return
  const elapsed=clock.now()-start-begin
  const phase=picture==='sign'?'preparation':picture==='scene'||prepared?'scene':'preparation'
  const rate=hz(session?.frameRate)
  const left=count?eyes[0]:null,right=count>1?eyes[1]:null
  // Five-second windows preserve slow stretches without storing per-frame traces.
  // Keep transitions out of steady-state percentiles. Attribute a long gap
  // within the same mode to the next callback. Never bridge a hidden interval.
  const transition=segment&&(phase!==segment.phase||rate!==segment.sessionHz||
    left!==segment.left||right!==segment.right)
  if(segment&&(transition||begin-segment.fromMs>=5000))close()
  segment??={phase,fromMs:round(begin),sessionHz:rate,left,right,intervals:[],costs:[],
   gpu:{n:0,total:0,max:0},callbacks:0,sign:0,scene:0,incomplete:0,exceptions:0}
  timer?.end(segment.gpu)
  segment.lastStartMs=round(begin)
  if(transition)segment.transitionMs=round(begin-previous)
  else if(previous!==undefined)segment.intervals.push(begin-previous)
  segment.costs.push(elapsed)
  segment.callbacks++
  segment[picture]++
  previous=begin
  begin=undefined
 }
 function report(){
  return {version:1,requestUTC,elapsedMs:stoppedMs??round(clock.now()-start),supportedHz:rates,events:events.slice(),
   gpuStatus:timer?.status,segments:(segment?[...segments,summary(segment)]:segments).map(snapshot)}
 }
 return {attach,mark,frame,target,finish,report}
}

export function diagnosticButton(D,report){
 const button=document.createElement('button')
 document.getElementById('xrDiagnosticSave')?.remove()
 button.id='xrDiagnosticSave'
 button.type='button'
 button.textContent=D('Save VR diagnostics','VR 診断を保存')
 button.title=D('Latest attempt only, including UTC time. Save locally before reloading.',
  '直近の接続 1 回分を UTC 時刻付きで端末に保存します。再読み込み前に保存してください。')
 button.style.cssText='position:fixed;right:10px;bottom:10px;z-index:2147483647;pointer-events:auto'
 button.onclick=e=>{
  e.stopPropagation()
  const link=document.createElement('a')
  link.download='vr-diagnostics.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
 }
 document.body.append(button)
}
