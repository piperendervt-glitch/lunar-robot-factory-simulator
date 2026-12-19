// Continue the three campaign saves through two complete, hot 60 kg
// charges. The second follows a battery delivery, installation and charge.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,executeCommand,quote,rates,restorePower,shippingQuote} from '../src/sim.mjs'
import {linerLoss,METAL,metalQuote} from '../src/metallurgy.mjs'

const dir='logs/machine23/'
const single=3600*1000*(METAL.heater-linerLoss(METAL.hot))/5.4e6
function run(level){
 const w=restorePower(JSON.parse(readFileSync(dir+level+'-complete.json','utf8')))
 const issue=(cmd,...args)=>{
  const err=executeCommand(w,{cmd,args})
  assert.equal(err,'',JSON.stringify({level,t:w.t,cmd,args,err,credits:w.credits}))
 }
 function until(fn,limit=130000){
  if(!fn())advanceTicks(w,limit*30,undefined,()=>fn()||w.tip)
  if(!fn()||w.tip)assert.fail(JSON.stringify({level,t:w.t,fn:String(fn),events:w.events,tip:w.tip,
   job:w.metal.job,store:w.store,cap:w.cap,spares:w.spares,feed:w.feed,order:w.order,
   rovers:w.rovers.map(({x,y,stalled,freight})=>({x,y,stalled,freight}))}))
 }
 function charge(){
  const m=w.metal,j=m.job
  assert.equal(j.id,'melt')
  assert.equal(j.stage,'melt')
  assert.equal(m.T,METAL.hot)
  assert.ok(w.store>0&&w.grid===1)
  // The campaign checkpoint is 60 s past the first positive sample.
  // That sample includes the first partial minute. Recover those ticks
  // from the metered progress at the unchanged full-power working rate.
  const r=rates(w).metal,elapsed=j.p*j.steps[j.index].J/(1000*r.use)
  assert.ok(Math.abs(elapsed*30-Math.round(elapsed*30))<1e-6)
  const start=w.t-elapsed,processed=m.processed-METAL.batch*j.p
  const kWh=m.energy.electric/3.6e6-r.kw*elapsed/3600
  const store=w.store,cap=w.cap
  let shortage=null
  until(()=>{
   if(w.grid<1&&shortage==null)shortage=w.t
   return !w.metal.job
  })
  const seconds=w.t-start,kg=w.metal.processed-processed,kgH=3600*kg/seconds
  assert.equal(w.metal.last,'melt')
  assert.ok(Math.abs(kg-METAL.batch)<1e-7)
  return {start,end:w.t,elapsed,seconds,kg,kgH,factor:kgH/single,
   kWh:w.metal.energy.electric/3.6e6-kWh,cap,storeAtSample:store,storeEnd:w.store,shortage}
 }
 const initial=charge()
 assert.ok(Math.abs(initial.kgH-w.metal.lastRate)<1e-7&&!w.metal.sustained)
 console.log(level,'initial',initial)
 // Free the intake for the Earth collector's battery trips.
 issue('standby',2,true)
 issue('configure','rover2',1,'all')
 issue('target',2,'point',null,{x:-3,y:-6})
 until(()=>!w.rovers[2].goal,800)
 assert.ok(!w.rovers[2].stalled)
 issue('configure','rover2',1,'off')
 function build(anchor,dir,h,k=''){
  const q=quote(w,anchor,dir,h,k)
  assert.equal(q.err,'',JSON.stringify(q))
  issue('request',anchor,dir,h,k)
  const j=w.jobs[0]
  until(()=>!w.jobs.length||j.stuck,40000)
  assert.ok(!j.stuck&&!w.debris.length)
  return j.dest.id
 }
 // 3 × 100 kg + 120 kg spares exceed the 289.39 kg small flight.
 // The frame and the battery require 62.88 kg, versus 56.62 in stock.
 const items={battery:3,spares:1,feed:7},point=w.realism.remote?{x:28,y:-45}:null
 const {mass,total}=shippingQuote(w,'medium',items)
 const shipment={items,mass,total,point,ordered:w.t}
 issue('order','medium',items,null,point)
 until(()=>!w.order&&w.equipment.battery===4&&w.spares>=70&&w.feed>=62.88&&!w.rovers[0].installing,400000)
 shipment.arrival=w.t
 const frame=build(0,3,1.18)
 build(frame,0,1,'battery')
 shipment.installed=w.t
 if(metalQuote(w,'melt').err==='slag'){
  issue('metal','dump')
  until(()=>!w.metal.job)
 }
 until(()=>w.cap>110&&w.store>=w.cap-1e-7)
 const ready={t:w.t,credits:w.credits,cap:w.cap,store:w.store,cores:w.cores}
 issue('metal','melt')
 until(()=>w.metal.job?.stage==='melt')
 const sustained=charge()
 console.log(level,'charged',ready,'sustained',sustained)
 assert.ok(sustained.factor>=2)
 assert.ok(Math.abs(sustained.kgH-w.metal.lastRate)<1e-7&&w.metal.sustained===w.t)
 sustained.days=(w.metal.sustained-w.metal.firstCharge)/86400
 return {level,single,initial,shipment,ready,sustained}
}
const levels=process.argv.length>2?process.argv.slice(2):['intro','standard','realistic']
const rows=levels.map(run)
writeFileSync(dir+'endurance.json',JSON.stringify(rows,null,2)+'\n')
