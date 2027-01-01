// Adversarial scheduling at the boundary between packet delivery and tick.
// Bench input is in seconds. At full output, a .05 s brake removes 1/3.
import assert from 'node:assert/strict'
import {onboard} from '../src/rover-onboard.mjs'
import {readOrder,readReport} from '../src/rover-link.mjs'
const drive={l:1,r:-1},test={run:{id:1,steps:[[1,-1,2]]}}
function rig(kind='standin'){
 let n=0,p
 const hardware={drive:x=>{p=x},sense:()=>({rpm:[0,0,0,0],acc:null,gyro:null,volt:null,amp:null})}
 const b=onboard({hardware,nonce:'unit',wheel:.08,track:.18,kind})
 const send=(t,fields={})=>b.receive({v:1,n:'unit',hail:'desk',t,s:++n,l:0,r:0,go:true,stop:false,...fields},t)
 b.tick(0);send(.01)
 assert.equal(b.state,'ready')
 return {b,send,get power(){return p}}
}
for(const fields of [drive,test]){
 for(const t of [.5,.501,11]){
  const x=rig()
  x.send(.1,fields);x.b.tick(.25)
  assert.deepEqual(x.power,[1,-1])
  x.b.tick(.499)
  assert.equal(x.b.state,fields===test?'run':'ready')
  // This order arrives before the watchdog gets its next tick.
  x.send(t,fields)
  assert.equal(x.b.why,'link')
  x.b.tick(t+.16)
  assert.deepEqual(x.power,[0,0])
  x.send(t+.17,fields);assert.equal(x.b.state,'stopped')
  x.send(t+.18);assert.equal(x.b.state,'ready')
  if(fields===test){x.send(t+.19,test);assert.equal(x.b.state,'ready')}
 }
}
{
 const x=rig()
 x.send(.1,drive);x.b.tick(.25)
 x.send(.26,{...drive,stop:true});x.send(.26);x.send(.26,drive)
 assert.equal(x.b.state,'stopped')
 for(const [t,want] of [[.30,2/3],[.35,1/3],[.41,0]]){
  x.b.tick(t)
  assert.ok(Math.abs(x.power[0]-want)<1e-12&&Math.abs(x.power[1]+want)<1e-12)
 }
 x.send(.42,drive);assert.equal(x.b.why,'order')
 x.send(.43);x.send(.44,drive);x.b.tick(.6);assert.deepEqual(x.power,[1,-1])
 // A stop is still effective if late, even during a run or with nonzero sticks.
 assert.equal(x.send(.61,{stop:true,t:-10,...drive}),true)
 assert.equal(x.b.why,'order')
}
{
 const x=rig()
 x.send(.1,drive);x.b.tick(.25)
 assert.equal(x.send(.26,{hail:'other',...drive}),false)
 assert.equal(x.send(.375,{t:.125,...drive}),false)
 assert.equal(x.send(.4,{stop:1,...drive}),false)
 const report=x.b.tick(.5)
 assert.equal(report.why,'link');assert.equal(report.ack,2);assert.equal(report.late,1)
 assert.equal(x.send(11,{t:.2}),false)
 assert.equal(x.send(11,{t:.3,...drive}),false)
 x.b.tick(11.1);assert.deepEqual(x.power,[0,0])
 assert.equal(x.send(11.11,{hail:'next'}),true);assert.equal(x.b.state,'ready')
 assert.throws(()=>x.b.tick(10),/monotonic/);assert.deepEqual(x.power,[0,0])
}
{
 const x=rig('bench')
 x.send(.1,test)
 const r=readReport(x.b.tick(.2))
 assert.equal(r.state,'stopped');assert.equal(r.kind,'bench');assert.equal(r.run,null)
 assert.equal(readReport({...r,kind:'other'}),null)
 assert.equal(readOrder({v:1,n:'unit',hail:'desk',s:1,t:0,go:true,stop:'true',...drive}),null)
}
console.log('Rover interlocks: manual and timed deadlines, braking, stale queues and bench limits passed')
