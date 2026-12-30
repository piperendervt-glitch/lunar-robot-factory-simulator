// Suspension and attitude in the local vehicle axes (+X forward, +Y left).
// Sampling by chainage keeps the seats, tyres and dust in phase after a cut.
import {plan,rideAt,futureGround} from './future-plan.mjs'
import {rolling} from './heavy.mjs'
import {clamp} from './physics.mjs'

const {sin,cos,asin,exp,abs,hypot}=Math
const spec=plan.car,{airlock}=plan
const a=Math.abs(spec.wheels[0][0]),b=Math.abs(spec.wheels[0][1])
const running={D:2*spec.radius,b:spec.tread,n:spec.wheels.length}
const strip=airlock.x+airlock.length/2
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const steel=(x,y)=>x<strip&&x>strip-airlock.length&&abs(y-airlock.y)<airlock.diameter/2
// Rz(yaw) Ry(-pitch) Rx(roll), shared by camera and wheel coordinates.
export function localFrame(p){
 const c=cos(p.yaw),s=sin(p.yaw),cp=cos(p.pitch),sp=sin(p.pitch),cr=cos(p.roll),sr=sin(p.roll)
 return (x,y,z)=>{
  const v=cr*y-sr*z,w=sr*y+cr*z,u=cp*x-sp*w
  return {x:p.x+c*u-s*v,y:p.y+s*u+c*v,z:p.z+sp*x+cp*w}
 }
}
export function contactHeight(x,y){
 return steel(x,y)?airlock.z:futureGround(x,y)
}
function soil(p){
 const grade=hypot(Math.tan(p.pitch),Math.tan(p.roll))
 return rolling(spec.mass,grade,0,running)
}
function depression(x,y,z){
 if(steel(x,y))return 0
 // At the lip the contact arc rolls off the last steel plate.
 return abs(y-airlock.y)<4&&abs(x-strip)<.46?z*smooth((x-strip)/.46):z
}

// Critical damping. For support height u and sprung position h,
// h'' + 2w(h'-u') + w²(h-u) = 0. Integrate the causal velocity response
// exactly over each linear segment. A uniform incline leaves no steady sag.
const ds=.25,velocity=15/3.6,omega=10.5,weights=[]
for(let j=0;j<=24;j++){
 const f=k=>k*exp(-omega*k*ds/velocity)
 weights.push(f(j+1)-f(j))
}
// Every surveyed line has its own samples of the ground beneath it.
export function carriage(line,previous){
 const end=line.at(-1).s
 function routePoint(s){
  const p=rideAt(s,line)
  if(s>end){
   p.x+=cos(p.yaw)*(s-end)
   p.y+=sin(p.yaw)*(s-end)
   p.curvature=0
  }
  return p
 }

 // Fit the four contact points by averaging opposite axle and side pairs.
 // A second pass projects the rotated wheelbase back onto the survey.
 const raw=[],sprung=[]
 function support(i){
  if(i<0)i=0
  if(raw[i])return raw[i]
  const p=routePoint(i*ds)
  p.pitch=p.roll=0
  for(let k=0;k<2;k++){
   const at=localFrame(p),sink=k?soil(p).z:spec.sink
   let center=0,long=0,lateral=0
   for(const [u,v] of spec.wheels){
    const {x,y}=at(u,v,0)
    const h=contactHeight(x,y)-depression(x,y,sink)
    center+=h;long+=h*u;lateral+=h*v
   }
   p.z=center/4
   p.pitch=asin(clamp(long/(4*a*a),-.98,.98))
   p.roll=asin(clamp(lateral/(4*b*b*cos(p.pitch)),-.98,.98))
  }
  return raw[i]=p
 }

 function sprungPose(i){
  if(i<0)i=0
  if(sprung[i])return sprung[i]
  const q=support(i)
  let z=q.z,roll=q.roll,pitch=q.pitch,last=q
  for(let j=0;j<weights.length;j++){
   const prev=support(i-j-1),k=weights[j]
   z-=k*(last.z-prev.z)
   roll-=k*(last.roll-prev.roll)
   pitch-=k*(last.pitch-prev.pitch)
   last=prev
  }
  return sprung[i]={z,pitch,roll}
 }
 // Cubic B-spline reconstruction gives the body continuous acceleration
 // even at the sample boundaries. The unsprung mass uses the local height.
 function chassis(s){
  const t=s/ds,i=Math.floor(t),u=t-i,v=1-u
  const w=[v**3,4-6*u*u+3*u**3,4-6*v*v+3*v**3,u**3]
  const dw=[v,3*u-2,1-3*u,u]
  const p=routePoint(s)
  p.z=p.pitch=p.roll=p.accel=0
  for(let j=0;j<4;j++){
   const q=sprungPose(i+j-1),f=w[j]/6
   p.z+=f*q.z;p.pitch+=f*q.pitch;p.roll+=f*q.roll
   p.accel+=dw[j]*q.z
  }
  p.accel*=(velocity/ds)**2
  // At a stop the old leg and the new one have different histories.
  // Keep the loaded suspension continuous over its first wheelbase.
  if(previous&&s<line[0].s+2*a){
   const parked=previous(line[0].s),f=smooth((s-line[0].s)/(2*a))
   for(const k of ['z','pitch','roll','accel'])p[k]=parked[k]+(p[k]-parked[k])*f
  }
  return p
 }

 function suspension(s,contact=true){
  const p=chassis(s)
  const at=localFrame(p),vertical=cos(p.pitch)*cos(p.roll)
  const bed=soil(p)
  p.pressure=bed.pressure
  // All four forks share the same instantaneous centre of rotation.
  // steer is the equivalent single-track command for the driver's lever.
  const k=p.curvature||0
  p.steer=Math.atan(2*a*k)
  p.wheels=spec.wheels.map(([u,v])=>{
   const steering=Math.atan2(u*k,1-v*k)
   let travel=0,h=0,q=at(u,v,0)
   if(contact){
    for(let j=0;j<3;j++){
     h=depression(q.x,q.y,bed.z)
     const dz=contactHeight(q.x,q.y)-h-q.z
     travel+=dz/vertical
     q=at(u,v,travel)
     if(abs(dz)<.00012)break
    }
   }
   const yaw=p.yaw+steering
   return {...q,h,travel,steering,offset:((v>0?p.left:p.right)??p.s)-p.s,c:cos(yaw),s:sin(yaw),side:Math.sign(v)}
  })
  // A restrained pilot and a passenger on a flexible backrest recover
  // with a slight lag. Keep the pilot's hand motion within the grip depth.
  const prior=chassis(Math.max(0,s-.47))
  p.sway={
   roll:clamp(.28*(prior.roll-p.roll)+.044*p.steer,-.009,.009),
   pitch:clamp(.28*(prior.pitch-p.pitch)-.002*p.accel,-.009,.009)
  }
  return p
 }
 return {chassis,suspension}
}
export const {chassis,suspension}=carriage(plan.route)
