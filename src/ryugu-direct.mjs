// Direct launch from Earth. The two-stage vehicle ends its job at injection.
// The 342 s rendezvous stage has its own tank, engine and propellant.
import {SUPPLY,FIRST_ROCKETS,mission,launcherPayload,ROCKET,G0} from './physics.mjs'
import {launchCost} from './economy.mjs'
import {rocketFuel,hydroKit} from './port-physics.mjs'
import {transfer,DAY,maxAu,earthBurn} from './ryugu-orbit.mjs'
import {cruisePower,trim,upperBudget,upperTank,upperLimit,expeditionShot} from './ryugu-flight.mjs'

const reference=mission()
export const launchLead=Math.ceil(reference.end.t*30)/30
const stageDry=upperBudget(0,0,0).dry
export function directLimit(leg,tier,baseline=reference.dv.tli){
 const injection=earthBurn(leg.earthExcess)
 const wet=launcherPayload(FIRST_ROCKETS[tier].booster,injection-baseline)
 const after=wet*Math.exp(-(leg.arrival+trim)/(ROCKET.main.isp*G0))
 const ideal=Math.max(0,after-stageDry)
 const tank=Math.max(0,upperTank/rocketFuel(1,leg.arrival+trim,ROCKET.main.isp)-stageDry)
 return {injection,wet,after,ideal,tank,limit:Math.min(ideal,tank)}
}
export function directPlan(w,o,load,hardware){
 const {day,days,tier}=o
 if(!Object.hasOwn(FIRST_ROCKETS,tier)||!Number.isInteger(day)||day<0||day>1e6||
    !Number.isInteger(days)||days<60||days>730||load.err||!Number.isFinite(hardware)||hardware<0)return {err:'invalid'}
 const out=transfer(day*DAY,days,false,true)
 if(!out)return {err:'orbit'}
 const {injection,wet,limit,after,tank,ideal}=directLimit(out,tier)
 const start=out.start-launchLead,dv=out.arrival+trim
 const fuel=rocketFuel(stageDry+load.mass,dv,ROCKET.main.isp)
 const launch=launchCost(FIRST_ROCKETS[tier],w.economy)
 const stage=(65+.018*(fuel+load.reserve+load.attitude))*w.economy.multipliers.price
 const fee=launch+stage+hardware
 const err=start<=w.t?'late':load.mass>ideal?'mass':load.mass>tank?'directTank':fee>w.credits?'fund':''
 return {...load,err,route:'earth',need:[],out,tier,start,limit,after,wet,injection,tank,ideal,
  minimumWatts:cruisePower(maxAu(out)),fuel:0,local:0,imports:load.mass,
  upper:{dry:stageDry,launch,stage,hardware,fee,tier,dv,fuel,positioning:0,tli:stageDry+load.mass+fuel}}
}

// Upper bound for the lunar launch hardware, independent of stock, funds
// and rover duty. The upper-stage fuel ceiling includes positioning.

export function lunarLimit(q,w){
 let high=upperLimit(q.upper),low=0
 if(q.route!=='driver')return Math.min(high,SUPPLY.small.cargo-hydroKit)
 if(!w?.driver?.length||!q.shot?.speed||q.shot.payloadG>q.rating||
    q.shot.prediction&&!q.shot.prediction.nominal.capture)return 0
 const fits=kg=>{
  const shot=expeditionShot(w,kg,q.g)
  return !shot.err&&!(shot.structure?.stress>1)
 }
 if(!high||fits(high))return high
 for(let i=0;i<28;i++){
  const kg=(low+high)/2
  if(fits(kg))low=kg
  else high=kg
 }
 return low
}
