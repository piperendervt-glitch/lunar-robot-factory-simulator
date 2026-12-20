// The long-run estimate assumes the specified number of successful cuts.
// The shorter reference experiment uses the actual actuator/thermal clocks.
// Neither writes to a mission or schedules orders on behalf of a player.
import {craftLoad} from './ryugu-craft.mjs'
import {payloadCapacity} from './ryugu-flight.mjs'
import {products,createSurface,enqueue,advanceSurface,surfacePower} from './ryugu-surface.mjs'
import {transfer,DAY} from './ryugu-orbit.mjs'
import {WORLD,lightAt} from './ryugu-world.mjs'
import {bill} from './machines.mjs'

export const comparisonLeg=transfer(1887*DAY,250,true)

// Equal-duration samples. Night is the interval below the local horizon.
// Zero output in daylight (shadow, tracker load) counts in the day mean.
export function daylightStats(samples,seconds){
 let night=0,peak=0,total=0
 for(const {solar,elevation} of samples){
  if(elevation<=0){night++;continue}
  peak=Math.max(peak,solar)
  total+=solar
 }
 return {peak,mean:total/(samples.length-night||1),night:seconds*night/samples.length}
}
export function arrivalSun(time,kit,assumptions){
 const s=createSurface({time,mass:kit.launchMass,fuel:kit.tank,kit,assumptions})
 const {solar:watts,au}=surfacePower(s)
 const count=Math.ceil(WORLD.period/60)
 const samples=Array.from({length:count},(_,i)=>{
  s.t=time+(i+.5)*WORLD.period/count
  return surfacePower(s)
 })
 return {watts,au,period:WORLD.period,...daylightStats(samples,WORLD.period)}
}
export function craftEstimate(o,backLeg,load=craftLoad(o)){
 if(load.err)return {err:load.err,cargo:0,carbon:0,trips:Infinity}
 const {kit,craft,reserve}=load
 const capacity=Math.max(0,payloadCapacity(reserve,(backLeg||comparisonLeg).dv,kit))
 const perCut=Math.min(kit.oven,kit.bag,90)/.9
 let raw=0,remaining=kit.bin
 if(kit.claw)for(let i=0;i<craft.cuts&&remaining>1e-8;i++){
  const caught=Math.min(remaining,perCut*.9)
  raw+=caught
  remaining-=products(caught).residue
 }
 const made=products(raw),sample=products(Math.min(raw,capacity/products(1).cargo))
 const retained=Math.min(made.cargo,kit.pod)
 return {...sample,trips:Math.ceil(100/sample.carbon),made:made.cargo,capacity,kg:raw/.9,perCut,
  residue:made.residue,vented:made.cargo-retained,remaining:Math.max(0,retained-sample.cargo)}
}

export function referencePlan(q){
 const {kit,craft}=q
 const kg=Math.min(kit.oven,kit.bag,90)/.9
 const orders=[{action:'touch',speed:.02},{action:'grip',id:691}]
 for(let i=0;i<Math.min(15,craft.cuts);i++){
  if(i)orders.push({action:'open'})
  orders.push({action:'mine',kg},{action:'seal'},{action:'heat',temperature:900,seconds:DAY,watts:kit.mirror?0:100})
 }
 return orders
}

// A full battery at local sunset. Test a whole dark interval, retaining
// actual temperatures, power cuts, aging, heater and recovery behaviour.
export function nightCheck(init){
 const p={lat:0,lon:0,z:0}
 let t=init.time
 const before=t+WORLD.period*2
 while(t<before&&lightAt(p,t).up<=0)t+=60
 while(t<before&&lightAt(p,t).up>0)t+=60
 const s=createSurface({...init,time:t})
 s.z=0;s.phase='landed'
 const start=t
 let outage=false
 while(t<before&&lightAt(p,t).up<=0){
  t+=60
  advanceSurface(s,t)
  if(s.blackout||s.failure)outage=true
 }
 advanceSurface(s,t,true)
 return {ok:!outage&&!s.blackout&&!s.failure,seconds:t-start,battery:s.battery}
}

let last
export function dayCheck(q,t,w){
 const key=JSON.stringify([q.mass,q.kit,q.craft.cuts,t,w.realism,w.winter?.assumptions,w.ryuguRobot,w.driver?.robot])
 if(last?.key===key)return last.result
 const machine=q.kit.earth?null:[w.ryuguRobot,w.driver?.robot].find(m=>m?.id===q.base)||bill(q.base)
 const init={time:t,mass:q.mass,fuel:q.attitude,gear:q.gear,mirror:q.mirror,kit:q.kit,machine,
  realism:{...w.realism,meteor:false},assumptions:w.winter?.assumptions}
 const s=createSurface(init)
 enqueue(s,referencePlan(q))
 advanceSurface(s,t+DAY,true)
 const kg=Object.values(s.pits).reduce((a,b)=>a+b,0)
 const result={kg,night:nightCheck(init),cargo:s.cargo,failure:s.failure}
 last={key,result}
 return result
}
