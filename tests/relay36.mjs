// Can a live rover restore local contact where the map says that the
// terrain blocks a direct line to the base? No position or light edits.
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {baseSight,localNetwork} from '../src/radio.mjs'
import {regionPlaces} from '../src/region.mjs'

const w=fieldLaunch(init({tier:'heavy',items:{reactor:1,rover:2,battery:1},
 realism:{preset:'intro',battery:true,radio:true}}))
const [relay,miner]=w.rovers
const send=(cmd,args,id)=>assert.equal(command(w,cmd,args,id),'')
const wait=(seconds,done)=>advanceTicks(w,seconds*30,undefined,done)
function report(label){
 console.log(label,JSON.stringify({t:w.t,positions:w.rovers.map(({x,y,kwh})=>({x,y,kwh})),
  camera:w.camera,direct:w.rovers.map(r=>baseSight(w,r)),local:localNetwork(w),
  pending:w.radio.queue.map(c=>[c.rover,c.cmd,c.stage]),payload:miner.load}))
}
function drive(i,{x,y}){
 const r=w.rovers[i]
 send('target',[i,'point',null,{x,y}],i)
 wait(1200,()=>!w.radio.queue.length&&!r.goal&&!r.v&&!r.w)
 assert.ok(!r.stalled&&Math.hypot(r.x-x,r.y-y)<.08,JSON.stringify(r))
}
drive(0,{x:90,y:440})
drive(1,regionPlaces(w,en=>en).at(-3))
report('parked')
assert.deepEqual(localNetwork(w),[true,false])
send('operate',[1,'cut'],1)
wait(5)
report('held')
assert.ok(!miner.operation&&w.radio.queue.some(c=>c.stage==='local'&&c.rover===1))
const initial=relay.kwh
send('camera',[0],0)
// When both rovers are parked, the radio resamples local geometry
// at the next stationary interval boundary (up to one minute).
wait(60,()=>!w.radio.queue.length)
report('received')
assert.ok(!w.radio.queue.length)
wait(10,()=>miner.load>=25)
report('relayed')
assert.ok(!w.radio.queue.length&&miner.load>=25)
assert.ok(relay.kwh<initial&&!baseSight(w,miner))
assert.deepEqual(localNetwork(w),[true,true])
