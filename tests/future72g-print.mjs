import assert from 'node:assert/strict'
import {atStation} from './helpers/station.mjs'
import {PerspectiveCamera,Vector3} from 'three'
import {plan} from '../src/future-plan.mjs'
import {shellGeometry,shells,plateRange} from '../src/future-shell.mjs'
import {chamber,printedSkin,printEdge} from '../src/future-print.mjs'
import {printDepth} from '../src/future-print-spec.mjs'
import {rideState} from '../src/future-ride.mjs'
import {localFrame,suspension} from '../src/future-suspension.mjs'
import {seatedEye} from '../src/future-car.mjs'

// Verify the joints of the four charts before cutting the entrances.
// A shared edge has both directions, except along the foundation.
const point=v=>v.slice(0,3).map(x=>Math.round(x*1e5)).join(',')
for(const [kind,p] of Object.entries({hall:plan.hall,home:plan.homes[0],farm:plan.greenhouses[0],hub:chamber})){
 const {length,radius,wall}=p
 let minZ=1,peak=0,area=0,lift=0,triangles=0
 const seams=new Map()
 function distance([x,y,z]){
  const d=Math.hypot(x,Math.max(0,Math.abs(y)-(length/2-radius)),Math.max(0,z-wall))
  return d-radius+.15
 }
 function face(a,b,c,tint,flip){
  if(flip)[b,c]=[c,b]
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   if(!u[2]&&!v[2])continue
   const id=point(u)+'|'+point(v)
   seams.set(id,1+(seams.get(id)||0))
  }
  const normal=new Vector3(...b).sub(new Vector3(...a)).cross(new Vector3(...c).sub(new Vector3(...a)))
  const size=normal.length()*.5
  assert.ok(size>1e-9)
  triangles++
  minZ=Math.min(minZ,normal.normalize().z)
  if(!p.hub){
   const d=[a,b,c].map(distance)
   peak=Math.max(peak,...d)
   area+=size
   lift+=size*(d[0]+d[1]+d[2])/3
  }
 }
 printedSkin({face},{...p,opening:null})
 for(const [pair,count] of seams){
  assert.equal(count,1)
  assert.equal(seams.get(pair.split('|').reverse().join('|')),1,pair)
 }
 assert.ok(minZ>=-Math.SQRT1_2)
 if(!p.hub){
  assert.ok(Math.abs(peak-printDepth[kind])<1e-6)
  assert.ok(Math.abs(lift/area-printDepth[kind]/3)<.004)
 }
 console.log('PASS continuous courses',kind,{triangles,minZ,peak,mean:area?lift/area:null})
}
const human=p=>({...p,hatch:true,opening:{width:3.4,height:3.8}})
const build=human(plan.homes.find(p=>p.building)),head=plan.heads.find(q=>q.onArm!=null)
const angle=(printEdge(build,head.y-build.y)-build.wall)/build.radius
assert.ok(Math.abs(build.x-build.radius*Math.cos(angle)-head.x)<1e-6)
for(const p of [plan.hall,human(plan.homes[0]),plan.homes.find(p=>p.rover),plan.greenhouses[0],build,plan.store]){
 const {skin,plates,hot}=shellGeometry(p,false)
 const {normal:n,position:v}=plates.attributes
 // Only the two upper facets remain at distance. The lip is carried
 // by its interpolated height field. Doors, seats and jambs stay solid.
 const far=shellGeometry(p,false,true)
 assert.equal(far.runs,shellGeometry(p,false).runs)
 assert.equal(far.skin.attributes.position.count,skin.attributes.position.count)
 const {normal,position,joint}=far.plates.attributes
 assert.ok(position.count<.72*v.count)
 assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
 assert.ok(joint.array.some(v=>v>12))
 for(let i=0;i<normal.count;i++)assert.ok(Math.abs(new Vector3().fromBufferAttribute(normal,i).length()-1)<1e-5)
 console.log('PASS distant folds',p.length,v.count/3,'to',position.count/3)
 const count=(v.count+skin.attributes.position.count+(hot?.attributes.position.count||0))/3
 assert.ok(count<=(p===plan.hall?40000:6000),count)
 let steep=0
 for(let i=0;i<v.count;i+=3){
  const at=j=>new Vector3().fromBufferAttribute(v,i+j)
  const normal=at(1).sub(at(0)).cross(at(2).sub(at(0))).normalize()
  assert.ok(normal.dot(new Vector3().fromBufferAttribute(n,i))>.9999)
  steep=Math.max(steep,-normal.z)
 }
 assert.ok(steep<=Math.SQRT1_2)
 if(p.building){
  const b=hot.boundingBox
  assert.ok(b.min.y<=head.y-p.y&&head.y-p.y<=b.max.y)
  assert.ok(b.max.z<head.z-p.z&&b.max.z>head.z-p.z-.6)
 }
 console.log('PASS built exterior',p.length,count,'triangles, max downward slope',Math.asin(steep)*180/Math.PI)
}

// Nominal plate widths at the centre of a 1080-line, 55 degree picture.
const scale=540*new PerspectiveCamera(55).projectionMatrix.elements[5]
const home=plan.homes[0],hub=plan.hubs[0]
const {root,update}=shells({hall:plan.hall,homes:[home],greenhouses:[],hubs:[hub]},{terrain:{}})
const hallPlates=root.getObjectByName('hall').children[1]
const fullHall=shellGeometry(plan.hall,false).plates.attributes.position.count
const solidHall=()=>hallPlates.visible&&hallPlates.geometry.attributes.position.count===fullHall
const rooms=root.getObjectByName('junctions')
assert.ok(Math.abs(plateRange(plan.hall,scale,1)/134-40.25)<.02)
for(const [p,metres,solid] of [
 [plan.hall,449,solidHall],
 [home,237,()=>root.getObjectByName('home').children[1].geometry.attributes.joint.getX(0)<11],
 [{...chamber,...hub,z:hub.z-.95},105,()=>rooms.count===1]
]){
 const reference=plateRange(p,scale,12)
 assert.ok(Math.abs(reference-metres)<.55,reference)
 assert.equal(plateRange(p,scale),2*reference)
 for(const projection of [scale,scale/2]){
  const range=plateRange(p,projection)
  const at=f=>{
   const eye=new Vector3(p.x,p.y-p.length/2-range*f,p.z+p.wall)
   update(eye,{}, {density:2},1,projection)
   return solid()
  }
  assert.ok(at(.95)&&at(.999))
  assert.ok(!at(1.001)&&!at(.961))
  assert.ok(at(.959)&&at(.99))
 }
 console.log('PASS projected plate, 12 px reference / out / back (m)',reference,plateRange(p,scale),plateRange(p,scale)*.96)
}
const farRooms=root.getObjectByName('distantJunctions')
assert.equal(farRooms.geometry.boundingBox.max.z,rooms.geometry.boundingBox.max.z)
assert.ok(farRooms.geometry.attributes.position.count<rooms.geometry.attributes.position.count)

// Exercise the actual plate mesh from the rear passenger's sprung seat.
// Start far away so the first approach must also clear the return band.
const rear=new Vector3(...atStation().frame.rear)
// The mock headset supplies vertical tangents +1 and -1.43. Test both
// its advertised resolution and the viewport actually used by the tour.
for(const [tourVR,projection] of [[false,scale],[false,540*Math.sqrt(3)],[true,2208/2.43],[true,1766/2.43]]){
 const check=(eye,label)=>{
  update(eye,{}, {density:2,tourVR},1,projection)
  assert.ok(solidHall(),label)
 }
 update(new Vector3(0,0,0),{}, {density:2,tourVR},1,projection)
 for(let left=200;left>=0;left-=.25){
  const car=suspension(plan.length-left,false)
  check(localFrame(car)(...seatedEye(plan.car,car,2)),`rear seat, ${left} m to stop`)
 }
 check(rear,'rear seat at stop')
 if(tourVR){
  const {x,y,z,wall,length}=plan.hall
  check(new Vector3(x,y-length/2-300,z+wall),'projected hall beyond the old XR cutoff')
 }
 console.log('PASS solid hall along final 200 m and at stop',tourVR?'XR':'flat',projection)
}

// Reusing the same instances after the entire row changes level must
// update both their geometry and the bounds used by the shadow cameras.
const site=shells(plan,{terrain:{}})
for(const [eye,close] of [[rear,true],[new Vector3(640,-3000,-199),false],[rear,true]]){
 site.update(eye,{}, {density:2},1,scale)
 const units=site.root.getObjectsByProperty('name','home')
 const model=units[0].children[1]
 const batch=site.root.children.find(o=>o.isInstancedMesh&&o.visible&&o.geometry===model.geometry)
 assert.ok(batch&&!model.visible)
 assert.equal(batch.geometry.attributes.joint.getX(0)<11,close)
 if(!batch.boundingBox)batch.computeBoundingBox()
 assert.ok(Math.abs(batch.boundingBox.min.x-home.x-model.geometry.boundingBox.min.x)<1e-4)
 const near=site.root.getObjectByName('junctions'),far=site.root.getObjectByName('distantJunctions')
 assert.equal(near.count+far.count,plan.hubs.length)
 assert.ok(close?near.count>0&&far.count>0:near.count===0)
}
console.log('PASS batched rows and individual junctions on both sides of the switch')
