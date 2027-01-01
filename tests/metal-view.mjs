import assert from 'node:assert/strict'
import {Box3,Group,Mesh,MeshStandardMaterial,Vector3} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {lunarWheel,fitWheels,blank,scan,metalWorks,bedJob} from '../src/metal-view.mjs'
import {barePair} from '../src/bare-wire-view.mjs'
import {metalSockets} from '../src/selection.mjs'
import {member,memberKey} from '../src/masonry-view.mjs'
import {metalState,recipes} from '../src/metallurgy.mjs'
import {PLANT,ROVER} from '../src/power.mjs'
import {reportSymbols} from '../src/remote-view.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
const first={p:1},beam={metal:'beam',p:1},second={p:.5}
assert.equal(bedJob([first,beam]),undefined)
assert.equal(bedJob([beam,second]),second)
assert.equal(bedJob([second,beam]),second)
assert.equal(bedJob([]),undefined)
const rich=f=>withDetail(()=>pack(f))
for(const build of [pack,rich]){
 for(const [id,r] of Object.entries(recipes))if(r.input.wire){
  const g=build(()=>blank(id)),{position:p,normal:n}=g.attributes
  assert.ok(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite))
  const box=new Box3().setFromBufferAttribute(p)
  const [x,y,h]=r.size
  assert.ok(Math.max(-box.min.x,box.max.x)<=x/2+1e-6)
  assert.ok(Math.max(-box.min.y,box.max.y)<=y/2+1e-6)
  close(box.min.z,0)
  close(box.max.z,h)
  let last=0
  for(let j=0;j<=500;j++){
   const [u,v,z]=scan(id,j/500)
   assert.ok(z>=last&&z<=last+.002001&&Math.abs(u)<=x/2&&Math.abs(v)<=y/2)
   last=z
  }
  close(last,h)
 }
 const wheel=build(()=>lunarWheel()).attributes.position
 let radius=0
 for(let i=0;i<wheel.count;i++){
  assert.ok(Math.abs(wheel.getZ(i))<=ROVER.b/2+1e-6)
  radius=Math.max(radius,Math.hypot(wheel.getX(i),wheel.getY(i)))
 }
 close(radius,ROVER.D/2)
 for(const metal of ['beam','column']){
  const d={metal,shape:metal==='beam'?'lintel':'column',h:1,faces:[1],axis:'x'}
  const g=build(()=>member(d)),other=build(()=>member({...d,metal:''}))
  assert.notEqual(memberKey(d),memberKey({...d,metal:''}))
  assert.notDeepEqual(g.attributes.position.array,other.attributes.position.array)
  close(new Box3().setFromBufferAttribute(g.attributes.position).min.z,-1)
 }
}

const add=(parent,child,x=0,y=0,z=0)=>{
 parent.add(child)
 child.position.set(x,y,z)
 return child
}
const base=new Group(),material=new MeshStandardMaterial()
const group3=(parent,...v)=>add(parent,new Group(),...v)
const make=(parent,f,...v)=>add(parent,new Mesh(rich(f),material),...v)
const wirePrint=plane=>new MeshStandardMaterial({clippingPlanes:[plane]})
const scene=new Group()
scene.add(base)
const foundry=metalWorks({scene,base,add,group3,make,pack:rich,wirePrint})
const m=metalState(),w={metal:m,rovers:[],equipment:{},cells:[],sites:[],landers:[],debris:[],lost:[],port:{}}
foundry(w,true,0,[])
const pointLights=()=>{
 const lights=[]
 scene.traverseVisible(o=>{if(o.isPointLight)lights.push(o)})
 return lights
}
const reserved=pointLights()[0]
assert.equal(base.children.length,0)
assert.equal(reserved.parent,scene)
assert.equal(reserved.intensity,0)
w.equipment.mre=1
foundry(w,true,0,[])
assert.deepEqual(pointLights(),[reserved])
assert.ok(reserved.intensity>0)
const spot=reserved.getWorldPosition(new Vector3())
close(spot.x,metalSockets.mre[0]-.067)
close(spot.y,-1.937-.238)
close(spot.z,1.641+.431)
w.equipment.mre=0
foundry(w,true,0,[])
assert.deepEqual(pointLights(),[reserved])
assert.equal(reserved.intensity,0)
assert.equal(reserved.parent,scene)
for(const id of Object.keys(metalSockets))w.equipment[id]=1
const symbols=reportSymbols(w)
for(const [id,[x,width]] of Object.entries(metalSockets)){
 const s=symbols.find(o=>o.type==='equipment'&&o.id===id)
 close(s.x,x);close(s.width,width)
}
const light=()=>{
 const lit=[]
 base.traverseVisible(o=>{if(o.isPointLight&&o.intensity>0)lit.push(o)})
 return lit
}
const visible=()=>{
 const list=[]
 base.traverseVisible(o=>{if(o.isMesh)list.push(o)})
 return list
}
m.T=1873
m.job={stage:'cast',id:'ingot',p:.4}
const before=structuredClone(w)
foundry(w,true,1,[])
assert.deepEqual(w,before)
const pouring=visible().find(o=>o.geometry.type==='CylinderGeometry'&&o.geometry.parameters.height===1)
assert.ok(pouring&&pouring.scale.y>0)
const poured=visible().find(o=>o.material===pouring.material&&o!==pouring)
const fill=poured.scale.z
m.job={stage:'heat',id:'ingot',resume:.4,p:.8}
foundry(w,true,0,[])
assert.ok(!pouring.visible&&visible().includes(poured))
close(poured.scale.z,fill)
m.job={stage:'print',id:'wheel',p:.42}
foundry(w,true,1,[])
const work=visible().find(o=>o.material.clippingPlanes)
const plane=work.material.clippingPlanes[0],z=plane.constant
assert.equal(light().length,2)
foundry(w,true,0,[])
assert.equal(light().length,1)
close(z,plane.constant)
m.job.p=.7
foundry(w,true,1,[])
assert.ok(plane.constant>z)
foundry(w,false,0,[])
assert.equal(visible().length,0)
assert.equal(light().length,0)
m.installed.shell=m.installed.radiator=true
foundry(w,true,0,[])
const fixture=id=>base.children.find(o=>o.isGroup&&o.userData.selection?.id===id)
assert.ok(fixture('tank').visible&&fixture('radiator').visible)
const leaves=fixture('radiator').children.slice(1)
close(Math.abs(leaves[0].position.y-leaves.at(-1).position.y),.9)
m.installed.shell=m.installed.radiator=false
foundry(w,true,0,[])
assert.ok(!fixture('tank').visible&&!fixture('radiator').visible)
// Place a delivered module with the collector. The crate, the closed
// sleeve and the equipment take over at successive points of the stroke.
const o=group3(base,-2.67,-2.84),crate=group3(o,0,0,.68)
w.rovers=[{installing:['lathe'],fitTime:0}]
w.equipment.lathe=0
const lift=p=>{
 w.rovers[0].fitTime=p*PLANT.place
 foundry(w,true,0,[{o,crate}])
}
const mill=fixture('lathe')
lift(.1)
assert.ok(crate.visible&&!mill.visible)
lift(.6)
assert.ok(!crate.visible&&!mill.visible)
lift(.94)
assert.ok(!crate.visible&&mill.visible)
// Local rims keep independent wear. Switching model detail rebuilds
// the originals, including the set restored on loading an earlier save.
const rig={wheels:Array.from({length:6},()=>new Mesh())}
const replace=(installed,builder)=>fitWheels(rig,installed,builder,()=>{})
const original=rig.wheels[0].geometry
replace(true,pack)
assert.equal(new Set(rig.wheels.map(w=>w.geometry)).size,6)
replace(false,pack)
assert.equal(rig.wheels[0].geometry,original)
replace(true,pack)
const changed=new Mesh().geometry
rig.wheels[0].geometry=changed
replace(true,rich)
assert.notEqual(rig.wheels[0].geometry,changed)
replace(false,rich)
assert.equal(rig.wheels[0].geometry,changed)
// The same support mesh serves the two distinct routes. Unspooled
// length is never drawn beyond the reported end of the line.
const pair=barePair(base,'port',material)
const line=Array.from({length:11},(_,i)=>({x:2+.2*i,y:3,length:.2*i}))
pair.route(line,0,new Vector3(2,3,1),new Vector3(4,3,1),()=>0)
assert.deepEqual(pair.children.map(o=>o.count),[24,6])
pair.route(line,6,new Vector3(3,3,.02),new Vector3(4,3,1),()=>0)
assert.deepEqual(pair.children.map(o=>o.count),[12,4])
console.log('PASS  Metal skids, cast interruption, print growth, wheel fit, metal sections and bare lines')
