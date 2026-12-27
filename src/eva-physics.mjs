// Game assumptions in MODEL.md. Pressure kPa, grip N, mass kg, time s,
// energy kWh. The same pack powers the regulator, radio and hand tools.
import {MOON,clamp} from './physics.mjs'
import {atmospheres,operatingRisk} from './habitat-physics.mjs'

export const SUIT={kg:100,person:80,pressure:29.6,oxygen:1.2,kwh:1.2,water:4}
export const openSuit=()=>({oxygen:SUIT.oxygen,kwh:SUIT.kwh,water:SUIT.water,
 damage:0,patch:true,grit:0,scrubbed:0,vented:0,energy:0})
export const prebreath=mode=>60*operatingRisk(atmospheres[mode]).minutes
// 25 cm² projected flexor area. Grasping against the bladder consumes
// some of the hand's force before the tool itself receives any.
export const gripForce=(fatigue=0,kpa=SUIT.pressure)=>Math.max(0,200*(1-.4*clamp(fatigue))-2.5*kpa)
export const toolSeconds=(nominal,fatigue)=>nominal*gripForce()/gripForce(fatigue)
export const strainAfter=(f,mode,dt,ratio=1)=>clamp(f+dt*(mode==='work'?1:mode==='walk'?.5*ratio:-.2)/14400)
export const slopeLimit=(fatigue,grit)=>.62-.24*fatigue-.12*grit
export const dropping=(v,dt)=>({speed:v+MOON.g*dt,descent:v*dt+.5*MOON.g*dt**2})
// Fixed push impulse. The legs set a nominal horizontal speed at the
// combined mass of a suited operator. Each stride is a ballistic arc.
export function stride(fatigue=0,cargo=0,g=MOON.g){
 const kg=SUIT.person+SUIT.kg+cargo
 const speed=162*(1-.4*clamp(fatigue))/kg
 const vertical=.7*speed
 const seconds=2*vertical/g
 return {kg,speed,seconds,length:speed*seconds,rise:vertical**2/(2*g)}
}
export function footLift(m,gait){
 const f=(m/gait.length)%1
 return 4*gait.rise*f*(1-f)
}
export const walkSeconds=(metres,fatigue=0,cargo=0)=>metres/stride(fatigue,cargo).speed
// Rates per hour. Sensible heat and electrical waste leave with the
// sublimator water. A damaged seal vents additional gas to vacuum.
export function packRates(activity='rest',damage=0,light=0,ratio=1){
 const watts=activity==='work'?400:activity==='walk'?100+200*ratio:100
 const kwh=activity==='work'?.22:activity==='walk'?.12+.06*ratio:.12
 const oxygen=.035*watts/100,vent=5.4*clamp(damage)
 return {oxygen:oxygen+vent,vent,kwh,co2:oxygen*44/32,water:(watts+1000*kwh+60*clamp(light))*3600/2.5e6}
}
export const packSeconds=(s,r)=>3600*Math.min(s.oxygen/r.oxygen,s.kwh/r.kwh,s.water/r.water)
export function usePack(s,r,dt){
 const hours=dt/3600,used=Math.min(hours,s.oxygen/r.oxygen)
 s.energy+=Math.min(s.kwh,hours*r.kwh)
 s.vented+=r.vent*used
 s.scrubbed+=r.co2*used
 for(const key of ['oxygen','water','kwh'])s[key]=Math.max(0,s[key]-r[key]*hours)
}
