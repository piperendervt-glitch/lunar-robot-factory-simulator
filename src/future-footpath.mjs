// Survey metres. Leave the assembly works at the westernmost pillar,
// pass outside the inspection floodlight and cross the stopped shuttle
// lane to the service side of the departure board.
import {timetable} from './future-sign-state.mjs'
import {plan} from './future-plan.mjs'

const {PI,sin,cos,tan,hypot}=Math
const north=PI/2,east=15*PI/180,along=timetable.yaw+north
// The two workers finish parallel to the panel, 1.10 m behind its
// centre plane. Offset the front worker towards the east end but keep
// the load and pack outside the passing excavator's 2 m margin.
const back=1.10,offset=.55
const endX=plan.stop.x+timetable.x-back*cos(timetable.yaw)-offset*sin(timetable.yaw)
const endY=plan.stop.y+timetable.y-back*sin(timetable.yaw)+offset*cos(timetable.yaw)
const startX=plan.factory.x-28.5,startY=plan.factory.y+88.5
// Join three tangents with two circular bends. Work back from the
// last 2.25 m of straight, enough to put both people beside the panel.
const first=5,second=3.5,last=2.25
const beginX=startX+first*(1-sin(east))
const turnX=endX-last*cos(along)-second*(sin(east)-sin(along))
const turnY=endY-last*sin(along)-second*(cos(along)-cos(east))
const beginY=turnY-(turnX-beginX)*tan(east)
const a=beginY-first*cos(east)-startY
const b=a+first*(north-east)
const c=b+hypot(turnX-beginX,turnY-beginY)
const d=c+second*(east-along)
// At y = -2239 the western inspection light is beside the path.
// x = 631.45 is the sunlit approach to the passenger lane.
export const pathLength=d+last,pathService=plan.factory.y+131-startY
export const pathMark=b+(631.45-beginX)/cos(east)
export const pathKnots=[0,a,b,c,d,pathLength]

// Average the heading over a 44 cm step. The integral of max(0,s)
// over this interval starts the turn with zero angular velocity and
// changes the tangent direction by at most 0.22 / (4 * 3.5) radians.
const half=.22
const ramp=s=>s<=-half?0:s>=half?s:(s+half)**2/(4*half)
export function footpathAt(s){
 const yaw=north-(ramp(s-a)-ramp(s-b))/first-(ramp(s-c)-ramp(s-d))/second
 if(s<a)return {x:startX,y:startY+s,yaw}
 if(s<b){
  const q=north-(s-a)/first
  return {x:startX+first*(1-sin(q)),y:startY+a+first*cos(q),yaw}
 }
 if(s<c)return {x:beginX+(s-b)*cos(east),y:beginY+(s-b)*sin(east),yaw}
 if(s<d){
  const q=east-(s-c)/second
  return {x:turnX+second*(sin(east)-sin(q)),y:turnY+second*(cos(q)-cos(east)),yaw}
 }
 return {x:endX+(s-pathLength)*cos(along),y:endY+(s-pathLength)*sin(along),yaw}
}

// Invert the same two circular bends for the old prints. In a bend
// the outward radius is (-sin yaw, cos yaw). Local coordinates are
// distance from the works and signed distance to the right.
export function walkingPath(){
 const join=footpathAt(pathMark)
 const count=Math.round(pathLength/.45)
 const step=pathLength/count
 const pieces=[]
 for(let i=0;i<5;i++){
  const s=pathKnots[i],end=pathKnots[i+1],p=footpathAt(s)
  const yaw=[north,north,east,east,along][i],u=cos(yaw),v=sin(yaw)
  const r=i===1?first:i===3?second:0
  const x=p.x+r*v,y=p.y-r*u
  pieces.push({s,end,x,y,u,v,r,yaw})
 }
 function project(x,y){
  for(const p of pieces){
   const a=x-p.x,b=y-p.y
   if(p.r){
    const angle=Math.atan2(-a,b)
    if(angle<p.yaw&&(p.yaw-angle)*p.r<=p.end-p.s)
     return [p.s+(p.yaw-angle)*p.r,p.r-hypot(a,b)]
   }else{
    const d=a*p.u+b*p.v
    if(d<=p.end-p.s||p.end===pathLength)return [p.s+d,a*p.v-b*p.u]
   }
  }
 }
 return {step,track:.37,count,join,project,pieces}
}
