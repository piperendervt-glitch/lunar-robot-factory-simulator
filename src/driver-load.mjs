import {dock} from './realism.mjs'
import {dist as distance} from './line-physics.mjs'
import {E_SINTER} from './physics.mjs'
import {PLANT} from './power.mjs'

// The 100 kg rack train goes back empty for every new lift. At the end
// of each lift the laid part carries the train to the new work face.
export function loadTrain(d){
 const j=d.job
 j.phase='out'
 j.load=(j.seg.kg-(d.length?0:130))/j.trips
 j.stored=Math.max(0,j.stored-j.load)
}
export function workLeg(d){
 const j=d.job
 if(!j||j.phase==='deliver')return
 const at=j.at??d.length,span=j.work==='bucket'?0:100
 const end=at+span*j.trip/j.trips,to=at+span*(j.trip+1)/j.trips
 switch(j.phase){
  case 'out':return {from:0,to:end,seconds:60+end/.5,kw:.6}
  case 'lay':return {from:end,to,seconds:j.seg.work*3600/(6*j.trips),kw:6}
  case 'back':return {from:to,to:0,seconds:60+to/.5,kw:.6}
 }
}
// Only pairs wired all the way to the end of the connected line carry
// charging current. Adding an inverter alone supplies no extra power.
export function parallelFeeds(d){
 if(!d.sections?.length)return d.feeds||1
 let n=Infinity
 for(const a of d.sections){
  if(a.broken)break
  n=Math.min(n,a.feeds??d.feeds??1)
 }
 return n===Infinity?0:n
}
export const charger=d=>Math.min(8*parallelFeeds(d),d.switching==='local'?(d.rotaryKW??.35*d.banks*d.length/100):Infinity)
// Loose feed, ingots and machines ride in a shell fired from sieved
// soil. A wall about 3 mm thick grows with the surface of its load.
export const cask=kg=>.3*Math.cbrt(kg)**2
// The largest solid load whose shell still fits within a packed mass.
export function netFor(packed){
 let lo=0,hi=packed
 for(let i=0;i<60;i++){
  const mid=(lo+hi)/2
  if(mid+cask(mid)>packed)hi=mid
  else lo=mid
 }
 return lo
}
// One 42 kg trough of belt, rollers and side rails spans up to 5 m.
export const FEEDER=5
export const feederCount=d=>Math.max(1,Math.ceil(distance(d,dock)/FEEDER-1e-9))
export function feederModules(d){
 const n=feederCount(d)
 return Array.from({length:n},(_,i)=>{
  const f=(i+.5)/n
  return {x:dock.x+(d.x-dock.x)*f,y:dock.y+(d.y-dock.y)*f,length:distance(d,dock)/n}
 })
}
// The buried dock conveyor and the head hoist handle the same 100 kg
// packs as the erector. The empty feeder returns between lifts.
export const liftCount=kg=>Math.ceil(kg/100)
export function loadingSeconds(d,kg){
 const trips=liftCount(kg),oneWay=distance(d,dock)/.25
 return 80*trips+(2*trips-1)*oneWay
}
// The arm needs 40 s to set a pack on the conveyor and the hoist another
// 40 s to push it onto the cart. Where the arm stands within its 40 s.
export const PACK=40
export function packing(d,s){
 if(s?.phase!=='load')return null
 const period=80+2*distance(d,dock)/.25
 const n=Math.min(liftCount(s.kg)-1,Math.floor(s.elapsed/period)),t=(s.elapsed-n*period)/PACK
 return {n,t:Math.min(1,t),kg:Math.min(100,s.kg-100*n),idle:t>=1}
}
export function legFor(d){
 const j=workLeg(d)
 if(j)return j
 const s=d.shot
 if(!s)return
 // The kiln has its own feed. The driver itself is idle meanwhile.
 if(s.phase==='cask')return {kw:0,seconds:s.cask*E_SINTER/(1000*PLANT.print)}
 if(s.phase==='load')return {kw:.5,seconds:loadingSeconds(d,s.kg)}
 if(s.phase==='charge'){
  // A motor-generator controls the firing sequence, the pulse itself
  // is supplied by the distributed banks.
  const kw=charger(d)
  return {kw,seconds:3600*s.energy/kw}
 }
}
export function driverLoads(w,load){
 const d=w.driver
 if(d)load('driver','driver',legFor(d)?.kw||0)
}
