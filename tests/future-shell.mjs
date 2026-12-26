import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plan,rideAt} from '../src/future-plan.mjs'
import {shells} from '../src/future-shell.mjs'
import {printDepth} from '../src/future-print-spec.mjs'
import {ports} from '../src/future-ports.mjs'
import {airlock} from '../src/future-airlock.mjs'
const kit={metal:new T.MeshStandardMaterial(),terrain:new T.MeshStandardMaterial(),mesh(fn){
 return new T.Mesh(pack(fn),this.metal)
}}
const {root,update}=shells(plan,kit)
const specs=[plan.hall,...plan.homes,...plan.greenhouses,plan.store]
assert.equal(root.children.length,specs.length+1)
assert.equal(root.getObjectByName('junctions').count,plan.hubs.length)
const fixtures=ports(plan,kit)
const plant=fixtures.root.getObjectByName('hallRoof')
const crown=new T.Box3().setFromObject(plant,true)
assert.ok(crown.max.z>plan.hall.z+plan.hall.height&&crown.max.z<plan.hall.z+plan.hall.height+3.5)
assert.ok(crown.min.z>=plan.hall.z-.01)
// The complete ladder, deck and crown must miss the forward
// field, even where the drive curves past the front of the hall.
const skin=plant.geometry.attributes.position
const ribs=new Map()
for(let i=0;i<skin.count;i++){
 const x=skin.getX(i),y=skin.getY(i),id=Math.floor(x)
 if(!ribs.has(id))ribs.set(id,new T.Box2())
 ribs.get(id).expandByPoint(new T.Vector2(x,y))
}
let nearest=Infinity
for(let s=0;s<1004;s+=.25){
 const p=rideAt(s),x=plan.hall.x-p.x,y=plan.hall.y-p.y
 const f=(sign)=>{
  const a=p.yaw+sign*Math.PI/6,nx=-sign*Math.sin(a),ny=sign*Math.cos(a)
  let distance=Infinity
  for(const {min,max} of ribs.values()){
   const u=nx<0?max.x:min.x,v=ny<0?max.y:min.y
   distance=Math.min(distance,nx*(x+u)+ny*(y+v))
  }
  return distance
 }
 nearest=Math.min(nearest,Math.max(f(-1),f(1)))
}
assert.ok(nearest>Math.hypot(...plan.car.seats[2].slice(0,2)),nearest)
const v=new T.Vector3()
for(const [name,n] of Object.entries({hallDoor:1,hallCrane:1,vestibule:12,greenhouseEnd:8})){
 const list=fixtures.root.getObjectsByProperty('name',name)
 assert.equal(list.length,n,name)
}
const check=(a,b,d=.1)=>assert.ok(Math.abs(a-b)<d,[a,b,d].join('/'))
let total=0
const checked=new Set()
for(const [i,p] of specs.entries()){
 const mesh=root.children[i]
 assert.deepEqual(mesh.position.toArray(),[p.x,p.y,p.z])
 const lift=printDepth[p===plan.hall?'hall':p.store?'store':p.diameter?'farm':'home']
 assert.ok(mesh.userData.runs>0)
 total+=mesh.userData.runs
 if(checked.has(mesh.children[0].geometry))continue
 checked.add(mesh.children[0].geometry)
 const {x,y,z}=p
 update(new T.Vector3(x,y-p.length/2-3,z+1.7),{}, {density:3})
 const bounds=new T.Box3().setFromObject(mesh,true)
 check(bounds.min.z,z)
 check(bounds.max.z,z+p.height-.15)
 // The exposed radiator stands outside the printed stock. Check
 // both the unchanged shell envelope and the assembled clearance.
 const shell=bounds.clone()
 if(p.store){
  shell.makeEmpty()
  for(const child of mesh.children)if(child.name!=='storeCooling')shell.expandByObject(child,true)
  check(bounds.min.x,shell.min.x,.001)
  check(bounds.max.x-shell.max.x,.614,.02)
 }
 check(shell.max.x-shell.min.x,p.width+2*(lift-.15))
 check(bounds.max.y,y+p.length/2+lift-.15)
 // The crest tapers back to the supporting radius. Check every
 // vertex above the independent sill, arch and lock collar geometries.
 const {position,color,normal,joint}=mesh.children[1].geometry.attributes
 const straight=p.length/2-p.radius
 for(let i=0;i<position.count;i++){
  v.fromBufferAttribute(position,i)
  assert.ok(joint.getX(i)>=9&&joint.getX(i)<=10)
  assert.ok(normal.getZ(i)>=-Math.SQRT1_2)
  if(v.z<(p===plan.hall?15:4.7))continue
  v.y-=T.MathUtils.clamp(v.y,-straight,straight)
  v.z=Math.max(0,v.z-p.wall)
  // A clipped course on the live edge is a chord of the curved shell.
  const sag=p.building?p.radius*(1-Math.cos(1/p.radius)):0
  assert.ok(v.length()>=p.radius-.15001-sag&&v.length()<=p.radius-.14999+lift)
  assert.ok(v.normalize().dot(new T.Vector3().fromBufferAttribute(normal,i))>.1)
  check(color.getX(i),.105,.0048)
  check(color.getX(i),color.getZ(i),.0031)
 }
 // The portal intersects both concentric arches. A line through
 // the lifted gate must hit the opposite wall before the far cap.
 const cast=new T.Raycaster(new T.Vector3(x,y-p.length/2-1,z+2),new T.Vector3(0,1,0))
 const hits=cast.intersectObject(mesh)
 assert.ok(hits.length)
 check(hits[0].distance,p.length-p.thickness+1,.27)
 const across=new T.Raycaster(new T.Vector3(x,y,z+2),new T.Vector3(1,0,0))
 check(across.intersectObject(mesh)[0].distance,p.radius-p.thickness)
}
const lock=airlock(plan.airlock,{...kit,terrain:null})
const through=new T.Raycaster(new T.Vector3(0,0,2.1),new T.Vector3(1,0,0),0,11)
for(const f of [0,.25,.5,.75,1]){
 lock.open(f)
 lock.root.updateMatrixWorld()
 if(f===0)assert.ok(through.intersectObject(lock.root).length)
 if(f===1)for(const y of [-1.36,0,1.36])for(const z of [.31,1.4,2.62]){
  through.ray.origin.set(0,y,z)
  assert.equal(through.intersectObject(lock.root).length,0)
 }
}
console.log('PASS 72 arch sections, fused courses, openings and cargo clearance',total,'roof clearance',nearest)
