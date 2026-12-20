import assert from 'node:assert/strict'
import {pack} from '../src/assemblies.mjs'
import {shapes,JOINT} from '../src/masonry.mjs'
import {member,brokenMember,fittingTool} from '../src/masonry-view.mjs'

// Check actual vertices, including the extra faces left by a crack.
// A missing normal at the end can black out the entire bloom pass.
function checkMesh(g){
 const n=g.attributes.position.count
 for(const k of ['normal','color','surf','dust','position']){
  const a=g.attributes[k]
  assert.equal(a.count,n,k)
  assert(a.array.every(Number.isFinite),k)
 }
 g.computeBoundingBox()
 return g.boundingBox
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} differs from ${b}`)
const profiles=[]
for(const shape of Object.keys(shapes)){
 for(const h of [.30,1,1.50]){
  const d={shape,h,faces:[1],axis:'x'}
  const g=pack(()=>member(d)),bounds=checkMesh(g)
  if(h===1){
   const xyz=g.attributes.position.array
   for(const prior of profiles)assert.notDeepEqual(xyz,prior,'Distinct catalogue meshes')
   profiles.push(xyz)
  }
  close(bounds.min.z,-h)
  close(bounds.max.z,.017)
  if(h===1){
   const broken=brokenMember(d)
   checkMesh(broken)
   assert(broken.attributes.position.count>g.attributes.position.count)
  }
 }
}
assert.equal(profiles.length,8)
const sample={shape:'arch',axis:'y',faces:[3,2],h:.7,tie:true}
const kiln=pack(()=>member(sample,{drive:0,print:true}))
const held=pack(()=>member(sample,{drive:0}))
const half=pack(()=>member(sample,{drive:.5}))
const fitted=pack(()=>member(sample))
assert(kiln.attributes.position.count<held.attributes.position.count,'The furnace does not print steel rods')
assert.equal(held.attributes.position.count,fitted.attributes.position.count,'Same key topology across all poses')
const head=(g,positive)=>{
 const p=g.attributes.position
 let z=-Infinity
 for(let i=0;i<p.count;i++)if((p.getY(i)>0)===positive&&Math.abs(p.getY(i))>.44&&Math.abs(p.getX(i))<.35)
  z=Math.max(z,p.getZ(i))
 return z
}
// Two wedges per face. At halfway only the first pair has moved.
close(head(held,false)-head(half,false),JOINT.key)
close(head(held,true),head(half,true))
close(head(half,true)-head(fitted,true),JOINT.key)
const rig=pack(()=>fittingTool(sample,0,0,0))
const open=pack(()=>fittingTool(sample,1,1,1))
checkMesh(rig);checkMesh(open)
assert.equal(rig.attributes.position.count,open.attributes.position.count)
assert.notDeepEqual(rig.attributes.position.array,open.attributes.position.array)
const fork={shape:'column',faces:[4],access:2,h:.30}
const closed=pack(()=>fittingTool(fork,0,0,0,0))
const extended=pack(()=>fittingTool(fork,1,1,0,1.06))
checkMesh(closed);checkMesh(extended)
assert.equal(closed.attributes.position.count,extended.attributes.position.count)
// The wrist stays fixed, the two shoes travel to the centre of the bay.
const stroke=closed.attributes.position.array.map((v,i)=>v-extended.attributes.position.array[i])
close(Math.max(...stroke),1.06)
close(Math.min(...stroke),0)
console.log('PASS  Sintered member meshes, sockets, driven keys, centring and broken surfaces')
