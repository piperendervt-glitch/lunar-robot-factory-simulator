// Flight clock and consumables of the excursion only. SI units except
// specific impulse (seconds) and bulk density (kg per cubic metre).
import {G0,MOON,ROCKET,clamp} from './physics.mjs'

const height=250,duration=80,arrival=1,dry=42000,initial=90000
// Final descent begins this many seconds before arrival at the stop.
export const arrivalLead=12,touchdown=duration
const brake=2*(height-arrival*duration)/duration**2
const exhaust=ROCKET.belly.isp*G0
const ascent=dry*Math.expm1(1900/(ROCKET.main.isp*G0))
// Reusable methane lander, same oxidiser / fuel split as services.roundTrip.
const methane=2*ascent/4.5
const capacity=(kg,density,radius,count=1)=>{
 const volume=kg/density
 // Leave 12% of even the straight barrel empty. The dished heads
 // above and below that barrel give additional expansion space.
 const barrel=volume/(.88*Math.PI*radius**2*count)
 return {kg,volume,radius,barrel,count}
}
export const inventory={
 ascent,water:capacity(96*10*30,1000,1.4),
 breathing:capacity(96*.84*180,1140,.6,4),
 fuel:capacity(methane,422,1.4),oxidiser:capacity(2*ascent-methane,1140,1.4)
}
export const horizon=h=>Math.sqrt(2*MOON.radius*h+h*h)
export const portCycle=832
// Assume 0.04 lumen of visible downward flux per watt of exhaust
// kinetic power. Integral of the profile (1 + r² / s²)^-2 is πs².
export function plumeLight({height,thrust}){
 const spread=9+height*.39,flux=.04*.5*thrust*exhaust
 return {spread,lux:flux/(Math.PI*spread*spread)}
}
export function descent(t){
 const left=duration-t
 const speed=arrival+brake*left
 const mass=initial*Math.exp(-(MOON.g+brake)*t/exhaust)
 return {height:arrival*left+.5*brake*left*left,speed,mass,thrust:mass*(MOON.g+brake)}
}
const ease=x=>clamp(x)**2*(3-2*clamp(x))
// Lengths in unscaled shiplet coordinates. Lift the sling clear of the
// side pods before rotating over the aft pallet. The sequence includes
// an empty-container return to the deck.
export function hoist(t){
 const u=Math.abs(48-((t%96)+96)%96)
 const z=.608+1.32*ease((u-2)/10)-1.914*ease((u-30)/14)
 return {z,angle:Math.PI*ease((u-13)/16),payout:2.6-z-.464}
}
export function flight(seconds){
 // Change flights beyond the camera's 13 km far plane, with continuous
 // height and velocity into the last 250 m. Speed is positive downwards.
 const t=seconds-portCycle*Math.floor((seconds+320)/portCycle)
 let state
 if(t<0){
  const start=descent(0),a=.24,mass=initial*Math.exp(-(MOON.g+a)*t/exhaust)
  state={height:height-start.speed*t+.5*a*t*t,speed:start.speed-a*t,mass,thrust:mass*(MOON.g+a)}
 }else if(t<duration)state=descent(t)
 else if(t<160){
  // The stop is time-compressed, including unloading and refuelling.
  const wet=descent(duration).mass
  state={height:0,speed:0,mass:wet+(dry+ascent-wet)*ease((t-110)/22),thrust:0}
 }else{
  const u=t-160,a=.24
  const mass=(dry+ascent)*Math.exp(-(MOON.g+a)*u/(G0*ROCKET.main.isp))
  state={height:.5*a*u*u,speed:-a*u,mass,thrust:mass*(MOON.g+a)}
 }
 const transfer=ease((t-84)/26)-ease((t-132)/24)
 return {...state,t,truckY:-65+47*transfer}
}
