import assert from 'node:assert/strict'
import * as T from 'three'
import {cloth} from '../src/suit-cloth-data.mjs'
import {suitModel} from '../src/suit-model.mjs'
import {seatedRig} from '../src/future-rider-rig.mjs'
import {rideDuration,rideState} from '../src/future-ride.mjs'
import {plan} from '../src/future-plan.mjs'

// Three hand checks in the upper torso frame, millimetres. At the
// nape the last woven course is at 441, the bearing at 585.153 - 148.
// The hem is 140 aft and 38 below the bearing. For pitch p the overlap
// is 3.847 + 38 cos(p) + 140 sin(p), before the extra 4 mm rolled lip.
const examples=[[0,41.847],[-.20,13.276],[-.41,-17.108]]

// Intersect a meridian with the actual polygon, interpolating between
// vertices. A negative radius belongs to the far side of the opening.
function cut(points,x,y){
 let a=points.at(-1),da=a.x*y-a.y*x
 for(const b of points){
  const db=b.x*y-b.y*x
  if((db>0)!==(da>0)){
   const t=da/(da-db)
   const r=x*(a.x+t*(b.x-a.x))+y*(a.y+t*(b.y-a.y))
   if(r>0)return {r,z:a.z+t*(b.z-a.z)}
  }
  a=b;da=db
 }
 assert.fail('neck no longer surrounds the bearing')
}

function gauge(far,riding){
 const suit=suitModel({driving:!riding,riding,far,person:riding?2:1})
 const move=seatedRig(suit,riding?null:new T.Group())
 const [mesh]=suit.children,{position,surf}=mesh.geometry.attributes
 const link=name=>suit.userData.links.find(l=>l.name===name)
 const body=mesh.skeleton.getBoneByName('hut')
 const [columns,rows]=cloth.hut00,n=far?16:columns,m=far?Math.ceil(rows/5):rows
 const course=link('hut').first+6*n*(m-1)+5
 let hem=link('helmet').first
 while(hem<link('helmet').end&&Math.abs(surf.getY(hem)-.91)>.0001)hem++
 assert.ok(hem<link('helmet').end)
 const local=new T.Matrix4()
 function sample(first,points){
  for(const [j,v] of points.entries()){
   const i=first+6*j
   mesh.applyBoneTransform(i,v.fromBufferAttribute(position,i)).applyMatrix4(local)
   v.y-=.007 // chest +120, centre of the neck dam -113 from the eye
  }
  return points
 }
 const ring=count=>Array.from({length:count},()=>new T.Vector3())
 move()
 local.copy(body.matrixWorld).invert()
 const edge=sample(course,ring(n)),bottom=ring(far?32:66)
 const rays=Array.from({length:32},(_,j)=>{
  const x=Math.sin(j*Math.PI/16),y=Math.cos(j*Math.PI/16)
  return {x,y,...cut(edge,x,y)}
 })
 function pose(q){
  move(q)
  local.copy(body.matrixWorld).invert()
  sample(hem,bottom)
 }
 for(const [pitch,mm] of examples){
  pose({pitch})
  const overlap=1000*(rays[16].z-cut(bottom,0,-1).z)
  assert.ok(Math.abs(overlap-mm)<.001,[pitch,mm,overlap])
 }
 return q=>{
  pose(q)
  let least=Infinity
  for(const ray of rays){
   const p=cut(bottom,ray.x,ray.y)
   assert.ok(p.r<ray.r,'hem outside the collar')
   least=Math.min(least,ray.z-p.z)
  }
  return least
 }
}
const seats=[gauge(false,false),gauge(false,true),gauge(true,false),gauge(true,true)]
const ride=rideState(plan.car)
ride.sit()
const least=Array(4).fill(Infinity),bow=Array(4).fill(0)
for(let i=0;i<=Math.ceil((7.5+rideDuration())*24);i++){
 const state=ride.advance(i?1/24:0)
 const crew=[...state.car.crew,...state.lead.crew]
 for(const [j,q] of crew.entries()){
  const overlap=seats[j](q),stop=j%2?.079:.059
  least[j]=Math.min(least[j],1000*overlap)
  assert.ok(overlap>=.010,[i/24,j,overlap])
  assert.ok(Math.abs(q.lean)<=stop+1e-8)
  if(q.pitch<-.17)bow[j]=Math.max(bow[j],q.lean)
 }
}
for(const [j,angle] of bow.entries())assert.ok(angle>(j%2?.078:.058))
console.log('PASS 72t neck overlap, 32 meridians per occupant at 24 Hz, minimum mm',least)
