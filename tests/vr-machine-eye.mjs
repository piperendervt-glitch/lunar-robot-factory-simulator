import assert from 'node:assert/strict'
import * as T from 'three'
import {machines} from '../src/future-machines.mjs'
import {plan} from '../src/future-plan.mjs'
import {pack} from '../src/assemblies.mjs'
import {shareStock} from '../src/future-skin.mjs'

const rig=machines(plan,{mesh:f=>new T.Mesh(pack(f))})
const view=new T.Vector3(605,-2184,-193.8)
const eye=new T.PerspectiveCamera(58,1,.055,13000),other=eye.clone()
const matrix=new T.Matrix4()
const data=o=>Array.from({length:o.count},(_,i)=>{
 o.getMatrixAt(i,matrix)
 return matrix.elements.join(',')
}).sort()
rig.update(view,{time:8},{density:1,tourVR:true})
const groups=new Map()
rig.root.traverseVisible(o=>{
 if(o.isInstancedMesh&&o.count>1&&['carriers','cranes','pavers','heads','rovers'].includes(o.name))
  groups.set(o,data(o))
})
let saved=0,shown=0,indexed=0
for(const d of [-1,1,-1])for(const side of [-1,1]){
 eye.up.set(0,0,1)
 eye.position.copy(view)
 eye.position.x+=side*.032
 eye.lookAt(596,view.y+d*40,-194.7)
 eye.updateMatrixWorld()
 eye.projectionMatrix.elements[8]=side*.24
 rig.selectEye(eye)
 for(const [o,source] of groups){
  assert.deepEqual(data(o),source)
  const epoch=o.instanceMatrix.version
  rig.selectEye(eye)
  assert.equal(o.instanceMatrix.version,epoch)
  o.onBeforeRender(null,null,eye)
  const count=o.count
  shown+=count
  o.onAfterRender()
  assert.equal(o.count,source.length)
  o.onBeforeRender(null,null,other)
  assert.equal(o.count,source.length)
  o.onAfterRender()
  for(let i=count;i<source.length;i++){
   // Do not use Three's frustum helper as our reference. Clip every
   // corner of each omitted machine in homogeneous eye coordinates.
   saved++
   o.getMatrixAt(i,matrix)
   matrix.premultiply(eye.matrixWorldInverse).premultiply(eye.projectionMatrix)
   const {min,max}=o.geometry.boundingBox
   let mask=63
   for(const a of [min.x,max.x])for(const b of [min.y,max.y])for(const c of [min.z,max.z]){
    const {x,y,z,w}=new T.Vector4(a,b,c,1).applyMatrix4(matrix)
    mask&=(x< -w?1:0)|(x>w?2:0)|(y< -w?4:0)|(y>w?8:0)|(z< -w?16:0)|(z>w?32:0)
   }
   assert.ok(mask,'omitted a machine that crosses this eye')
  }
 }
}
assert.ok(saved&&shown)
for(const o of groups.keys()){
 const g=o.geometry
 if(!g.index)continue
 for(const a of Object.values(g.attributes)){
  const v=a.array instanceof Float32Array?new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length):a.array
  for(let i=0;i<g.index.count;i++){
   const j=g.index.getX(i)
   if(j!==i)indexed++
   for(let k=0;k<a.itemSize;k++)assert.equal(v[i*a.itemSize+k],v[j*a.itemSize+k])
  }
 }
}
assert.ok(indexed>0)
const seam=new T.BufferGeometry()
const p=new Float32Array(2000*3*3)
p[3]=-0
seam.setAttribute('position',new T.BufferAttribute(p,3))
const tint=new Uint8Array(6000)
tint[8]=1
seam.setAttribute('colour',new T.BufferAttribute(tint,1))
shareStock(seam)
assert.equal(seam.index.getX(1),1)
assert.equal(seam.index.getX(8),8)
assert.equal(seam.index.getX(9),9)
assert.equal(seam.index.getX(10),9)
seam.setIndex(null)
const fold=new Uint16Array(4*6000)
fold[3]=8
seam.setAttribute('weather',new T.BufferAttribute(fold,4,true))
shareStock(seam)
assert.equal(seam.index,null)
console.log('PASS per-eye machines, original casters, exact vertex seams', {saved,shown})
