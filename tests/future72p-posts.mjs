import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plan} from '../src/future-plan.mjs'
import {rideState} from '../src/future-ride.mjs'
import {signLayout,stationSigns} from '../src/future-signs.mjs'

// Exercise the actual packed cabinet and all sign draw ranges without
// involving a browser font renderer. The UV layout needs a canvas only
// while constructing the atlas.
const metal=new T.MeshStandardMaterial()
const kit={metal,boardMetal:metal.clone(),mesh(fn){
 const m=new T.Mesh(pack(fn),metal)
 m.castShadow=m.receiveShadow=true
 return m
}}
const previous=globalThis.document
function make(){
 const ctx=new Proxy({},{get:()=>()=>{}})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 try{return stationSigns(plan,kit,{capabilities:{getMaxAnisotropy:()=>1}})}
 finally{if(previous===undefined)delete globalThis.document
  else globalThis.document=previous}
}
const {root,update}=make(),boards=signLayout(plan).filter(q=>q.key.startsWith('post'))
assert.equal(root.getObjectByName('board').children.filter(o=>o.material===kit.boardMetal).length,1)
const posts=root.children.find(o=>o.isInstancedMesh&&o.count===boards.length&&o.castShadow)
assert.ok(posts?.receiveShadow)
const foot=new T.Vector3(),pose=new T.Matrix4(),position=posts.geometry.attributes.position
for(const [i,b] of boards.entries()){
 posts.getMatrixAt(i,pose)
 const p=b.feet[0],box=new T.Box3()
 for(let k=0;k<position.count;k++){
  foot.fromBufferAttribute(position,k)
  if(foot.z+b.z-p.z<.164)box.expandByPoint(foot)
 }
 // 55 mm pole × 3.6. Base lower face is 14 mm below grade,
 // and the tops of the four anchors are 163 mm above it.
 for(const size of box.getSize(foot).toArray().slice(0,2))assert.ok(Math.abs(size-.198)<1e-6)
 assert.ok(Math.abs(box.min.z+b.z-p.z+.014)<1e-6)
 assert.ok(Math.abs(box.max.z+b.z-p.z-.163)<1e-6)
 foot.set(0,0,p.z-b.z).applyMatrix4(pose)
 assert.ok(foot.distanceTo(p)<.0002)
}
function draws(){
 const runs=[]
 root.traverseVisible(o=>{
  if(o.isMesh)runs.push([o.id,o.geometry.id,o.count,o.geometry.index?.version,o.geometry.drawRange.count])
 })
 return JSON.stringify(runs)
}
const expected=draws(),ride=rideState(plan.car)
let crossing=0
for(let k=0;k<=322*4;k++){
 if(k===18)ride.sit()
 const f=ride.advance(k===0?0:.25),eye=new T.Vector3(...f.rear)
 update(eye,f)
 if(k===132||k===134){
  const right=boards.find(b=>b.key==='post100'&&b.side===-1)
  assert.equal(eye.distanceTo(right)<12,k===134)
  crossing++
 }
 assert.equal(draws(),expected)
}
assert.equal(crossing,2)
console.log('PASS permanent roadside foundations, fasteners and complete sign draws at 1289 ride samples')
