// Machine service is sampled before work begins. Only scalar origins
// and stable installation ids cross a save or worker boundary.
import {inductive,readPosition} from './machines.mjs'
import {gearbox,motor} from './drives.mjs'
import {pulse} from './switchboard.mjs'
import {record} from './incidents.mjs'

export function machineSpeed(m,T=300){
 if(!m)return 1
 if(m.wear>=1||(m.warm||0)<m.warmJ||m.relay&&(!m.relay.closed||m.relay.pending))return 0
 if(!inductive(m))return m.speed
 // Re-index a 4 mm stroke after an over/undershoot.
 const first=readPosition(m,T)
 const second=m.input[m.design.sensor]>1?readPosition(m,T,1):first
 return m.speed*4/(4+Math.max(Math.abs(first.strokeError),Math.abs(second.strokeError)))
}
// The traction and handling electronics, unlike the battery charger
// and lamps, draw power only while carrying out a movement or a stroke.
export const movingTool=r=>!!(r.tipping||r.aligning||(r.lift||0)!==Number(!!r.lowered))
export const roverActive=r=>!!(!r.recharging&&!r.serviced&&!r.waitDock&&
 (movingTool(r)||r.goal||r.dig||r.grade||r.hold||r.ramp||r.v||r.w||r.loading||r.installing||r.unloading||
  r.service&&!r.stalled))

// The actuator runs only after start-up. The controller also ages while
// heating. Ionising dose accumulates even at an open breaker. Keep drive
// and board wear separate: radiation cannot seize a gear.
function sample(w,s,until,kind,index,m,supply){
 if(m.wear>=1)return
 const id=kind+index
 const warm=m.warm||0,needed=m.warmJ
 const rate=s.dose?.coreRate||0
 if(!supply&&!warm&&!rate)return
 const switching=!!(supply&&m.relay?.pending)
 if(m.relay&&!m.relay.closed&&!switching)supply=0
 if(switching)until(1/30)
 const drive=supply&&!switching&&warm>=needed&&(!m.relay||m.relay.closed)?supply:0
 const heater=switching?0:supply*m.watts
 if(heater&&warm<needed)until((needed-warm)/heater)
 const wear=w.realism.wear
 const life=!switching&&(w.realism.life||wear&&m.boardHeater>0)
 const sensorLife=!switching&&(w.realism.life||wear&&m.sensorHeater>0)
 const motorRate=wear?drive/(m.motorHours??motor(m.design.bearing).hours):0
 const gearRate=wear?drive/gearbox(m.design.surface).hours:0
 const board=m.boardHours?(life?supply/m.boardHours:0)+rate/m.doseLimit:0
 const pickup=m.sensorHours?(sensorLife?supply/m.sensorHours:0)+rate/m.sensorDoseLimit:0
 const threshold=m.wear<.8?.8:1
 const engine=m.motorWear||0,gear=m.gearWear||0,electronic=m.controlWear||0
 if(motorRate)until(3600*(threshold-engine)/motorRate)
 if(gearRate)until(3600*(threshold-gear)/gearRate)
 if(board)until(3600*(threshold-electronic)/board)
 if(pickup)until(3600*(threshold-m.sensorWear)/pickup)
 ;(s.machines??=[]).push({id,kind,index,warm,needed,heater,switching,drive,motorRate,gearRate,engine,gear,electronic,
  life,boardHours:m.boardHours,doseLimit:m.doseLimit,used:m.used,dose:m.dose,
  ...(m.sensorHours?{sensorLife,sensorHours:m.sensorHours,sensorDose:m.sensorDose,sensorWear:m.sensorWear,
   sensorDoseLimit:m.sensorDoseLimit}:{}),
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
  const site=w.lineWork?.park&&w.lineWork.who===i&&w.lineWork.phase==='assemble'
  if(!w.lost.includes(i))sample(w,s,until,'builder',i,metal.builders[key],power(site?'parkBuild':'builder'+i))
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
  if(end&&a.switching)pulse(m.relay,a.supply,m.relay.pending)
  m.warm=a.switching?a.warm:a.heater?Math.min(a.needed,a.warm+a.heater*dt):0
  m.motorWear=a.engine+a.motorRate*dt/3600
  m.gearWear=a.gear+a.gearRate*dt/3600
  m.shaftWear=Math.max(m.motorWear,m.gearWear)
  if(a.boardHours)m.controlWear=a.electronic+(a.life?a.supply*dt/(3600*a.boardHours):0)+additional/a.doseLimit
  if(a.sensorHours){
   m.sensorDose=a.sensorDose+additional
   m.sensorWear=a.sensorWear+(a.sensorLife?a.supply*dt/(3600*a.sensorHours):0)+additional/a.sensorDoseLimit
  }
  const electronics=Math.max(m.controlWear||0,m.sensorWear||0)
  m.wear=Math.min(1,Math.max(m.shaftWear,electronics))
  if(!end)continue
  const detail=m.shaftWear>=electronics?'drive':'board'
  if(m.wear>=1-1e-12){
   m.wear=1
   record(w,'failure',a.id,detail,m.used)
  }else if(a.wear<.8&&m.wear>=.8)record(w,'wearWarning',a.id,detail,m.used)
 }
}
