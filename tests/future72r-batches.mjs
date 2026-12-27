import assert from 'node:assert/strict'
import * as T from 'three'
import {pack,model} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {plan,rideAt} from '../src/future-plan.mjs'
import {rideState} from '../src/future-ride.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {convoy,machineryBed} from '../src/future-traffic.mjs'
import {fixedLayout,parkedAssembly} from '../src/future-batches.mjs'

// Compare every installed piece to the articulated original. The only
// extra rounding allowed is the local float32 instance transform.
const metal=new T.MeshStandardMaterial()
const close=(a,b)=>a.elements.every((v,i)=>Math.abs(v-b.elements[i])<1e-6)
for(const key of ['rover','lander-open']){
 const old=key==='rover'?model(key,metal):withDetail(()=>model(key,metal))
 const stock=parkedAssembly(old),installed=key==='rover'?stock.clone():stock
 const site=new T.Group()
 site.add(old,installed)
 site.position.set(-977,321.1,-.025)
 site.rotation.z=-Math.PI/2
 fixedLayout(installed)
 site.updateMatrixWorld(true)
 assert.ok(installed.children.length<old.meshes.length/2)
 const pending=new Set(old.meshes)
 for(const o of installed.children){
  assert.equal(o.matrixAutoUpdate,false)
  assert.equal(o.matrixWorldAutoUpdate,false)
  for(let i=0;i<(o.count??1);i++){
   const m=new T.Matrix4()
   if(o.isInstancedMesh)o.getMatrixAt(i,m)
   m.premultiply(o.matrixWorld)
   const item=[...pending].find(q=>close(m,q.matrixWorld)&&
    q.geometry.attributes.position.count===o.geometry.attributes.position.count)
   assert.ok(item)
   assert.equal(item.material,o.material)
   assert.equal(item.castShadow,o.castShadow)
   assert.equal(item.receiveShadow,o.receiveShadow)
   for(const [name,a] of Object.entries(item.geometry.attributes))
    assert.deepEqual(o.geometry.attributes[name].array,a.array)
   pending.delete(item)
  }
 }
 assert.equal(pending.size,0)
}

const ramp=plan.roads[1],base=ramp[0]
function check(y){
 if(y>ramp.at(-1).y-6)return
 assert.equal(machineryBed(base.x,y),rideAt(y-base.y,ramp).z)
}
for(const p of ramp)for(const e of [-1e-12,0,1e-12])check(p.y+e)
for(let i=0;i<8192;i++)check(base.y-1+(ramp.at(-1).s-5)*i/8192)

// The camera in the close collar check cuts to the *leading* vehicle.
// It must have fitted optics and joint transforms on the first pose.
const seen=new Set(),scene=new T.Scene()
const kit={metal,terrain:new T.MeshStandardMaterial({map:new T.Texture()}),
 grains:{uniforms:{}},sheets:{prepare(){},update(){}},install:m=>seen.add(m),
 mesh(draw,fine=true){return new T.Mesh(fine?withDetail(()=>pack(draw)):pack(draw),metal)}}
const traffic=convoy(scene,{sun:lunarSky(plan.utc)},kit,(o,p)=>{
 o.position.copy(p)
 o.rotation.set(p.roll||0,-(p.pitch||0),p.yaw||0,'ZYX')
 return o
})
const lead=traffic.fleet.children[0],ride=rideState(plan.car)
ride.advance(4.5)
ride.sit()
const frame=ride.advance(5349/24-ride.frame.time)
function driver(eye,lod=1){
 traffic.update(eye,frame,{density:3},lod)
 scene.updateMatrixWorld()
 const visible=[]
 lead.traverseVisible(o=>{if(o.name==='EVA')visible.push(o)})
 assert.equal(visible.length,1)
 return visible[0]
}
const rear=new T.Vector3(...frame.rear),light=driver(rear)
const eye=new T.Vector3(...plan.car.seats[2]).applyMatrix4(lead.matrixWorld)
const full=driver(eye,Math.sqrt(3)*Math.tan(Math.PI/9))
const [body,visor]=full.children
assert.ok(body.geometry.attributes.position.count>light.children[0].geometry.attributes.position.count)
assert.ok(visor?.isMesh&&seen.has(body.material)&&seen.has(visor.material))
assert.ok(close(body.material.userData.cabMatrix,lead.matrixWorld))
const head=body.skeleton.getBoneByName('helmet').matrixWorld.clone()
assert.ok(close(head,light.children[0].skeleton.getBoneByName('helmet').matrixWorld))
assert.equal(driver(rear),light)
assert.equal(driver(eye),full)
assert.ok(close(head,body.skeleton.getBoneByName('helmet').matrixWorld))
