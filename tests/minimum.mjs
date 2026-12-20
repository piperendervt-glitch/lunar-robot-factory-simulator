// Play the bare-hull route. There is no collector to earn a contract
// before the first order, so the collector rides with its power and tools.
import assert from 'node:assert/strict'
import {presets} from '../src/manifest.mjs'
import {levels} from '../src/realism.mjs'
import {init,order,advanceTicks,request,target,service,PLANT,parking,retry} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {balanceRow} from './workflow.mjs'
import {scheduleMaintenance} from '../src/maintenance.mjs'

export function minimum(preset){
 const w=init({...presets.minimum,realism:{preset}}),p=w.port,results=[]
 const record=stage=>results.push(balanceRow(w,stage))
 function until(done,seconds=160000){
  if(!done())advanceTicks(w,30*seconds,undefined,done)
  assert.ok(done(),preset+' timeout '+done+' '+JSON.stringify({t:w.t,rovers:w.rovers,events:w.events}))
 }
 function shipment(tier,items,stage){
  assert.equal(order(w,tier,items),'')
  record(stage)
  until(()=>!w.order,Math.ceil(PLANT.flight))
  until(()=>Object.keys(items).every(k=>(k==='rover'?w.rovers.length:w.equipment[k])===items[k]))
 }
 record('launch')
 shipment('large',{rover:1,solar:2,battery:1,sieve:1,furnace:1,rails:1,starter:1,builder:1,parts:1},'order tools')
 record('tools ready')
 const r=w.rovers[0]
 // The bare-hull campaign puts the entire 500 m shuttle on one vehicle.
 // Have the imported builder overhaul its running gear before excavating.
 if(w.realism.wear)for(const part of ['wheels','bearings']){
  const before=w.spares
  assert.equal(scheduleMaintenance(w,{actor:'builder0',target:'rover0',part,action:'repair'}),'')
  until(()=>!w.maintenance.active&&!w.maintenance.queue.length)
  assert.equal(w.spares,before-1)
  assert.equal(w.history.at(-1).type,'maintained')
 }
 function haul(){
  assert.ok(target(w,0))
  until(()=>r.dig)
  until(()=>!r.dig)
  assert.ok(target(w,0,'dock'))
  until(()=>!r.load&&!w.raw)
 }
 function build(id,h=1,k=''){
  assert.equal(request(w,id,0,h,k),'')
  const j=w.jobs[0]
  until(()=>!w.jobs.length)
  return j.dest.id
 }
 haul()
 assert.ok(w.accounts.paid.sieve)
 record('sieve')
 const a=build(0)
 assert.ok(w.accounts.paid.frame)
 record('frame')
 // Two 570 kg patches leave enough for the line, pad and 50 kg O2.
 for(let i=1;i<6;i++)haul()
 assert.ok(Math.abs(w.delivered-1140)<1e-6)
 const b=build(a),c=build(b,.5)
 build(c,1,'belt');build(b,1,'coil');build(a,1,'fab')
 // Clear the exit before switching on assembly in free build mode.
 assert.ok(target(w,0,'point',null,parking))
 w.assembly=true;w.span=null
 until(()=>w.made===1)
 assert.ok(w.accounts.paid.robot)
 record('assembly')
 until(()=>w.rovers[1].dig)
 configure(w,'rover1',1,'off')
 shipment('medium',{cable:1,extractor:1,tank:1,parcel:1},'order A')
 record('delivery A')
 const action=k=>assert.equal(service(w,k),'',k+' at '+w.t)
 action('pave')
 until(()=>p.ready,160000)
 action('lay')
 until(()=>p.paved&&!p.work||r.stalled,18000)
 if(r.stalled){retry(w);until(()=>p.paved&&!p.work,18000)}
 assert.ok(w.accounts.paid.parcel&&w.accounts.paid.pad&&w.accounts.paid.oxygen)
 record('paving')
 // The two long-haul configurations finish paving too late to host a
 // visitor before the first extended blackout. Book for the next lit
 // Earth-occulted window, so day one still tests electricity-only sales.
 if(w.realism.remote)until(()=>w.t>=2980000-PLANT.flight,2800000)
 action('book')
 until(()=>p.guest.arrived,Math.ceil(PLANT.flight))
 record('landing')
 action('connect')
 until(()=>p.guest.connected||r.stalled,18000)
 if(r.stalled){
  // Explicitly shed the extractor for the cable run on a weak bus.
  configure(w,'extractor',1,'off')
  retry(w);until(()=>p.guest.connected,18000)
 }
 // Prioritise the guest over oxygen production. The 20 kWh battery
 // cannot cover the lunar night, so finish the sale after sunrise.
 configure(w,'extractor',0,'all')
 advanceTicks(w,30*86400)
 assert.ok(p.days===0&&p.gb===0&&p.kwh>0&&p.kwh<=24+1e-6)
 record('day 1')
 until(()=>w.oxygen>51,2800000)
 action('sell')
 until(()=>p.sold>=50-1e-9)
 assert.equal(w.accounts.night,'failed')
 record('fuel')
 return results
}
if(process.argv[1]?.endsWith('minimum.mjs')){
 for(const key of Object.keys(levels)){
  console.log(key)
  console.table(minimum(key))
 }
}
