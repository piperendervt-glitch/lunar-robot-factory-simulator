import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plan,rideAt} from '../src/future-plan.mjs'
import {shells} from '../src/future-shell.mjs'
import {ports} from '../src/future-ports.mjs'
import {airlock} from '../src/future-airlock.mjs'
const kit={metal:new T.MeshStandardMaterial(),terrain:new T.MeshStandardMaterial(),mesh(fn){
 return new T.Mesh(pack(fn),this.metal)
}}
const {root,update}=shells(plan,kit)
const specs=[plan.hall,...plan.homes,...plan.greenhouses]
assert.equal(root.children.length,specs.length)
const fixtures=ports(plan,kit)
const plant=fixtures.root.getObjectByName('hallRoof')
const crown=new T.Box3().setFromObject(plant,true)
assert.ok(crown.max.z>plan.hall.z+plan.hall.height&&crown.max.z<plan.hall.z+plan.hall.height+3.5)
assert.ok(crown.min.z>=plan.hall.z-.01)
// The complete new ladder, deck, ribs and crown must miss the forward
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
const outer=root.getObjectByName('hall').children[1].geometry.attributes
const v=new T.Vector3()
for(let i=0;i<outer.position.count;i++){
 v.fromBufferAttribute(outer.position,i)
 v.y-=T.MathUtils.clamp(v.y,-30,30)
 v.z=Math.max(0,v.z-plan.hall.wall)
 assert.ok(Math.abs(v.length()-plan.hall.radius)<.00001)
 assert.ok(v.normalize().dot(new T.Vector3().fromBufferAttribute(outer.normal,i))>.9999)
}
for(const [name,n] of Object.entries({hallDoor:1,hallCrane:1,vestibule:11,greenhouseEnd:8})){
 const list=fixtures.root.getObjectsByProperty('name',name)
 assert.equal(list.length,n,name)
}
const check=(a,b,d=.1)=>assert.ok(Math.abs(a-b)<d,[a,b,d].join('/'))
const total=root.children.reduce((s,o)=>s+o.userData.tiles,0)
check(total,24000,1400)
const checked=new Set()
for(const [i,p] of specs.entries()){
 const mesh=root.children[i]
 assert.deepEqual(mesh.position.toArray(),[p.x,p.y,p.z])
 check(mesh.userData.tiles,p.tiles,p.tiles*(p.building?.24:.08))
 if(checked.has(mesh.children[0].geometry))continue
 checked.add(mesh.children[0].geometry)
 const {x,y,z}=p
 update(new T.Vector3(x,y-p.length/2-3,z+1.7),{}, {density:3})
 const bounds=new T.Box3().setFromObject(mesh,true)
 check(bounds.min.z,z)
 check(bounds.max.z,z+p.height)
 check(bounds.max.x-bounds.min.x,p.width)
 check(bounds.max.y,y+p.length/2)
 if(p!==plan.hall){
  // Recessed panels leave the ribs at the existing silhouette. The
  // outside radius and full-height portal are unchanged.
  const {position,color,normal}=mesh.children[1].geometry.attributes
  const straight=p.length/2-p.radius
  for(let i=0;i<position.count;i+=13){
   v.fromBufferAttribute(position,i)
   v.y-=T.MathUtils.clamp(v.y,-straight,straight)
   v.z=Math.max(0,v.z-p.wall)
   check(v.length(),p.radius-.096,.00001)
   assert.ok(v.normalize().dot(new T.Vector3().fromBufferAttribute(normal,i))>.9999)
   if(position.getZ(i)>3)check(color.getX(i),.081,.00001)
  }
 }
 // The portal intersects both concentric arches. A line through
 // the lifted gate must hit the opposite wall before the far cap.
 const cast=new T.Raycaster(new T.Vector3(x,y-p.length/2-1,z+2),new T.Vector3(0,1,0))
 const hits=cast.intersectObject(mesh)
 assert.ok(hits.length)
 if(p.opening)check(hits[0].distance,p.length-p.thickness+1,.27)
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
console.log('PASS 72 arch sections, tile instances, openings and cargo clearance',total,'roof clearance',nearest)
