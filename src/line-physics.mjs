// SI, except lengths explicitly in mm and pressure in MPa.
// A positive slope opposes motion. The drawbar is limited by normal load.
import {MOON,clamp,terrainLight,sky} from './physics.mjs'
export const gradeLimit=(mu,rolling=.008)=>mu-rolling
export function turnRadius(a,b,cos){
 if(cos>=.999999)return 1e6
 return .5*Math.min(a,b)*Math.sqrt(Math.max(0,(1+cos)/(1-cos)))
}
export function constructionTime(joules,m,trips,startMetres,speed,arm,buried){
 const travel=m*(trips+1)+2*trips*startMetres
 return joules/8000+travel/speed+(trips*8+Math.ceil(m)*(buried?3:1))*arm
}
export function railForce(kg,slope,mu=.18,rolling=.008){
 const normal=kg*MOON.g/Math.hypot(1,slope)
 return {available:normal*mu,required:normal*(rolling+slope),slip:slope>gradeLimit(mu,rolling)}
}
export function railJoint(metres,deltaK,gapMm){
 const mm=metres*12e-3*deltaK
 return {mm,buckled:mm>gapMm+1e-10}
}
// Equal-height span with a central point load. Integrate the two
// catenary halves from their common tangent discontinuity at the load.
export function catenary(span,horizontal,kg,linear=.05,g=MOON.g){
 const a=horizontal/(linear*g),u=Math.asinh(kg*g/(2*horizontal)),v=u+span/(2*a)
 return {sag:a*(Math.cosh(v)-Math.cosh(u)),tension:horizontal*Math.cosh(v),
  length:2*a*(Math.sinh(v)-Math.sinh(u))}
}
export function tube(diameterMm,wallMm,pressure,wrap=0){
 // Hoop load per unit length, iron 80 MPa and fibre 200 MPa allowable.
 const hoop=pressure*diameterMm/2,required=Math.max(0,hoop-200*wrap)/80
 const kgM=Math.PI*wallMm*(diameterMm+wallMm)*.0078
 const limit=2*(80*wallMm+200*wrap)/diameterMm
 return {required,kgM,limit,burst:pressure>limit+1e-10}
}
const jointRate=.0005
export const jointLoss=(kg,joints,rate=jointRate)=>-kg*Math.expm1(joints*Math.log1p(-rate))
export const pipeCapacity=400,vaporHeat=2257000,pipeArea=Math.PI*.005**2
export const freezePoint=273.15,tripleMPa=.000611,sublimationHeat=2834000
// Effective path to vacuum through a joint. An ice plug sublimates only
// where the charge is resting. The wall supplies the latent heat.
export function sublimationRate(K){
 if(K>=freezePoint||K<=0)return 0
 const R=461.5
 const Pa=tripleMPa*1e6*Math.exp(sublimationHeat/R*(1/freezePoint-1/K))
 return jointRate*pipeArea*Pa/Math.sqrt(2*Math.PI*R*K)
}
export const pipeDensity=o=>o.fluid==='water'?1000:(o.fluid==='oxygen'?12.8:.8)*o.pressure
export const localMPa=(o,dz)=>o.pressure-pipeDensity(o)*MOON.g*dz/1e6
export function pipeHead({points,options:o},out){
 const start=points.at(out?0:-1).z
 let hi=start,lo=start
 for(const p of points){
  hi=Math.max(hi,p.z)
  lo=Math.min(lo,p.z)
 }
 const min=localMPa(o,hi-start),max=localMPa(o,lo-start)
 return {min,max,exit:localMPa(o,points.at(out?-1:0).z-start),
  blocked:min<=(o.fluid==='water'?tripleMPa:0)}
}
export const boilingPoint=p=>p>=22.064?Infinity:
 Math.min(647.1,1/(1/373.15-461.5/vaporHeat*Math.log(p/.101325)))
const conductance=({insulated,buried})=>(insulated?.012:.08)*(buried?.25:1)
export function pipeTemperature(T,ambient,heaterWm,dt,options){
 const U=conductance(options),target=ambient+heaterWm/U
 return T+(target-T)*-Math.expm1(-U*dt/pipeCapacity)
}
// Time to the next thermostat or freezing threshold, holding the
// current illumination and allocated heater power fixed.
export function pipeCrossing(T,ambient,heaterWm,threshold,options){
 const U=conductance(options),x=(threshold-T)/(ambient+heaterWm/U-T)
 return x>0&&x<1?-Math.log1p(-x)*pipeCapacity/U:Infinity
}
export const metalTemperature=(vis,buried=false)=>buried?210:100+250*vis
export function lineClimate(w,l,minute){
 const sun=sky(minute*60,undefined,w)
 return l.probes.map(({x,y,z})=>metalTemperature(terrainLight(sun,x,y,z+.1,w),l.options.buried))
}
export const flowRate=(pressure,density)=>density*Math.min(pipeArea,100/(pressure*1e6))
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
// Track vehicles occupy the ground even when disconnected. The planner
// leaves a margin at intermediate nodes, but must allow the dock itself.
export const railClearance=1.02
export function railObstacles(w,obstacles){
 for(const l of w.lines||[])if(l.kind==='rail'&&l.ready){
  for(const c of l.carts)obstacles.push([position(l,c.s),railClearance+.25])
 }
 return obstacles
}
// The bucket hangs at a fixed distance below the carrying rope.
export function cartHeight(l,s){
 if(l.kind!=='rope')return position(l,s).z
 const {a,b,sag}=l.spans.find(p=>p.b.s>=s)||l.spans.at(-1)
 const t=clamp((s-a.s)/(b.s-a.s))
 return a.z+t*(b.z-a.z)+4-1.128-4*t*(1-t)*sag
}
export const cartPotential=(l,from,to,load)=>(l.tare+load)*MOON.g*(cartHeight(l,to)-cartHeight(l,from))/3.6e6
export function position(line,s){
 const p=line.points
 let lo=0,hi=p.length-1
 while(hi-lo>1){
  const mid=(lo+hi)>>1
  if(p[mid].s<s)lo=mid
  else hi=mid
 }
 const a=p[lo],b=p[hi],t=clamp((s-a.s)/(b.s-a.s))
 return {x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z),s}
}
