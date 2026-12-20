import assert from 'node:assert/strict'
import {init,step,command,advanceTicks,restorePower,rates} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {motor,positionCommand} from '../src/drives.mjs'
import {vitaminMass} from '../src/vitamins.mjs'
import {metalMass,metalQuote} from '../src/metallurgy.mjs'
import {bill,exchange,exchangePart,exchangeCount,sensorRepair} from '../src/machines.mjs'
import {machineInterval,machineTick} from '../src/machine-duty.mjs'
import {maintenanceQuote,cancelMaintenance,scheduleMaintenance} from '../src/maintenance.mjs'
import {coreBlank,testCoupon} from '../src/steel.mjs'
import {newRelay,pulse,controlled} from '../src/switchboard.mjs'
import {elementRecipes,elementMass,elementEarth,elementBill,elementOptions,
 coreIds,coreControllers,alignment,coreCommand,corePulse,relaySpec,
 takeElement,returnElement,replaceElement} from '../src/elements.mjs'

const close=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
const mass=input=>Object.entries(input).reduce((s,[k,v])=>s+v*(metalMass[k]??vitaminMass[k]??1),0)
const clone=w=>restorePower(JSON.parse(JSON.stringify(w)))
function fixture(){
 const w=init({tier:'heavy',items:{starter:1,rails:1,builder:1,reactor:1,battery:1,furnace:1}})
 Object.assign(w.equipment,{mre:1,extruder:1,lathe:1,glassworks:1})
 w.cells.push({...w.cells[0],x:1,id:98,k:'coil'})
 w.feed=100
 Object.assign(w.metal.stock,{rod:20,aluminium:10,fiber:5,plate:10,titanium:5,insulators:12,motor:3})
 return w
}
const issue=(w,key)=>assert.equal(command(w,'metal',[key]),'',key)
function until(w,test){
 if(!test())advanceTicks(w,30*100000,undefined,test)
 assert.ok(test()&&!w.tip,JSON.stringify(w.metal.job))
}
function make(w,key){
 const before=w.metal.stock[key]
 issue(w,key)
 until(w,()=>!w.metal.job)
 if(before!=null)close(w.metal.stock[key],before+1)
}

// Sign extension, grounded wire, and the output latch while the next
// invalid word or unreadable core is on the bus.
for(let i=-4;i<=3;i++){
 const latch=coreCommand(i)
 assert.deepEqual(latch,{ok:true,bits:i&7,output:2*i})
 assert.equal(latch.output,positionCommand(i))
 for(const bad of [-5,4,1.5,NaN])assert.deepEqual(coreCommand(bad,latch),{...latch,ok:false})
 assert.deepEqual(coreCommand(0,latch,'fail'),{...latch,ok:false})
}
assert.equal(positionCommand(4),-8)
assert.equal(alignment('core',{error:4}).ok,false)
close(alignment('direct',{error:1.4,sensor:{}}).output,2.8)
close(alignment('core',{error:1.4,sensor:{}}).output,2)
assert.equal(alignment('core',{sensor:{range:1}}).ok,false)
for(const params of [{hc:60},{mm:2},{squareness:.59},{threshold:.044},{integral:.29}])
 assert.equal(corePulse(params).grade,'fail')
assert.equal(corePulse({hc:80}).integral,0)
assert.equal(corePulse({ferrite:true}).grade,'pulse')
assert.equal(corePulse({mm:1.2}).grade,'integral')
assert.equal(corePulse({mm:.2}).grade,'pulse')

// No Earth sensor or imported controller hidden in the monthly feed.
for(const [k,r] of Object.entries(elementRecipes)){
 close(mass(r.input),mass(r.output))
 assert.ok(elementMass[k]>=elementEarth[k])
 assert.ok(r.steps.every(s=>s.J>0&&s.kw>0))
}
for(const sensor of elementOptions.sensor)for(const contact of elementOptions.contact)
 for(const control of Object.keys(coreControllers)){
  const design={control,sensor,contact}
  const b=elementBill(design,2),v=bill('lRover',design)
  close(mass(b.input),b.rows.reduce((s,r)=>s+r.kg,0))
  close(mass(v.input),v.mass)
  close(v.watts,b.watts)
  assert.equal(v.invalid,control==='direct'&&sensor==='earth')
  assert.equal(v.input.sensor,sensor==='earth'?2:undefined)
  assert.equal(v.input.chip,undefined)
  assert.ok(v.input.driver===2&&v.input.feed>0)
  if(coreIds[control])assert.equal(v.input[coreIds[control]],1)
  if(sensor==='lvdtTube'||control.endsWith('Tube'))assert.ok(v.heater>0&&v.warmJ>0)
  else assert.equal(v.heater,0)
 }
{
 const w=fixture()
 assert.equal(metalQuote(w,'lvdtChip').err,'spares')
 w.equipment.chip=3
 w.cells.pop()
 assert.equal(metalQuote(w,'lvdtChip').err,'missing')
 w.cells.push({...w.cells[0],x:1,id:98,k:'coil'})
 issue(w,'lvdtChip')
 assert.equal(w.equipment.chip,2)
 until(w,()=>w.metal.job.stage==='service')
 configure(w,'metal',1,'off')
 advanceTicks(w,90*30)
 assert.ok(!w.metal.sensed&&!w.metal.stock.lvdtChip)
 configure(w,'metal',1,'all')
 until(w,()=>!w.metal.job)
 assert.ok(w.metal.sensed&&w.metal.elementTest.volts>0)
 make(w,'lvdtChip')
 const first=w.metal.pickups.lvdtChip[0],second=w.metal.pickups.lvdtChip[1]
 assert.notEqual(first.iron,second.iron)
 Object.assign(w.metal.design,{sensor:'lvdtChip',control:'direct'})
 Object.assign(w.metal.stock,{hardware:1,gearsSolid:1})
 Object.assign(w.equipment,{driver:1,seal:1})
 const q=metalQuote(w,'lBelt')
 assert.equal(q.err,'')
 assert.equal(q.machine.iron,first.iron)
 assert.equal(w.metal.pickups.lvdtChip.length,2)
 issue(w,'lBelt')
 assert.equal(w.metal.pickups.lvdtChip.length,1)
 assert.equal(w.metal.job.machine.iron,first.iron)
 const next=takeElement(w.metal,'lvdtChip',1)
 assert.deepEqual(next,[second])
 returnElement(w.metal,'lvdtChip',next)
 assert.deepEqual(w.metal.pickups.lvdtChip,[second])
}
{
 const w=fixture()
 w.equipment.chip=1
 assert.equal(metalQuote(w,'rackCore').err,'spares')
 w.equipment.ferrite=1
 issue(w,'rackCore')
 assert.equal(w.equipment.ferrite+w.equipment.chip,0)
 until(w,()=>w.metal.job.stage==='control')
 close(rates(w).metal.use*1000,motor().input+coreControllers.core.input)
 advanceTicks(w,30*7)
 assert.equal(w.metal.job.commands,70)
 configure(w,'metal',1,'off')
 advanceTicks(w,30*7)
 assert.equal(w.metal.job.commands,70)
 assert.equal(w.metal.job.stage,'control')
 configure(w,'metal',1,'all')
 const slow=clone(w),saved=clone(w)
 for(let i=0;i<3450;i++)step(slow)
 advanceTicks(saved,1789)
 const resumed=clone(saved)
 advanceTicks(resumed,1661);advanceTicks(w,3450)
 assert.deepEqual(clone(w),clone(slow))
 assert.deepEqual(clone(w),clone(resumed))
 assert.ok(w.metal.coreAligned)
 assert.equal(w.metal.elementTest.turns,60)
 assert.equal(w.metal.stock.motor,3)
 assert.equal(w.metal.stock.rackCore,1)
 assert.equal(metalQuote(w,'rackCore').err,'slots')
}
{
 const w=fixture()
 w.equipment.chip=1
 w.metal.stock.coreStrip=.024
 assert.equal(metalQuote(w,'rackCoreFe').err,'impure')
 w.metal.steelTest=testCoupon(coreBlank('rollCore',7.75))
 assert.equal(metalQuote(w,'rackCoreFe').err,'impure')
 const a=w.metal.steelTest=testCoupon(coreBlank('rollCore',3.2))
 const b=testCoupon(coreBlank('chillCore',3.2))
 make(w,'rackCoreFe')
 close(w.metal.stock.coreStrip,0)
 assert.equal(w.metal.elementTest.hz,10)
 w.metal.steelTest=b
 Object.assign(w.metal.design,{control:'coreFe'})
 const {machine}=metalQuote(w,'lBelt')
 assert.deepEqual(machine.core,a)
 close(machine.watts,alignment('coreFe',{core:a}).watts)
 const warm=machine.watts
 replaceElement(machine,'rackCoreFe',[b])
 assert.notEqual(machine.watts,warm)
 close(machine.watts,alignment('coreFe',{core:b}).watts)
}
{
 const w=fixture()
 assert.equal(metalQuote(w,'rotary').err,'spares')
 w.equipment.driver=2
 const a=coreBlank('laminations',7.75),b=coreBlank('chillCore',7.75)
 w.metal.steelLots={motor:[a,b,null]}
 make(w,'rotary')
 assert.equal(w.metal.stock.motor,1)
 assert.equal(w.equipment.driver,0)
 const p=w.metal.rotaryPairs[0]
 close(p.efficiency,motor('earth',1,a).efficiency*motor('earth',1,b).efficiency)
 assert.ok(p.limit<350)
 make(w,'fitRotary')
 assert.deepEqual(w.metal.regulator.pair,p)
 assert.equal(w.metal.rotaryPairs.length,0)
 Object.assign(w.metal.regulator,{target:'furnace',current:.1})
 const r=controlled(w.metal,'furnace',8)
 close(r.out*1000,p.limit)
 close(r.out+r.loss,r.kw)
 assert.equal(controlled(w.metal,'charge',8),null)
}
// A cheap iron pair sticks before the nominal life with this serial.
// The protected contacts reach their rated count. No energy is needed
// for holding, and a brownout consumes energy without a completed cycle.
for(const [part,reason] of [['relayFe','stuck'],['relayEarth','worn']]){
 const r=newRelay(part,1),s=relaySpec(part,1)
 assert.equal(pulse(r,.5,'set'),false)
 assert.equal(r.count,0);assert.equal(r.closed,false)
 const n=Math.min(s.life,s.jamAt)
 for(let i=1;i<n;i++)pulse(r,1,r.closed?'reset':'set')
 assert.equal(r.failure,'')
 const prior=r.closed
 assert.equal(pulse(r,1,prior?'reset':'set'),false)
 assert.equal(r.failure,reason);assert.equal(r.closed,prior)
 close(r.J,(n+.5)*s.joules,1e-6)
}
// A tube failure cannot be repaired with a controller chip. Two axes
// require two pickups (or two chip cartridges for a magnetic receiver).
for(const sensor of ['lvdtTube','lvdtChip','lvdtMag']){
 const m=bill('lRover',{sensor,control:'core'})
 const id=sensor==='lvdtTube'?'lvdtTube':'chip'
 Object.assign(m,{sensorWear:1,wear:1,controlWear:.4,dose:23,sensorDose:63,calibration:{T:300}})
 assert.equal(exchangePart(m),id)
 assert.equal(exchangeCount(m,id),2)
 assert.ok(sensorRepair(m,id))
 exchange(m,id)
 assert.equal(m.sensorWear,0);assert.equal(m.sensorDose,0);assert.equal(m.wear,.4)
 assert.equal(m.controlWear,.4);assert.equal(m.dose,23)
 assert.equal(m.calibration,undefined)
 m.sensorWear=.02;m.sensorDose=1
 assert.equal(exchangePart(m),'chip')
 assert.equal(exchangeCount(m,'chip'),1)
 assert.equal(sensorRepair(m,'chip'),false)
 exchange(m,'chip')
 assert.equal(m.controlWear,0);assert.equal(m.dose,0)
 assert.equal(m.sensorWear,.02);assert.equal(m.sensorDose,1)
 // One installed axis. A cancelled pickup must restore the tested
 // winding to the same position in the physical stores queue.
 const w=fixture()
 w.equipment.builder=2;w.equipment.chip=1
 const b=w.metal.builders[1]=bill('lBuilder',{control:'core',sensor})
 w.metal.proven.lBuilder=b.local
 Object.assign(b,{sensorWear:1,wear:1,controlWear:.2,calibration:{T:300},iron:.2})
 w.metal.stock.lvdtTube=1
 const head={serial:76,iron:-.45}
 w.metal.pickups={lvdtTube:[head]}
 const order={action:'local',actor:'builder0',target:'builder1',part:id}
 assert.equal(maintenanceQuote(w,order).sensorRepair,true)
 assert.equal(scheduleMaintenance(w,order),'')
 advanceTicks(w,10)
 assert.equal(cancelMaintenance(w),'')
 assert.deepEqual(w.metal.pickups.lvdtTube,[head])
 assert.equal(w.equipment.chip,1)
 assert.equal(scheduleMaintenance(w,order),'')
 until(w,()=>w.maintenance.count===1)
 assert.equal(b.controlWear,.2);assert.equal(b.sensorWear,0)
 assert.equal(b.calibration,undefined)
 assert.equal(b.iron,id==='chip'?.2:head.iron)
 assert.equal(w.equipment.chip,id==='chip'?0:1)
 assert.equal(w.metal.stock.lvdtTube,id==='chip'?1:0)
}
{
 const m=bill('lBuilder',{sensor:'lvdtTube',control:'chip'})
 m.warm=m.warmJ
 m.sensorWear=m.wear=.79999
 const w={metal:{builders:{0:m},proven:{lBuilder:m.local}},lost:[],cells:[],rovers:[],realism:{wear:true}}
 const s={rates:{loads:[{id:'builder0',kw:1,fraction:.5}]}}
 let until=Infinity
 machineInterval(w,s,t=>{until=Math.min(until,t)})
 close(until,.00001*m.sensorHours*7200)
 machineTick(w,s,until/2,false)
 const saved=JSON.parse(JSON.stringify(s))
 machineTick(w,saved,until,false)
 close(m.sensorWear,.8)
 close(m.controlWear,0)
 assert.equal(exchangePart(m),'lvdtTube')
}
console.log('PASS control assembly, measured cores, matched chips, powered tests, converter lots and relay life')
