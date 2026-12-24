import assert from 'node:assert/strict'
import {init,advanceTicks,executeCommand,service,dock,terrainNodes} from '../src/sim.mjs'
import {vehicle} from '../src/rover.mjs'
import {bermSections} from '../src/apron.mjs'
import {terminalQuote} from '../src/spaceport.mjs'
import {finishHabitat} from '../src/habitat.mjs'
import {unloadCart} from '../src/port-ramp.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {reactorPanel} from '../src/reactor-panel.mjs'
import {pilotState} from '../src/actuation.mjs'
import {openPilot,transmit} from '../src/teleop.mjs'
import {pilotControls} from '../src/pilot-panel.mjs'
import {predict} from '../src/predict.mjs'

const mission=(roverSpec,items={})=>init({tier:'heavy',items:{rover:1,reactor:1,battery:1,...items},roverSpec})
const run=(w,s,stop)=>advanceTicks(w,30*s,[0,0],stop)
const drive=(w,cmd,...args)=>executeCommand(w,{cmd,args})

// Same four pits, same four 200 kg fills. A short tray makes another trip
// from each pit, while a long tray must not dig past the planned quantity.
for(const spec of [{size:'small',cap:100},{size:'medium',cap:150},{size:'large',cap:300}]){
 let w=mission(spec)
 w.landing={x:-2,y:-34}
 assert.equal(service(w,'berm'),'')
 const stop=()=>!!w.aprons[0].berm.length
 run(w,2000,stop)
 assert.equal(w.aprons[0].berm[0].kg,Math.min(200,spec.cap))
 assert.equal(bermSections(w.aprons[0]),Number(spec.cap>=200))
 w=JSON.parse(JSON.stringify(w))
 let peak=0
 run(w,4000,()=>{
  peak=Math.max(peak,w.rovers[0].load)
  return !w.port.work
 })
 assert.ok(!w.port.work&&peak<=spec.cap&&peak>0)
 assert.deepEqual(w.aprons[0].berm.map(b=>b.kg),[200,200,200,200])
 assert.ok(Math.abs(Array.from(terrainNodes(w)).reduce((sum,[,,z])=>sum+z,0))<1e-7)
}
{
 const w=mission({width:0})
 w.landing={x:-2,y:-34}
 assert.equal(service(w,'berm'),'bucket')
 assert.equal(w.port.work,null)
 const small=mission({cap:150})
 small.port.ready=true
 assert.equal(service(small,'lay'),'payload')
 assert.ok(!small.port.work&&small.port.ready)
}

// The ring and passage are a single installation. Check capacity before
// reserving either stock item or sending the rover to pick them up.
for(const spec of [{cap:100},{cap:150},{cap:200,arm:false}]){
 const w=mission(spec,{earthCollar:1,earthDock:1})
 w.port.paved=true
 const lock=finishHabitat(w,{kind:'lock',x:8,y:-9,mode:'oxygen',rot:0,extended:true}).id
 finishHabitat(w,{kind:'pod',x:10,y:-9,mode:'oxygen',rot:0,extended:true})
 const q=terminalQuote(w,'bridge',{lock})
 if(spec.cap===150){
  assert.equal(q.kg,120)
  assert.equal(drive(w,'spaceport','bridge',{lock}),'')
  assert.equal(w.equipment.earthCollar,0)
  run(w,500,()=>!!w.rovers[0].load)
  assert.equal(w.rovers[0].load,120)
 }else{
  assert.equal(q.err,spec.arm===false?'rover':'payload')
  assert.equal(drive(w,'spaceport','bridge',{lock}),q.err)
  assert.equal(w.equipment.earthCollar,1)
  assert.equal(w.equipment.earthDock,1)
  assert.ok(!w.port.work&&!w.rovers[0].goal)
 }
}
for(const spec of [{arm:false},{cap:100},{cap:150}]){
 const w=mission(spec),r=w.rovers[0]
 Object.assign(r,dock)
 const cart={load:100,freight:{feed:100}}
 const result=unloadCart(w,null,cart)
 if(spec.arm===false){
  assert.equal(result,'dock')
  assert.ok(!r.load&&cart.freight)
 }else{
  assert.equal(result,undefined)
  assert.ok(r.load<=vehicle(r).cap&&r.freight.feed===100&&!cart.freight)
 }
}
{
 const w=mission({size:'large',cap:300})
 w.realism.remote=true
 w.fission={x:-300,y:-400,modules:8,wings:2,volt:2000,ready:true,length:510,shield:200}
 w.tailings=500
 const display=()=>reactorPanel(w,{button:k=>k,D:en=>en,duration:String})
 assert.match(display(),/With another 300 kg/)
 w.fission.shield=750
 assert.match(display(),/With another 50 kg/)
}
// Driver segments go through the town work order. The 130 kg machine
// and the 60 kg builder must both fit in one trip.
for(const spec of [{arm:false},{cap:150},{cap:200}]){
 const stock={driverHead:1,feeder:4,coilKit:10,rotorBank:1,pulser:1}
 const w=init({tier:'heavy',items:{solar:2,rover:1,builder:1,rails:1,battery:1,...stock},roverSpec:spec})
 const err=spec.arm===false?'rover':spec.cap===150?'builder':''
 assert.equal(driverPlan(w).err,err)
 assert.equal(drive(w,'driver','build',{}),err)
 assert.equal(w.equipment.driverHead,Number(!!err))
}
{
 const w=mission({camera:false})
 openPilot(w)
 assert.equal(w.teleop.fault,'missing')
 assert.equal(pilotState(w),null)
 assert.ok(!w.pilot&&!w.teleop.history.length)
}
{
 const w=mission({width:0}),r=w.rovers[0]
 openPilot(w)
 const controls=pilotControls(w.teleop,{D:s=>s,button:k=>k,speed:1})
 assert.match(controls,/KeyW/)
 assert.doesNotMatch(controls,/Key[REF]/)
 const head=r.arm,watts=r.watts
 transmit(w,{tool:1,armTarget:.6,wristTarget:1,grip:true})
 assert.equal(r.watts,watts)
 const first=pilotState(w)
 assert.ok(!first.tool&&!first.grip&&!first.armTarget&&!first.wristTarget)
 const prediction=predict([first],[{t:w.t,tool:1,grip:true,armTarget:.6}],2).state
 assert.equal(prediction.arm,head)
 assert.ok(!prediction.grip&&!prediction.tool)
 run(w,3)
 assert.ok(!r.load&&r.arm===head)
}
console.log('PASS 37 · rover capacity and tools at pads, rail transfers, driver construction and teleoperation')
