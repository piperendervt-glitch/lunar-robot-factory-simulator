import assert from 'node:assert/strict'
import {Box3,Group,Mesh,MeshStandardMaterial} from 'three'
import {pack,model} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {plant} from '../src/hardware.mjs'
import {stator,rotor,winding,roverBody,builderBody,gearBlank} from '../src/machine-hardware.mjs'
import {grasp} from '../src/sim.mjs'
import {PLANT} from '../src/power.mjs'
import {controllers} from '../src/drives.mjs'
import {rackIds,machineSpecs} from '../src/machines.mjs'
import {metalState} from '../src/metallurgy.mjs'
import {bedJob} from '../src/metal-view.mjs'
import {fitBody,machineWorks,stockGuard} from '../src/machine-view.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
const rich=fn=>withDetail(()=>pack(fn))
for(const build of [pack,rich]){
 for(const fn of [stator,rotor,winding,roverBody,builderBody,()=>gearBlank(32,.069,.023)]){
  const {position,normal}=build(fn).attributes
  assert.ok(position.count>0&&position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
 }
 // Rotor clears the stator tips through a full turn.
 const r=build(rotor).attributes.position,s=build(stator).attributes.position
 const radial=(a,i)=>Math.hypot(a.getX(i),a.getY(i))
 for(let i=0;i<r.count;i++)assert.ok(radial(r,i)<.047)
 for(let i=0;i<s.count;i++)assert.ok(radial(s,i)>.047)
 for(const k in machineSpecs){
  const box=new Box3().setFromBufferAttribute(build(()=>plant(k)).attributes.position)
  near(box.min.z,0)
  near(box.max.z,grasp({k})[1]-.056)
  assert.ok(box.max.x<.5&&box.max.y<.5&&box.min.x>-.5&&box.min.y>-.5)
  assert.equal(bedJob([{p:1,k}]),undefined)
 }
}
for(const kind of ['builder','rover']){
 const rig=model(kind),body=rig.parts.body,earth=body.geometry
 fitBody(rig,true,kind,rich,()=>{})
 const local=body.geometry
 assert.notDeepEqual(earth.attributes.position.array,local.attributes.position.array)
 fitBody(rig,true,kind,rich,()=>{})
 assert.equal(body.geometry,local)
 fitBody(rig,false,kind,rich,()=>{})
 assert.equal(body.geometry,earth)
 fitBody(rig,true,kind,rich,()=>{})
 const low=body.geometry=pack(()=>plant('coil'))
 fitBody(rig,true,kind,pack,()=>{})
 assert.notEqual(body.geometry,low)
 fitBody(rig,false,kind,pack,()=>{})
 assert.equal(body.geometry,low)
}

const scene=new Group(),base=new Group(),mat=new MeshStandardMaterial()
function add(parent,o,x=0,y=0,z=0){
 parent.add(o)
 o.position.set(x,y,z)
 return o
}
const group3=(p,...v)=>add(p,new Group(),...v)
const make=(p,f,...v)=>add(p,new Mesh(rich(f),mat),...v)
const api={scene,base,make,group3,add,pack:rich}
const guard=stockGuard(api),draw=machineWorks(api),road=(x,y)=>.002*x-.006*y
const m=metalState(),w={equipment:{},rovers:[],metal:m}
draw(w,true,road)
assert.equal(scene.children.length,0)
assert.equal(guard(w,null,true),undefined)
assert.equal(base.children.length,0)
w.rovers.push({installing:['mre'],fitTime:PLANT.place*.58})
draw(w,true,road)
const stand=scene.children[0]
near(stand.scale.x,.5)
w.equipment.mre=1
draw(w,true,road)
near(stand.scale.x,1)
const feet=stand.children.filter(o=>o.position.x&&o.position.z<.1&&o.scale.z===1)
assert.equal(feet.length,8)
for(const foot of feet){
 const {x,y,z}=foot.position
 near(z,road(x,y)-.008)
}
for(const [type,id] of Object.entries(rackIds)){
 const c=controllers[type]
 m.job={id,p:.5,stage:'mount'}
 const before=structuredClone(w)
 draw(w,true,road,1)
 assert.deepEqual(w,before)
 const rack=stand.children.find(g=>g.userData.selection?.id===id)
 const [valve,heater,lip]=rack.children.filter(g=>g.isInstancedMesh)
 assert.equal(valve.count,Math.floor(c.units/2))
 assert.ok(!heater.visible&&!lip.visible)
 m.job.stage='warm'
 draw(w,true,road,1)
 assert.equal(valve.count,c.units)
 assert.equal(heater.count,c.units)
 const dim=heater.material.emissive.r
 m.job.stage='control'
 draw(w,true,road,1)
 assert.ok(heater.material.emissive.r>dim&&lip.material.emissive.r>0)
 assert.equal(heater.count,c.hot)
 const placement=valve.instanceMatrix.array.slice()
 draw(w,true,road,0)
 assert.ok(!heater.visible&&!lip.visible)
 assert.deepEqual(placement,valve.instanceMatrix.array)
 m.paused=true;draw(w,true,road,1)
 assert.ok(!heater.visible)
 m.paused=false;m.job=null;m.stock[id]=1
 draw(w,true,road,1)
 assert.ok(rack.visible&&!heater.visible)
 m.stock[id]=0;draw(w,true,road,1)
 assert.ok(!rack.visible)
 if(type!=='standard'){
  m.job={id:'lCoil',stage:'sinter',machine:{},input:{[id]:1},p:.05}
  draw(w,true,road,1)
  assert.ok(rack.visible&&!heater.visible)
  assert.equal(valve.count,119)
  m.job.p=.10;draw(w,true,road,1)
  assert.ok(!rack.visible)
 }
}
m.job={id:'lMre',stage:'mount',p:.37}
assert.deepEqual(guard(w,null,true),{k:'lMre',p:.37})
m.job=null;m.stock.lMre=1
assert.deepEqual(guard(w,null,true),{k:'lMre',p:1})
m.stock.lMre=0
assert.equal(guard(w,{phase:'grip',k:'lMre',q:PLANT.grip*.1},true),undefined)
for(const door of base.children)near(door.scale.z,.5)
draw(w,false,road)
assert.ok(!stand.visible)
console.log('PASS  Lunar bodies, rack heating, grounded stand, package grip and detail transitions')
