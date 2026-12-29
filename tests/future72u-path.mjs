// Independent checks of the service walk, in survey metres and ride
// seconds relative to the rear shuttle stopping.
import assert from 'node:assert/strict'
import {plan,cleared,futureGround} from '../src/future-plan.mjs'
import {yardZero,rideCar,traffic} from '../src/future-ride.mjs'
import {trainAt} from '../src/future-rail.mjs'
import {trailStones} from '../src/stones.mjs'
import {timetable} from '../src/future-sign-state.mjs'
import {footpathAt,pathLength,pathMark,pathService} from '../src/future-footpath.mjs'
import {crewAt,dutyPeriod,startWalk} from '../src/future-walk.mjs'
import {staticBoxes} from './helpers/future72n-static.mjs'

const {abs,cos,sin,hypot,min,max,floor,ceil,PI}=Math
const near=(v,w,e)=>assert.ok(abs(v-w)<e,v+' vs '+w)
function gap(p,q,l=q.l,w=q.w){
 const dx=p.x-q.x,dy=p.y-q.y,c=cos(q.yaw),s=sin(q.yaw)
 return hypot(max(0,abs(dx*c+dy*s)-l/2),max(0,abs(dy*c-dx*s)-w/2))
}

// The route passes the mast 42.50 m north of the works, on its west
// side. Its 2.61 m plinth leaves 626 - 2.61/2 - 623.5 = 1.195 m.
// At the board the margin to the excavator is
// 652 - 4.612/2 - 646.722 = 2.972 m, measured to the suit centre.
// The 15 degree tangent crosses the southbound lane at 75 degrees.
const start=footpathAt(0),service=footpathAt(pathService),end=footpathAt(pathLength)
near(start.x,623.5,.001)
near(start.y,-2281.5,.001)
near(service.y,-2239,.001)
near(end.x,646.722,.001)
near(end.y,-2198.277,.001)
near(footpathAt(pathMark).yaw,PI/12,1e-6)
const dx=end.x-plan.stop.x-timetable.x,dy=end.y-plan.stop.y-timetable.y
near(dx*cos(timetable.yaw)+dy*sin(timetable.yaw),-1.10,.001)
near(dy*cos(timetable.yaw)-dx*sin(timetable.yaw),.55,.001)

// Include the full height of a standing suited worker. Filter by each
// object's circumradius so a long beam cannot slip through by its centre.
const fixed=staticBoxes().filter(q=>{
 const r=hypot(q.l,q.w)/2+2
 return q.z0< -198&&q.z1> -203&&q.x>=start.x-r&&q.x<=end.x+r&&
  q.y>=start.y-r&&q.y<=plan.rail.crossing.y+r
})
const find=id=>fixed.find(p=>p.id.startsWith(id+'#'))
near(gap(service,find('inspection mast')),1.195,.001)
near(gap(end,find('board')),.84,.001)
assert.ok(fixed.some(q=>q.id.startsWith('pillar base#')&&gap(start,q)<1.6))

// A 1.4 m clear strip, sampled every 5 cm, including the short hollow
// at the west tyre rut. Check the 30–1000 mm stone stream along this
// path too, outside the roadside cells used by the traffic tests.
let obstacle=Infinity,grade=0,curvature=0
const cells=new Set()
for(let i=0;i<=ceil(20*pathLength);i++){
 const s=min(i/20,pathLength),p=footpathAt(s),a=footpathAt(s-.01),b=footpathAt(s+.01)
 near(hypot(b.x-a.x,b.y-a.y),.02,1e-7)
 const turn=(a.yaw-b.yaw)/.02
 assert.ok(turn>=-1e-9&&turn<=1/3.5+1e-9)
 assert.ok(abs(a.yaw+b.yaw-2*p.yaw)<.000066)
 curvature=max(curvature,turn)
 for(const q of fixed)obstacle=min(obstacle,gap(p,q))
 for(let j=-5;j<=5;j++){
  const x=p.x+.14*j*sin(p.yaw),y=p.y-.14*j*cos(p.yaw)
  const u=futureGround(x+.05,y)-futureGround(x-.05,y)
  const v=futureGround(x,y+.05)-futureGround(x,y-.05)
  grade=max(grade,hypot(u,v)/.10)
 }
 for(let x=floor(p.x-1.5);x<=floor(p.x+1.5);x++)
  for(let y=floor(p.y-1.5);y<=floor(p.y+1.5);y++)cells.add(x*65536+y)
}
assert.ok(obstacle>.75&&grade<.14)
let largest=0
for(const k of cells){
 const i=Math.round(k/65536)
 for(const q of trailStones(i,k-65536*i))
  if(!cleared(q.x,q.y,false,q))largest=max(largest,q.d)
}
assert.ok(largest>0&&largest<.09)

// Include all three dwells. Use the actual clock and worker positions,
// independent of the path's step table. Reserve a radius of 0.85 m for
// the person, pack and case plus 2 m to each moving machine.
assert.ok(dutyPeriod>=600)
let machine=Infinity,shuttle=Infinity,train=Infinity
const crossings=[[],[]],jobs=[],stop=yardZero
let last,working
for(let i=ceil(-stop*24);i<=ceil((startWalk+dutyPeriod)*24);i++){
 const t=i/24,now=stop+t,people=crewAt(plan,t).filter(p=>p.task==='carry')
 const {column,lead}=traffic(now),rear=rideCar(now),cars=trainAt(plan,t)
 assert.equal(people.length,2)
 for(const [j,p] of people.entries()){
  const q=last?.[j]
  if(q){
   assert.ok(hypot(p.x-q.x,p.y-q.y)<=.876/24+1e-6)
   if(t>=-60&&t<=80){
    assert.ok(p.metres>=q.metres-1e-8&&!p.turning)
    assert.ok(abs(p.yaw-q.yaw)<.04)
   }
   if(q.x<plan.stop.x&&p.x>=plan.stop.x){
    const a=abs(cos(p.yaw-plan.stop.yaw))
    assert.ok(a<=sin(PI/12)+1e-8&&p.speed>.70)
    // The shuttles have left for the growth street, 100 m and more away.
    assert.ok(Math.min(hypot(p.x-rear.x,p.y-rear.y),hypot(p.x-lead.x,p.y-lead.y))>100)
    crossings[j].push(t)
   }
  }
  for(const m of column)machine=min(machine,gap(p,m,10+7*abs(sin(m.pitch)),4.612))
  for(const car of [lead,rear]){
   const {height,length,width}=plan.car
   shuttle=min(shuttle,gap(p,car,length+2*height*abs(sin(car.pitch)),width+2*height*abs(sin(car.roll))))
  }
  for(const car of cars)train=min(train,gap(p,car,6.722+5.2*abs(sin(car.pitch)),2.704))
 }
 if(t>=startWalk){
  if(people.every(p=>p.job)){
   if(!working){
    const centre=(people[0].metres+people[1].metres)/2
    working={centre,begin:t}
    jobs.push(working)
   }
   working.end=t
   assert.ok(people.every(p=>p.speed===0))
  }else working=null
 }
 last=people
}
assert.ok(machine>2.85&&shuttle>2.85&&train>2.85)
assert.ok(crossings.every(row=>row.length===1&&row[0]>45&&row[0]<60))
assert.equal(jobs.length,3)
for(const [i,p] of jobs.entries()){
 assert.ok(p.end-p.begin>=180)
 near(p.centre,[pathLength-1.05,pathService,1.05][i],.01)
}
console.log('PASS service walk, fixed and moving clearances from centre (m), crossings (s)',
 {pathLength,obstacle,largest,grade,curvature,machine,shuttle,train,crossings,jobs})
