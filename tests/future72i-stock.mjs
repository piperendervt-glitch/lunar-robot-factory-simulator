import assert from 'node:assert/strict'
import {DataUtils,Vector3,Mesh,MeshStandardMaterial} from 'three'
import {pack} from '../src/assemblies.mjs'
import {group} from '../src/mesh.mjs'
import {plan} from '../src/future-plan.mjs'
import {shells,shellGeometry} from '../src/future-shell.mjs'
import {printDepth} from '../src/future-print-spec.mjs'
import {shopServices,shopStock} from '../src/future-foundry.mjs'
import {columns,cooling,floor,furnace,portal} from '../src/heavy-shop-view.mjs'
import {roomInput} from '../src/future-room-light.mjs'
import {dimensions,integrateRooms} from '../src/future-room-grid.mjs'
import {SENSOR} from '../src/exposure.mjs'

const metal=new MeshStandardMaterial()
const kit={metal,terrain:{},mesh:fn=>new Mesh(pack(fn),metal)}
const {root}=shells({hall:plan.hall,store:plan.store,homes:[],greenhouses:[]},kit)
const rack=root.getObjectByName('storeCooling'),{radius,length,wall,thickness}=plan.store
const {position,normal}=rack.geometry.attributes
// The entire heat exchanger, except the mounts and the feed tubes,
// must stand clear of the printed tips. No part reaches the pressure
// space, either cap or a transport lane.
const tips=radius-.15+printDepth.store,leaves=new Set()
let east=0
for(let i=0;i<position.count;i++){
 const x=position.getX(i),y=position.getY(i)+rack.position.y,z=position.getZ(i)
 assert.ok(x>radius-thickness)
 east=Math.max(east,x)
 assert.ok(Math.abs(y)<=length/2-radius&&z>=0&&z<=wall)
 const n=new Vector3().fromBufferAttribute(normal,i)
 if(Math.abs(n.y)<.001&&n.z>.95&&n.z<.999){
  assert.ok(x>tips)
  leaves.add(Math.round(z/.314))
 }
}
assert.equal(leaves.size,7)
// Include the points between waypoints. The half-step margin also
// covers the unsampled distance from each end of the interval.
for(const {width,points} of plan.lanes)for(let i=1;i<points.length;i++){
 const a=points[i-1],dx=points[i].x-a.x,dy=points[i].y-a.y
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)*4))
 for(let j=0;j<=steps;j++){
  const x=a.x+j*dx/steps-plan.store.x,y=a.y+j*dy/steps-plan.store.y
  assert.ok(Math.hypot(Math.max(0,Math.abs(x)-east),
   Math.max(0,Math.abs(y)-length/2))>width/2+.125)
 }
}
for(const p of [plan.hall,plan.store,plan.homes[0]])for(const distant of [false,true]){
 const {lipSlope,position}=shellGeometry(p,false,distant).plates.attributes
 assert.equal(lipSlope.count,position.count)
 assert.equal(lipSlope.itemSize,4)
 assert.ok(lipSlope.array.every(Number.isFinite))
 let seam=false,face=false
 for(let i=0;i<lipSlope.count;i++){
  if(lipSlope.getW(i)===0)seam=true
  if(lipSlope.getW(i)>1)face=true
 }
 assert.ok(seam&&face)
}

for(const level of [0,1,2]){
 const g=shopStock(pack(()=>{
  floor(level)
  cooling(level)
  group([4.6,0,0],0,()=>furnace(level))
  for(const x of columns)group([x,0,0],0,()=>portal(level))
  shopServices(level)
 }))
 const {finish:f,color:c,surf:s,position:v}=g.attributes
 const types=new Set(),grades=new Set()
 let hot=false
 for(let i=0;i<v.count;i++){
  const id=f.getX(i)&31
  assert.equal(id,f.getX(i-i%3)&31)
  types.add(id)
  if(f.getZ(i)>240)hot=true
  if(id===24){
   assert.ok(c.getX(i)>.09&&c.getX(i)<.15)
   assert.ok(s.getY(i)>.8)
  }
  if(id===6&&Math.abs(v.getY(i)+4.766)<.1)
   assert.ok(c.getX(i)>.045&&c.getX(i)<.1)
  if(id>=1&&id<=3)grades.add(Math.round(10*s.getY(i)))
 }
 for(const id of [2,6,10,24])assert.ok(types.has(id))
 assert.ok(hot&&grades.size>=3)
}
// Hand check. From (4,88,0) the 20 m ray to a 1 kW head crosses
// the portal at (10.68,88,5.01). Moving the receiver 4 m south clears
// both its base and post. The alpha channel carries only blocked lux.
const input=roomInput()
input.worksLamps=[[20,88,12,-16,0,-12,1,3]]
input.hallLamps=[]
const job=integrateRooms(input)
let result
do{result=job.next()}while(!result.done)
const hidden=y=>DataUtils.fromHalfFloat(result.value[4*(21+dimensions[0]*(47+y/2))+3])*136000/SENSOR
const onAxis=150000*4/(2*Math.PI)*.6/(400+1.35)
assert.ok(Math.abs(hidden(88)-onAxis)<.2)
assert.equal(hidden(84),0)
console.log('PASS printed seams, cold store clearances, shop finishes, heat marks and portal shadow')
