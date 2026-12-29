import assert from 'node:assert/strict'
import {plan,rideAt} from '../src/future-plan.mjs'
import {rideCar,rideDuration,traffic,convoyStart} from '../src/future-ride.mjs'
import {localFrame} from '../src/future-suspension.mjs'
import {EXCAVATOR} from '../src/heavy.mjs'
import {motionBoxes} from './helpers/future72n-motion.mjs'
import {staticBoxes} from './helpers/future72n-static.mjs'

const {abs,sin,cos,min,max,floor}=Math
const stop=rideDuration(),eps=1e-6
function prepare(b){
 const {x,y,yaw,l,w,z0,z1}=b
 assert.ok(Number.isFinite(x+y+yaw+l+w+z0+z1)&&l>0&&w>0&&z1>z0,b.id)
 b.c=cos(yaw)
 b.s=sin(yaw)
 b.dx=(abs(b.c)*l+abs(b.s)*w)/2
 b.dy=(abs(b.s)*l+abs(b.c)*w)/2
 return b
}

// Separating axes decide penetration. For disjoint rectangles the closest
// points include a corner, even if two parallel edges tie. A projected
// gap alone would underestimate the distance around the corner of a turn.
function corners(a,b){
 let d=Infinity
 for(const u of [-a.l/2,a.l/2])for(const v of [-a.w/2,a.w/2]){
  const x=a.x-b.x+u*a.c-v*a.s,y=a.y-b.y+u*a.s+v*a.c
  const dx=max(0,abs(x*b.c+y*b.s)-b.l/2),dy=max(0,abs(y*b.c-x*b.s)-b.w/2)
  d=min(d,dx*dx+dy*dy)
 }
 return d
}
function gap(a,b){
 const x=a.x-b.x,y=a.y-b.y,c=abs(a.c*b.c+a.s*b.s),s=abs(a.s*b.c-a.c*b.s)
 const h=max(abs(x*a.c+y*a.s)-(a.l+c*b.l+s*b.w)/2,
  abs(y*a.c-x*a.s)-(a.w+s*b.l+c*b.w)/2,
  abs(x*b.c+y*b.s)-(b.l+c*a.l+s*a.w)/2,
  abs(y*b.c-x*b.s)-(b.w+s*a.l+c*a.w)/2)
 const z=max(a.z0-b.z1,b.z0-a.z1)
 if(h<=0)return max(h,z)
 return Math.sqrt(min(corners(a,b),corners(b,a))+max(0,z)**2)
}

// Bound all eight pitched and rolled corners in the vehicle's yaw frame.
// The 4.612 m excavator width includes hub caps, outside the tyre contact.
function vehicle(id,p,l,w,h){
 const q={roll:0,...p},a=abs(sin(q.pitch)),b=cos(q.pitch),c=abs(sin(q.roll)),d=cos(q.roll)
 const mid=localFrame(q)(0,0,h/2),height=a*l+b*(c*w+d*h)
 return prepare({id,x:mid.x,y:mid.y,yaw:p.yaw,l:b*l+a*(c*w+d*h),w:d*w+c*h,
  z0:mid.z-height/2,z1:mid.z+height/2,wheeled:true,v:p.v})
}
const shuttle=(id,p)=>vehicle(id,p,plan.car.length,plan.car.width,plan.car.height)
const excavator=(p,i)=>vehicle('excavator'+i,p,plan.excavators[i].length,4.612,3.49)

// Index the entire static footprint, including long spans. Query every
// cell touched by the moving box and the pedestrian safety margin.
const cells=new Map(),fixed=staticBoxes()
for(const kind of ['works pillar','board','lamp shaft','parked excavator','stone','block'])
 assert.ok(fixed.some(b=>b.id.startsWith(kind+'#')),kind)
assert.equal(fixed.filter(b=>b.person).length,7)
function visit(b,pad,fn){
 for(let i=floor((b.x-b.dx-pad)/12);i<=floor((b.x+b.dx+pad)/12);i++)
  for(let j=floor((b.y-b.dy-pad)/12);j<=floor((b.y+b.dy+pad)/12);j++)fn(i*65536+j)
}
for(const b of fixed)visit(prepare(b),0,key=>{
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(b)
})
const nearest={},issues=new Map()
function record(label,a,b,d,t,limit){
 const pair=a.id+' / '+b.id
 if(!nearest[label]||d<nearest[label].d)nearest[label]={pair,t,d}
 if(d>=limit-eps)return
 const key=label+' '+pair
 if(!issues.has(key))issues.set(key,[])
 const runs=issues.get(key)
 if(!runs.length||t-runs.at(-1).end>.25+eps)runs.push({key,start:t,d,t})
 const run=runs.at(-1)
 run.end=t
 if(d<run.d)Object.assign(run,{d,t})
}
function check(a,b,t){
 if(a.group&&a.group===b.group){
  // Couplers overlap only between consecutive cars. The other groups
  // each describe one assembly, including its guides and service joints.
  if(a.group!=='train'||abs(a.railcar-b.railcar)<=1)return
 }
 const person=a.person&&b.wheeled&&b.v!==0||b.person&&a.wheeled&&a.v!==0
 const pad=person?4:0
 if(abs(a.x-b.x)>a.dx+b.dx+pad||abs(a.y-b.y)>a.dy+b.dy+pad||
    max(a.z0-b.z1,b.z0-a.z1)>pad)return
 const d=gap(a,b)
 if(d< -eps)record('overlap',a,b,d,t,0)
 if(person)record('pedestrian',a,b,d,t,2)
}

const seen=new Set(),ramp=plan.roads[1]
let samples=0,first,last
function sample(t){
 const {lead,column}=traffic(t)
 const rear=shuttle('car',rideCar(t)),front=shuttle('lead',lead)
 const machines=column.map(excavator)
 const moving=[rear,front,...machines,...motionBoxes(t).map(prepare)]
 // Begin eight metres before the lead nose reaches the near verge.
 // Include both cars until the entire trailing box has left the far verge.
 const east=ramp[0].x+plan.road.width/2,west=ramp[0].x-plan.road.width/2
 const crossing=front.x-front.dx<=east+8&&rear.x+rear.dx>=west
 if(crossing){
  first??=t
  last=t
 }
 for(const a of [front,rear])for(const b of machines)
  // The two cars overtake the excavator at the head of the convoy on the
  // ramp, a lane apart. The others keep well clear of the crossing.
  record(crossing?'crossing':'approach/pass',a,b,gap(a,b),t,b===machines.at(-1)?.9:crossing?8:5)
 for(const [i,a] of moving.entries()){
  seen.add(a.id)
  for(let j=0;j<i;j++)check(a,moving[j],t)
  visit(a,4,key=>{
   for(const b of cells.get(key)??[])if(b.checked!==a){
    b.checked=a
    check(a,b,t)
   }
  })
 }
 samples++
}
for(let i=-40;i/4<stop+180;i++)sample(i/4)
sample(stop+180)
console.log({samples,fixed:fixed.length,moving:seen.size,first,last,nearest})
const faults=[...issues.values()].flat()
if(faults.length)console.table(faults)
assert.equal(faults.length,0,'clearance violations')
assert.ok(first<100&&last>126,first+' '+last)
for(const id of ['car','lead','excavator0','excavator1','excavator2','tanker','rover',
 'carry0','carry1','signal2','signal3','door1','door-1','tug','welder','inspection',
 'supply','approach','hallLoad','factoryDrum','crane0Tile'])assert.ok(seen.has(id),id)
for(let i=0;i<=plan.rail.cars;i++)assert.ok(seen.has('train'+i))

// Independent spot checks in survey metres. The convoy covers half a metre
// a second after its one second start.
const near=(v,w)=>assert.ok(abs(v-w)<.01,v+' vs '+w)
for(const t of [118,121,124]){
 const {lead,column}=traffic(t),head=column.at(-1),car=rideCar(t)
 near(head.x,652)
 near(head.y,ramp[0].y+plan.excavators[2].s+(t-convoyStart-.5)*EXCAVATOR.speed)
 near(lead.x,647.4)
 // Straight ahead on the ramp: 4.6 m between the axes, less half of both.
 const d=gap(shuttle('lead',lead),excavator(head,2)),abreast=abs(lead.y-head.y)<4
 if(abreast)near(d,4.6-1.32*cos(lead.roll)-2.306-2.62*abs(sin(lead.roll)))
 console.log('overtaking on the ramp (m)',t,d,lead.y-head.y,car.y-head.y)
}
console.log('PASS tour traffic, pedestrian margins and fixed obstacles')
