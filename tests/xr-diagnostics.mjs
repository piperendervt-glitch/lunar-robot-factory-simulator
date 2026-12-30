import assert from 'node:assert/strict'
import {xrReport,diagnosticButton} from '../src/xr-diagnostics.mjs'
import {watchFrames,xrPicture} from '../src/xr-frames.mjs'

let now=0,queued,waiting=true,mode='sign'
const clock={now:()=>now}
const session=Object.assign(new EventTarget(),{
 visibilityState:'visible',supportedFrameRates:new Float32Array([72,90]),frameRate:90,
 requestAnimationFrame(fn){assert.equal(queued,undefined);queued=fn;return 1},
 cancelAnimationFrame(){queued=undefined}
})
const renderer={xr:{isPresenting:true,getCamera:()=>({cameras:[{},{}]})}}
const pose={views:[{eye:'left'},{eye:'right'}],transform:{position:{x:4.123456,y:0,z:0}}}
const diagnostics=xrReport(clock)
const watcher=watchFrames(renderer,{diagnostics,waiting:()=>waiting},clock)
const viewport={width:1600,height:1800}
function loop(){
 if(mode==='throw')throw Error('private')
 if(mode==='sign')xrPicture(renderer,pose,'sign')
 else for(const view of pose.views){
  diagnostics.target(viewport,1152,1296,4,false)
  xrPicture(renderer,pose,view.eye)
  if(mode==='one')break
 }
 session.requestAnimationFrame(loop)
 now+=6
}
function step(at){
 now=at
 const fn=queued
 queued=undefined
 fn(0,session)
}
function visible(state){
 session.visibilityState=state
 session.dispatchEvent(new Event('visibilitychange'))
}
try{
 now=30000
 assert.equal(diagnostics.report().elapsedMs,30000)
 now=99130
 watcher.attach(session)
 watcher.ready()
 session.requestAnimationFrame(loop)
 step(99148)
 waiting=false;mode='both'
 diagnostics.mark('prepared')
 step(99200)
 step(99230)
 const first=diagnostics.report()
 assert.equal(first.events.find(e=>e.name==='response').ms,99130)
 assert.match(first.requestUTC,/^\d\d:\d\d:\d\d\.\d{3}$/)
 assert.deepEqual(first.supportedHz,[72,90])
 assert.equal(first.segments[0].sign,1)
 assert.equal(first.segments[1].scene,2)
 assert.equal(first.segments[1].transitionMs,52)
 assert.equal(first.segments[1].intervalMs.mean,30)
 assert.deepEqual(first.segments[1].left,{viewportWidth:1600,viewportHeight:1800,width:1152,height:1296,samples:4,fxaa:false})
 assert.deepEqual(first.segments[1].right,first.segments[1].left)
 visible('hidden')
 step(100000)
 visible('visible-blurred')
 step(110000)
 visible('visible')
 for(let i=0;i<100;i++)step(120000+i*40)
 step(126000)
 session.frameRate=72
 step(126040)
 mode='one';step(126080)
 mode='throw';step(126120)
 watcher.mark('failed','private')
 watcher.stop()
 now+=10000
 const report=diagnostics.report()
 assert.equal(report.elapsedMs,126120)
 assert.equal(queued,undefined)
 assert.equal(first.segments.length,2)
 assert.equal(report.segments.length,7)
 const steady=report.segments[2]
 assert.equal(steady.scene,100)
 assert.equal(steady.intervalMs.n,99)
 assert.equal(steady.intervalMs.max,40)
 assert.equal(steady.callbackMs.mean,6)
 assert.equal(steady.sessionHz,90)
 assert.equal(report.segments[3].intervalMs.max,2040)
 assert.equal(report.segments[4].sessionHz,72)
 assert.equal(report.segments[5].incomplete,1)
 assert.equal(report.segments[6].exceptions,1)
 assert.doesNotMatch(JSON.stringify(report),/private|4\.123456|position|stack|transform/)
 assert.deepEqual(xrReport(clock).report().segments,[])
}finally{watcher.stop()}

// The only export is an explicit local click, and a new entry replaces the old button.
const saved=Object.getOwnPropertyDescriptor(globalThis,'document')
let button,clicks=0
try{
 Object.defineProperty(globalThis,'document',{configurable:true,value:{
  createElement:()=>({style:{},remove(){button=null},click(){clicks++}}),
  getElementById:()=>button,body:{append(el){assert.ok(!button);button=el}}
 }})
 const D=(en,ja)=>ja
 diagnosticButton(D,diagnostics.report)
 const old=button
 diagnosticButton(D,diagnostics.report)
 assert.notEqual(button,old)
 assert.equal(button.textContent,'VR 診断を保存')
 assert.equal(clicks,0)
}finally{
 if(saved)Object.defineProperty(globalThis,'document',saved)
 else delete globalThis.document
}
console.log('PASS XR diagnostic intervals, visibility, stereo, rate, failures, privacy and retry')
