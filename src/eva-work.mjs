import {dock} from './realism.mjs'
import {maintenanceAccess,exchangeKg,maintenanceState} from './maintenance.mjs'
import {replacePart} from './reliability.mjs'
import {ground,excavate,paved} from './terrain.mjs'
import {onDeck} from './building-space.mjs'
import {canCalibrate,calibrate} from './machines.mjs'
import {toolSeconds} from './eva-physics.mjs'
import {metres,footRoute} from './eva-walk.mjs'
import {record} from './incidents.mjs'

const vehicle=(w,id)=>id.startsWith('rover')?w.rovers[Number(id.slice(5))]:null
const hatch=(w,id)=>w.habitats.find(h=>'habitat'+h.id===id)
// A collector parked at the intake blocks its transfer drawer. Pull the
// shared spares rack out through the adjacent core service hatch instead.
export const partsPort=w=>w.rovers.some(r=>metres(r,dock)<1.02)?maintenanceAccess(w,'core',dock):dock
const atStore=(w,e)=>metres(e,partsPort(w))<=.98
const point=(w,id)=>vehicle(w,id)||hatch(w,id)||maintenanceAccess(w,id,dock)
const reach=id=>id.startsWith('rover')?1.39:id.startsWith('habitat')?1.75:.98
function canReach(w,e,id){
 const pos=point(w,id)
 if(!pos||metres(e,pos)>reach(id))return false
 const z=pos.z??ground(pos.x,pos.y,w)
 return z-e.z>=-.55&&z-e.z<1.8
}
function serviceable(w,id){
 const r=vehicle(w,id),j=w.maintenance?.active
 if(w.health?.[id]?.stripped||j?.actor===id||j?.target===id)return false
 return !r||!(r.v||r.goal||r.service||r.remote||r.hold||r.ramp||r.dig||r.grade||r.serviced||r.unloading||r.loading)
}
export function evaTargets(w){
 const jobs=[]
 for(const id of [...w.rovers.map((_,i)=>'rover'+i),'sieve','furnace','radiator','solar1','solar2']){
  const r=vehicle(w,id),h=w.health?.[id]
  if(!r&&!h||h?.stripped)continue
  const {x,y}=point(w,id)
  // The collector's replaceable blade exists even with wear switched off.
  const keys=new Set([...(r?['blade']:[]),...Object.keys(h?.parts||{})])
  for(const part of keys)if(part!=='board'&&exchangeKg[part])
   jobs.push({target:id,part,kg:exchangeKg[part],x,y})
 }
 return jobs
}
function pick(w,choice){
 const all=evaTargets(w)
 return choice?.target?all.find(q=>q.target===choice.target&&q.part===choice.part):all[0]
}
export function nearest(w,e,calibration=false){
 const list=[...new Set(evaTargets(w).map(q=>q.target)),...w.habitats.map(h=>'habitat'+h.id)]
 return list.filter(id=>canReach(w,e,id)&&(!calibration||canCalibrate(vehicle(w,id)?.machine)))
  .sort((a,b)=>metres(e,point(w,a))-metres(e,point(w,b)))[0]||''
}
const durations={pickup:12,inspect:24,replace:120,calibrate:80,patch:45,rise:12,sample:30}
const sampleSite=(w,e)=>!onDeck(e.x,e.y,w)&&!paved(w,e.x,e.y)&&Math.abs(ground(e.x,e.y,w)-e.z)<.02
export function startWork(w,e,action,choice){
 if(!Object.hasOwn(durations,action))return 'invalid'
 if(!!e.fallen!==(action==='rise')||e.task)return 'busy'
 if(!e.suit.kwh&&action!=='rise')return 'power'
 let load,target=''
 if(action==='pickup'){
  if(!atStore(w,e))return 'range'
  if(!e.part){
   load=pick(w,choice)
   if(!load)return 'invalid'
   if(w.spares<load.kg)return 'spares'
  }
 }else if(action==='sample'){
  if(!sampleSite(w,e)||e.sample>=1)return 'site'
 }else if(action==='patch'){
  if(!e.suit.damage||!e.suit.patch){
   const h=w.habitats.find(p=>p.hole&&p.patch&&!p.broken&&!p.repair&&canReach(w,e,'habitat'+p.id))
   if(!h)return 'state'
   target='habitat'+h.id
  }
 }else if(action!=='rise'){
  if(choice?.target&&!evaTargets(w).some(job=>job.target===choice.target))return 'invalid'
  target=action==='replace'?e.part?.target:action==='inspect'&&choice?.target?choice.target:nearest(w,e,action==='calibrate')
  if(!target||!canReach(w,e,target))return 'range'
  if(!serviceable(w,target))return 'busy'
 }
 const left=toolSeconds(action==='patch'&&target?180:durations[action],e.exertion)
 e.task={action,left,duration:left,target,load:load||null,stage:0}
 e.move={x:0,y:0};e.error=''
 return ''
}
export function assignWork(w,e,value){
 const action=typeof value==='string'?value:value?.action
 if(!['replace','inspect','sample'].includes(action))return 'invalid'
 const job=e.part||pick(w,value)
 if(action!=='sample'&&!job)return 'missing'
 if(e.part&&action==='replace'&&value?.target&&(e.part.target!==value.target||e.part.part!==value.part))return 'busy'
 if(action==='replace'&&!e.part&&w.spares<job.kg)return 'spares'
 const pickup=action==='replace'&&!e.part
 const target=pickup?partsPort(w):action==='sample'?null:point(w,job.target)
 const route=target?footRoute(w,e,target,pickup?.98:reach(job.target)): []
 if(!route)return 'blocked'
 if(!route.length){
  const err=startWork(w,e,pickup?'pickup':action,job)
  if(err)return err
 }
 e.auto=action;e.route=route;e.choice=job||null;e.move={x:0,y:0};e.error=''
 return ''
}
// The old cartridge stays captured until the coupler changes over.
// A cancellation releases the clamp but leaves the part with its wearer.
export function advanceCoupler(w,e){
 const t=e.task,{target}=t,h=w.health?.[target],part=e.part.part
 if(!canReach(w,e,target)||!serviceable(w,target))return 'range'
 const socket=h?.parts[part]
 if(!t.stage){
  t.serial=socket?.serial||0
  e.inspection={target,t:w.t,wear:socket?.wear||0,hole:false}
  if(h)h.inspected=w.t
 }else{
  if((socket?.serial||0)!==t.serial)return 'state'
  t.clamped=e.part.kg
 }
 t.stage++
 return ''
}
function commit(w,e,t){
 const {action,target,load}=t,h=w.health?.[target],room=hatch(w,target),r=vehicle(w,target)
 if(target&&(!canReach(w,e,target)||!serviceable(w,target)))return 'range'
 if(action==='pickup'){
  if(!atStore(w,e))return 'range'
  if(load&&w.spares<load.kg)return 'spares'
  w.spares+=load?-load.kg:e.part.kg
  w.fixedRev=-1;e.part=load
 }else if(action==='sample'){
  if(!sampleSite(w,e))return 'site'
  excavate(w,{x:e.x,y:e.y},.25,.17)
  e.sample+=.25;e.z=ground(e.x,e.y,w)
 }else if(action==='patch'){
  if(room){
   if(!room.patch||!room.hole||room.repair||room.broken)return 'state'
   room.patch=room.hole=false;room.puncture='';room.wear=0
  }else{
   e.suit.patch=false;e.suit.damage=e.suit.grit=0
  }
 }else if(action==='rise'){
  e.fallen=e.machineHit=false;e.fallSeconds=0
 }else if(action==='inspect'){
  const q=h||room||r
  q.inspected=w.t
  if(h)h.inspection={dust:h.dust,wear:Object.fromEntries(Object.entries(h.parts).map(([k,v])=>[k,v.wear]))}
  e.inspection={target,t:w.t,wear:h?.worst||room?.wear||0,hole:!!room?.hole}
 }else if(action==='calibrate'){
  if(!canCalibrate(r?.machine))return 'state'
  calibrate(r.machine,w.temp,w.t)
 }else if(action==='replace'){
  const {part,kg}=e.part
  if(t.clamped!==kg||t.serial!==(h?.parts[part]?.serial||0))return 'state'
  if(h?.parts[part]){
   if(!replacePart(w,target,part))return 'state'
  }else if(part!=='blade'||!r)return 'state'
  if(part==='blade'||part==='lining'){
   if(h)h.localPart=0
   if(r?.metal)delete r.metal.blade
  }
  if(part==='wheels'&&r?.metal)delete r.metal.wheel
  const m=maintenanceState(w)
  m.count++;m.seconds+=t.duration;m.spares+=kg
  m.scrap.push({x:e.x,y:e.y,z:e.z,kg,target,part,t:w.t})
  Object.assign(record(w,'maintained',target,action,t.duration),{part,actor:'eva',action,spares:kg})
  e.part=null;w.crew.replacements++
 }
 return ''
}
export function finishWork(w,e){
 const task=e.task
 e.task=null
 const err=commit(w,e,task)
 if(!err&&task.action==='pickup'&&e.auto==='replace')return assignWork(w,e,'replace')
 e.auto=''
 if(!err)record(w,'evaDone',e.person,task.action)
 return err
}
