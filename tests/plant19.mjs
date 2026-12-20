import assert from 'node:assert/strict'
import {Box3,Group,Mesh,Triangle,Vector3} from 'three'
import {model,pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {HATCH_AREA,LINER} from '../src/hatch.mjs'
import {reactorView} from '../src/reactor-view.mjs'
import {REACTOR} from '../src/reactor.mjs'
import * as H from '../src/hardware.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' versus '+b)
const bounds=g=>new Box3().setFromBufferAttribute(g.attributes.position)
const high=fn=>withDetail(()=>pack(fn))
for(const part of ['ship','shiplet','shipletDeck','shipletLeg','shipletRamp','shipletJack',
 'cargoJib','cargo','antenna','powerBoom','wing','wingLeaf','blanket','garage','furnaceBed','hatch','leg','foot']){
 const build=()=>H[part](1)
 const lo=pack(build),hi=high(build)
 assert.ok(bounds(lo).expandByScalar(1e-7).containsBox(bounds(hi)),part+' envelope')
 assert.ok(hi.attributes.position.count>lo.attributes.position.count,part+' detail')
 assert.ok(hi.attributes.position.array.every(Number.isFinite),part+' positions')
}
for(const name of ['lander-open','lander-closed','supply']){
 const lo=model(name),hi=withDetail(()=>model(name))
 const box=o=>new Box3().setFromObject(o,true)
 assert.ok(box(lo).equals(box(hi)),name+' projected image registration')
 assert.equal(hi.meshes.length,lo.meshes.length)
 if(name==='supply'){
  const count=hi.parts.legs[0].geometry.attributes.position.count
  for(const c of [-.11,0,.08])for(let k=0;k<4;k++){
   const g=high(()=>H.shipletLeg(k,()=>c))
   assert.equal(g.attributes.position.count,count)
   const shoe=new Mesh(g)
   shoe.rotation.x=-2.41
   close(box(shoe).min.z+.55,c)
  }
 }
 if(name==='lander-open'){
  const face=new Triangle(),normal=new Vector3()
  let area=0
  for(const side of ['port','starboard']){
   const p=hi.getObjectByName('hatch-'+side).geometry.attributes.position
   for(let i=0;i<p.count;i+=3){
    face.setFromAttributeAndIndices(p,i,i+1,i+2)
    if(![face.a,face.b,face.c].every(v=>Math.abs(Math.hypot(v.y,v.z)-LINER)<1e-6))continue
    face.getNormal(normal)
    if(normal.y*face.a.y+normal.z*face.a.z<0)area+=face.getArea()
   }
  }
  assert.ok(Math.abs(area-HATCH_AREA)<1e-5)
 }
}
const mast=bounds(high(H.antenna))
close(mast.min.z+1.75,1.633)
close(mast.max.z,4)
// The single panel carries the drive centrally. The paired arrays rotate
// about the inboard edge of each mirrored half-width leaf. Both retain
// a clear slot below the bearing rather than painting cells over it.
for(const leaf of [false,true]){
 const {position:p,finish}=high(leaf?H.wingLeaf:H.wing).attributes
 let cells=0
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)
  if(leaf){
   assert.ok(p.getZ(i)<0)
   assert.ok(x>=-1.5)
  }
  if(finish.getX(i)!==8)continue
  cells++
  if(y>.319)continue
  const d=leaf?x+1.5:Math.abs(x)
  assert.ok(d>(leaf?(y<-.319?.218:.408):.099))
 }
 assert.ok(cells)
}

// Check the actual render graph. Every assembly is added to its own
// transport module, and folding keeps the two hinge axes coincident.
const scene=new Group(),label=()=>new Group()
const add=(parent,child,x=0,y=0,z=0)=>{
 parent.add(child)
 child.position.set(x,y,z)
 return child
}
const make=(parent,fn,...v)=>add(parent,new Mesh(high(fn)),...v)
const group3=parent=>add(parent,new Group())
const draw=reactorView({scene,add,make,group3,label})
const plant=scene.children[0],modules=plant.children.slice(0,8)
const fission={x:0,y:0,modules:0,wings:0,length:0,shield:0}
const w={fission},road=(x,y)=>.03*x-.05*y
for(let n=0;n<=8;n++){
 fission.modules=n
 draw(w,true,road)
 assert.equal(plant.visible,!!n)
 if(n)assert.equal(modules.filter(o=>o.visible).length,n)
}
const pilot=modules[5].children.find(o=>o.geometry?.type==='SphereGeometry')
const lens=modules[5].children.find(o=>o.geometry?.attributes.finish?.array.some((v,j)=>j%3===0&&v===9))
assert.ok(pilot&&lens)
for(const lit of [false,true,false]){
 fission.running=lit
 draw(w,true,road)
 assert.equal(pilot.visible,lit)
 assert.equal(lens.visible,!lit)
}
const lensP=lens.geometry.attributes.position
for(let i=0;i<lensP.count;i++){
 const x=lensP.getX(i),y=lensP.getY(i),z=lensP.getZ(i)
 assert.ok(Math.hypot(x,y-.24,z-1.54)<=.058001)
}
for(let j=1;j<=3;j++){
 const p=modules[j].children[0].geometry.attributes.position
 for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getY(i))<=REACTOR.base+1e-6)
}
for(let j=0;j<4;j++){
 const pad=modules[0].children[2*j+1]
 const p=pad.position
 close(plant.position.z+p.z+bounds(pad.geometry).min.z,road(p.x,p.y)-.009)
}
for(const s of [-1,1]){
 const wing=modules[s===1?7:6]
 assert.equal(wing.children.length,4)
 const {position:p,finish}=wing.children[0].geometry.attributes
 let checked=0
 for(let i=0;i<p.count;i++)if(finish.getX(i)===6){
  const d=Math.min(p.getX(i)*s,.5-p.getX(i)*s)
  assert.ok(d*Math.cos(1.38)>Math.abs(p.getY(i))*Math.sin(1.38))
  checked++
 }
 assert.ok(checked)
 for(const progress of [0,.25,.5,.75,1]){
  fission.wings=s===1?1:0
  fission.work={phase:'wings',progress}
  draw(w,true,road)
  plant.updateMatrixWorld(true)
  for(let j=0;j<3;j++){
   const a=wing.children[j].localToWorld(new Vector3(.5*s,0,1))
   const b=wing.children[j+1].localToWorld(new Vector3(0,0,1))
   close(a.distanceTo(b),0)
  }
 }
}
console.log('PASS  Detailed plant envelopes, door area, pod footing, mast, reactor modules and wing deployment')
