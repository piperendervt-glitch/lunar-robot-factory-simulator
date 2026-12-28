import assert from 'node:assert/strict'
import {tourDisplay} from '../src/tour-display.mjs'

// A slow GPU cannot queue old poses or extra work after leaving the tour.
const timers=new Map(),fences=new Set(),step=[]
const realSet=globalThis.setTimeout,realClear=globalThis.clearTimeout
let key=0,complete=0,next=0
const screen=tourDisplay({
 SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,
 fenceSync(type,mode){
  assert.deepEqual([type,mode],[1,0])
  assert.ok(fences.size<3)
  fences.add(++next)
  return next
 },
 clientWaitSync(f,flags,timeout){
  assert.equal(flags+timeout,0)
  assert.ok(fences.has(f))
  return f<=complete?3:2
 },
 deleteSync(f){assert.ok(fences.delete(f))}
})
function run(ms){
 assert.equal(timers.size,1)
 const [[id,[callback,delay]]]=timers
 timers.delete(id)
 assert.equal(delay,ms)
 callback()
}
const show=t=>{step.push(t);return true}
try{
 globalThis.setTimeout=(fn,ms)=>{timers.set(++key,[fn,ms]);return key}
 globalThis.clearTimeout=id=>timers.delete(id)
 screen.submit(.01,show)
 assert.deepEqual(step,[.01])
 screen.submit(.02,show)
 run(0)
 screen.submit(.015,show)
 run(0)
 screen.submit(.003,()=>assert.fail('stale pose'))
 run(0)
 screen.submit(.007,show)
 run(1)
 assert.equal(step.length,3)
 complete=1
 run(1)
 assert.deepEqual(step,[.01,.02,.015,.01])
 assert.equal(fences.size,3)
 screen.submit(.03,show)
 screen.clear()
 assert.equal(fences.size+timers.size,0)
 screen.submit(.04,()=>false)
 assert.equal(fences.size+timers.size,0)
 screen.submit(.05,show)
 complete=next
 screen.submit(.06,show)
 assert.equal(timers.size,0)
 assert.deepEqual(step,[.01,.02,.015,.01,.05,.06])
}finally{
 screen.clear()
 globalThis.setTimeout=realSet
 globalThis.clearTimeout=realClear
}
console.log('PASS bounded desktop tour queue, current pose, elapsed time and cancellation')
