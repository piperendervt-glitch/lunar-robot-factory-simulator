// Heliocentric ecliptic frame. SI, except for the explicitly named au
// and days fields. Time zero is the same synthetic epoch as the base.
import {EARTH,MOON,START_HOUR,SUN_RADIUS,clamp} from './physics.mjs'

export const DAY=86400, AU=149597870700
const {cos,sin,sqrt,PI,hypot}=Math,turn=2*PI,rad=PI/180
const annual=turn/MOON.year,lunar=annual+turn/MOON.synodic
export const SUN_MU=annual**2*AU**3
const solarRadius=AU*sin(SUN_RADIUS)
const near=.963,far=1.416,a=(near+far)/2,e=(far-near)/(far+near)
const n=annual/a**1.5
export const RYUGU_YEAR=turn/n,SYNODIC=turn/(annual-n)
const node=186*rad,peri=184*rad,epoch=0,tilt=5.9*rad
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const norm=a=>hypot(a[0],a[1],a[2])
const mix=(a,x,b,y)=>[a[0]*x+b[0]*y,a[1]*x+b[1]*y,a[2]*x+b[2]*y]
const diff=(a,b)=>mix(a,1,b,-1)
const unit=a=>{const d=norm(a)||1;return [a[0]/d,a[1]/d,a[2]/d]}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const along=t=>[cos(node)*cos(t)-sin(node)*sin(t)*cos(tilt),
 sin(node)*cos(t)+cos(node)*sin(t)*cos(tilt),sin(t)*sin(tilt)]
const p=along(peri),q=along(peri+PI/2)

export function ryuguPosition(t){
 const M=(epoch+n*t)%turn
 let E=M
 for(let i=0;i<6;i++)E-=(E-e*sin(E)-M)/(1-e*cos(E))
 const b=sqrt(1-e*e),k=AU*a*n/(1-e*cos(E))
 return {r:mix(p,AU*a*(cos(E)-e),q,AU*a*b*sin(E)),v:mix(p,-k*sin(E),q,k*b*cos(E))}
}

export function earthMoon(t){
 const u=annual*t,w=lunar*t+START_HOUR-MOON.lon
 const earth=[AU*cos(u),AU*sin(u),0],v=[-AU*annual*sin(u),AU*annual*cos(u),0]
 const pole=[cos(w),sin(w),0],speed=MOON.distance*lunar
 return {earth,v,pole,moon:mix(earth,1,pole,MOON.distance),tangent:[-speed*sin(w),speed*cos(w),0]}
}

// Lancaster–Blanchard dimensionless time for a zero-revolution arc.
// Around the parabola use Battin's series to avoid cancellation.
function duration(x,l){
 const z=1-x*x,y=sqrt(1-l*l*z)
 if(Math.abs(x-1)<.05){
  const eta=y-l*x,s=(1-l-x*eta)/2
  let term=1,F=1
  for(let j=0;j<16;j++){term*=s*(3+j)/(2.5+j);F+=term}
  return 2/3*eta**3*F+2*l*eta
 }
 const psi=z>0?Math.acos(clamp(x*y+l*z,-1,1)):Math.asinh((y-l*x)*sqrt(-z))
 return (psi/sqrt(Math.abs(z))-x+l*y)/z
}

// Prograde branch, including transfer angles greater than pi.
export function lambert(r1,r2,seconds,mu=SUN_MU){
 const R=norm(r1),D=norm(r2),c=norm(diff(r2,r1)),s=(R+D+c)/2
 if(!(seconds>0&&mu>0&&R>0&&D>0&&c>0))return null
 const i=unit(r1),j=unit(r2),h=cross(i,j)
 const sign=h[2]<0?-1:1
 if(!norm(h)&&dot(i,j)>0)return null
 const normal=norm(h)?unit(h):unit(cross(i,[-i[1],i[0],0]))
 if(!norm(normal))return null
 const l=sign*sqrt(Math.max(0,1-c/s)),target=seconds*sqrt(2*mu/s**3)
 let low=-1,high=1
 while(high<1e6&&duration(high,l)>target)high*=2
 if(duration(high,l)>target)return null
 for(let k=0;k<48;k++){
  const mid=(low+high)/2
  if(duration(mid,l)>target)low=mid
  else high=mid
 }
 const x=(low+high)/2,y=sqrt(1-l*l*(1-x*x)),g=sqrt(mu*s/2)
 const rho=(R-D)/c,t=sign*g*sqrt(Math.max(0,1-rho*rho))*(y+l*x)
 const u=g*(l*y-x),w=rho*g*(l*y+x)
 return {v1:mix(i,(u-w)/R,cross(normal,i),t/R),v2:mix(j,(-u-w)/D,cross(normal,j),t/D)}
}

// Patch a geocentric hyperbola at lunar distance. Reverse both velocity
// vectors on arrival to solve the same outgoing problem. Keep the Moon's
// actual phase, rather than assuming a favourable alignment every day.
export function lunarPatch(excess,pole,tangent){
 const k=EARTH.mu/MOON.distance,c=dot(excess,pole)
 const transverse=mix(excess,1,pole,-c),s=norm(transverse),v=norm(excess)
 if(!s)return null
 const t=(s+sqrt(s*s+4*k*(1-c/v)))/2,u=c+k*s/(v*t)
 const periapsis=MOON.distance*t*t/k/(1+hypot(1,v*t/k))
 if(u<0&&periapsis<=EARTH.radius)return null
 const moonExcess=norm(diff(mix(pole,u,transverse,t/s),tangent))
 const park=MOON.mu/(MOON.radius+100000)
 const surface=hypot(moonExcess,sqrt(2*MOON.mu/MOON.radius))
 const capture=hypot(moonExcess,sqrt(2*park))-sqrt(park)
 return {surface,capture,moonExcess}
}

export function transfer(start,days,back=false,direct=false){
 const end=start+days*DAY
 if(!Number.isFinite(start)||!Number.isFinite(end)||!(days>0))return null
 const m=earthMoon(back?end:start),r=ryuguPosition(back?start:end)
 const r1=back?r.r:direct?m.earth:m.moon,r2=back?m.moon:r.r
 const arc=lambert(r1,r2,days*DAY)
 if(!arc)return null
 const {v1,v2}=arc
 // If the conic reaches the photosphere, reject only an arc containing
 // perihelion. Test the wrap of the true anomaly through zero.
 const h=cross(r1,v1),h2=dot(h,h)
 if(h2<=solarRadius**2*(dot(v1,v1)+2*SUN_MU*(1/solarRadius-1/norm(r1)))){
  const anomaly=(r,v)=>(Math.atan2(dot(r,v)*sqrt(h2),h2-SUN_MU*norm(r))+turn)%turn
  if(anomaly(r2,v2)<anomaly(r1,v1))return null
 }
 const excess=back?diff(m.v,v2):diff(v1,m.v)
 const patch=direct&&!back?{surface:earthBurn(norm(excess)),capture:0,moonExcess:0}:
  lunarPatch(excess,m.pole,back?m.tangent.map(x=>-x):m.tangent)
 if(!patch)return null
 const {surface,capture,moonExcess}=patch,descent=back?1900:0
 const match=norm(diff(back?v1:v2,r.v))
 const departure=back?match:surface,arrival=back?capture+descent:match
 return {start,end,days,back,...(direct&&!back?{direct:true}:{}),departure,arrival,capture,descent,dv:departure+arrival,
  earthExcess:norm(excess),moonExcess,r1,r2,v1,v2}
}

export function earthBurn(excess){
 const circular=sqrt(EARTH.mu/(EARTH.radius+200000))
 return hypot(excess,Math.SQRT2*circular)-circular
}

// Farthest distance reached during this flight, in au. E from vis-viva
// and radial motion. With E in [-π,π], the next aphelion has M = π.
export function maxAu({r1,r2,v1,start,end}){
 const R=norm(r1),furthest=Math.max(R,norm(r2))
 const alpha=2/R-dot(v1,v1)/SUN_MU
 if(alpha>0){
  const c=1-R*alpha,s=dot(r1,v1)*sqrt(alpha/SUN_MU)
  const M=Math.atan2(s,c)-s
  if(M+sqrt(SUN_MU*alpha**3)*(end-start)>=PI)
   return Math.max(furthest,(1+hypot(c,s))/alpha)/AU
 }
 return furthest/AU
}

// The table is a forecast only. One local minimum per ~100 day slice,
// refined to whole days. No selected date or plan is changed here.
const recent=[]
export function windows(after,back=false,direct=false){
 const first=Math.ceil(after/DAY),key=direct?2:Number(back)
 if(recent[key]?.first===first)return recent[key].rows.slice()
 const rows=[]
 for(let i=0;i<16;i++){
  const start=first+Math.round(i*SYNODIC/(16*DAY))
  const end=first+Math.round((i+1)*SYNODIC/(16*DAY))
  let best
  function sample(day,days){
   if(day<start||day>=end||days<90||days>480)return
   const arc=transfer(day*DAY,days,back,direct)
   if(arc&&(!best||arc.dv<best.dv))best=arc
  }
  for(let day=start;day<end;day+=8){
   for(let days=90;days<=480;days+=16)sample(day,days)
   sample(day,480)
  }
  if(!best)continue
  for(const step of [8,4,2,1,1,1,1]){
   const day=best.start/DAY,span=best.days
   for(let k=-1;k<=1;k++)for(let j=-2;j<=2;j++)sample(day+k*Math.ceil(step/2),span+j*step)
   if(step===1&&best.start===day*DAY&&best.days===span)break
  }
  rows.push(best)
 }
 recent[key]={first,rows}
 return rows.slice()
}

// Independent initial-value propagation on the same two-body conic.
// Scale distance by |r0| and time by sqrt(|r0|^3 / mu).
export function propagate(r0,v0,seconds,mu=SUN_MU){
 if(seconds===0)return r0.slice()
 if(seconds<0)return propagate(r0,v0.map(x=>-x),-seconds,mu)
 const R=norm(r0),tau=sqrt(R**3/mu),u=seconds/tau
 const alpha=2-R*dot(v0,v0)/mu,b=dot(r0,v0)/sqrt(mu*R)
 let C,S
 function elapsed(x){
  const z=alpha*x*x,w=sqrt(Math.abs(z))
  if(Math.abs(z)<1e-4){
   C=x*x*(.5-z/24+z*z/720-z**3/40320)
   S=x**3*(1/6-z/120+z*z/5040-z**3/362880)
  }else{
   C=(1-(z>0?cos(w):Math.cosh(w)))/alpha
   S=x*(1-(z>0?sin(w):Math.sinh(w))/w)/alpha
  }
  return b*C+(1-alpha)*S+x
 }
 let lo=0,hi=1
 while(elapsed(hi)<u)hi*=2
 for(let i=0;i<52;i++){
  if(elapsed((lo+hi)/2)<u)lo=(lo+hi)/2
  else hi=(lo+hi)/2
 }
 return mix(r0,1-C,v0,seconds-tau*S)
}

export const lightTime=distance=>distance/299792458
export const ryuguBandwidth=distance=>Math.min(64000,2048*(AU/distance)**2)

// Unit directions and metre offsets are both ecliptic, north = +Z.
// A missing leg means the receiver is already on the asteroid.
export function ryuguSky(t,leg=null){
 const r=ryuguPosition(t).r,{earth,moon}=earthMoon(t)
 let position=r
 if(leg){
  if(t<=leg.start)position=leg.back?r:leg.direct?earth:moon
  else if(t>=leg.end)position=leg.back?moon:r
  else position=propagate(leg.r1,leg.v1,t-leg.start)
 }
 const toEarth=diff(earth,position),toMoon=diff(moon,position),toRyugu=diff(r,position)
 const distance=norm(toMoon)
 return {au:norm(position)/AU,distance,delay:lightTime(distance),bps:ryuguBandwidth(distance),
  sun:unit(position).map(x=>-x),earth:unit(toEarth),moon:unit(toMoon),toEarth,toMoon,toRyugu}
}
