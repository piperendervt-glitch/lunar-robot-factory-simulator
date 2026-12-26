import assert from 'node:assert/strict'
import {Mesh,MeshStandardMaterial,Vector3} from 'three'
import {withDetail} from '../src/mesh.mjs'
import {model,pack} from '../src/assemblies.mjs'
import {stain} from '../src/deposition.mjs'
import {tagBase} from '../src/selection.mjs'
import {landerDetail,landerLOD} from '../src/lander-detail.mjs'

const base=tagBase(withDetail(()=>model('lander-open')))
const {hull,legs}=base.parts
const doors=['port','starboard'].map(s=>base.getObjectByName('hatch-'+s))
const pieces=new Map(),soil=new MeshStandardMaterial()
const draw=landerDetail(base,doors,(parent,fn)=>{
 const mesh=new Mesh(withDetail(()=>pack(fn)))
 for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
 pieces.set(mesh,fn.name)
 parent.add(mesh)
 return mesh
},stain,soil)
const count=()=>{
 let n=0
 base.traverseVisible(o=>{if(o.isMesh)n+=o.geometry.attributes.position.count/3})
 return n
}
const far=count(),dry={dust:{landing:0}},landed={dust:{landing:1.6}}
const original=[hull,...doors].map(o=>Object.fromEntries(
 ['color','surf','finish'].map(k=>[k,o.geometry.attributes[k].array.slice()])))
const originalStock=()=>[hull,...doors].forEach((o,i)=>{
 for(const [key,value] of Object.entries(original[i]))assert.deepEqual(o.geometry.attributes[key].array,value)
})
const pose=(d,density=3,w=landed,t=9,h=0)=>{
 base.deploy(t,1)
 draw(new Vector3(-4.4,d,1.61),density,w,t,()=>h)
 return count()
}
assert.equal(pose(4,1),far)
originalStock()
assert.equal(pose(42),far)
for(const [i,o] of [hull,...doors].entries()){
 const id=o.geometry.attributes.finish.array
 const changed=id.filter((x,j)=>j%3===0&&original[i].finish[j]!==x)
 assert.ok(changed.length&&changed.every(x=>x===(i?1:4)))
}
assert.equal(pose(42,1),far)
originalStock()
assert.equal(pieces.size,0)
assert.equal(landerLOD(0,34,3),0)
assert.equal(landerLOD(1,34,3),1)
assert.equal(landerLOD(2,12,3),2)
assert.equal(landerLOD(1,12,3),1)
const mid=pose(15)
const near=pose(6,2,dry)
assert.ok(mid>far&&near>mid&&near-far<=20000)
const motor=[...pieces].find(([m,k])=>k==='stage')[0]
assert.equal(hull.visible,false)
assert.deepEqual(motor.userData.selection,hull.userData.selection)
const {position:p,finish:id,normal}=motor.geometry.attributes
const radii=[],tint=[]
let foil=0
for(let i=0;i<p.count;i++){
 const x=p.getX(i)
 if(Math.abs(x+9.6)<1e-5)radii.push(Math.hypot(p.getY(i),p.getZ(i)-1.61))
 if(id.getZ(i)>0){
  tint.push(id.getZ(i))
  assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5)
  assert.ok(normal.getX(i)>0)
 }
 if(x> -7.1&&x< -6.14&&id.getX(i)===4)foil++
}
assert.ok(radii.length>0&&Math.min(...radii)>.97&&Math.max(...radii)-Math.min(...radii)<.013)
assert.ok(Math.max(...tint)>Math.min(...tint)+100)
assert.ok(foil>1000)
const banks=legs.map(({shoe})=>shoe.children.find(o=>o.material===soil))
const sleeves=legs.map(({root})=>root.children.find(o=>pieces.has(o)))
for(const o of sleeves){
 const {finish,dust}=o.geometry.attributes
 for(const code of [4,5])assert.ok(finish.array.some((x,j)=>j%3===0&&x===code))
 assert.ok(dust.array.every(v=>v===0))
}
for(const door of doors){
 const blanket=door.children.find(o=>pieces.has(o))
 const {normal,position,finish}=blanket.geometry.attributes
 let body=0
 for(let i=0;i<position.count;i++)if([6,10].includes(finish.getX(i))){
  assert.ok(normal.getY(i)*position.getY(i)+normal.getZ(i)*position.getZ(i)>0)
  body++
 }
 assert.ok(body>1000)
}
const before=JSON.stringify(landed)
assert.equal(pose(6),near)
assert.ok(banks.every(o=>o.visible))
assert.ok(sleeves.every(o=>o.geometry.attributes.dust.array.some(v=>v>0)))
for(const bank of banks){
 const z=bank.geometry.attributes.position
 let top=0
 for(let i=0;i<z.count;i++)top=Math.max(top,.1+z.getZ(i))
 assert.ok(top>=.03&&top<=.0461)
}
for(const sleeve of sleeves){
 const {dust,position}=sleeve.geometry.attributes
 const z=sleeve.parent.position.z
 let low=0,high=0,n=0
 for(let i=0;i<dust.count;i++){
  if(position.getZ(i)+z<.35){low+=dust.getX(i);n++}
  else high+=dust.getX(i)
 }
 assert.ok(n&&n<dust.count&&low/n>high/(dust.count-n))
}
for(const t of [0,1.7,3.5]){
 pose(6,3,landed,t)
 assert.ok(banks.every(o=>!o.visible))
}
pose(6,3,landed,9,-.15)
assert.ok(banks.every(o=>!o.visible))
assert.equal(pose(42),far)
assert.equal(pose(6,0),far)
originalStock()
assert.equal(pose(6),near)
assert.ok(motor.visible)
assert.equal(JSON.stringify(landed),before)
console.log('PASS 75 lander covers, open nozzle, exposed struts, ground contact and LOD triangles',near,mid,far)
