// Complete trial installations, not a construction campaign. Begin each
// case at t=0 with measured pier work, landing equipment and dock stock.
// Use the full simulator for weather, power, loading, dispatch and capture.
import assert from 'node:assert/strict'
import {init,executeCommand,advanceTicks,ground,quote,rates} from '../src/sim.mjs'
import {pilot,segmentBill} from '../src/driver-work.mjs'
import {driverSurvey} from '../src/driver-physics.mjs'
import {driverStructure} from '../src/driver-structure.mjs'
import {shotPlan} from '../src/driver.mjs'

function run([kg,bucket,banks,supports],extra){
 const nuclear=extra&&kg===3000,feeds=nuclear?3:extra?2:1
 const items={solar:2,battery:1}
 // All construction inputs for the new generators must fit the initial
 // heavy flight. Only the launcher, its payload and cash are test inputs.
 if(extra)Object.assign(items,{furnace:1,starter:1,builder:1,rails:1,parts:1,feed:200})
 if(nuclear)Object.assign(items,{spares:10,core:4,feed:260})
 const w=init({tier:'heavy',items,realism:{preset:'intro'}})
 w.feed+=kg
 w.credits=5000
 const d=w.driver={...pilot,follow:true,rc:2100,levelAt:2900,x:17,y:-12,pitch:-2,az:38,length:3200,
  bucket,banks,supports,feeds,local:0,energy:0,loss:0,heat:0,hot:0,shots:0,shipments:[],cargo:{},customers:{},received:0,lost:0,fees:0}
 d.z0=ground(d.x,d.y,w)
 const survey=driverSurvey(w,d,d.length)
 assert.ok(survey.ok)
 d.sections=survey.segments.map((a,i)=>({...segmentBill(a,d,!i),commissioned:0,reference:w.temp}))
 d.local=d.sections.reduce((sum,s)=>sum+s.lunar+s.fillKg+s.base,0)
 const p={kg,g:99.25,target:'escape',receiverUnits:Math.ceil(kg/300)}
 const issue=action=>assert.equal(executeCommand(w,{cmd:'driver',args:[action,p]}),'')
 const wait=test=>{
  advanceTicks(w,30*86400*120,undefined,()=>test()||w.tip)
  assert.ok(test()&&!w.tip)
 }
 const q=shotPlan(w,p)
 assert.equal(q.err,'')
 assert.equal(q.structure.first,null)
 const design={kg,bucket,banks,supports,feeds,gen:w.gen,cut:survey.cut,fill:survey.fill,pier:survey.pier,high:survey.column,
  accelerationG:q.payloadG,length:q.length,brake:q.brake,stress:q.structure.stress,
  work:d.sections.reduce((sum,a)=>sum+a.work,0)}
 if(kg===3000&&!extra){
  // Independent sensitivity check. Do not change the launched world's
  // actual temperatures, references, clock, charge state or weather.
  for(const delta of [15,20,50]){
   const r=driverStructure({...w,temp:w.temp+delta},d,d.sections,q)
   console.log({delta,buckling:r.buckling,first:r.first})
   if(delta===15)assert.ok(!r.first)
   else assert.equal(r.first.at,3100)
  }
 }
 issue('receiver')
 if(extra){
  const build=(id,dir,k='')=>{
   assert.deepEqual(quote(w,id,dir,1,k).warnings,[])
   assert.equal(executeCommand(w,{cmd:'request',args:[id,dir,1,k]}),'')
   const dest=w.jobs.at(-1).dest.id
   wait(()=>!w.jobs.length)
   assert.equal(w.broken.length,0)
   return dest
  }
  // Two 1 m frames on each side and a tracking panel on each end.
  // Install the reactor last, after the northern work train has returned.
  const south=build(0,3)
  build(build(south,3),0,'solar')
  const north=build(0,2)
  build(build(north,2),0,'solar')
  if(nuclear)build(north,0,'reactor')
  assert.equal(w.cells.filter(c=>c.k==='solar').length,2)
  assert.equal(w.cells.filter(c=>c.k==='reactor').length,Number(nuclear))
  assert.equal(w.feed,kg)
  assert.equal(w.packedFeed,0)
  assert.equal(w.spares,200)
  assert.equal(w.cores,0)
  assert.ok(w.t<d.customers.escape.ready)
  assert.ok(d.sections.every(a=>a.parts.cable===feeds-1))
  assert.equal(d.sections[0].parts.inverter,feeds-1)
  Object.assign(design,{assembled:w.t,afterKW:w.gen})
 }
 wait(()=>d.customers.escape?.ready<=w.t)
 const firingOrder=w.t
 issue('fire')
 wait(()=>d.shot?.phase==='charge')
 const chargeStart=w.t
 const input=rates(w).loads.find(l=>l.id==='driver')
 assert.equal(input.kw,8*feeds)
 Object.assign(design,{chargeKW:w.gen,drawKW:input.kw})
 wait(()=>!!d.shots)
 assert.ok(d.shot&&!d.shot.structure.first)
 const pulse={day:w.t/86400,K:w.temp,speed:d.shot.actual,stress:d.shot.structure.stress,chargeHours:(w.t-chargeStart)/3600}
 wait(()=>!d.shot&&!d.flying?.length)
 assert.equal(w.feed,0)
 assert.equal(d.received,kg)
 assert.equal(d.lost,0)
 assert.ok(d.result.caught&&d.result.flight.escape)
 const report={design,pulse,received:d.received,day:w.t/86400,energy:d.energy,firingOrder}
 console.log(report)
 return report
}
for(const setup of [[300,73,9,12],[1000,243,28,40],[3000,729,80,110]]){
 const base=run(setup,false)
 if(setup[0]>=1000&&process.argv.includes('--power')){
  const added=run(setup,true)
  assert.equal(base.firingOrder,added.firingOrder)
  assert.equal(base.pulse.speed,added.pulse.speed)
  assert.ok(added.pulse.chargeHours<base.pulse.chargeHours&&added.day<base.day)
 }
}
console.log('PASS pier-supported launch and capture trials with the settlement power bus')
