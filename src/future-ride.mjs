import {clamp,MOON} from './physics.mjs'
import {plan,rideAt} from './future-plan.mjs'
import {EXCAVATOR,rolling} from './heavy.mjs'
import {suspension,localFrame} from './future-suspension.mjs'
import {seatedEye} from './future-car.mjs'
import {riderMotion} from './future-rider-motion.mjs'
import {boarding,boardSeconds,fadeSeconds} from './future-board.mjs'

export const speed=15/3.6
export const convoyLead=110
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const length=()=>plan.route.at(-1).s
// Four seconds of uniform acceleration at each end. Positions depend
// only on elapsed time, including after seeking to a filming mark.
export function travel(t){
 const dt=4,end=length()/speed+dt
 t=clamp(t,0,end)
 return t<dt?.5*speed*t*t/dt:t>end-dt?length()-.5*speed*(end-t)**2/dt:speed*(t-dt/2)
}
export function atMark(n){
 if(n===1)return 0
 if(n===4)return length()
 const p=n===2?plan.stages[0]:plan.factory
 const near=plan.route.reduce((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)<Math.hypot(b.x-p.x,b.y-p.y)?a:b)
 return Math.max(0,near.s-(n===2?70:25))
}
export const rideDuration=()=>length()/speed+4
export const grain=(v,t)=>v*t-MOON.g*t*t/2
// Integrate rim travel once per grade interval. The rolling resistance
// and contact shear use the same wheel solver as a driven excavator.
const ramp=plan.roads[1]
const rims=ramp.map(()=>0)
for(let i=1;i<ramp.length;i++){
 const p=ramp[i],a=ramp[i-1],d=p.s-a.s,h=(p.z-a.z)/d
 let lo=0,hi=1
 for(let j=0;j<10;j++){
  const u=(lo+hi)/2,m=rolling(EXCAVATOR.mass,h,u)
  if(m.pull<EXCAVATOR.n*m.W*h)lo=u
  else hi=u
 }
 rims[i]=rims[i-1]+d*(1+lo)*2/EXCAVATOR.D
}
const bay=ramp[0].y-plan.excavators[0].y
const returning=plan.excavators.filter((p,i)=>!i||p.moving)
// Inverse encoder for plotting individual blade contacts on a grade.
export function heavyTravel(radians){
 const travel=radians-bay*2/EXCAVATOR.D
 if(travel<=0)return travel*EXCAVATOR.D/2
 let lo=0,hi=rims.length-1
 while(hi>lo+1){
  const mid=(lo+hi)>>1
  if(rims[mid]<travel)lo=mid
  else hi=mid
 }
 const t=(travel-rims[lo])/(rims[hi]-rims[lo])
 return ramp[lo].s+t*(ramp[hi].s-ramp[lo].s)
}
// Leave the delivery door clear and stop on the ramp in travel order.
// Subtracting the same one-second braking profile at the top keeps
// separation while the vehicle in front is already standing still.
function convoyMember(home,i,elapsed){
 const origin=i?home.s:-bay,stop=ramp.at(-1).s-6-13*(returning.length-i-1)
 const v=EXCAVATOR.speed,duration=(stop-origin)/v+1,t=clamp(elapsed,0,duration)
 const s=t<1?origin+v*t*t/2:t<duration-1?origin+v*(t-.5):stop-v*(duration-t)**2/2
 const p=rideAt(s,ramp)
 if(s<0){p.x+=s*Math.cos(p.yaw);p.y+=s*Math.sin(p.yaw)}
 let lo=0,hi=ramp.length-1
 while(hi>lo+1){
  const mid=(lo+hi)>>1
  if(ramp[mid].s<p.s)lo=mid
  else hi=mid
 }
 const u=(p.s-ramp[lo].s)/(ramp[hi].s-ramp[lo].s)
 p.angle=rims[lo]+u*(rims[hi]-rims[lo])+(bay+Math.min(0,s))*2/EXCAVATOR.D
 p.v=v*Math.min(1,t,duration-t)
 p.pitch=Math.atan((rideAt(s+EXCAVATOR.axle,ramp).z-rideAt(s-EXCAVATOR.axle,ramp).z)/(2*EXCAVATOR.axle))
 return p
}
export function leadPosition(t){
 const start=plan.cars[1].s,leadTime=t-(start-18)/speed
 const q=travel(leadTime)+start
 const distance=length()+18
 const braking=distance-2*speed
 return q<braking?q:distance-2*speed*clamp(1-(q-braking)/(4*speed))**2
}
export function traffic(t){
 const start=plan.cars[1].s,leadTime=t-(start-18)/speed,distance=length()+18
 const s=leadPosition(t)
 const lead=suspension(s)
 lead.metres=s-start
 lead.v=s<=start||s>=distance?0:Math.min(1,leadTime/4,Math.sqrt((distance-s)/(2*speed)))*speed
 const column=returning.map((home,i)=>convoyMember(home,i,t-rideDuration()+convoyLead))
 return {lead,heavy:column[0],column}
}
export function rideCar(t){
 const car=suspension(travel(t))
 car.v=speed*clamp(Math.min(t,rideDuration()-t)/4)
 return car
}
export function emitters({lead,heavy,car},spec){
 const out=[]
 function pair(p,source,a,b){
  if(!p?.v)return
  if(p.wheels){
   for(let i=0;i<spec.wheels.length;i++)if(spec.wheels[i][0]<0){
    const {x,y,z,c,s,side}=p.wheels[i]
    // The pressure vessel floor is steel, right up to the outer sill.
    if(p.s<plan.airlock.length&&x<=plan.airlock.x+plan.airlock.length/2)continue
    out.push({x,y,z,c,s,side,source,v:p.v})
   }
   return
  }
  for(const side of [-1,1]){
   const c=Math.cos(p.yaw),s=Math.sin(p.yaw),u=-a*Math.cos(p.pitch)
   out.push({x:p.x+c*u-side*b*s,y:p.y+s*u+side*b*c,z:p.z-a*Math.sin(p.pitch),source,side,c,s,v:p.v})
  }
 }
 pair(lead,'lead',...spec.wheels.at(-1))
 pair(heavy,'heavy',EXCAVATOR.axle,EXCAVATOR.track)
 pair(car,'car',...spec.wheels.at(-1))
 return out
}
const occupants=riderMotion(travel,rideDuration())
const outriders=riderMotion(leadPosition,rideDuration(),(plan.cars[1].s-18)/speed,true)
export function rideState(spec,mark=1){
 let clock=mark===1?0:9,start=mark===1?null:clock-(mark===4?rideDuration():2+atMark(mark)/speed)
 let seated=mark!==1,approach=null
 const frame={time:0,door:0,car:null,driver:null,rear:null,dust:[],seated,stopped:false}
 function advance(dt){
  clock+=dt
  const t=start===null?0:Math.max(0,clock-start),p=rideCar(t)
  const at=localFrame(p)
  const seat=i=>Object.values(at(...seatedEye(spec,p,i)))
  Object.assign(frame,traffic(t),{time:clock,elapsed:t,door:ease((clock-2)/5),car:p,driver:seat(0),rear:seat(2),
   seated,stopped:t>=rideDuration()})
  if(approach&&clock>=approach.end)approach=null
  frame.boarding=approach?boarding(clock-approach.begin,spec.seats[2],approach.fade):null
  frame.eye=frame.boarding?Object.values(at(...frame.boarding.eye)):null
  const motionTime=t||Math.min(0,clock-7.5)
  p.crew=occupants(motionTime)
  frame.lead.crew=outriders(motionTime)
  frame.dust=emitters(frame,spec)
  return frame
 }
 function board(fade=false){
  if(seated)return
  const end=clock+(fade?fadeSeconds:boardSeconds)
  approach={begin:clock,end,fade}
  seated=true
  start=Math.max(7.5,end+.2)
  advance(0)
 }
 // Direct seating for travel calculations and film marks.
 function sit(){
  if(seated)return
  seated=true;start=Math.max(7.5,clock+.7)
  advance(0)
 }
 advance(0)
 return {frame,advance,sit,board}
}
