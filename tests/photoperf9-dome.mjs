import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {readRoom} from '../src/room-view.mjs'
import {domeRanges} from '../src/dome-ranges.mjs'

const room=await readRoom(readFileSync(new URL('../src/rooms/dome.bin',import.meta.url)))
const g=new T.BufferGeometry()
g.setIndex(new T.BufferAttribute(room.index,1))
const p=new T.BufferAttribute(room.position,3,true)
g.setAttribute('position',p)
g.addGroup(0,room.solid,0)
g.addGroup(room.solid,room.pane-room.solid,1)
const o=new T.Mesh(g),base=new T.Vector3(...room.lo)
o.position.set(596,-2146,-197)
o.updateMatrixWorld()
const uniforms={lo:{value:base},size:{value:room.size},flex:{value:0}}
const trim=domeRanges(g,uniforms)
const a=new T.Vector4(),pv=new T.Matrix4()
const stock=()=>g.groups.map(group=>({object:o,group}))
let saved=0,shown=0,draws=0
for(const side of [-1,1])for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 const c=new T.PerspectiveCamera(96,1,.055,13000)
 c.up.set(0,0,1)
 c.position.copy(o.position).add(new T.Vector3(side*.032,-4,1.59))
 c.lookAt(c.position.x+Math.cos(yaw),c.position.y+Math.sin(yaw),c.position.z-.24)
 c.projectionMatrix.elements[8]=side*.24
 c.updateMatrixWorld()
 const list=stock()
 trim(list,c,o)
 draws+=list.length
 // Independent per-corner clip test. Every omitted triangle must
 // be outside at least one common plane in homogeneous coordinates.
 pv.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).multiply(o.matrixWorld)
 const retained=new Uint8Array(room.pane/3)
 let last=0
 for(const {group:{materialIndex:m,start,count}} of list){
  assert.ok(start>=last&&count%3===0&&start%3===0&&count>0)
  const original=g.groups[m]
  assert.ok(start>=original.start&&start+count<=original.start+original.count)
  retained.fill(1,start/3,(start+count)/3)
  last=start+count
 }
 for(let i=0;i<room.pane;i+=3){
  if(retained[i/3]){shown++;continue}
  saved++
  let mask=63
  for(let j=0;j<3;j++){
   const k=room.index[i+j]
   const {x,y,z,w}=a.set(base.x+room.size*p.getX(k),base.y+room.size*p.getY(k),base.z+room.size*p.getZ(k),1).applyMatrix4(pv)
   mask&=(x< -w?1:0)|(x>w?2:0)|(y< -w?4:0)|(y>w?8:0)|(z< -w?16:0)|(z>w?32:0)
  }
  assert.ok(mask)
 }
 assert.equal(g.drawRange.count,Infinity)
}
assert.ok(saved>0&&shown>0)
uniforms.flex.value=.01
const all=stock()
trim(all,new T.PerspectiveCamera(),o)
assert.deepEqual(all,stock())
// Two planting runs, each with a seam across the aisle. Preserve the
// original triangle order and merge the narrow gap into a single draw.
{
 const mesh=new T.BufferGeometry(),indices=[]
 mesh.setAttribute('position',new T.Float32BufferAttribute([0,0,-2,1,0,-2,0,1,-2,40,0,-2,41,0,-2,40,1,-2],3))
 for(let j=0;j<16;j++)for(let i=0;i<96;i++)indices.push(...(j===1||j===14?[0,1,2]:[3,4,5]))
 mesh.setIndex(indices)
 mesh.addGroup(0,indices.length,0)
 const beds=new T.Mesh(mesh),camera=new T.PerspectiveCamera(80,1,.1,10)
 const cut=domeRanges(mesh,{lo:{value:new T.Vector3()},size:{value:1}})
 const row={object:beds,group:mesh.groups[0]},other={}
 const list=[other,row,other]
 cut(list,camera,beds)
 assert.deepEqual(list,[other,{...row,group:{start:96*3,count:14*96*3,materialIndex:0}},other])
 camera.rotation.y=Math.PI
 camera.updateMatrixWorld()
 const hidden=[row]
 cut(hidden,camera,beds)
 assert.equal(hidden.length,0)
}
console.log('PASS greenhouse stereo clipping, baked vertices and untouched shadow ranges',{saved,shown,draws})
