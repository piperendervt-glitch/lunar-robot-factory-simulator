// Reproduce the timing table with actual wheel, soil, dispatch and plant
// simulation. No inventory edits, injected jobs, clock rewrites or subsidies.
import assert from 'node:assert/strict'
import {init,advanceTicks,target,request,order,PLANT,parking,reactor,executeCommand} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {MOON} from '../src/physics.mjs'
import {levels} from '../src/realism.mjs'
import {estimates} from '../src/timing.mjs'
import {contractIncome,origin} from '../src/contracts.mjs'
import {fieldLaunch} from '../src/field.mjs'

export function balanceRow(w,stage){
 const balance=w.economy.budget-w.plan.total+contractIncome(w)+w.port.earned+w.computeCredits-w.accounts.freight
 assert.ok(w.credits>=0&&Math.abs(w.credits-balance)<1e-6,stage+' balance '+w.credits+' != '+balance)
 return {stage,t:w.t.toFixed(1),Cr:w.credits.toFixed(6),O2:w.oxygen.toFixed(2),
  compute:w.computeKwh.toFixed(2),share:(origin(w).share*100).toFixed(2)}
}

export function workflow(preset,cycle=false,campaign=null,radioCommand=null,observe=null,teachTrip=null,options={}){
 const w=init({...presets.standard,realism:{...options,preset}}),r=w.rovers[0]
 if(teachTrip)fieldLaunch(w)
 const results={preset},history=[balanceRow(w,'launch')]
 let intervals=0
 const until=(test,max=90000)=>{
  if(test())return
  advanceTicks(w,30*max,undefined,()=>{intervals++;observe?.(w);return test()})
  assert.ok(test(),preset+' timeout '+test+' '+JSON.stringify({t:w.t,rovers:w.rovers,events:w.events}))
 }
 const issue=(key,fn,...args)=>{
  if(radioCommand&&w.radio)return radioCommand(w,until,key,...args)
  const result=fn(w,...args)
  if(key==='target')assert.ok(result)
  else assert.equal(result,'')
 }
 let trip=0
 function haul(){
  if(teachTrip)return teachTrip(w,until,trip++)
  issue('target',target,0,'rock',w.sites.find(s=>s.m>=200).id)
  until(()=>r.dig)
  const start=w.t,eta=estimates(w).active.find(a=>a.kind==='dig').seconds
  const count=intervals
  until(()=>!r.dig)
  assert.ok(Math.abs(w.t-start-eta)<.1,JSON.stringify({preset,start,eta,t:w.t,health:w.health?.rover0,events:w.events}))
  assert.equal(r.load,200)
  if(!results.haul){
   results.dig=w.t-start
   results.intervals=intervals-count
  }
  issue('target',target,0,'dock')
  until(()=>!r.load)
  results.haul??=w.t
  until(()=>!w.raw)
  results.sieved??=w.t
 }
 function build(id,h=1,k=''){
  issue('request',request,id,0,h,k)
  const j=w.jobs[0]
  until(()=>j.fixed)
  results.firstFrame??=w.t
  until(()=>!w.jobs.length)
  return j.dest.id
 }
 if(w.realism.remote){
  issue('reactor',reactor,'deploy')
  until(()=>w.fission.ready||r.stalled,150000)
  issue('reactor',reactor,'start')
  until(()=>!w.fission.work)
  results.deployed=w.t
  results.cable=w.fission.length
  results.storage=w.store
 }
 haul()
 assert.equal(w.feed,100)
 assert.equal(w.accounts.paid.sieve.cr,w.economy.contracts.sieve)
 history.push(balanceRow(w,'sieve'))
 const a=build(0)
 assert.equal(w.accounts.paid.frame.cr,w.economy.contracts.frame)
 history.push(balanceRow(w,'frame'))
 haul();haul()
 const b=build(a),c=build(b,.5)
 build(c,1,'belt');build(b,1,'coil');build(a,1,'fab')
 if(teachTrip){
  assert.equal(w.progress,0)
  issue('assemble',w=>executeCommand(w,{cmd:'assemble',args:[true]}))
 }
 until(()=>w.made===1)
 results.collector=w.t
 assert.equal(w.rovers.length,2)
 assert.equal(w.accounts.paid.robot.cr,w.economy.contracts.robot)
 if(campaign)return campaign(w,until,history)
 assert.equal(order(w,'small',{core:2}),'')
 assert.ok(target(w,0,'point',null,parking))
 const from=w.t,start=performance.now()
 // Use the same dispatch as the economic run. After the first tonne,
 // keep the western approach open for delivery instead of digging through
 // it during the entire flight. Observe the unassisted cycle separately.
 if(!cycle&&w.realism.excavate){
  until(()=>w.delivered>=1540-1e-6&&w.rovers[1].dig&&w.rovers[1].x>3,60000)
  assert.equal(executeCommand(w,{cmd:'configure',args:['rover1',1,'off']}),'')
 }
 until(()=>!w.order,Math.ceil(PLANT.flight))
 results.flightSpeed=1000*(w.t-from)/(performance.now()-start)
 assert.equal(w.landers[0].items.core,2)
 until(()=>w.cores===3)
 assert.equal(w.landers[0].items.core,0)
 results.delivered=w.t
 if(cycle){
  advanceTicks(w,30*MOON.synodic-Math.round(w.t*30))
  assert.equal(w.t,MOON.synodic)
  results.mined=w.delivered
  results.feed=w.feed
  results.credits=w.credits
  results.stopped=w.rovers[1].stalled?.id??!!w.rovers[1].stalled
 }
 return results
}
if(process.argv.includes('--cycle')){
 for(const preset of Object.keys(levels))console.log(workflow(preset,true))
}
