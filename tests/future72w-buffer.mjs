import assert from 'node:assert/strict'
import {BufferGeometry,BufferAttribute,MeshStandardMaterial} from 'three'
import {streamStones} from '../src/future-stone-buffer.mjs'
import {Parts} from '../src/ray-scene.mjs'

const g=new BufferGeometry()
const rays=new Parts(),material=new MeshStandardMaterial({vertexColors:true})
let disposals=0
g.addEventListener('dispose',()=>disposals++)
function arrays(n,extra=0){
 const make=T=>new T(9*(n+extra)).map((_,i)=>i-n).subarray(0,9*n)
 return {position:make(Float32Array),normal:make(Float32Array),color:make(Float32Array),bed:make(Int16Array)}
}
// A synchronous seek precedes the first worker reply.
for(const [name,data] of Object.entries(arrays(125)))
 g.setAttribute(name,new BufferAttribute(data,3,name==='bed'))
function check(n,reuse,extra){
 const prev=g.attributes.position,count=disposals,version=prev.version
 const data=arrays(n,extra)
 streamStones(g,data)
 assert.equal(g.attributes.position===prev,reuse)
 assert.equal(disposals,count+Number(!reuse))
 assert.deepEqual(g.drawRange,{start:0,count:3*n})
 for(const [name,src] of Object.entries(data)){
  const a=g.attributes[name]
  assert.equal(a.normalized,name==='bed')
  assert.equal(a.count,3*n)
  assert.equal(a.version,version+1)
  if(!reuse||a.array.length===src.length)assert.equal(a.array,src)
  assert.deepEqual(a.array.subarray(0,src.length),src)
  assert.deepEqual(a.updateRanges,reuse?[{start:0,count:src.length}]:[])
 }
 assert.ok(g.attributes.position.array.length<36*n)
 g.computeBoundingBox()
 assert.equal(g.boundingBox.min.x,-n)
 assert.equal(g.boundingBox.max.z,8*n-1)
 assert.equal(rays.get(g,material).size,n)
 return data
}
check(122,true)
check(105,true)
check(149,false)
check(255,false)
check(255,true)
check(95,true)
check(27,false)
const data=check(33,false,31)
assert.equal(g.attributes.position.array.buffer,data.position.buffer)
check(30,true)
console.log('PASS live stone buffer sizes, bounds, versions, draw and upload ranges')
