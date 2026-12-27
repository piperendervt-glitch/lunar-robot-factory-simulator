import assert from 'node:assert/strict'
import * as T from 'three'
import {terrainMesh} from '../src/ground-grid.mjs'
import {plan,cleared} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {distanceFromTrail} from '../src/future-relief.mjs'
import {blockHeights,brokenBlocks,blockTile} from '../src/future-blocks.mjs'

const {mesh,xy}=terrainMesh(true),p=mesh.attributes.position
const origin=new T.Vector2(1030,-1936)
const sun=lunarSky(plan.utc)
const grade=(x,y)=>.17*x-.08*y-220
function survey(){
 for(let i=0;i<p.count;i++)p.setXYZ(i,xy[2*i]+origin.x,xy[2*i+1]+origin.y,grade(xy[2*i],xy[2*i+1]))
}
survey()
const height=blockHeights(mesh,origin)
for(const r of [2,12.8,13,40,47.95,48,48.6,49.9,50,50.07,59,75]){
 for(let i=0;i<80;i++){
  const x=Math.cos(i)*r,y=Math.sin(i)*r
  const z=height(x+origin.x,y+origin.y)
  assert.ok(Math.abs(z-grade(x,y))<.00005,[r,x,y,z])
 }
}
const field=new T.Scene()
const render=brokenBlocks(field,{terrain:{geometry:mesh},origin:{value:origin},stoneMaterial:new T.MeshStandardMaterial()},sun,plan)
const group=field.getObjectByName('ejecta')
const rocks=group.children.filter(o=>o.name==='ejecta-fractures')
assert.equal(rocks.length,12)
for(const o of rocks){
 const depth={side:T.BackSide}
 o.onBeforeShadow(null,o,null,null,o.geometry,depth)
 assert.equal(depth.side,T.FrontSide)
 o.onAfterShadow(null,o,null,null,o.geometry,depth)
 assert.equal(depth.side,T.BackSide)
 const {position,normal}=o.geometry.attributes
 assert.ok(position.count/3>=40&&position.count/3<=80)
 assert.ok(o.geometry.boundingBox.min.z<0&&o.geometry.boundingBox.max.z>0)
 assert.ok(normal.array.every(Number.isFinite))
 const n=new T.Vector3()
 for(let i=0;i<normal.count;i++)assert.ok(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5)
}
const matrix=new T.Matrix4()
let max=0
for(const [x,y] of [[1051,-1857],[1027,-1936],[993,-2011],[936,-2072],[963,-1812],[640,-2210]]){
 origin.set(x-5,y+3);survey()
 render({x,y})
 if(x===640){assert.ok(!group.visible);continue}
 let n=0,count=0
 for(const o of group.children){
  assert.ok(o.castShadow&&o.receiveShadow)
  count+=o.count*o.geometry.attributes.position.count/3
  n+=o.count
  const version=o.instanceMatrix.version
  if(o.name==='lee-fines')assert.ok(o.count>0)
  render({x,y})
  assert.equal(o.instanceMatrix.version,version)
  for(let j=0;j<o.count;j++){
   o.getMatrixAt(j,matrix)
   const [a,b,c]=matrix.elements.slice(12,15)
   assert.ok(Math.abs(c-grade(a-origin.x,b-origin.y))<.00005)
   assert.ok(Math.hypot(a-x,b-y)<(o.name==='lee-fines'?25.001:60.001))
   if(o.name==='lee-fines')assert.ok(matrix.elements[0]*sun.x+matrix.elements[1]*sun.y<0)
   assert.equal(cleared(a,b),false)
   assert.ok(distanceFromTrail(a,b)>3.73)
   assert.ok(matrix.determinant()>0)
  }
 }
 console.log(x,y,n,count)
 assert.ok(n>200&&count<=100000)
 max=Math.max(max,count)
}
const q=blockTile(plan,sun,85,-162)
assert.deepEqual(q,blockTile(plan,sun,85,-162))
assert.ok(q.length>0&&q.every(p=>p.d>=.25&&p.d<=.72))
console.log('PASS block shadows, contacts across the join, clear trail, radius, parked reuse, max triangles',max)
