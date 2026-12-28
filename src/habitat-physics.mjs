// SI, except kPa, kN/m, mm, MPa and hours for dose. These are design
// cases for the simulation. Fire and egress indices are not medical data.
import {clamp,SIGMA} from './physics.mjs'

export const atmospheres={
 air:{kpa:101.325,o2:.21},mix:{kpa:70,o2:.30},oxygen:{kpa:34.45,o2:1},base:{kpa:70.3,o2:.265}
}
export const shells={
 pod:{kit:'earthPod',radius:.96,mm:1.2,volume:7,area:5.4},
 tunnel:{kit:'earthTunnel',radius:.925,mm:1,volume:5,area:3.7},
 lock:{kit:'earthLock',radius:.925,mm:2,volume:4,area:3.7}
}
// Floors of the crewed base. 8 mm of lunar iron. area is the flat patch
// that faces the sky, C the iron and fittings in J/K, U the wall in W/K at
// 0.06 W/m²K like the small rooms, radiator m² on the outside.
const floor={mm:8,home:true,C:3.2e6,heater:2,fan:.35,gas:3,radiator:9}
export const floors={
 floor1:{...floor,radius:2.2,volume:35,area:15,U:3.1},
 floor2:{...floor,radius:3.25,volume:77.5,area:17,U:5.2},
 floor3:{...floor,radius:3.25,volume:77.5,area:17,U:5.2},
 // Control tower: ground floor, shaft with stair and lift, cab. The panes
 // of the cab let a tenth of the sun through, 0.7 m² of clear opening.
 gate:{...floor,radius:2.7,volume:52,area:8,U:5.2,C:2.4e6},
 shaft:{...floor,radius:1.38,volume:118,area:35,U:12,C:6e6,heater:3},
 cab:{...floor,radius:3.75,volume:108,area:30,U:17,C:3e6,heater:4,fan:.5,radiator:12,glass:.7}
}
// A closed way of any length, per metre.
const tubes=new Map()
function tube(n){
 if(!tubes.has(n))tubes.set(n,{...floor,radius:1.04,volume:2.5*n,area:2*n,U:.4*n,C:2.2e5*n,heater:.1*n,fan:.1+.01*n,gas:Math.min(3,.1*n),radiator:.3*n})
 return tubes.get(n)
}
const small={C:90000,U:1.2,heater:.4,fan:.07,gas:1}
export const roomSpec=h=>h.length?tube(h.length):floors[h.room]||shells[h.kind]
export const service=h=>h.length?tube(h.length):floors[h.room]||small
export const HAB_DAY=86400,REFERENCE_K=293,TEST_SECONDS=900,MIN_COVER=.125
const R=8.314 // kPa m³/(kmol K)
export function membrane(kpa,radius,mm){
 const hoop=kpa*radius
 return {hoop,axial:hoop/2,stress:hoop/mm}
}
export function airMass(kpa,volume,kelvin,o2){
 const kmol=kpa*volume/(R*kelvin)
 return {o:32*o2*kmol,n:28*(1-o2)*kmol}
}
export function gasPressure(h){
 return (h.o/32+h.n/28+h.co2/44+h.vapour/18)*R*h.kelvin/h.volume
}
export const saturation=(volume,K)=>.0173*volume*Math.exp(5300*(1/REFERENCE_K-1/K))*REFERENCE_K/K
export const humidity=h=>h.vapour/saturation(h.volume,h.kelvin)
export function operatingRisk({kpa,o2}){
 const nitrogen=kpa*(1-o2)
 return {fire:(o2/.21)**2*kpa/101.325,decompression:nitrogen/34.45,minutes:8+2*nitrogen}
}
// A small conductance to vacuum removes a fraction of every species.
// A hole or an outer door adds a separate conductance in parallel.
export const leakRate=(hole=false,vent=false)=>.002/HAB_DAY+(hole?.003:0)+(vent?.25:0)
export const gasLoss=(kg,seconds,rate=leakRate())=>-kg*Math.expm1(-rate*seconds)
export const replenish=(kg,target,stock,limit)=>Math.min(Math.max(0,target-kg),stock,limit)
export function pressureCase(kind,mode,kelvin=REFERENCE_K,length=0){
 const c=atmospheres[mode],s=length?tube(length):floors[kind]||shells[kind],mass=airMass(c.kpa,s.volume,kelvin,c.o2)
 return {...s,...mass,...c,...membrane(c.kpa,s.radius,s.mm),...operatingRisk(c),
  daily:gasLoss(mass.o+mass.n,HAB_DAY)}
}
// Exact solution C dT/dt = watts - U(T - terrain). The radiator,
// electrical, phase-change and solar powers are sampled at the origin.
export function roomWatts(solar,kw,radiator,vaporiser,oxygen,steam,seconds){
 const excess=Math.max(0,vaporiser-oxygen*420000/seconds)
 return solar+kw*1000-radiator-excess-(steam*2.5e6+oxygen*420000)/seconds
}
export function roomHeat(kelvin,terrain,watts,seconds,C=90000,U=1.2){
 return kelvin+(kelvin-terrain-watts/U)*Math.expm1(-U*seconds/C)
}
export const heatRejection=(K,terrain,area=.9)=>Math.max(0,.9*SIGMA*area*(K**4-.5*terrain**4))
export const mixShare=(volume,kelvin,sum)=>clamp(volume/kelvin/sum)
