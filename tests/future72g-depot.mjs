import assert from 'node:assert/strict'
import {plan as p,rideAt,futureGround} from '../src/future-plan.mjs'
import {pressureLock,lockLights} from '../src/future-hatch.mjs'
import {pack} from '../src/assemblies.mjs'
import {serviceCourt} from '../src/future-terraces.mjs'
import {panels} from '../src/future-processing.mjs'

const {abs,hypot,min,max,PI}=Math
const {aisle,bays,road,bypass,transfer}=p.depot
const first=q=>q.points[0],last=q=>q.points.at(-1)
const paths=[aisle,road,bypass,transfer,...bays.map(q=>q.spur)]
const near=(a,b)=>assert.ok(abs(a-b)<.00001,[a,b])
const items=[...p.terraces,p.hall,...p.homes,...p.greenhouses,p.store,...p.domes,
 ...p.terraceTanks,p.terraceSolar,...p.terraceDishes,...p.supports,...p.lamps,p.comms]
let maxGrade=0,clearance=Infinity
for(const t of paths){
 let prev
 const L=last(t).s
 // Include the terminal points. A tick of 25 cm is smaller than the
 // smallest axle tyre. Test the swept strip against every footprint.
 for(let j=0;j<=Math.ceil(4*L);j++){
  const q=rideAt(min(L,j*.25),t.points)
  const z=futureGround(q.x,q.y)
  near(z,q.z)
  if(prev)maxGrade=max(maxGrade,abs(z-prev.z)/(q.s-prev.s))
  prev=q
  for(const obj of items){
   const w=obj===p.comms?5:obj.width?obj.width/2:obj.watts?1.04:.24
   const l=obj.length?obj.length/2:w
   // Station boundary at the end of a parking spur is square.
   const dx=max(0,abs(obj.x-q.x)-w),dy=max(0,abs(obj.y-q.y)-l)
   let gap=hypot(dx,dy)-t.width/2
   if(t.points.length===2&&Math.sign(obj.y-first(t).y)!==Math.sign(last(t).y-first(t).y)&&
      abs(obj.y-first(t).y)>l)continue
   clearance=min(clearance,gap)
   assert.ok(gap>=-.0001,JSON.stringify({q,site:[obj.x,obj.y],gap}))
  }
 }
}
assert.ok(maxGrade<=.12)
const mobile=[...p.carriers,...p.cranes.slice(2),...p.pavers,...p.excavators.slice(3,5),p.cars[2]]
assert.equal(bays.length,mobile.length)
for(const machine of mobile){
 const {spur}=bays.find(a=>a.machine===machine)
 const width=machine.track?machine.track*2+machine.b:machine===p.cars[2]?p.car.width:6.8
 assert.ok(min(spur.width,aisle.width)>=width+2)
 near(machine.x,last(spur).x)
 near(last(spur).y,first(aisle).y)
 near(rideAt(machine.x-first(aisle).x,aisle.points).z,last(spur).z)
 assert.ok(Math.sin(machine.yaw)*(last(spur).y-machine.y)>0)
 for(const other of mobile)if(other!==machine&&other.y===machine.y){
  const w=other.track?other.track*2+other.b:other===p.cars[2]?p.car.width:6.8
  assert.ok(abs(machine.x-other.x)>.5*(width+w)+1)
 }
}
for(const q of p.cranes.slice(0,2))near(q.x,last(road).x)
near(first(bypass).y,p.cranes[0].y)
near(last(bypass).y,p.cranes[1].y)
near(first(road).x,p.roads[4][0].x)
near(first(transfer).y,p.transport[0][0].y)
near(last(transfer).y,p.terraceCranes.at(-1).y)
const joins=rideAt(p.roads[3][0].x-first(aisle).x,aisle.points)
near(joins.z,rideAt(joins.y-p.roads[3][0].y,p.roads[3]).z)
for(const h of p.terraces){
 const court=serviceCourt(h)
 if(court)assert.ok(court.depth>=6&&court.depth<=12&&court.width<h.width)
}
assert.deepEqual(panels(p).map(q=>q.name),['HANGAR 2','WATER PLANT','OXYGEN PLANT'])
for(const close of [true,false]){
 const g=pack(()=>pressureLock(close))
 g.computeBoundingBox()
 assert.ok(g.boundingBox.min.y< -7.48&&g.boundingBox.max.z>4)
 assert.ok(g.attributes.position.array.every(Number.isFinite))
}
const lamps=pack(lockLights)
assert.ok(lamps.attributes.position.count>0)
near(56000*1.9/.006,17733333.33333333)
near((2*PI*1.9*5+2*PI*1.9**2)*.006*7.85*1.5,5.819621319993837)
console.log('PASS depot streets, transfer bay and pressure lock',{maxGrade,clearance})

