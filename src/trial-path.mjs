// The guided tour in the visitors' tender. One closed drive in two halves:
// from the stop to the gate of pad 3, and from there back to the stop.
// Chainage continues that of the approach road, so a wheel never runs back.
import {plan,rideAt} from './future-plan.mjs'
import {carriage} from './future-suspension.mjs'
import {riderMotion} from './future-rider-motion.mjs'
import {survey,timed} from './future-drive.mjs'
export {cruise} from './future-drive.mjs'

const {PI,hypot}=Math
const from=plan.route.at(-1).s

const {stop}=plan,left=1,right=-1
// Three excavators stand on the ramp with their noses at the west road.
// Pass them on their left with one metre between.
const pass=647.4
function outward(){
 return survey({x:stop.x,y:stop.y,z:stop.z,yaw:stop.yaw,s:from,k:0})
  .go(6*PI,PI).to(652,-2184).shift(24,652-pass).to(pass,-2118,7,left)
  .to(350,-2118,7,right).to(350,-1550,7,left).to(192,-1550,7,right).to(192,-1493)
}
function homeward(start){
 return survey(start)
  .to(192,-1452).go(7*PI/2,-PI/2).go(7*PI*1.5,PI*1.5)
  .to(192,-1550,7,left).to(350,-1550,7,right).to(350,-2118,7,left)
  .to(pass,-2118,7,right).to(pass,-2160).shift(24,-(pass-stop.x)).to(stop.x,stop.y)
}

// The point on this half of the drive nearest a place beside the road.
function near(line,x,y){
 return line.reduce((a,b)=>hypot(a.x-x,a.y-y)<hypot(b.x-x,b.y-y)?a:b).s
}
function half(line,marks){
 const cues=marks.map(m=>({...m,s:near(line,...m.by)}))
 const halts=cues.filter(m=>m.wait)
 const time=timed(line,halts),body=carriage(line)
 // The first pose must equal the last one of the drive before it.
 for(const c of cues)if(c.wait)c.t=c.time
 for(const c of cues)if(!c.wait){
  let lo=0,hi=time.duration
  for(let i=0;i<40;i++){const m=(lo+hi)/2;if(time.at(m).s<c.s)lo=m;else hi=m}
  c.t=hi
 }
 cues.sort((a,b)=>a.t-b.t)
 const crew=riderMotion(t=>time.at(t).s,time.duration,0,false,line,body.chassis)
 return {line,cues,duration:time.duration,end:line.at(-1),
  // The place alone, for looking ahead along the timetable.
  sample(t){return rideAt(time.at(t).s,line)},
  car(t){
   const {s,v}=time.at(t),p=body.suspension(s)
   p.crew=crew(t);p.v=v;p.line=line;p.at=body.suspension
   return p
  }}
}
const out=outward().line
export const drives=[
 half(out,[
  {id:'tour-works',by:[646,-2216]},
  {id:'tour-rail',by:[652,-2199]},
  {id:'tour-diggers',by:[pass,-2158]},
  {id:'tour-hall',by:[633,-2118],wait:17},
  {id:'tour-domes',by:[582,-2118],wait:16},
  {id:'tour-terraces',by:[520,-2118]},
  {id:'tour-print',by:[446,-2118]},
  {id:'tour-driver',by:[350,-1995],wait:15},
  {id:'tour-homes',by:[350,-1880]},
  {id:'tour-tanks',by:[350,-1650],wait:16},
  {id:'tour-pads',by:[262,-1550]}
 ]),
 half(homeward({...out.at(-1)}).line,[
  {id:'tour-lander',by:[192,-1460]},
  {id:'tour-sun',by:[262,-1550]},
  {id:'tour-control',by:[350,-1720]},
  {id:'tour-people',by:[350,-1960]},
  {id:'tour-earth',by:[430,-2118]},
  {id:'tour-end',by:[600,-2118]}
 ])
]
