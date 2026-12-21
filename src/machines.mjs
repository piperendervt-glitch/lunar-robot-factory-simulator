// Mass in kg. The ceramic body is cut to drawings for a fixed installed
// weight, leaving less ceramic when the larger controller is specified.
import {motor,gearbox,controllers} from './drives.mjs'
import {elementMass,elementBill,elementOptions,coreControllers,coreIds,lvdt,resolver,pickups} from './elements.mjs'
import {newRelay} from './switchboard.mjs'
import {vitaminMass} from './vitamins.mjs'
export {vitamins} from './vitamins.mjs'

export const options={
 bearing:['earth','slide'],surface:['bare','mixed','coated','solid'],control:['chip','B','C',...Object.keys(coreControllers)],...elementOptions
}
export const defaultDesign={bearing:'earth',surface:'solid',control:'chip',sensor:'earth',contact:'none'}
export const gearIds=['gears','gearsMixed','gearsCoated','gearsSolid']
export const rackIds={standard:'rackStandard',B:'rackB',C:'rackC'}
export const machineNames={
 lRover:['Moon-made mining rover','月で作った採掘ローバー'],lBuilder:['Moon-made builder','月で作った結合ロボット'],
 lBelt:['Moon-made conveyor','月で作ったコンベヤ'],lCoil:['Moon-made winder','月で作った巻線機'],
 lLathe:['Moon-made lathe','月で作った旋盤'],lMre:['Moon-made electrolysis cell','月で作った電解炉'],
 lCast:['Moon-made foundry','月で作った鋳造機'],lEbm:['Moon-made wire printer','月で作った金属プリンタ'],
 lGlass:['Moon-made glass kiln','月で作ったガラス炉'],
 lSieve:['Moon-made sieve','月で作ったふるい'],lFurnace:['Moon-made sintering furnace','月で作った焼結炉'],
 lArm:['Moon-made transfer arm','月で作った移載腕'],lExtruder:['Moon-made extruder','月で作った押出機'],
 lBench:['Moon-made assembly bench','月で作った組立台']
}
export const machineIds=Object.keys(machineNames)
// The nine-design contract remains independent of the installed workshop.
const contractIds=machineIds.slice(0,9)
export const lineIds=machineIds.slice(2)
export const sharedIds=machineIds.slice(9)
// Earth reference mass, built mass, working power excluding controls,
// reference hours, drives, application-specific materials.
const plans={
 lRover:[180,210,.5,3000,2,{wheel:1,pack:1,cameraKit:1}],
 lBuilder:[60,78,.3,2500,1,{cameraKit:1}],
 lBelt:[46,56,.5,6000,1,{}],lCoil:[86,100,1,5000,1,{}],
 lLathe:[90,110,1.5,5000,1,{tool:1}],
 lMre:[190,215,8,3000,1,{lining:1,electrode:1}],
 lCast:[70,90,2,4000,1,{lining:1}],
 lEbm:[180,195,3,4000,1,{electrode:1}],
 lGlass:[150,174,4,3000,1,{lining:1,nozzle:1}],
 lSieve:[160,184,1.5,6000,1,{}],lFurnace:[350,390,8,3000,1,{lining:1}],
 lArm:[60,78,.3,2500,1,{cameraKit:1}],lExtruder:[140,162,3,4000,1,{tool:1}],
 lBench:[110,128,2,5000,1,{}]
}
export const machineSpecs=Object.fromEntries(machineIds.slice(2).map(id=>{
 const [,mass,kw]=plans[id]
 return [id,{mass,kw,lunar:true,print:0,core:0}]
}))
export const componentMass={
 ...elementMass,
 laminations:4,winding:2,motor:6.5,motorSlide:6.5,hardware:2,insulators:1,triode:.004529966826,
 ...Object.fromEntries(gearIds.map(id=>[id,4])),
 ...Object.fromEntries(Object.entries(rackIds).map(([k,id])=>[id,controllers[k].kg])),
 ...Object.fromEntries(machineIds.map(id=>[id,plans[id][1]]))
}
export const role=k=>k==='lBelt'?'belt':k==='lCoil'?'coil':k
const knownMass={...vitaminMass,nozzle:1,wheel:8,tool:1}
const drives={earth:motor(),slide:motor('slide')}
export function bill(id,design=defaultDesign){
 design={...defaultDesign,...design,sensor:design.sensor||(design.control==='direct'?'lvdtChip':'earth')}
 const {bearing,surface,control}=design
 const [earthMass,mass,kw,earthHours,n,extra]=plans[id]
 const engine=drives[bearing],gear=gearbox(surface),computer=controllers[control]||coreControllers[control]
 const extraParts=elementBill(design,n),legacy=!!controllers[control]
 const input={
  [bearing==='slide'?'motorSlide':'motor']:n,
  [gearIds[options.surface.indexOf(surface)]]:n,
  hardware:1,...(legacy?{[rackIds[control]||'chip']:1}:{}),driver:n,seal:1,...extra
 }
 const rows=[]
 const add=(key,kg,local=true)=>{if(kg>0)rows.push({key,kg,local})}
 add('laminations',4*n);add('winding',2*n)
 if(bearing==='earth')add('bearing',.5*n,false)
 else{add('titanium',.4*n);add('lubricant',.1*n,false)}
 const treatment=surface==='solid'?'lubricant':surface==='coated'?'finishKit':null
 add(gearIds[options.surface.indexOf(surface)],(treatment?3.9:4)*n)
 if(treatment)add(treatment,.1*n,false)
 add('hardware',2)
 if(rackIds[control]){
  add(rackIds[control],computer.kg-computer.fittedKg)
  add('cathode',computer.fittedKg,false)
 }
 for(const [key,count] of Object.entries(input))if(knownMass[key])
  add(key,knownMass[key]*count,key==='wheel'||key==='tool')
 Object.assign(input,extraParts.input)
 rows.push(...extraParts.rows)
 input.feed=mass-rows.reduce((sum,r)=>sum+r.kg,0)
 add('feed',input.feed)
 const earth=rows.reduce((sum,r)=>sum+(r.local?0:r.kg),0)
 const efficiency=engine.efficiency*gear.efficiency
 const speed=.8*efficiency*(control==='chip'?1:.92)
 const pickup=pickups[design.sensor],sensorHours=pickup?pickup.hours/n:0
 const controlHours=pickup?Math.min(sensorHours,computer.hours):computer.hours
 const hours=Math.min(engine.hours,gear.hours,controlHours)
 const precision=rows.reduce((sum,r)=>sum+(!r.local&&!['seal','lining','lubricant','finishKit','cathode'].includes(r.key)?r.kg:0),0)
 return {id,design:{...design},input,rows,mass,precision,
  ...(design.contact!=='none'?{relay:newRelay(design.contact,1)}:{}),invalid:control==='direct'&&design.sensor==='earth',
  warmJ:(legacy?computer.warmJ:0)+extraParts.warmJ,heater:(legacy?computer.heater:0)+extraParts.heater,
  controlHours,boardHours:control==='direct'?0:computer.hours,doseLimit:computer.dose,boardHeater:computer.heater,
  ...(pickup?{sensorHours,sensorDoseLimit:pickup.dose,sensorHeater:pickup.heater*n,sensorWear:0,sensorDose:0}:{}),
  local:mass-earth,earth,share:1-earth/mass,
  earthMass,earthHours,leverage:earthMass/earth,speed,hours,kw,efficiency,watts:(legacy?computer.input:0)+extraParts.watts,
  used:0,dose:0,wear:0}
}

// The plug-in board can serve either a pickup or the main controller.
// Keep the service target fixed while the spare is being transported.
const pickupPart=m=>m.design.sensor==='lvdtTube'?'lvdtTube':'chip'
export function sensorRepair(m,part){
 return !!m?.sensorHours&&part===pickupPart(m)&&
  (m.design.control==='direct'||m.sensorWear>(m.controlWear||0))
}
export function exchangeCount(m,part){
 return sensorRepair(m,part)?m.input[m.design.sensor]:m?.input[part]||1
}
// Change the most worn module, including both halves of a paired drive.
// Replacing the motor leaves the gears and board at their measured wear.
export function exchangePart(m){
 if(!m)return null
 const {bearing,surface,control}=m.design
 const motorWear=m.motorWear||0,gearWear=m.gearWear||0
 if(m.relay?.failure)return m.relay.part
 if(m.sensorWear>Math.max(motorWear,gearWear,m.controlWear||0))return pickupPart(m)
 if((m.controlWear||0)>Math.max(motorWear,gearWear)){
  if(['core','coreFe'].includes(control)||control==='direct'&&m.design.sensor!=='lvdtTube')return 'chip'
  return rackIds[control]||coreIds[control]||(control==='direct'?m.design.sensor:'chip')
 }
 if(gearWear>motorWear)return gearIds[options.surface.indexOf(surface)]
 return bearing==='slide'?'motorSlide':'motor'
}
export function exchange(m,part,sensor=sensorRepair(m,part)){
 if(part===m.relay?.part)m.relay=newRelay(part,m.relay.serial+1)
 else if(gearIds.includes(part))m.gearWear=0
 else if(part==='motor'||part==='motorSlide')m.motorWear=0
 else{
  if(sensor){
   m.sensorWear=m.sensorDose=0
   if(!m.boardHours)m.dose=0
  }
  else m.controlWear=m.dose=0
  m.warm=0
  delete m.calibration
 }
 m.shaftWear=Math.max(m.motorWear||0,m.gearWear||0)
 m.wear=Math.min(1,Math.max(m.controlWear||0,m.sensorWear||0,m.shaftWear))
}

// Two gauge positions on the same installed winding. The ground chip stores
// the measured error, not an ideal calibration for the next production lot.
export const inductive=m=>m?.design.sensor?.startsWith('lvdt')
export const canCalibrate=m=>inductive(m)&&(['lvdtChip','lvdtMag'].includes(m.design.sensor)||m.input.chip||['core','coreFe'].includes(m.design.control))
function axis(m,i,T){
 return {iron:m.pickups?.[i]?.iron??m.iron??0,temperature:T,calibration:m.calibration?.axes?.[i]?.iron||0,
  calibratedAt:m.calibration?.T}
}
export function readPosition(m,T=300,i=0){
 const opts=axis(m,i,T)
 const linear=lvdt(4,opts),angle=resolver(Math.PI/4,opts)
 // A direct drive completes the 4 mm stroke by doubling the
 // continuous voltage at its 2 mm reference, without quantisation.
 const stroke=m.design.control==='direct'?2*lvdt(2,opts).volts/.05:linear.mm
 return {mm:linear.error,rad:angle.error,volts:linear.volts,strokeError:stroke-4}
}
export function calibrate(m,T,t){
 // Measure against the mechanical zero and a 4 mm stop with a 0.1 mV reader.
 const axes=[]
 for(let i=0;i<m.input[m.design.sensor];i++){
  const iron=axis(m,i,T).iron
  const read=mm=>Math.round(lvdt(mm,{temperature:T,iron}).volts*1e4)/1e4
  const zero=read(0),volts=read(4)
  const gain=(volts-zero)/.2
  axes.push({volts,zero,iron:Math.max(-1,Math.min(1,(gain-1+.0005*(T-300))/.04))})
 }
 m.calibration={axes,T,t,volts:axes[0].volts}
}
export function division(w){
 let local=0,precision=0
 const sum=m=>{if(m){local+=m.local;precision+=m.precision}}
 for(const [i,r] of w.rovers.entries())if(!w.health?.['rover'+i]?.stripped)sum(r.machine)
 for(const [i,b] of Object.entries(w.metal.builders))if(!w.lost.includes(+i))sum(b)
 for(const c of w.cells)sum(c.machine)
 return {local,precision,ratio:precision?local/precision:null}
}

// The replication boundary is the staffed production set: one of each
// machine, excluding the transport ship and common utility network.
// Credit only the process designs actually built, at their as-built mass.
function coverage(m,ids){
 let mass=0,local=0
 for(const id of ids){
  mass+=componentMass[id]
  local+=m.proven?.[id]||0
 }
 return {closure:local/mass,mass,local}
}
export function lineBill(w){
 const m=w.metal
 const earth=lineIds.reduce((kg,id)=>kg+bill(id,m.design).earth,0)
 return {...coverage(m,lineIds),earth,withRobots:coverage(m,machineIds)}
}
export function replication(w){
 const m=w.metal,{mass,local}=coverage(m,contractIds)
 const start=m.firstCharge
 let capacity=Number(!!w.equipment.mre)
 for(const c of w.cells)if(c.k==='lMre'&&c.machine&&c.machine.wear<1)capacity+=c.machine.speed
 const elapsed=start==null?0:((m.doubled??w.t)-start)/86400
 const days=m.doubled!=null?elapsed:capacity>1?elapsed/(capacity-1):null
 return {closure:local/mass,days,capacity,mass,local,measured:m.doubled!=null}
}
