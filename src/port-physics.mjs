import {G0,SUPPLY,clamp} from './physics.mjs'
import {launchCost} from './economy.mjs'
import {townCargo} from './town-cargo.mjs'
import {E_ICE,cryoMass} from './cryo-physics.mjs'

export const DAY=86400,hydroKit=townCargo.earthHydro[0]
export const COLD={kw:6,hydrogen:40,oxygen:320,lossH:.01,lossO:.002}
// All masses after the burn include the permanently attached adaptor.
// The returning tug still has to bring the entire descent charge.
export const rocketFuel=(dry,dv,isp)=>dry*Math.expm1(dv/(G0*isp))
export function hydroPlan(inbound,e,outbound=0,dv=1900,isp=420){
 const f=SUPPLY.small,dry=f.dry+hydroKit
 const up=rocketFuel(dry+outbound,dv,isp),down=rocketFuel(dry+inbound,dv,isp)
 const hydrogen=up/9,oxygen=up-hydrogen
 const newTli=(f.dry+inbound)*f.tli/f.landed
 const tugTli=(100+inbound+down)*Math.exp(927.8964/(342*G0))/.996
 const discount=(newTli-tugTli)/f.tli*launchCost(f,e,true)
 return {dry,up,down,hydrogen,oxygen,newTli,tugTli,discount}
}
// The cold head pre-cools gas at a remote heat sink. The final LH₂
// cooler and the liquid tanks stay at the dock. Even in permanent
// shadow, a passive cooler cannot maintain a 20 K hydrogen bath.
export function liquidEnergy(kg,shadow=false){
 const hydrogen=kg/9,oxygen=kg-hydrogen
 const cold=hydrogen*(shadow?8:12)+oxygen*(shadow?.12:.4)
 const electrolysis=kg*E_ICE/3.6e6,kwh=electrolysis+cold
 return {hydrogen,oxygen,cold,electrolysis,kwh,heat:kwh-16*kg/3.6}
}
export function tankBalance(a,kg,dt){
 const h=a.hydrogen||0,o=a.oxygen||0
 const hydrogen=cryoMass(h,kg/9,dt,COLD.lossH),oxygen=cryoMass(o,kg*8/9,dt,COLD.lossO)
 return {hydrogen,oxygen,ventH:Math.max(0,h+kg/9-hydrogen),ventO:Math.max(0,o+kg*8/9-oxygen)}
}
export function cryoBatch(w,shadow){
 const c=w.port.cryo
 const room=Math.max(0,Math.min(9*(COLD.hydrogen-c.hydrogen),9/8*(COLD.oxygen-c.oxygen)))
 const unit=liquidEnergy(1,shadow).kwh
 const kg=Math.min(room,w.ice)
 // Throttle near the end of a fill. No negative withdrawals after a
 // partial interval, or if another ice consumer emptied the bin.
 return {kg,unit,kw:Math.min(COLD.kw,kg*unit*60)}
}
export const approachRisk=(baseline,lit,overlap)=>clamp(baseline*(lit?.5:1)+(overlap?.15:0))
export const slotGap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<500?120:15
