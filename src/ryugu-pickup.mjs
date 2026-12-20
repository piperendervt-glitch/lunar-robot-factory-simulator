// The landing ledger also records custody. A rover freight tag references
// the pod by expedition number. There is only one copy of its contents.
import {townCargo} from './town-cargo.mjs'
import {podOnGround,townBlocked} from './town-space.mjs'
import {vehicle} from './rover.mjs'
import {movingTool} from './machine-duty.mjs'
import {available} from './reliability.mjs'
import {reservedVehicle} from './teaching.mjs'

export function migratePods(w){
 for(const p of w.ryuguLog?.landings||[]){
  p.podDry??=townCargo.samplePod[0]
  p.podCount??=1
 }
}
export const findPod=(w,id)=>w.ryuguLog?.landings?.find(p=>p.id===id)
export const podMass=p=>p.podDry+p.cargo
export const podJob=r=>r.freight?.pod??r.loading?.pod??r.goal?.pod??r.pausedTrip?.goal?.pod??r.stalled?.pod
export function pickupIssue(w,p,i){
 const r=w.rovers[i]
 if(!Number.isSafeInteger(i)||!r||!p||!podOnGround(p)||!Number.isFinite(podMass(p)))return 'podMissing'
 if(w.rovers.some(a=>podJob(a)===p.id))return 'podClaimed'
 const m=vehicle(r)
 if(!m.arm)return 'podArm'
 if(m.cap<podMass(p))return 'podCap'
 if(!available(w,'rover'+i))return 'podService'
 if(r.load)return 'podFull'
 if(r.retreat||r.pausedTrip||r.remote||r.service||r.serviced||r.recharging||r.hold||r.ramp||r.loading||
    r.installing||r.waitDock||r.unloading||r.freight||r.tools||r.lowered||movingTool(r)||r.operation||
    r.goal||r.dig||r.grade||r.stalled||r.aligning||r.quarry||!i&&w.aiAuto||reservedVehicle(w,i)||
    w.offload?.trip&&w.offload.rover===i||Math.abs(r.v)>.04||Math.abs(r.w)>.04)return 'podBusy'
 return ''
}

// The whole return shell stays clear of the wheels. Use the reach already
// modelled for unloading at the base, with the 8 cm final approach tolerance.
export const pickupReach=1.12
export function collectPod(w,id,i,plan,go){
 const p=findPod(w,id),issue=pickupIssue(w,p,i)
 if(issue)return issue
 const r=w.rovers[i],a=Math.atan2(r.y-p.y,r.x-p.x)
 for(const k of [0,1,-1,2,-2,3,-3,4]){
  const angle=a+k*Math.PI/4
  const x=p.x+(pickupReach-.08)*Math.cos(angle),y=p.y+(pickupReach-.08)*Math.sin(angle)
  if(townBlocked(w,x,y))continue
  const goal={x,y,id:-4,pod:id,tight:true},path=plan(w,r,goal)
  if(path){
   go(w,r,goal,path)
   return ''
  }
 }
 return 'podPath'
}
