// Game parameters, not medical limits. Air masses are kg. Partial
// pressures are kPa and individual exposures are expressed in mSv.
import {HAB_DAY,leakRate,operatingRisk} from './habitat-physics.mjs'
import {spaceDoseRate,doseRate,thickness} from './reactor.mjs'
import {nuclearDose} from './nuclear.mjs'
import {SOIL} from './physics.mjs'

export const diet={oxygen:.84,co2:1,food:.8,water:3,watts:95}
export const limits={annual:250,career:600,storm:20}
export const LONG_DAYS=30,LONG_COVER=2
// Use the same expected event rate as the annual instrument. This estimate
// is per person. Multiplying it by the crew size would give a collective dose.
export const stayDose=(annual,days)=>annual*days/365
export const residentLoad=recycle=>recycle?.06:.03
export function metabolism(count,seconds,recovery=0){
 const days=count*seconds/HAB_DAY
 return {oxygen:days*diet.oxygen,co2:days*diet.co2,food:days*diet.food,
  water:days*diet.water*(1-recovery),recovered:days*diet.water*recovery,watts:count*diet.watts}
}
export function partials(h){
 const scale=8.314*h.kelvin/h.volume
 return {o2:h.o*scale/32,co2:h.co2*scale/44}
}
// Effective conductance is proportional to hole area. Reproduce
// the original .003 /s at the 7 m³ reference volume.
export const leakConstant=(volume,area)=>.021*(area/100)/volume
export function roomLeak(h){
 const worn=Math.max(0,((h.wear||0)-.7)/.3)
 return (h.seam??leakRate())+(h.outer?.25:0)+24*worn*leakRate()+leakConstant(h.volume,h.hole?h.areaMM2??100:0)+(h.vent?.12/h.volume:0)
}
// Isothermal dP/dt = -kP - r, where r is the respiration rate in
// kPa/s. Supply and future changes in the valve schedule are omitted.
export function pressureSeconds(start,limit,k,r=0){
 if(start<=limit)return 0
 if(!k)return r?(start-limit)/r:Infinity
 return Math.log((k*start+r)/(k*limit+r))/k
}
export function fireIndex(h){
 const p=partials(h).o2
 const kpa=p+8.314*h.kelvin/h.volume*(h.n/28+h.co2/44+h.vapour/18)
 return kpa?operatingRisk({kpa,o2:p/kpa}).fire:0
}
export function combustion(index,seconds,fuel,oxygen){
 const carbon=Math.min(fuel,oxygen*12/32,.00005*index*seconds)
 return {carbon,oxygen:carbon*32/12,co2:carbon*44/12,joules:carbon*32e6}
}
export const sealWear=(pressure,seconds)=>seconds/(180*HAB_DAY)*(pressure/70)**2
export function dosePerHour(w,place,sand,storm,kw=w.fission?.running?10:0){
 const f=w.fission
 const direct=f&&kw?doseRate(Math.hypot(place.x-f.x,place.y-f.y),thickness(f.shield),kw):0
 return 1000*(direct+nuclearDose(w,place)+spaceDoseRate(storm,sand*SOIL.rho))
}
export const exposure=(rate,seconds)=>rate*seconds/3600
export function forecastDose(w,h,sand){
 const base=dosePerHour(w,h,sand,false)
 return 365*(24*base+.08*(dosePerHour(w,h,sand,true)-base))
}
