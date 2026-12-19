// Machine service is sampled before work begins. Only scalar origins
// and stable installation ids cross a save or worker boundary.
import {controllers,gearbox,motor} from './drives.mjs'
import {record} from './incidents.mjs'

export function machineSpeed(m){
 if(!m)return 1
 return m.wear>=1||(m.warm||0)<controllers[m.design.control].warmJ?0:m.speed
}
// The traction and handling electronics, unlike the battery charger
// and lamps, draw power only while carrying out a movement or a stroke.
export const roverActive=r=>!!(!r.recharging&&!r.serviced&&!r.waitDock&&
 (r.goal||r.dig||r.grade||r.hold||r.ramp||r.v||r.w||r.loading||r.installing||r.unloading||
  r.service&&!r.stalled))

// The actuator runs only after start-up. The controller also ages while
// heating. Ionising dose accumulates even at an open breaker. Keep drive
// and board wear separate: radiation cannot seize a gear.
function sample(w,s,until,kind,index,m,supply){
 if(m.wear>=1)return
 const id=kind+index,control=controllers[m.design.control]
 const warm=m.warm||0,needed=control.warmJ
 const rate=s.dose?.coreRate||0
 if(!supply&&!warm&&!rate)return
 const drive=supply&&warm>=needed?supply:0
 const heater=supply*m.watts
 if(heater&&warm<needed)until((needed-warm)/heater)
 const wear=w.realism.wear,life=w.realism.life||wear&&needed>0
 const motorRate=wear?drive/motor(m.design.bearing).hours:0
 const gearRate=wear?drive/gearbox(m.design.surface).hours:0
 const board=(life?supply/control.hours:0)+rate/control.dose
 const threshold=m.wear<.8?.8:1
 const engine=m.motorWear||0,gear=m.gearWear||0,electronic=m.controlWear||0
 if(motorRate)until(3600*(threshold-engine)/motorRate)
 if(gearRate)until(3600*(threshold-gear)/gearRate)
 if(board)until(3600*(threshold-electronic)/board)
 ;(s.machines??=[]).push({id,kind,index,warm,needed,heater,drive,motorRate,gearRate,engine,gear,electronic,
  life,controlHours:control.hours,doseLimit:control.dose,used:m.used,dose:m.dose,
  core:w.coreDose||0,wear:m.wear,supply})
}

export function machineInterval(w,s,until){
 const metal=w.metal
 if(!metal?.proven||!Object.keys(metal.proven).length)return
 const power=id=>{
  const l=s.rates.loads.find(a=>a.id===id)
  if(!l?.kw)return 0
  // The door cooling loop reduces the line duty before grid allocation.
  return l.fraction*(l.kind==='belt'||l.kind==='coil'?s.rates.cool??1:1)
 }
 for(let i=0;i<w.rovers.length;i++){
  const r=w.rovers[i]
  if(!r.machine||w.health?.['rover'+i]?.stripped)continue
  const light=s.rates.lights.rovers[i]
  sample(w,s,until,'rover',i,r.machine,roverActive(r)&&!light.standby?light.supply:0)
 }
 for(const key in metal.builders){
  const i=Number(key)
  if(!w.lost.includes(i))sample(w,s,until,'builder',i,metal.builders[key],power('builder'+i))
 }
 for(const c of w.cells)if(c.machine)sample(w,s,until,'cell',c.id,c.machine,power('cell'+c.id))
}

export function machineTick(w,s,dt,end){
 if(!s.machines)return
 for(const a of s.machines){
  const m=a.kind==='rover'?w.rovers[a.index].machine:a.kind==='builder'?w.metal.builders[a.index]:
   w.cells.find(c=>c.id===a.index)?.machine
  if(!m)continue
  const additional=Math.max(0,(w.coreDose||0)-a.core)
  m.dose=a.dose+additional
  m.used=a.used+a.drive*dt/3600
  // Cold restart after a full supply interruption. warm is the metered
  // energy of the current start sequence, not stored or recoverable heat.
  m.warm=a.heater?Math.min(a.needed,a.warm+a.heater*dt):0
  m.motorWear=a.engine+a.motorRate*dt/3600
  m.gearWear=a.gear+a.gearRate*dt/3600
  m.shaftWear=Math.max(m.motorWear,m.gearWear)
  m.controlWear=a.electronic+(a.life?a.supply*dt/(3600*a.controlHours):0)+additional/a.doseLimit
  m.wear=Math.min(1,Math.max(m.shaftWear,m.controlWear))
  if(!end)continue
  const detail=m.shaftWear>=m.controlWear?'drive':'board'
  if(m.wear>=1-1e-12){
   m.wear=1
   record(w,'failure',a.id,detail,m.used)
  }else if(a.wear<.8&&m.wear>=.8)record(w,'wearWarning',a.id,detail,m.used)
 }
}
