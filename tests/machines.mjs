// Integrated lunar workshop: orders reserve real mass, only work at
// powered boundaries, and install the tested serial number exactly once.
import assert from 'node:assert/strict'
import {init,command,advanceTicks,restorePower,step,request,remove,roverInventory,rates,balance,freight} from '../src/sim.mjs'
import {metalQuote,metalMass,METAL,bathCapacity} from '../src/metallurgy.mjs'
import {machineIds,bill,options,gearIds,replication} from '../src/machines.mjs'
import {scheduleMaintenance,maintenanceQuote,localTargets,cancelMaintenance} from '../src/maintenance.mjs'
import {exchangePart} from '../src/machines.mjs'
import {origin} from '../src/contracts.mjs'
import {vitaminMass} from '../src/vitamins.mjs'
import {configure} from '../src/power.mjs'
import {controllers} from '../src/drives.mjs'

const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const clone=w=>restorePower(JSON.parse(JSON.stringify(w)))
const makeWorld=(battery=false)=>{
 const w=init({tier:'heavy',items:{starter:1,rails:1,builder:1,reactor:1,battery:1,furnace:1},realism:{battery}})
 Object.assign(w.equipment,{mre:1,extruder:1,ebm:1,lathe:1,glassworks:1,nozzle:5})
 for(const id in vitaminMass)w.equipment[id]=20
 Object.assign(w.metal.stock,{rod:50,plate:60,aluminium:40,titanium:12,iron:50,fiber:10,wheel:3,tool:2,mold:10,darkGlass:4})
 w.feed=5000;w.tailings=200
 return w
}
const issue=(w,id)=>assert.equal(command(w,'metal',[id]),'',id)
function until(w,fn,seconds=400000){
 if(!fn())advanceTicks(w,seconds*30,undefined,fn)
 assert.ok(fn()&&!w.tip,JSON.stringify({t:w.t,j:w.metal.job,tip:w.tip}))
}
const qty=bag=>Object.entries(bag).reduce((s,[k,n])=>s+n*(metalMass[k]??freight[k]?.mass??1),0)
function checkEnergy(w){
 const m=w.metal,e=m.energy
 const stored=(m.T-METAL.room)*bathCapacity(m)+(m.bed-METAL.room)*METAL.bed
 close(e.electric,e.charged+e.heat+e.electrolysis+e.loss,.02)
 close(e.electric,e.charged+e.radiated+e.electrolysis+stored,.02)
 close(e.radiated,e.liner+e.panel+e.bed+e.glass,.02)
}
function make(w,id){
 const q=metalQuote(w,id)
 close(qty(q.input),qty(q.output))
 issue(w,id)
 until(w,()=>!w.metal.job)
 checkEnergy(w)
}
for(const id of machineIds)for(const control of options.control)for(const bearing of options.bearing)for(const surface of options.surface){
 const b=bill(id,{control,bearing,surface})
 close(b.rows.reduce((sum,row)=>sum+row.kg,0),b.mass)
 close(qty(b.input),b.mass)
 assert.ok(b.share>.5&&b.share<1&&b.speed<1&&b.mass>b.earthMass&&b.hours<b.earthHours&&b.leverage>2)
 assert.ok(b.rows.every(r=>r.kg>0&&typeof r.local==='boolean'))
 assert.equal(b.input.chip,control==='chip'?1:undefined)
 assert.equal(b.input[gearIds[options.surface.indexOf(surface)]],id==='lRover'?2:1)
}
{
 const w=makeWorld()
 assert.equal(command(w,'design',['control','standard']),'invalid')
 assert.equal(command(w,'design',['bearing','toString']),'invalid')
 assert.equal(command(w,'design',['__proto__',{}]),'invalid')
 assert.equal(metalQuote(w,'winding').err,'missing')
 w.cells.push({...w.cells[0],id:98,x:1,k:'coil'})
 issue(w,'winding')
 until(w,()=>w.metal.job.stage==='wind')
 configure(w,'cell98',1,'off')
 advanceTicks(w,1800)
 close(w.metal.job.p,0)
 configure(w,'cell98',1,'all')
 until(w,()=>!w.metal.job)
 make(w,'laminations')
 make(w,'motor')
 assert.ok(w.accounts.paid.motor&&!w.accounts.paid.triode)
 assert.equal(w.equipment.bearing,19)
 assert.equal(metalQuote(w,'rackB').err,'metal')
 make(w,'insulators');make(w,'triode')
 assert.ok(w.accounts.paid.triode&&!w.accounts.paid.control)
 for(const name of ['B','C','standard']){
  const id=name==='standard'?'rackStandard':'rack'+name
  const q=metalQuote(w,id)
  close(qty(q.input),qty(q.output))
  issue(w,id)
  until(w,()=>w.metal.job.stage==='control')
  const r=rates(w).metal
  close(r.use*1000,controllers[name].input+646.4462371,.01)
  if(name==='B'){
   advanceTicks(w,333)
   assert.ok(w.metal.job.turns>0&&!w.accounts.paid.control)
   configure(w,'metal',1,'off')
   advanceTicks(w,30*90)
   assert.equal(w.metal.job.stage,'warm')
   configure(w,'metal',1,'all')
   const slow=clone(w),saved=clone(w)
   for(let i=0;i<3000;i++)step(slow)
   advanceTicks(saved,1733)
   const resumed=clone(saved)
   advanceTicks(resumed,1267);advanceTicks(w,3000)
   assert.deepEqual(clone(w),clone(slow))
   assert.deepEqual(clone(w),clone(resumed))
  }
  until(w,()=>!w.metal.job)
  checkEnergy(w)
  assert.ok(w.accounts.paid.control)
  assert.equal(w.metal.stock[id],1)
  assert.equal(metalQuote(w,id).err,'slots')
 }
 assert.equal(w.equipment.cathode,19)
 assert.equal(w.metal.stock.motor,1)
 make(w,'laminations');make(w,'winding');make(w,'motorSlide')
 for(const id of gearIds)make(w,id)
 assert.equal(w.equipment.lubricant,18)
 assert.equal(w.equipment.finishKit,19)
}
{
 const w=makeWorld(true)
 Object.assign(w.metal.stock,{motor:2,gearsSolid:2,hardware:1})
 const before=roverInventory(w).total
 w.equipment.driver=1
 assert.equal(metalQuote(w,'lRover').err,'spares')
 w.equipment.driver=2
 w.packedFeed=w.feed
 assert.equal(metalQuote(w,'lRover').err,'feed')
 w.packedFeed=0
 issue(w,'lRover')
 assert.equal(roverInventory(w).total,before+1)
 assert.equal(roverInventory(w).assembling,1)
 assert.equal(w.equipment.driver,0)
 assert.equal(w.metal.stock.motor,0)
 assert.equal(command(w,'assemble',[true]),'busy')
 assert.equal(command(w,'design',['control','C']),'')
 until(w,()=>w.rovers.length===1)
 const r=w.rovers[0]
 close(w.metal.energy.charged,r.kwh*3.6e6,.01)
 checkEnergy(w)
 assert.equal(r.machine.design.control,'chip')
 assert.equal(r.local,196.25)
 assert.equal(origin(w).local,196.25)
 assert.equal(w.metal.stock.lRover,0)
 assert.ok(!w.accounts.paid.localRover)
}
{
 const w=makeWorld()
 const start=balance(w).mass
 const supply=id=>{
  const b=bill(id)
  for(const [k,n] of Object.entries(b.input))if(k!=='feed'&&Object.hasOwn(metalMass,k))w.metal.stock[k]+=n
 }
 supply('lBuilder')
 make(w,'lBuilder')
 assert.equal(w.equipment.builder,2)
 assert.equal(w.metal.builders[1].mass,78)
 close(balance(w).mass,start+78-bill('lBuilder').earth+.6)
 const build=(...args)=>{
  assert.equal(request(w,...args),'')
  until(w,()=>!w.jobs.length)
 }
 build(0,2,1.18,'',1)
 const c=w.cells.at(-1)
 supply('lMre')
 make(w,'lMre')
 assert.ok(!w.accounts.paid.secondMre)
 const before=origin(w).local
 build(c.id,0,1,'lMre')
 assert.ok(w.accounts.paid.secondMre)
 const machine=c.machine
 close(origin(w).local,before+machine.local)
 assert.ok(replication(w).capacity>1&&replication(w).capacity<2)
 const test=clone(w)
 issue(test,'melt')
 until(test,()=>test.metal.job.stage==='melt')
 const full=rates(test)
 configure(test,'cell'+c.id,1,'off')
 const single=rates(test)
 close(full.metal.use,single.metal.use*(1+machine.speed))
 assert.ok(full.draw>single.draw)
 assert.equal(remove(w,c.id),'')
 until(w,()=>!w.jobs.length)
 assert.equal(c.machine,undefined)
 close(origin(w).local,before)
 assert.equal(w.metal.stock.lMre,1)
 build(c.id,0,1,'lMre')
 assert.deepEqual(c.machine,machine)
 assert.equal(w.metal.stock.lMre,0)
}
// A stopped builder can be serviced in place. The other carriage has
// to collect a real replacement and reach the stopped machine.
{
 const w=makeWorld()
 w.equipment.builder=2
 const b=bill('lBuilder',{surface:'bare',control:'chip',bearing:'earth'})
 w.metal.proven.lBuilder=b.local
 w.metal.builders[1]=b
 assert.equal(request(w,0,2,1.18,'',1),'')
 until(w,()=>w.jobs[0].phase==='grip')
 Object.assign(b,{motorWear:.0006,gearWear:1,controlWear:.02,shaftWear:1,wear:1})
 assert.equal(exchangePart(b),'gears')
 const job={target:'builder1',actor:'builder0',action:'local',part:'gears'}
 assert.equal(maintenanceQuote(w,job).err,'metal')
 w.metal.stock.gears=1
 assert.equal(scheduleMaintenance(w,job),'')
 advanceTicks(w,1)
 assert.equal(w.metal.stock.gears,0)
 assert.equal(cancelMaintenance(w),'')
 assert.equal(w.metal.stock.gears,1)
 assert.equal(scheduleMaintenance(w,job),'')
 until(w,()=>w.maintenance.count===1,300)
 close(b.wear,.02);close(b.motorWear,.0006);close(b.gearWear,0)
 assert.equal(w.maintenance.scrap[0].kg,4)
 assert.equal(exchangePart(b),'chip')
 assert.equal(w.metal.stock.gears,0)
 until(w,()=>!w.jobs.length)
 b.wear=b.controlWear=1
 assert.equal(request(w,0,0,1.18,'',1),'blocked')
 const chips=w.equipment.chip
 assert.equal(scheduleMaintenance(w,{...job,part:'chip'}),'')
 until(w,()=>w.maintenance.count===2,300)
 close(b.wear,.0006)
 close(w.maintenance.scrap[1].kg,.05)
 assert.equal(w.equipment.chip,chips-1)
}
{
 const w=makeWorld()
 const b=bill('lRover')
 w.rovers.push({x:0,y:0,machine:b})
 assert.ok(!localTargets(w,'wheel').includes('rover0'))
 const job={target:'rover0',actor:'builder0',action:'local',part:'motor'}
 w.metal.stock.motor=1
 assert.equal(maintenanceQuote(w,job).err,'metal')
 w.metal.stock.motor=2
 close(maintenanceQuote(w,job).localKg,13)
}
console.log('PASS lunar workshop stock, shaft and rack power, certification, charging, saved tests and actual installation')
