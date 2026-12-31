// The guided tour in the visitors' tender. The first ride ends on the
// lookout. From there one closed round in three legs: down to the gate of
// pad 3, on to the stop in front of the works, and up to the lookout again
// past the hall and the first sites. Chainage continues that of the first
// ride, so a wheel never runs back.
import {plan,rideAt,passing,tenderLine} from './future-plan.mjs'
import {lookout} from './future-growth.mjs'
import {chainAt,halts,reach} from './future-ride.mjs'
import {carriage,chassis} from './future-suspension.mjs'
import {riderMotion} from './future-rider-motion.mjs'
import {survey,timed} from './future-drive.mjs'
export {cruise} from './future-drive.mjs'

const {PI,hypot}=Math
const {stop}=plan,left=1,right=-1
const {turn,radius,west,east,south,end}=lookout
// Put the outside tyre just inside the 5 m graded shoulder. This leaves
// 0.70 m between the tender and a tanker on the centre line.
const siding=3.72
// Turn short of the escort, which keeps its place at the rope rail.
function outward(){
 return survey({...plan.route.at(-1),k:0})
  .to(east,end+7,7,left).to(west,end+7,7,right).to(west,turn,radius,right)
  .to(350,turn,7,left).to(350,-1550,7,left).to(192,-1550,7,right)
  // Wait at the gate, eight metres beyond the tanker turnaround.
  .to(192,plan.transport.at(-1).at(-1).y+8)
}
function homeward(start){
 return survey(start)
  .to(192,-1452).go(7*PI/2,-PI/2).go(7*PI*1.5,PI*1.5)
  .to(192,-1550,7,left).to(350,-1550,7,right)
  // The tanker fills on the west. Pass to its east while it is stopped.
  .to(350,-1570).shift(32,siding).to(350+siding,-1666).shift(32,-siding)
  .to(350,-2118,7,left)
  .to(passing,-2118,7,right).to(passing,-2160).shift(24,stop.x-passing).to(stop.x,stop.y)
}
// The same way as on the first ride from the west road onwards.
function upward(start){
 return survey(start)
  .go(6*PI,PI).to(652,-2184).shift(24,652-passing).to(passing,-2118,7,left).to(350,-2118,radius,right)
  .to(350,turn,radius,left).to(west,turn-radius,radius,left)
  .to(west,south).go(PI*radius,PI).to(east,end)
}

// The point on this half of the drive nearest a place beside the road.
function near(line,x,y){
 return line.reduce((a,b)=>hypot(a.x-x,a.y-y)<hypot(b.x-x,b.y-y)?a:b).s
}
function half(line,marks,previous){
 const cues=marks.map(m=>({...m,s:near(line,...m.by)}))
 const halts=cues.filter(m=>m.wait)
 const time=timed(line,halts),body=carriage(line,previous)
 // The first pose must equal the last one of the drive before it.
 for(const c of cues)if(c.wait)c.t=c.time
 for(const c of cues)if(!c.wait){
  let lo=0,hi=time.duration
  for(let i=0;i<40;i++){const m=(lo+hi)/2;if(time.at(m).s<c.s)lo=m;else hi=m}
  c.t=hi
 }
 cues.sort((a,b)=>a.t-b.t)
 const crew=riderMotion(t=>time.at(t).s,time.duration,0,false,line,body.chassis)
 return {line,cues,chassis:body.chassis,duration:time.duration,end:line.at(-1),crew,
  passing(x,y){return time.when(near(line,x,y))},
  // The place alone, for looking ahead along the timetable.
  sample(t){return rideAt(time.at(t).s,line)},
  car(t,riderTime=t){
   const {s,v}=time.at(t),p=body.suspension(s)
   p.crew=crew(riderTime);p.v=v;p.line=line;p.at=body.suspension
   return p
  }}
}
const out=tenderLine(outward().line),home=tenderLine(homeward({...out.at(-1)}).line)
const first=half(out,[
  // Stop beyond the wall facing the exposed rail, then point out
  // the round roofs between the supports as the tender moves off.
  {id:'tour-driver',by:[350,-1850],wait:13},
  {id:'tour-homes',by:[350,-1840]},
  {id:'tour-tanks',by:[350,-1650],wait:16},
  {id:'tour-pads',by:[262,-1550]}
 ],chassis)
const second=half(home,[
  {id:'tour-lander',by:[192,-1460]},
  {id:'tour-sun',by:[262,-1550]},
  {id:'tour-control',by:[350,-1720]},
  {id:'tour-people',by:[350,-1960]},
  {id:'tour-earth',by:[430,-2118]}
 ],first.chassis)
const third=half(tenderLine(upward({...home.at(-1)}).line),[
  {id:'tour-road',by:[passing,-2140]},
  {id:'tour-print',by:[446,-2118]},
  {id:'tour-end',by:[316,-2000]}
 ],second.chassis)
export const drives=[first,second,third]
// What the guide says on the first ride, at the chainage where the thing
// comes into view. The two halts are those of the ride itself.
export const approach=[
 {id:'tour-slope',by:[848,-2008]},
 {id:'tour-works',by:[772,-2170]},
 {id:'tour-rail',by:[707,-2218]},
 {id:'tour-diggers',by:[652,-2189]},
 {id:'tour-hall',s:halts[0].s-3},
 {id:'tour-domes',by:[612,-2118]},
 {id:'tour-terraces',by:[530,-2118]},
 {id:'tour-first',s:halts[1].s-3},
 {id:'tour-growth',by:[424,-2118]},
 {id:'tour-wheels',by:[350,-2062]},
 {id:'tour-hill',by:[330,-2000]}
].map(c=>({id:c.id,t:reach(c.s??chainAt(...c.by))}))
