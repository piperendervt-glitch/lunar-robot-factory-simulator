import assert from 'node:assert/strict'
import {Box3} from 'three'
import {model,pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {arm,frame} from '../src/hardware.mjs'
import {ROVER} from '../src/power.mjs'
import {RAIL} from '../src/physics.mjs'

const eps=1e-6
const valid=g=>{
 const {position:p,normal:n}=g.attributes
 assert(p.array.every(Number.isFinite))
 for(let i=0;i<n.count;i++)assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<eps)
}
for(const name of ['rover','builder','frame']){
 const base=model(name),fine=withDetail(()=>model(name))
 const box=o=>new Box3().setFromObject(o,true)
 const ref=box(base),now=box(fine)
 assert(now.min.distanceTo(ref.min)<eps&&now.max.distanceTo(ref.max)<eps,name+' projection frame changed')
 assert.equal(fine.meshes.length,base.meshes.length)
 for(const [j,m] of fine.meshes.entries()){
  const g=m.geometry
  valid(g)
  assert(g.attributes.position.count>base.meshes[j].geometry.attributes.position.count)
 }
 if(name==='rover')for(const {geometry:g} of fine.parts.wheels){
  const p=g.attributes.position
  const leading=new Set()
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,y)
   assert(r<=ROVER.D/2+eps&&Math.abs(z)<=ROVER.b/2+eps)
   if(Math.abs(z)<eps&&r>=ROVER.D/2-eps)
    leading.add(Math.round(Math.atan2(y,x)*1e5))
  }
  assert.equal(leading.size,18)
 }
 if(name==='builder'){
  const p=fine.parts.body.geometry.attributes.position
  for(const s of [-1,1])for(const t of [-1,1]){
   const rim=(y,r)=>{
    for(let i=0;i<p.count;i++)
     if(Math.abs(p.getX(i)-s*RAIL.half)<eps&&Math.abs(p.getY(i)-t*y)<eps&&
       Math.abs(p.getZ(i)-(RAIL.radius-r))<eps)return true
    return false
   }
   assert(rim(.388,RAIL.flange)&&rim(.443,RAIL.radius))
  }
 }
}
for(const h of [.30,1,1.5]){
 const g=withDetail(()=>pack(()=>frame(h)))
 g.computeBoundingBox()
 assert(Math.abs(g.boundingBox.min.z+h)<eps)
 valid(g)
}
// The renderer mutates only positions during articulation. Every pose must
// retain the reference vertex count and material order, including yaw.
for(const scoop of [true,false]){
 const pivot=scoop?[.29,-.13,.635]:[0,0,.37]
 let reference
 for(const [end,yaw] of [[[.67,-.11,.55],0],[[.76,-.11,.125],1],
  [[-.21,-.11,1.04],-.4],[[0,0,2.9],Math.PI]]){
  const g=withDetail(()=>pack(()=>arm(pivot,end,'de511b',scoop?.4:1.2,scoop?0:.413,yaw)))
  valid(g)
  reference??=g.attributes.color.array
  assert.deepEqual(g.attributes.color.array,reference)
 }
}
console.log('PASS  Detail geometry, projection bounds, rail and drum contacts, articulated material order')
