import {clamp,MOON} from './physics.mjs'
import {plan,rideAt} from './future-plan.mjs'
import {EXCAVATOR,rolling} from './heavy.mjs'
import {suspension,localFrame} from './future-suspension.mjs'
import {seatedEye} from './future-car.mjs'
import {riderMotion} from './future-rider-motion.mjs'
import {boarding,boardSeconds,fadeSeconds} from './future-board.mjs'
import {cruise,launch,timed} from './future-drive.mjs'

export const speed=cruise
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const length=()=>plan.route.at(-1).s
// Chainage of the course nearest a place beside it.
export function chainAt(x,y){
 return plan.route.reduce((a,b)=>Math.hypot(a.x-x,a.y-y)<Math.hypot(b.x-x,b.y-y)?a:b).s
}
// Two short halts, in front of the open hall and beside the first lander.
// Positions depend only on elapsed time, also after seeking to a mark.
export const halts=[{by:[636,-2118],wait:7},{by:[434,-2118],wait:9}]
 .map(h=>({s:chainAt(...h.by),wait:h.wait}))
const clock=timed(plan.route,halts,launch)
export const travel=t=>clock.at(t).s
export const reach=s=>s<=0?0:clock.when(s)
export const rideDuration=()=>clock.duration
export function atMark(n){
 return n===1?0:n===4?length():n===2?chainAt(704,-2218):chainAt(462,-2118)
}
// The escort waits outside the airlock and stays 18 m ahead. It has its
// own clock, since it slows for each bend before the visitors reach it.
const lag=18,first=plan.cars[1].s
const ahead=(()=>{
 const line=[{...rideAt(first)},...plan.route.filter(p=>p.s>first+.01)],a=line.at(-1)
 for(let d=.5;d<=lag;d+=.5)line.push({...a,k:0,s:a.s+d,x:a.x+d*Math.cos(a.yaw),y:a.y+d*Math.sin(a.yaw)})
 return timed(line,halts.map(h=>({s:h.s+lag,wait:h.wait})),launch)
})()
const leadStart=(first-lag)/speed
// The yard runs to its own timetable. Its zero is nine seconds after the
// visitors have cleared the level crossing: the freight train is then
// about to enter it. The machines left the works in time for the last
// of them to be overtaken on the ramp.
export const yardZero=reach(chainAt(652,-2189))+9
export const convoyStart=reach(chainAt(plan.passing,-2164))-84.5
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
export const leadPosition=t=>ahead.at(t-leadStart).s
export function traffic(t){
 const {s,v}=ahead.at(t-leadStart)
 const lead=suspension(s)
 lead.metres=s-first
 lead.v=v
 const column=returning.map((home,i)=>convoyMember(home,i,t-convoyStart))
 return {lead,heavy:column[0],column}
}
export function rideCar(t){
 const {s,v}=clock.at(t),car=suspension(s)
 car.v=v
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
const outriders=riderMotion(leadPosition,rideDuration(),leadStart,true)
export function rideState(spec,mark=1){
 let clock=mark===1?0:9,start=mark===1?null:clock-(mark===4?rideDuration():reach(atMark(mark)))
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
  // A slow approach can extend well past the first departure slot.
  // Keep the driver's belt check relative to the actual departure,
  // while the waiting crew continue breathing and checking the step.
  const motionTime=start===null?-6:clock-start
  const personal=mark===1?clock-7.5:motionTime
  p.crew=occupants(motionTime,personal)
  frame.lead.crew=outriders(motionTime,personal)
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
