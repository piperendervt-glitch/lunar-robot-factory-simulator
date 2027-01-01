// Follow the physical supply vehicle rather than injecting equipped kits.
import assert from 'node:assert/strict'
import {init,advanceTicks,restorePower,order,PLANT} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {reachCheck} from '../src/erection.mjs'
import {crateLift,crateLifts} from '../src/freight-rig.mjs'

assert.equal(crateLift(260).ok,false)
assert.equal(crateLift(100).ok,false)
assert.equal(crateLifts({mre:.125},32.5),0)
assert.equal(crateLifts({mre:.25},64),0)
assert.equal(crateLifts({extruder:.5,processor:1},70.025),1)
assert.equal(crateLifts({jackKit:2},96),2)

let w=init()
w.free=true;w.credits=300 // purchasing-power fixture for the first flight
const modules={mre:1,extruder:1,lathe:1,jackKit:1}
const original=w.accounts.imported
assert.equal(order(w,'medium',modules),'')
advanceTicks(w,Math.round(w.order.left*30))
const truck=()=>w.rovers[0]
const reload=()=>{w=restorePower(JSON.parse(JSON.stringify(w)))}
function until(predicate){
 advanceTicks(w,30*600,[0,0],predicate)
 assert.ok(predicate(),String(predicate))
}
function pause(read){
 const old=read()
 configure(w,'rover0',1,'off')
 advanceTicks(w,30*15)
 reload()
 assert.equal(read(),old)
 configure(w,'rover0',1,'all')
}

until(()=>truck().loading?.p>.15)
pause(()=>truck().loading.p)
assert.equal(w.landers[0].items.mre,1)
assert.ok(!w.freightRig&&!truck().load)
until(()=>truck().unloading)
assert.equal(truck().load,65)
assert.equal(w.landers[0].items.mre,.75)
pause(()=>truck().unloading)
assert.ok(!w.unpacked.mre&&!w.freightRig)
assert.equal(w.accounts.imported,original)

// A broken scale/manifest match must hold the skid on the rover.
truck().load=64;w.span=null
advanceTicks(w,30*15)
assert.ok(truck().unloading&&!w.freightRig&&!w.equipment.mre)
truck().load=65;w.span=null
until(()=>w.unpacked.mre===.25)
assert.equal(w.accounts.imported,original+65)
assert.equal(w.freightRig.mre.crates.length,1)
assert.ok(!w.equipment.mre)
reload()
until(()=>truck().fitTime>1)
assert.equal(w.unpacked.mre,1)
assert.equal(w.freightRig.mre.crates.length,4)
pause(()=>truck().fitTime)
assert.ok(!w.equipment.mre&&w.freightRig.mre.installed==null)
until(()=>w.equipment.jackKit)
reload()
assert.equal(w.accounts.imported,original+538)
let total=0
for(const [k,n,kg] of [['mre',4,65],['extruder',2,70],['lathe',1,90],['jackKit',1,48]]){
 const entry=w.freightRig[k]
 assert.equal(w.equipment[k],1)
 assert.equal(w.unpacked[k],0)
 assert.equal(entry.kg,kg)
 assert.equal(reachCheck(1.2,1,kg).ok,false)
 assert.ok(entry.ok&&entry.pull<=200&&entry.brake<=8&&entry.guide<=24&&entry.torque<=60)
 assert.equal(entry.crates.length,n)
 for(const c of entry.crates){
  assert.equal(c.rover,0)
  assert.ok(c.loaded>0&&c.received-c.loaded>=PLANT.place-1e-7)
  assert.equal(c.installed,entry.installed)
  assert.ok(c.installed-c.received>=PLANT.place-1e-7)
  total+=kg
 }
}
assert.equal(total,538)
console.log('Powered freight: seven machine modules + one jack kit on eight skids, no airborne or unpowered grants')
