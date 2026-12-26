// Both keepers must catch the hose cover and fasten it to the wearer.
// Test the assembled triangles, including the return on each side of
// the rear loop. A band touching only the hose is not an anchor.
import assert from 'node:assert/strict'
import * as T from 'three'
import {suitModel} from '../src/suit-model.mjs'
import {consoleParts,hatch} from '../src/suit-torso.mjs'

const surface=new T.MeshBasicMaterial({side:T.DoubleSide})
const a=new T.Vector3(),b=new T.Vector3(),ray=new T.Raycaster()
function crosses(from,to){
 const p=from.geometry.attributes.position
 for(let i=0;i<p.count;i+=3)for(let k=0;k<3;k++){
  a.fromBufferAttribute(p,i+k)
  b.fromBufferAttribute(p,i+(k+1)%3)
  ray.far=a.distanceTo(b)
  ray.set(a,b.sub(a).normalize())
  if(ray.ray.intersectsBox(to.geometry.boundingBox)&&ray.intersectObject(to,false).length)return true
 }
 return false
}
const touches=(x,y)=>x.geometry.boundingBox.intersectsBox(y.geometry.boundingBox)&&
 (crosses(x,y)||crosses(y,x))

for(const far of [false,true])for(const fallen of [false,true]){
 const root=suitModel({far,fallen})
 const p=root.children[0].geometry.attributes.position
 const links=Object.fromEntries(root.userData.links.map(l=>[l.name,l]))
 function mesh({first,end}){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p.array.subarray(first*3,end*3),3))
  g.computeBoundingBox()
  return new T.Mesh(g,surface)
 }
 function pieces(name,parts){
  let cursor=links[name].first
  const spans=parts.map(([,g])=>({first:cursor,end:cursor+=g.attributes.position.count}))
  assert.equal(cursor,links[name].end)
  return spans
 }
 const lines=pieces('console',consoleParts(far,fallen))
 const harness=pieces('hatch',hatch(far))
 for(const side of [-1,1]){
  const i=side<0?6:9,j=side<0?2:far?5:6
  const channel=mesh(lines[i]),back=mesh(lines[i+1]),front=mesh(lines[i+2])
  const shoulder=mesh(harness[j]),spreader=mesh(harness[j+1])
  const label=JSON.stringify({far,fallen,side})
  assert.ok(touches(front,shoulder),'front keeper misses harness '+label)
  for(const keeper of [front,back]){
   assert.ok(touches(keeper,channel),'keeper misses sleeve '+label)
   for(const name of ['arm','elbow','forearm'])
    assert.ok(!touches(keeper,mesh(links[name+side])),'keeper clips '+name+' '+label)
  }
  const {first,end}=lines[i+1],row=6*(far?2:9),tail=row*(far?2:4)
  assert.ok(touches(mesh({first,end:first+tail}),spreader),'lower return misses pad '+label)
  assert.ok(touches(mesh({first:end-tail,end}),spreader),'upper return misses pad '+label)
 }
}
console.log('PASS front and rear hose keepers, both poses and LODs')
