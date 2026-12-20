// Job-specific follow-up to rover37-search. Run "node tests/rover38-search.mjs"
// or split the same rows using "haul", "ice medium" and "ice large".
import assert from 'node:assert/strict'
import {init,command,advanceTicks,rates,restorePower} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets,firstQuote} from '../src/manifest.mjs'
import {groundTemperature} from '../src/physics.mjs'
import {roverModel,roverSpec,roverPresets,parkedHours} from '../src/rover.mjs'
import {ICE_BASIN} from '../src/terrain.mjs'
import {options,firmPower} from './rover38-options.mjs'

// Standard first flight except for workshop spares, as in the 37 trials.
// Keep cameras, lamps, heaters, relays and arms. Compare 200 kg of icy
// soil, or the largest possible single shipment of 300 kg of sinter feed.
const plan={...presets.standard,items:{...presets.standard.items,parts:0}}
const [job,chassis]=process.argv.slice(2)
const launch=s=>fieldLaunch(init({...plan,roverSpec:s}))
const issue=(w,cmd,...args)=>assert.equal(command(w,cmd,args,0),'')
function wait(w,done,seconds=2500){
 const r=w.rovers[0]
 advanceTicks(w,Math.ceil(30*seconds),undefined,()=>done()||r.stalled||r.coldPack)
 assert.ok(done()&&!r.stalled&&!r.coldPack,JSON.stringify({t:w.t,r,condition:String(done)}))
}
function digAndDeliver(w){
 const r=w.rovers[0],start=w.t
 issue(w,'operate',0,'cut')
 wait(w,()=>!r.operation&&!r.lift&&!r.w&&!r.v)
 assert.equal(r.load,200)
 const cut=w.t-start
 issue(w,'operate',0,'unload')
 wait(w,()=>!r.load&&!r.tipping)
 assert.ok(w.ice>0&&Math.abs(w.raw+w.ice-200)<1e-6)
 return {cut,total:w.t,return:w.t-start-cut,kwh:r.kwh,ice:w.ice}
}
function mine(s){
 assert.deepEqual([ICE_BASIN.x,ICE_BASIN.y],[168,-244])
 const w=launch(s),r=w.rovers[0],m=roverModel(s)
 issue(w,'autoCharge',0,false)
 issue(w,'target',0,'point',null,ICE_BASIN)
 wait(w,()=>!r.goal&&!r.v&&!r.w)
 assert.ok(Math.hypot(r.x-168,r.y+244)<.1)
 assert.equal(rates(w).lights.rovers[0].solar,0)
 const arrival=w.t,kwh=r.kwh,kelvin=groundTemperature(w.sun,r.x,r.y,w)
 const empty=parkedHours(m,kwh,kelvin)
 // Two continuations of the exact same arrival. Either dig immediately
 // or stay until the 20% alert and then dig and bring the load home.
 const now=digAndDeliver(restorePower(JSON.parse(JSON.stringify(w))))
 wait(w,()=>!!r.lowBattery,empty*3600)
 const hours=(w.t-arrival)/3600,low=r.kwh
 assert.ok(Math.abs(low-.2*s.pack)<.00001)
 assert.ok(Math.hypot(r.x-168,r.y+244)<.1)
 assert.equal(rates(w).lights.rovers[0].solar,0)
 const late=digAndDeliver(w)
 return {s,mass:m.mass,arrival,kwh,kelvin,empty,hours,low,now,late,score:43200*200/m.mass/now.total}
}
function haul(s){
 const w=launch(s),r=w.rovers[0],m=roverModel(s)
 issue(w,'order','medium',{feed:300},null,null)
 issue(w,'haul','once')
 const flight=w.order.left
 advanceTicks(w,Math.round(30*flight))
 const kwh=r.kwh
 wait(w,()=>!!r.freight)
 assert.equal(r.load,300)
 const loading=w.t-flight
 wait(w,()=>!r.freight)
 assert.equal(w.feed,300)
 const seconds=w.t-flight
 return {s,mass:m.mass,empty:parkedHours(m,m.pack,78),flight,kwh,loading,seconds,stored:r.kwh,
  score:43200*300/m.mass/seconds}
}
for(const task of job?[job]:['haul','ice']){
 assert.ok(['haul','ice'].includes(task))
 const ice=task==='ice',rows=[]
 for(const size of ice?['medium','large']:['large'])
 for(const pack of [.6,1.2,2.4,5.42])
 for(const width of ice?[.4,.6,.8]:[0])
 for(const pmax of [300,500,800])
 for(const array of options){
  if(chassis&&size!==chassis)continue
  const s=roverSpec({size,cap:ice?200:300,pack,width,pmax,...array})
  if(firmPower(roverModel(s))<160)continue
  assert.deepEqual(firstQuote(plan.tier,plan.items,{preset:'intro'},s).errors,[])
  const row=ice?mine(s):haul(s)
  rows.push(row)
  console.log(JSON.stringify(row))
 }
 assert.equal(rows.length,ice?(chassis?108:216):36)
 rows.sort((a,b)=>b.score-a.score)
 console.log(task,rows.length,'Fastest per launched kg',JSON.stringify(rows[0]))
 if(ice){
  // Long trips change heading. Require 160 W even when driving directly
  // into the low Sun (of the qualifying panels only the mast can do it).
  // Compare whole hours at the destination, then immediate throughput.
  rows.sort((a,b)=>Math.floor(b.hours)-Math.floor(a.hours)||b.score-a.score)
  console.log('Endurance, any array',JSON.stringify(rows[0]))
  const allHeadings=rows.find(r=>firmPower(roverModel(r.s),true)>=160)
  console.log('Endurance, all headings',JSON.stringify(allHeadings))
  if(!chassis||chassis===roverPresets.ice.size)assert.deepEqual(allHeadings.s,roverPresets.ice)
 }else assert.deepEqual(rows[0].s,roverPresets.haul)
}
