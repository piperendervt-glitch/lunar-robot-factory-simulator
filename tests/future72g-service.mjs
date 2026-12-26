import assert from 'node:assert/strict'
import {plan as p,futureGround as ground,rideAt} from '../src/future-plan.mjs'
import {padMarkers,landingFlood} from '../src/future-lighting.mjs'
import {inspectAt} from '../src/future-depot.mjs'
import {flight,portCycle} from '../src/future-flight.mjs'
import {trainAt} from '../src/future-rail.mjs'
import {truckAt} from '../src/future-haul.mjs'
import {haulSpec} from '../src/future-machine-spec.mjs'

const {hypot,cos,sin,min,max,abs,ceil}=Math
const near=(a,b)=>assert.ok(abs(a-b)<1e-5,`${a} vs ${b}`)
// Swept corridor. The box extents are horizontal half dimensions. A
// stopped vehicle can reverse or skid-steer on the hardstand, with the
// valve or welding arm folded. Only intended grade crossings are shared.
const blocks=[]
function block(name,q,w=q.width/2,l=q.length/2){
 assert.ok(Number.isFinite(w+l+q.x+q.y))
 blocks.push({name,x:q.x,y:q.y,w,l})
}
for(const q of [...p.stages,...p.terraces,...p.terraceTanks,...p.domes,...p.homes,...p.greenhouses,
 ...p.terraceCranes,p.store,p.hall])block('building',q)
for(const q of p.lamps)block('lamp',q,.96,.96)
for(const q of p.supports)block('pipe shoe',q,.95,.95)
for(const q of p.hubs)block('junction',q,3.25,3.25)
for(const q of p.towers)if(q.x>135&&q.x<380&&q.y<-1400)block('mast',q,8,8)
const pad=p.pads[p.lander.pad]
for(const q of landingFlood(pad).poles)block('flood rack',{x:pad.x+q.x,y:pad.y+q.y},1.5,1.5)
for(const [x,y] of padMarkers(pad,ground).lane)block('taxi light',{x:pad.x+x,y:pad.y+y},.26,.26)
block('lander',p.lander,14,15)
block('pad vessel',pad,14,15)
block('oxygen bottles',{x:p.tanks.x+10,y:p.tanks.y+3},4,6)
block('supply skids',{x:p.tanks.x-4,y:p.tanks.y+4},10,7)
const gaps={}
function clear(name,x,y,extent){
 for(const q of blocks){
  const u=max(0,abs(x-q.x)-q.w),v=max(0,abs(y-q.y)-q.l)
  if(u>10||v>10)continue
  const gap=hypot(u,v)-extent
  assert.ok(gap>0,`${name} at ${x},${y} and ${JSON.stringify(q)}: ${gap}`)
  gaps[name]=min(gaps[name]??Infinity,gap)
 }
}
const slopes={}
function line(name,a,b,width,limit=.12){
 const dx=b.x-a.x,dy=b.y-a.y,len=hypot(dx,dy),n=ceil(len*8),half=width/2+1
 assert.ok(len>0)
 for(let i=0;i<=n;i++){
  const x=a.x+dx*i/n,y=a.y+dy*i/n
  clear(name,x,y,half+.063)
  if(!i)continue
  for(const side of [-half,-width/2,0,width/2,half]){
   const u=x-side*dy/len,v=y+side*dx/len
   const k=abs(ground(u,v)-ground(u-dx/n,v-dy/n))*n/len
   slopes[name]=max(k,slopes[name]??0)
   assert.ok(k<=limit+1e-6,`${name} ${u} ${v} : ${k}`)
  }
 }
}

// 1.11 m from centreline to axle base plus 0.551 m to the hub tip.
const width=2*(1.11+.551)
const [valve,weld]=p.lanes.filter(q=>q.tender)
const [dock]=valve.points
near(dock.x,p.tanks.x+3);near(dock.y,p.tanks.y+inspectAt(0).y)
line('valve stop',dock,{x:dock.x,y:p.tanks.y+inspectAt(24).y},width)
near(weld.points[0].y,p.welder.y)
assert.ok(abs(weld.points[0].x-p.welder.x)<.1)
for(const [name,q,road] of [['valve',valve,p.transport[1]],['welder',weld,p.roads[3]]]){
 assert.ok(q.width>=width+2)
 for(let i=1;i<q.points.length;i++)line(name,q.points[i-1],q.points[i],width)
 const tie=q.points.at(-1),cross=rideAt(tie.y-road[0].y,road)
 for(const axis of ['x','y','z'])near(cross[axis],tie[axis])
}

// A single gate through the berm and the two rows of taxi lights.
const entry=p.transport.at(-1).at(-1)
near(entry.x,pad.x);near(entry.y,pad.y-80);near(entry.z,pad.z)
assert.ok(pad.gate>=width+2)
let closest=-Infinity
for(let t=0;t<portCycle;t+=.25)closest=max(closest,flight(t).truckY)
near(closest,-18)
line('tug',entry,{x:pad.x,y:pad.y+closest},width)
// The original centre lane stays open. The L27 loading platform
// comes down a second lane 32 m east from a 65 m radial hold.
const wait={x:p.lander.x,y:pad.y+Math.sqrt(65**2-(p.lander.x-pad.x)**2)}
line('L27 tug',wait,{x:p.lander.x,y:pad.y-closest},width)

// The factory forecourt is level from the parked car to the delivery
// street. The three completed excavators have their own lane through
// the 20 m clear span. Existing heavy roads are rated to 10 degrees.
const street=p.roads[1],park=p.cars[3]
line('car',park,rideAt(park.y-street[0].y,street),p.car.width)
const moving=p.excavators.filter(q=>q.moving)
assert.equal(moving.length,3)
for(const q of moving)near(q.x,street[0].x)
assert.ok(p.factory.aisle>=13&&p.road.width>=4+2)
line('excavators',moving[0],street.at(-1),4,Math.tan(Math.PI/18))
for(const q of p.rail.piers)assert.ok(abs(q.x-street[0].x)>3+1.5)
const crossing=p.rail.crossing
assert.ok(abs(crossing.x-street[0].x)+3<=crossing.width/2)

// Rail vehicles stay on the rails through the flush crossing. Check
// every centre position, including the chord error at the tight turn.
const rail=p.rail,last=trainAt(p,325)[0]
near(last.s,rail.length-4)
assert.ok(last.y-3.36>p.factory.y+p.factory.length/2)
for(let s=4;s<=rail.length-4;s+=.25){
 const a=rail.sample(s-1.78),b=rail.sample(s+1.78)
 const x=(a.x+b.x)/2,y=(a.y+b.y)/2,yaw=Math.atan2(b.y-a.y,b.x-a.x)
 const grade=abs(a.z-b.z)/hypot(a.x-b.x,a.y-b.y)
 slopes.rail=max(slopes.rail??0,grade)
 assert.ok(grade<=.037001)
 for(const u of [-3.36,0,3.36])clear('rail',x+u*cos(yaw),y+u*sin(yaw),2.34+.15)
}
// Moving tanker through all four roads, including both quarter-turns
// into the depot approach and the bend south of the landing field.
const streets=new Set()
for(let t=0;t<900;t+=.1){
 const v=truckAt(p,t)
 streets.add(v.street)
 assert.ok(abs(Math.tan(v.pitch))<=Math.tan(Math.PI/18))
 for(const u of [-haulSpec.length/2,0,haulSpec.length/2])
  clear('tanker',v.x+u*cos(v.yaw),v.y+u*sin(v.yaw),haulSpec.width/2+1+.2)
}
assert.equal(streets.size,4)
console.log('PASS service vehicle clearances and grades',{gaps,slopes})
