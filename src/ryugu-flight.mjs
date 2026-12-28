// Disposable Earth upper stage and a separately fuelled lunar sample pod.
// Quantities in kg, seconds, m/s. No inventory mutations in quotes.
import {MOON,G0,SUPPLY,SOLAR,mission} from './physics.mjs'
import {RECEIVER} from './rover.mjs'
import {rocketFuel,hydroPlan} from './port-physics.mjs'
import {driverShot,driverSpeed,driverPrediction,driverFlight} from './driver-physics.mjs'
import {driverStructure} from './driver-structure.mjs'
import {liftCount} from './driver-load.mjs'
import {launchCost} from './economy.mjs'
import {townCargo} from './town-cargo.mjs'
import {componentMass} from './machines.mjs'
import {metalMass} from './metallurgy.mjs'
import {transfer,DAY,maxAu} from './ryugu-orbit.mjs'
import {craftLoad,launchBraces} from './ryugu-craft.mjs'

export const podDry=townCargo.samplePod[0],attitude=2,trim=50
export const upperTank=1800
// Shared with the landed package. The radio budget includes the average
// cost of transmitting reports. The cryocooler protects the propellant.
export const cruiseLoad=25+RECEIVER
export const cruisePower=au=>SOLAR*.4*.2/au**2
const inbound=Math.sqrt(MOON.mu*(2/60e6+1/mission().incoming.a))
export const payloadCapacity=(reserve,dv,kit)=>Math.min(kit?.pod??5,reserve/Math.expm1((dv+trim)/(420*G0))-(kit?.podDry??podDry))
export function podBudget(cargo,dv,kit){
 return rocketFuel((kit?.podDry??podDry)+cargo,dv+trim,420)
}
// Work backwards. Fuel for later impulses is part of the accelerated mass.
export function returnBurns(cargo,leg,kit){
 const dry=(kit?.podDry??podDry)+cargo
 const descent=rocketFuel(dry,leg.descent,420)
 const capture=rocketFuel(dry+descent,leg.capture,420)
 const departure=rocketFuel(dry+descent+capture,leg.departure+trim,420)
 return {departure,capture,descent}
}
// The launcher intercepts the Earth stage at 60,000 km, not at the
// muzzle. Use the residual speed there rather than subtracting rail speed
// from a surface impulse. Hyperbolic excess and launcher are aligned.
export const atIntercept=excess=>Math.hypot(excess,Math.sqrt(2*MOON.mu/60e6))
const stageDry=100,stageIsp=342,afterTrim=.996
export function upperBudget(kg,dv,match){
 const dry=stageDry, fuel=rocketFuel(dry+kg,dv,stageIsp)
 const positioning=rocketFuel(dry+fuel,match,stageIsp)
 const tli=(dry+fuel+positioning)/afterTrim
 return {dry,fuel,positioning,tli}
}
// Undo positioning first. Only fuel left after rendezvous can accelerate
// the robot. The Earth launcher's load excludes the lunar robot itself.
export function upperLimit({dv,match}){
 const wet=Math.min(stageDry+upperTank,SUPPLY.large.tli*afterTrim)
 const remaining=wet*Math.exp(-match/(G0*stageIsp))-stageDry
 return Math.max(0,remaining/rocketFuel(1,dv,stageIsp)-stageDry)
}
// The comparison table, the booked shot and ordinary cargo all use the
// actual bucket and installed banks. No projection can reinforce a bay.
export function expeditionShot(w,kg,g){
 const d=w.driver
 const shot=driverShot({target:'asteroid',kg,g,line:d,built:d?.length||0,banks:d?.banks||1,
  switching:d?.switching,storage:d?.storage,pitch:d?.pitch})
 if(d?.length&&shot.total<=d.length+1e-8)
  shot.structure=driverStructure(w,d,d.sections,shot)
 return shot
}
export function expeditionPlan(w,o){
 if(!o||!['driver','lander'].includes(o.route)||!['mirror','gear'].every(k=>typeof o[k]==='boolean')||
  typeof o.brace!=='boolean'&&o.braces==null||!Number.isFinite(launchBraces(o))||
  ![o.day,o.days,o.g,o.reserve].every(Number.isFinite)||!Number.isInteger(o.day)||o.day<0||o.day>1e6||
  !Number.isInteger(o.days)||o.days<60||o.days>730||o.reserve<0||!o.craft&&o.reserve>100||o.g<=0)return {err:'invalid'}
 const selected=o.craft?craftLoad(o):null
 if(selected?.err)return selected
 const {route,gear,mirror,reserve,g}=o,rail=route==='driver',braces=launchBraces(o),brace=braces>0
 const out=transfer(o.day*DAY,o.days)
 if(!out)return {err:'orbit'}
 const parts={surveyPack:1,samplePod:1,processor:1}
 if(gear)parts.rockClaw=1
 if(brace)parts.launchBrace=braces
 const imports=Object.keys(parts).reduce((n,k)=>n+parts[k]*townCargo[k][0],0)
 const local=componentMass.lBuilder+metalMass.pv+(mirror?metalMass.reflector:0)
 const mass=selected?.mass??local+imports+attitude+reserve
 const rating=30+90*braces
 let shot,interceptSpeed,lead=3600,injection=out.capture,match=927.8964,err=''
 const ascent=hydroPlan(0,w.economy,mass)
 const extra=rail?0:ascent.up-hydroPlan(0,w.economy).up
 if(rail){
  const d=w.driver
  shot=expeditionShot(w,mass,g)
  Object.assign(shot,{braces,rating,lifts:liftCount(mass)})
  err=!d?.length?'missing':shot.err
  if(shot.payloadG>rating)err='load'
  const fits=d?.length&&shot.total<=d.length+1e-8
  if(fits&&!w.terrain.estimated)shot.prediction=driverPrediction(w,d,shot)
  // Quote the 60,000 km intercept even if a local obstacle is predicted.
  // The impact prediction remains visible and still governs actual flight.
  const nominal=shot.prediction?.nominal
  const a=nominal?.capture?nominal:fits?driverFlight(w,d,shot,0,0,0,false):null
  lead=(a?.time||48000)+(shot.release||0)
  const speed=a?.arrival||Math.hypot(Math.sqrt(driverSpeed.asteroid**2-MOON.vEscape**2),Math.sqrt(2*MOON.mu/60e6))
  interceptSpeed=speed
  injection=Math.abs(atIntercept(out.moonExcess)-speed)
  match=inbound+speed
 }else if(mass>SUPPLY.small.cargo-(ascent.dry-SUPPLY.small.dry))err='mass'
 const dv=injection+trim+out.arrival
 const upper=upperBudget(mass,dv,match)
 const tier=['small','medium','large'].find(k=>SUPPLY[k].tli>=upper.tli)
 const fee=tier?launchCost(SUPPLY[tier],w.economy)+(65+.018*(upper.fuel+upper.positioning))*w.economy.multipliers.price:0
 const start=(out.start*30-Math.ceil(lead*30))/30
 if(!tier||upper.fuel+upper.positioning>upperTank)err||='stage'
 if(start<w.t||out.start-w.t<SUPPLY.small.flight)err||='late'
 return {err,route,gear,mirror,brace,g,rating,parts,out,reserve,mass,imports,local,shot,start,extra,minimumWatts:cruisePower(maxAu(out)),
  ...selected,...(rail?{interceptSpeed,braces}:{}),fuel:reserve+(selected?.attitude??attitude)+extra,ascent:rail?0:ascent.up,injection,upper:{...upper,dv,match,tier,fee}}
}
