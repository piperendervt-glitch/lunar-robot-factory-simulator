// Mass in kg. The ceramic body is cut to drawings for a fixed installed
// weight, leaving less ceramic when the larger controller is specified.
import {motor,gearbox,controllers} from './drives.mjs'
import {vitaminMass} from './vitamins.mjs'
export {vitamins} from './vitamins.mjs'

export const options={
 bearing:['earth','slide'],surface:['bare','mixed','coated','solid'],control:['chip','B','C']
}
export const defaultDesign={bearing:'earth',surface:'solid',control:'chip'}
export const gearIds=['gears','gearsMixed','gearsCoated','gearsSolid']
export const rackIds={standard:'rackStandard',B:'rackB',C:'rackC'}
export const machineNames={
 lRover:['Lunar collector','月産回収車'],lBuilder:['Lunar builder','月産結合ロボット'],
 lBelt:['Lunar conveyor','月産コンベヤ'],lCoil:['Lunar winder','月産巻線機'],
 lLathe:['Lunar lathe','月産旋盤'],lMre:['Lunar electrolysis cell','月産電解炉'],
 lCast:['Lunar foundry','月産鋳造機'],lEbm:['Lunar wire printer','月産金属プリンタ'],
 lGlass:['Lunar glass kiln','月産ガラス炉']
}
export const machineIds=Object.keys(machineNames)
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
 lGlass:[150,174,4,3000,1,{lining:1,nozzle:1}]
}
export const machineSpecs=Object.fromEntries(machineIds.slice(2).map(id=>{
 const [,mass,kw]=plans[id]
 return [id,{mass,kw,lunar:true,print:0,core:0}]
}))
export const componentMass={
 laminations:4,winding:2,motor:6.5,motorSlide:6.5,hardware:2,insulators:1,triode:.004529966826,
 ...Object.fromEntries(gearIds.map(id=>[id,4])),
 ...Object.fromEntries(Object.entries(rackIds).map(([k,id])=>[id,controllers[k].kg])),
 ...Object.fromEntries(machineIds.map(id=>[id,plans[id][1]]))
}
export const role=k=>k==='lBelt'?'belt':k==='lCoil'?'coil':k
const knownMass={...vitaminMass,nozzle:1,wheel:8,tool:1}
const drives={earth:motor(),slide:motor('slide')}
export function bill(id,design=defaultDesign){
 const {bearing,surface,control}=design
 const [earthMass,mass,kw,earthHours,n,extra]=plans[id]
 const engine=drives[bearing],gear=gearbox(surface),computer=controllers[control]
 const input={
  [bearing==='slide'?'motorSlide':'motor']:n,
  [gearIds[options.surface.indexOf(surface)]]:n,
  hardware:1,[rackIds[control]||'chip']:1,driver:n,sensor:n,seal:1,...extra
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
 if(control!=='chip'){
  add(rackIds[control],computer.kg-computer.fittedKg)
  add('cathode',computer.fittedKg,false)
 }
 for(const [key,count] of Object.entries(input))if(knownMass[key])
  add(key,knownMass[key]*count,key==='wheel'||key==='tool')
 input.feed=mass-rows.reduce((sum,r)=>sum+r.kg,0)
 add('feed',input.feed)
 const earth=rows.reduce((sum,r)=>sum+(r.local?0:r.kg),0)
 const efficiency=engine.efficiency*gear.efficiency
 const speed=.8*efficiency*(control==='chip'?1:.92)
 const hours=Math.min(engine.hours,gear.hours,computer.hours)
 return {id,design:{...design},input,rows,mass,local:mass-earth,earth,share:1-earth/mass,
  earthMass,earthHours,leverage:earthMass/earth,speed,hours,kw,efficiency,watts:computer.input,
  used:0,dose:0,wear:0}
}

// Change the most worn module, including both halves of a paired drive.
// Replacing the motor leaves the gears and board at their measured wear.
export function exchangePart(m){
 if(!m)return null
 const {bearing,surface,control}=m.design
 const motorWear=m.motorWear||0,gearWear=m.gearWear||0
 if((m.controlWear||0)>Math.max(motorWear,gearWear))return rackIds[control]||'chip'
 if(gearWear>motorWear)return gearIds[options.surface.indexOf(surface)]
 return bearing==='slide'?'motorSlide':'motor'
}
export function exchange(m,part){
 if(gearIds.includes(part))m.gearWear=0
 else if(part==='motor'||part==='motorSlide')m.motorWear=0
 else{m.controlWear=m.dose=m.warm=0}
 m.shaftWear=Math.max(m.motorWear||0,m.gearWear||0)
 m.wear=Math.min(1,Math.max(m.controlWear||0,m.shaftWear))
}

// The replication boundary is the staffed production set: one of each
// machine, excluding the transport ship and common utility network.
// Credit only the process designs actually built, at their as-built mass.
export function replication(w){
 const m=w.metal
 let mass=0,local=0
 for(const id of machineIds){
  mass+=componentMass[id]
  local+=m.proven?.[id]||0
 }
 const start=m.firstCharge
 let capacity=Number(!!w.equipment.mre)
 for(const c of w.cells)if(c.k==='lMre'&&c.machine&&c.machine.wear<1)capacity+=c.machine.speed
 const elapsed=start==null?0:((m.doubled??w.t)-start)/86400
 const days=m.doubled!=null?elapsed:capacity>1?elapsed/(capacity-1):null
 return {closure:local/mass,days,capacity,mass,local,measured:m.doubled!=null}
}
