// node tests/delivery.mjs — reproduce the last shipment in browser.py.
// The independent variable is time from the park command to the order.
// No changes to the clock, route, flight, stored energy or inventory.
import assert from 'node:assert/strict'
import {presets} from '../src/manifest.mjs'
import {advanceTicks, chassis, DT, freight, init, order, parking, reactor, request, ROVER, target} from '../src/sim.mjs'

function until(w, test, seconds=30000){
 if(!test())advanceTicks(w,Math.round(seconds/DT),undefined,test)
 assert.ok(test(),'T+'+w.t+' waiting for '+test)
}

const mission=init({...presets.standard,realism:{preset:'realistic'}})
const truck=mission.rovers[0]
assert.equal(reactor(mission,'deploy',{x:-3,y:-12}),'')
until(mission,()=>mission.fission.ready&&!mission.fission.work)
assert.equal(reactor(mission,'start'),'')
for(const site of [1,1,2]){
 assert.ok(target(mission,0,'rock',site))
 until(mission,()=>truck.load===ROVER.cap&&!truck.dig)
 assert.ok(target(mission,0,'dock'))
 until(mission,()=>!truck.load&&!mission.raw&&!truck.goal)
}
for(const [i,h,k] of [[0,1],[1,1],[2,.5],[3,1,'belt'],[2,1,'coil'],[1,1,'fab']]){
 assert.equal(request(mission,mission.cells[i].id,0,h,k),'')
 until(mission,()=>!mission.jobs.length)
}
until(mission,()=>mission.made===1)
assert.ok(target(mission,0,'point',null,parking))
const saved=JSON.stringify(mission)

// On the LOLA ridge, 01 waits for 02 to finish charging in both of the
// original schedules. At +3600 s their next returns coincide at the intake.
for(const delay of [0,900,3600]){
 const w=JSON.parse(saved),[a,b]=w.rovers
 advanceTicks(w,Math.round(delay/DT))
 assert.equal(order(w,'small',{cable:1}),'')
 until(w,()=>!w.order,Math.ceil(w.order.left))
 assert.equal(w.landers[0].items.cable,1)
 assert.equal(w.equipment.cable,0)
 const touchdown=w.t
 let closest=Infinity
 advanceTicks(w,Math.round(12000/DT),undefined,()=>{
  closest=Math.min(closest,Math.hypot(a.x-b.x,a.y-b.y))
  return w.equipment.cable===1
 })
 console.log({delay,seconds:w.t-touchdown,closest,installed:w.equipment.cable,stalled:a.stalled?.id})
 assert.ok(closest>=chassis)
 assert.equal(w.landers[0].items.cable,0)
 if(delay!==3600){
  assert.equal(w.equipment.cable,1)
  assert.equal(w.unpacked.cable,0)
  assert.ok(!a.freight&&!a.installing)
 }else{
  // Collector 02 reaches the dock while 01 is returning. A collision
  // must neither install the cable remotely nor silently drop the load.
  assert.ok(closest<chassis+ROVER.vmax*DT)
  assert.ok(a.kwh>0)
  assert.equal(a.stalled?.id,-1)
  assert.equal(a.freight.cable,1)
  assert.equal(a.load,freight.cable.mass)
  assert.equal(w.equipment.cable,0)
 }
}
