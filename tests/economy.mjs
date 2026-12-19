// Full production and financing run. Only use player commands.
import assert from 'node:assert/strict'
import {workflow,balanceRow} from './workflow.mjs'
import {minimum} from './minimum.mjs'
import {levels} from '../src/realism.mjs'
import {origin} from '../src/contracts.mjs'
import {order,service,advanceTicks,PLANT,target,parking} from '../src/sim.mjs'
import {configure,rates} from '../src/power.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'

export function campaign(w,until,results){
 const p=w.port,r=w.rovers[0]
 function record(stage){
  if(process.argv.includes('--shots')&&w.realism.preset==='realistic'){
   mkdirSync('logs/astra12b',{recursive:true})
   writeFileSync('logs/astra12b/'+stage+'.json',JSON.stringify(w))
  }
  results.push(balanceRow(w,stage))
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
 until(()=>rates(w).compute>0,2600000)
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
  console.log(key,'standard load')
  console.table(workflow(key,false,campaign))
  if(!process.argv.includes('--shots')){
   console.log(key,'minimum load')
   console.table(minimum(key))
  }
 }
}
