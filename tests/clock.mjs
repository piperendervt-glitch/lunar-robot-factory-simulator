import assert from 'node:assert/strict'
import {init,step,advanceTicks,request,target,retry,order,DT,balance,roverInventory,PLANT} from '../src/sim.mjs'
import {heat,sky,heater,MOON} from '../src/physics.mjs'
import {stopReason} from '../src/playback.mjs'

const copy=w=>JSON.parse(JSON.stringify(w))
// Same commands, same number of world ticks. Interrupt at arbitrary points
// inside a sample, including during motion, and round-trip the saved state.
function compare(start,seconds){
 const ticks=seconds*30,slow=copy(start),batch=copy(start)
 for(let i=0;i<ticks;i++)step(slow)
 let chunks=0
 advanceTicks(batch,ticks,undefined,()=>{chunks++})
 assert.deepEqual(batch,slow)
 let mixed=copy(start),left=ticks
 for(const n of [1,10,100,1000,10000,23,3107,12]){
  const used=advanceTicks(mixed,Math.min(left,n))
  mixed=copy(mixed);left-=used
 }
 advanceTicks(mixed,left)
 assert.deepEqual(mixed,slow)
 console.log('PASS identical 30 Hz, accelerated and resumed worlds,',ticks,'ticks in',chunks,'intervals')
 return batch
}
{
 const w=init()
 w.raw=200;w.feed=200;w.free=true;w.credits=125
 assert.equal(order(w,'small',{core:2}),'')
 assert.equal(request(w,0),'')
 const a=compare(w,5625)
 assert.equal(a.jobs[0].p,1)
 assert.equal(a.order.left,(Math.round(PLANT.flight*30)-5625*30)/30)
 assert.equal(a.events.at(-1),'sintered')
 assert.equal(a.feed,270)
 assert.ok(a.store<20)
 // Independent 30 Hz Euler reference. Full 10 kW supply, 1 kW base,
 // sleeping, disconnected rover, 8 kW furnace, 1.5 kW sieve for the first 4,000 s.
 let T=w.temp,store=w.store
 for(let i=1;i<=5625*30;i++){
  T=heat(T,sky(i/30),DT)
  const load=1+8+(i<=4000*30?1.5:0)+heater(T)/1000
  store=Math.min(20,store+(10-load)*DT/3600)
 }
 console.log('30 Hz reference differences (K, kWh)',Math.abs(a.temp-T),Math.abs(a.store-store))
 assert.ok(Math.abs(a.temp-T)<.0001&&Math.abs(a.store-store)<.00001)
 const b=compare(a,30)
 assert.equal(b.cells.length,2)
}
{
 const w=init()
 w.equipment.rack=1
 w.aiAuto=true;w.free=true
 const b=compare(w,120)
 assert.ok(b.delivered>=600&&b.terrain.rev>0)
}
{
 // Close to a tick boundary, partial-frame roundoff must never start
 // gripping one tick earlier than a single call across the boundary.
 const w=init()
 w.feed=30;request(w,0);step(w)
 w.jobs[0].p=1-(3+4e-9)/5625
 compare(w,4)
}
{
 // 1 kg of tailings at 6 MJ/kg and 4 kW takes 1,500 s. Track losses
 // during the same interval while the rack shares the cooling system.
 const w=init()
 Object.assign(w.equipment,{extractor:1,tank:1,rack:1})
 Object.assign(w,{tailings:1,free:true})
 const b=compare(w,1500)
 assert.ok(Math.abs(b.oxygenMade-.11)<1e-12&&b.events.includes('extracted'))
 assert.ok(b.boiled>0&&Math.abs(b.oxygen+b.boiled-.11)<1e-12)
 assert.ok(Math.abs(b.computeKwh-4*1500/3600)<1e-12)
}
{
 const w=init()
 w.feed=30;w.raw=200;w.store=.01
 request(w,0)
 const low=compare(w,100)
 assert.ok(low.grid<1&&low.store===0)
 assert.deepEqual(low.events,['power'])
 const used=advanceTicks(w,3000,undefined,w=>w.events.length)
 assert.equal(stopReason(w.events,{}),'power')
 assert.ok(used>1&&used<3000)
 const b=copy(w)
 advanceTicks(b,3000-used)
 assert.deepEqual(b,low)
}
{
 // Stop on the first tick with a change in disc visibility, even when
 // both ends of the user's request are in daylight.
 const w=init()
 for(const key of ['dusk','dawn']){
  advanceTicks(w,MOON.synodic*30,undefined,w=>w.events.some(e=>e==='dusk'||e==='dawn'))
  assert.equal(w.events.pop(),key)
  assert.notEqual(sky(w.t-DT).vis>0,sky(w.t).vis>0)
  assert.equal(w.sun.vis>0,key==='dawn')
 }
 console.log('PASS dusk and dawn stop on the first crossing tick')
}
{
 const w=init()
 // A known wall is refused before departure. Block a previously
 // passable route in flight to exercise a real stall and manual retry.
 assert.equal(target(w,0,'point',null,{x:-1,y:-1}),false)
 const end={x:-1,y:-9}
 assert.ok(target(w,0,'point',null,end))
 w.landers.push({...end,tier:'small',items:{}})
 advanceTicks(w,60*30,undefined,w=>w.events.length)
 assert.equal(w.events.pop(),'stalled')
 assert.ok(w.rovers[0].stalled)
 assert.equal(w.history.at(-1).detail,'lander')
 w.landers.pop()
 retry(w)
 assert.equal(w.rovers[0].goal.id,-2)
 assert.ok(!w.rovers[0].stalled)
}
for(const [event,group] of Object.entries({sintered:'process',graded:'process',newbot:'process',arrival:'arrival',
 dusk:'dusk',dawn:'dawn',power:'power',tilt:'tilt',broken:'broken',down:'down',stalled:'blocked',rail:'rail'})){
 assert.equal(stopReason([event],{}),event)
 assert.equal(stopReason([event],{[group]:true}),undefined)
}
assert.equal(stopReason(['sintered','broken','down'],{}),'down')
assert.equal(stopReason(['sintered','broken','down'],{down:true}),'broken')
console.log('PASS configurable stops, hazard priority and rover retry')
{
 const w=init()
 w.cells.push({id:w.uid++,x:0,y:-1,z:1.18,h:1,k:'reactor',cost:30,slide:{x:0,y:0,vx:.015,vy:0}})
 // One last half-velocity displacement as the load stops affects the pose.
 advanceTicks(w,1800)
 assert.equal(w.cells[1].slide.vx,0)
 assert.ok(Math.abs(w.pitch-balance(w).pitch)<1e-10)
}
{
 const w=init()
 w.free=true;w.credits=200
 while(w.rovers.length<8)w.rovers.push(copy(w.rovers[0]))
 w.assembly=true
 assert.equal(roverInventory(w).total,9)
 assert.equal(order(w,'small',{rover:2}),'mass')
 assert.equal(order(w,'small',{rover:1}),'')
 assert.equal(roverInventory(w).total,10)
 assert.equal(roverInventory(w).inFlight,1)
 assert.equal(roverInventory(w).assembling,1)
 w.assembly=false
 assert.equal(roverInventory(w).total,9)
}

// Run with --cycle for the full 76,543,290-tick independent thermal trace.
if(process.argv.includes('--cycle')){
 const w=init()
 let T=w.temp,max=0
 for(let tick=1;tick<=MOON.synodic*30;tick++){
  T=heat(T,sky(tick/30),DT)
  if(tick%1800===0||tick===MOON.synodic*30){
   advanceTicks(w,tick-Math.round(w.t*30))
   max=Math.max(max,Math.abs(w.temp-T))
  }
 }
 assert.ok(max<.0001)
 console.log('PASS full synodic cycle, maximum sampled difference (K)',max)
}
