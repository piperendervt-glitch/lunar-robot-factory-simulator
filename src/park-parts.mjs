// All quantities are whole packages. The landing manifest also defines
// the hand-over masses of the imported drives and mast sections.
import {metalMass} from './metallurgy.mjs'
import {townCargo} from './town-cargo.mjs'
import {vehicle,vehicleMass,roadPoint} from './rover.mjs'
import {lead} from './site-lead.mjs'
import {MOON,SOIL,blade,wheel} from './physics.mjs'
import {scoopRate,armTime,TOOL_WATTS,CHARGER,EFF} from './realism.mjs'

export const parkBoxCapacity=Math.floor(4*1.46**2*.85*SOIL.rho)
export const parkApproach=t=>({x:t.x,y:t.y+7})
const imports={controller:[2,.008],harness:[1,.004]}
const crate=k=>townCargo[k]||imports[k]
export const parkKg=k=>metalMass[k]||crate(k)[0]
export const partsMass=parts=>Object.entries(parts).reduce((kg,[k,n])=>kg+parkKg(k)*n,0)
export function addParts(out,parts,sign=1){
 for(const [k,n] of Object.entries(parts)){
  out[k]=(out[k]||0)+sign*n
  if(!out[k])delete out[k]
 }
 return out
}
export function parkStages(t){
 const earth=t.cell==='earth',cable=t.metres/100
 const base=earth?{cable,earthFeet:4,earthHub:1}:
  {cable,beam:24,plate:352,bolt:16,wedge:8,column:4,motor:2,gear:2,controller:1,harness:1}
 const beam=earth?{earthWing:1}:{beam:12}
 return {base,mast:earth?{earthMast:20}:{column:64},upper:beam,lower:beam,
  panel:earth?{earthArray:40}:{sailPV:40}}
}
export function parkLoads(parts,room){
 const loads=[]
 for(const [k,n] of Object.entries(parts)){
  const kg=parkKg(k),volume=crate(k)?.[1]??(k==='sailPV'?.025:k==='cable'?.012:kg/SOIL.rho)
  for(let left=n;left>0;){
   let a=loads.at(-1)
   if(!a||a.kg+kg>room+1e-9||a.volume+volume>.25+1e-9){
    a={parts:{},kg:0,volume:0};loads.push(a)
   }
   const units=Math.max(1,Math.min(left,Math.floor((room-a.kg+1e-9)/kg),Math.floor((.25-a.volume+1e-9)/volume)))
   a.parts[k]=(a.parts[k]||0)+units
   a.kg+=kg*units;a.volume+=volume*units;left-=units
  }
 }
 return loads
}
// Stationary, brakes set. The collector empties each stroke directly
// into the winch skip. The skip is suspended, not part of the axle load.
export function parkCut(w,carrier){
 const r=lead(w),m=vehicle(r),c=m.scoop,g=MOON.g
 if(!c.w)return {rate:0,watts:0}
 const weight=((r?vehicleMass(r):m.mass)+carrier)*g
 const hold=m.wheels*wheel(weight/m.wheels,1,m.D,m.b).H
 const force=blade(c.d,c.w),watts=Math.min(TOOL_WATTS,m.pmax)
 if(w.realism?.excavate)return {rate:scoopRate(hold,force,watts,g),watts}
 const speed=c.v*Math.min(1,hold/force)
 return {rate:c.w*c.d*speed*SOIL.rho,watts:force*speed/.8}
}
// Construction uses the same wrist speed as town work. One grip is
// four arm-time units. The winch makes one up/down stroke per panel.
export function liftTime(w,t,phase,index){
 const height=phase==='panel'?30-2*Math.floor(index/4):phase==='mast'?
  (t.cell==='earth'?1.6:2*(index+1)):phase==='upper'?30:10
 const arm=armTime(w),hoist=.6/arm
 if(phase==='base')return 32*arm
 if(phase==='connect'||phase==='repair')return 12*arm
 return 4*arm+2*height/hoist
}
export function parkBill(w,t){
 const r=lead(w),m=vehicle(r),builder=w.metal?.builders?.[0],carrier=builder?.mass||60
 const parts={},stages=parkStages(t)
 let trips=0,seconds=0
 for(const [phase,items] of Object.entries(stages)){
  addParts(parts,items)
  trips+=parkLoads(items,m.cap-carrier).length
  const n=phase==='mast'?(t.cell==='earth'?20:16):phase==='panel'?40:1
  for(let i=0;i<n;i++)seconds+=liftTime(w,t,phase,i)
 }
 seconds+=liftTime(w,t,'connect',0)
 const {rate}=parkCut(w,carrier)
 const kg=partsMass(parts)
 // Nominal round trip on level soil. Include motor limits, the present
 // drive condition and replenishing wheel energy at the dock.
 const road=Math.max(0,t.required-11)
 const mass=(r?vehicleMass(r):m.mass)+carrier
 seconds/=(builder?.speed||1)
 for(const axle of [mass,mass+kg/trips]){
  const q=roadPoint(m,axle,0,w.realism.drive,undefined,r?.machine?.efficiency)
  seconds+=trips*road/q.speed*(1+q.watts/(1000*CHARGER*EFF))
 }
 seconds+=trips*12*armTime(w)+(rate?t.targetSoil/rate:0)
 const duty=(r?.machine?.speed||1)*(1-(r?.damage||0))
 const imported=t.cell==='earth'?kg-parts.cable*parkKg('cable'):6
 return {parts,trips,seconds:duty?seconds/duty:seconds,kg,imported}
}
