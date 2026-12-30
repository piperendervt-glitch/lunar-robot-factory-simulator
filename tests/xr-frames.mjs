// A deterministic PC clock, independent of the simulated headset's steps.
import assert from 'node:assert/strict'
import {mock} from 'node:test'
import {watchFrames,xrPicture,yieldToSign} from '../src/xr-frames.mjs'

class Session extends EventTarget{
 visibilityState='visible'
 queue=new Map()
 n=0
 requestAnimationFrame(fn){
  this.queue.set(++this.n,fn)
  return this.n
 }
 cancelAnimationFrame(id){this.queue.delete(id)}
 visible(value){
  this.visibilityState=value
  this.dispatchEvent(new Event('visibilitychange'))
 }
 step(){
  assert.equal(this.queue.size,1)
  const [[id,fn]]=this.queue
  this.queue.delete(id)
  fn(0,this)
 }
}
const renderer={xr:{isPresenting:true,getCamera:()=>({cameras:[{},{}]})}}
const pose={views:[{eye:'left'},{eye:'right'}],transform:{position:{x:0,y:1.2,z:0}}}
const session=new Session(),alerts=[]
let now=0,sign=true,mode='sign',lost=0
session.addEventListener('trackinglost',()=>lost++)
const watch=watchFrames(renderer,{warning:value=>alerts.push([now,value]),waiting:()=>sign},{now:()=>now})
function loop(){
 if(mode==='throw')throw Error('before game')
 if(mode==='end')watch.stop()
 if(mode==='sign')xrPicture(renderer,pose,'sign')
 else if(mode!=='nothing'){
  xrPicture(renderer,mode==='invalid'?null:pose,'left')
  if(mode!=='left')xrPicture(renderer,pose,'right')
 }
 if(mode==='late')throw Error('after both eyes')
 session.requestAnimationFrame(loop)
}
mock.timers.enable({apis:['setTimeout']})
function tick(ms){now+=ms;mock.timers.tick(ms)}
try{
 tick(100000)
 watch.attach(session)
 session.requestAnimationFrame(loop)
 watch.ready()
 assert.equal(yieldToSign(renderer),undefined)
 tick(4999)
 assert.deepEqual(alerts,[])
 tick(1)
 assert.deepEqual(alerts,[[105000,true]])
 session.step()
 assert.deepEqual(alerts.at(-1),[105000,false])
 for(let i=0;i<8;i++){tick(1000);session.step()}
 assert.equal(alerts.length,2)
 session.visible('hidden')
 tick(6000)
 session.visible('visible-blurred')
 tick(6000)
 session.visible('visible')
 sign=false
 for(mode of ['invalid','nothing','throw','throw','late','left']){
  session.step()
  tick(800)
 }
 assert.equal(alerts.length,2)
 assert.equal(lost,1)
 tick(200)
 assert.deepEqual(alerts.at(-1),[130000,true])
 mode='scene'
 session.step()
 assert.deepEqual(alerts.at(-1),[130000,false])
 mode='throw'
 session.step()
 assert.equal(lost,2)
 // A batch shares the existing frame request. A stalled display frees
 // the batch on the PC after one interval (100 Hz here means 10 ms).
 sign=true;mode='sign'
 session.frameRate=100
 session.step()
 let resumed=false
 const batch=yieldToSign(renderer).then(()=>{resumed=true})
 tick(9)
 await Promise.resolve()
 assert.ok(!resumed)
 tick(1)
 await batch
 assert.equal(yieldToSign(renderer),undefined)
 session.step()
 const next=yieldToSign(renderer)
 session.step()
 await next
 const hidden=yieldToSign(renderer)
 session.visible('hidden')
 await hidden
 assert.equal(yieldToSign(renderer),undefined)
 session.visible('visible')
 session.step()
 const stopped=yieldToSign(renderer)
 mode='end'
 session.step()
 await stopped
 assert.equal(session.queue.size,0)
 tick(5000)
 assert.equal(alerts.length,4)
}finally{
 watch.stop()
 mock.timers.reset()
}
await Promise.resolve()
assert.equal(session.requestAnimationFrame,Session.prototype.requestAnimationFrame)
console.log('XR frames: visible clock, stereo, exceptions, single retry and shutdown OK')
