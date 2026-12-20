// Housen & Holsapple (2011), gravity regime, dry sand. SI, angles from
// horizontal. Treat the collapsing, hollow stage as an equivalent sphere.
import {MOON,SOIL,SUPPLY,clamp,impactOrbit} from './physics.mjs'

const mu=.41,nu=.4,H1=.59,C1=.55,k=.3,n1=1.2,n2=1.3,p=.3
const delta=150,g=MOON.g
export function cratering(mass,speed,angle,soil=SOIL){
 const {rho}=soil,U=speed*Math.sin(angle),a=Math.cbrt(3*mass/(4*Math.PI*delta))
 const transient=H1*Math.cbrt(mass/rho)*(rho/delta)**((2+mu-6*nu)/(3*(2+mu)))*
  (g*a/U**2)**(-mu/(2+mu))
 const inner=n1*a,radius=n2*transient
 const ejecta=k*rho*(radius**3-inner**3)
 const scale=C1*U*(a/(rho/delta)**nu)**(1/mu)
 const hit={inner,radius,scale,ejecta}
 const {range:reach,time:fallTime}=ejectaSample(hit,0)
 // The fast branch crosses the rim once. Slower material falls back
 // into the rim zone, where the point-source approximation breaks down.
 const escaped=invert(hit,s=>s.range>radius)
 const depth=2*ejecta/(Math.PI*radius**2*rho)
 return {...hit,reach,fallTime,depth,escaped}
}

// Fraction of excavated mass, ordered fastest first. Every ray leaves
// its own launch radius at 45 degrees and has no aerodynamic drag.
export function ejectaSample(hit,fraction){
 const {inner,radius,scale}=hit
 const origin=Math.cbrt(inner**3+fraction*(radius**3-inner**3))
 const speed=scale*origin**(-1/mu)*clamp(1-origin/radius)**p
 return {origin,speed,range:origin+speed**2/g,time:Math.SQRT2*speed/g}
}
function invert(hit,test){
 let lo=0,hi=1
 for(let i=0;i<38;i++){
  const mid=(lo+hi)/2
  if(test(ejectaSample(hit,mid)))lo=mid
  else hi=mid
 }
 return (lo+hi)/2
}

// Annuli arrive in order of flight time. Integrate their overlap with a
// metre-wide strip at each receiver, including fast rings that cross a
// whole receiver in one tick. Use a mixed near field inside the bowl.
export function fallout(hit,age,dt){
 const {radius,ejecta,fallTime,escaped}=hit
 const fraction=t=>t<=0?1:t>=fallTime?0:invert(hit,s=>s.time>t)
 const first=fraction(age-dt),last=fraction(age)
 const end=ejectaSample(hit,last),start=ejectaSample(hit,first)
 const inner=ejecta*Math.max(0,first-Math.max(escaped,last))/(Math.PI*radius**2)
 const left=Math.max(radius,start.range),right=end.range
 const mass=ejecta*Math.max(0,Math.min(first,escaped)-last)
 return d=>{
  if(d<radius)return {kg:inner,joules:inner*(start.speed**2+end.speed**2)/4}
  if(!mass||d>hit.reach||right<=left||d+.5<=left||d-.5>=right)return null
  const a=Math.max(left,d-.5),b=Math.min(right,d+.5)
  const kg=mass*(b-a)/(right-left)/(2*Math.PI*d)
  return {kg,joules:kg*(start.speed**2+end.speed**2)/4}
 }
}

export const AIM_LIMIT=5000
export function stagePlan(tier,point){
 if(point==null)return null // nominal disposal
 if(!Object.hasOwn(SUPPLY,tier))return {err:'invalid'}
 const {x,y}=point
 if(!Number.isFinite(x)||!Number.isFinite(y)||Math.max(Math.abs(x),Math.abs(y))>AIM_LIMIT)return {err:'aim'}
 const orbit=impactOrbit(tier,x,y)
 if(orbit.required>orbit.available)return {...orbit,err:'propellant'}
 return {x,y,tier,...orbit,...cratering(orbit.mass,orbit.speed,orbit.angle)}
}
