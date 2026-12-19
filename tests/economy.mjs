// Full production and financing run. Only use player commands.
import assert from 'node:assert/strict'
import {workflow} from './workflow.mjs'
import {levels} from '../src/realism.mjs'
import {origin,contractIncome} from '../src/contracts.mjs'
import {order,service,advanceTicks,PLANT,target,parking} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {BUDGET} from '../src/manifest.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'

export function campaign(w,until){
 const p=w.port,r=w.rovers[0],results=[]
 function record(stage){
  if(process.argv.includes('--shots')&&w.realism.preset==='realistic'){
   mkdirSync('logs/mission12',{recursive:true})
   writeFileSync('logs/mission12/'+stage+'.json',JSON.stringify(w))
  }
  const balance=BUDGET-w.plan.total+contractIncome(w)+p.earned+w.computeCredits-w.accounts.freight
  assert.ok(Math.abs(w.credits-balance)<1e-6,stage+' balance '+w.credits+' != '+balance)
  results.push({stage,t:w.t.toFixed(1),Cr:w.credits.toFixed(6),O2:w.oxygen.toFixed(2),compute:w.computeKwh.toFixed(2),share:(origin(w).share*100).toFixed(2)})
 }
 const action=k=>assert.equal(service(w,k),'',k+' at '+w.t)
 const wait=seconds=>advanceTicks(w,30*seconds)
 assert.equal(w.spares,3)
 assert.equal(origin(w).local,277)
 record('assembly')
 assert.equal(order(w,'medium',{cable:1,extractor:1,tank:1,parcel:1}),'')
 record('order A')
 // Stop the automatic collector after mining enough feed and ore.
 // Leaving it unattended for both flights cuts across the cable route.
 assert.ok(target(w,0,'point',null,parking))
 until(()=>w.delivered>=1540-1e-6&&w.rovers[1].dig&&w.rovers[1].x>3,60000)
 configure(w,'rover1',1,'off')
 until(()=>!w.order,Math.ceil(PLANT.flight))
 until(()=>w.equipment.parcel&&w.equipment.cable&&w.equipment.tank&&w.equipment.extractor&&!r.installing)
 record('delivery A')
 until(()=>w.feed>=180,45000)
 action('pave')
 until(()=>p.ready,60000)
 action('lay')
 until(()=>p.paved&&!p.work)
 record('paving')
 action('book')
 until(()=>p.guest.arrived,Math.ceil(PLANT.flight))
 record('landing')
 action('connect')
 until(()=>p.guest.connected)
 wait(86400)
 record('day 1')
 until(()=>w.oxygen>51,550000)
 action('sell')
 wait(1800)
 record('transfer')
 until(()=>p.sold>=50-1e-9)
 record('fuel')
 assert.equal(order(w,'small',{rack:1,methane:1}),'')
 record('order B')
 until(()=>!w.order,Math.ceil(PLANT.flight))
 until(()=>w.equipment.rack&&w.equipment.methane)
 // The rack plus extraction and the guest can exceed generation.
 // Finish this comparison with extraction paused by the operator.
 configure(w,'extractor',1,'off')
 if(!w.sun.vis)until(()=>w.sun.vis,1400000)
 wait(3600)
 assert.ok(w.computeKwh>0)
 record('AI')
 if(process.argv.includes('--shots')){
  wait(420000)
  record('daylight')
 }
 return results
}
if(process.argv[1]?.endsWith('economy.mjs')){
 for(const key of (process.argv.includes('--shots')?['realistic']:Object.keys(levels))){
  console.log(key)
  console.table(workflow(key,false,campaign))
 }
}
