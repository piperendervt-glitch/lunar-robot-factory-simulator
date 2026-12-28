import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {hoist,machines} from '../src/future-machines.mjs'
import {digger} from '../src/future-digger.mjs'
import {traffic,heavyTravel,rideDuration} from '../src/future-ride.mjs'
import {roverAt} from '../src/future-machine-spec.mjs'
import {rolling} from '../src/heavy.mjs'

const near=(a,b,d=1e-5)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b)
const kit={mesh:fn=>new T.Mesh(pack(fn))}
const rig=machines(plan,kit),checks=new Set()
const key=p=>p.x+','+p.y
const types=['cranes','carriers','pavers','rovers','heads']
const expected=JSON.stringify(plan)
for(const l of [0,1,2])for(let i=1;i<=4;i++){
 const g=pack(()=>digger(i,l)),p=g.attributes.position
 const box=new T.Box3().setFromBufferAttribute(p)
 near(box.min.z,0,.007)
 assert.ok(p.array.every(Number.isFinite))
 const feet=new Set()
 for(let j=0;j<p.count;j++)if(Math.abs(p.getZ(j))<.012)
  feet.add(Math.sign(p.getX(j))+','+Math.sign(p.getY(j)))
 assert.equal(feet.size,4,'assembly stand or wheel off floor')
 if(i===1)assert.ok(box.max.z<1.5)
 if(i===2)near(box.max.z,plan.excavators[0].D,.007)
 if(i===3)assert.ok(box.min.x>-3&&box.max.x>4)
 if(i===4)near(box.max.x-box.min.x,plan.excavators[0].length,.07)
 g.dispose()
}
for(const eye of [plan.stop,plan.cranes[0],plan.rovers[1],plan.pavers[0],plan.carriers[0],plan.heads.at(-1)]){
 rig.update(eye,{time:53},{density:3})
 const objects=[],seen={}
 for(const k of types)seen[k]=new Set()
 rig.root.traverseVisible(o=>{
  const name=o.name
  if(!seen[name])return
  const p=o.geometry.attributes.position
  const box=new T.Box3().setFromBufferAttribute(p)
  if(!checks.has(o.geometry)){
   checks.add(o.geometry)
   assert.ok(p.array.every(Number.isFinite))
   near(box.min.z,0,.007)
   if(name==='rovers'){
    const rover=plan.rovers[0]
    const size=box.getSize(new T.Vector3())
    near(size.x,rover.length);near(size.y,rover.width);near(size.z,rover.height)
    const model=new T.Mesh(o.geometry)
    for(const seat of rover.seats){
     const ray=new T.Raycaster(new T.Vector3(...seat),new T.Vector3(1,0,0))
     assert.equal(ray.intersectObject(model).length,0,'obstructed windshield')
    }
   }
   // Hand rails and the camera head stand on the level of the deck.
   if(name==='carriers')assert.ok(box.max.z>plan.carriers[0].height&&box.max.z<plan.carriers[0].height+1.1)
  }
  for(let i=0;i<o.count;i++){
   const pose=new T.Matrix4()
   o.getMatrixAt(i,pose)
   const loc=new T.Vector3().setFromMatrixPosition(pose)
   const m=plan[name].find(q=>key(q)===key(loc))
   assert.ok(m,name+' placed outside plan')
   assert.ok(!seen[name].has(m))
   seen[name].add(m)
   const sink=m.wheels?rolling(m.mass+(m.load||0)+(m.ballast||0),0,0,m).z:0
   near(loc.z,m.z-sink)
   for(const [x,y,z] of m.wheels||[]){
    const hub=new T.Vector3(x,y,z).applyMatrix4(pose)
    near(hub.z-m.D/2+sink,futureGround(hub.x,hub.y))
   }
   if(!m.wheels&&m.onArm==null)near(loc.z,futureGround(loc.x,loc.y))
   // The hanging tool lies inside the boom's bounding box. Its exact
   // position and the roof clearance are checked against the pin below.
   if(m.onArm!=null)continue
   const world=box.clone().applyMatrix4(pose)
   for(const item of objects)assert.ok(!world.intersectsBox(item.box),name+' overlaps '+item.name)
   objects.push({box:world,name})
  }
 })
 for(const k of types)assert.equal(seen[k].size,plan[k].length,k)
}
// A 31 degree vertical field with aspect 16:9. A box may be trimmed
// only if it lies wholly outside at least one screen edge. Test by
// hand against the six view-space planes, including a turn in place.
const lens=new T.PerspectiveCamera(31,16/9,.055,13000),other=lens.clone()
lens.up.set(0,0,1)
lens.position.set(605,-2184,-193.8)
const tan=Math.tan(31*Math.PI/360),horizontal=tan*16/9
let trimmed=0,kept=0
for(const y of [-2146,-2218,-2146]){
 lens.lookAt(596,y,-194.7)
 rig.update(lens.position,{time:8},{density:3},1,lens)
 rig.root.traverseVisible(o=>{
  if(!o.isInstancedMesh||!types.includes(o.name))return
  const total=o.count
  o.onBeforeRender(null,null,lens)
  const drawn=o.count
  o.onAfterRender()
  assert.equal(o.count,total)
  o.onBeforeRender(null,null,other)
  assert.equal(o.count,total)
  o.onAfterRender()
  trimmed+=total-drawn;kept+=drawn
  for(let i=drawn;i<total;i++){
   const pose=new T.Matrix4()
   o.getMatrixAt(i,pose)
   const {min,max}=o.geometry.boundingBox
   let mask=63
   for(const a of [min.x,max.x])for(const b of [min.y,max.y])for(const c of [min.z,max.z]){
    const {x,y,z}=new T.Vector3(a,b,c).applyMatrix4(pose).applyMatrix4(lens.matrixWorldInverse)
    mask&=(x<z*horizontal?1:0)|(x> -z*horizontal?2:0)|(y<z*tan?4:0)|
     (y> -z*tan?8:0)|(z> -lens.near?16:0)|(z< -lens.far?32:0)
   }
   assert.ok(mask,'machine crossed the edge of the image')
  }
 })
}
assert.ok(trimmed>0&&kept>0)
// One of the six cabins advances to the junction. Keep its glass,
// hubs and rolling distance together through both detail changes.
const dock=plan.rovers[0],unit=rig.root.getObjectByName('departingRover')
const glass=rig.root.getObjectByName('windshields'),panel=new T.Matrix4()
for(const [t,d] of [[8,0],[12,1.8],[16,3.6],[30,3.6],[34,1.8],[38,0],[84,1.8]]){
 const p=roverAt(plan,t)
 near(p.s,d)
 near(p.y,dock.y-d)
 rig.update(t===12?dock:plan.stop,{time:t,elapsed:t+rideDuration()},{density:t===30?1:3})
 assert.equal(unit.visible,d>0)
 let parked=0
 rig.root.traverseVisible(o=>{if(o.name==='rovers')parked+=o.count})
 assert.equal(parked+Number(unit.visible),plan.rovers.length)
 glass.getMatrixAt(0,panel)
 near(panel.elements[13],p.y,.00015)
 if(unit.visible){
  const body=unit.children.find(o=>o.visible)
  assert.equal(body.children.length,6)
  for(const hub of body.children){
   near(hub.rotation.y*dock.D/2,d)
   near(futureGround(p.x+hub.position.y,p.y-hub.position.x),p.z)
  }
 }
}
const hut=plan.homes.find(q=>q.building),held=rig.root.getObjectByName('suspendedTile')
for(let i=0;i<=440;i++){
 const t=i/10
 rig.update(plan.stop,{time:t},{density:3})
 for(const m of plan.cranes.filter(p=>p.target)){
  const q=hoist(m,t),sink=rolling(m.mass+m.load+m.ballast,0,0,m).z
  near(Math.hypot(q.reach,q.tip-(m.z-sink+m.pin)),m.arm)
  near(Math.hypot(q.x-m.target.x,q.y-m.target.y,q.tip-q.z),q.drop)
  assert.ok(q.z>hut.z+hut.height)
  assert.ok(m.load*q.reach*1.5<(m.mass+m.ballast)*m.counter)
  if(m.target.onArm!=null)near(q.z,m.target.z)
  else near(held.position.distanceTo(new T.Vector3(q.x,q.y,q.z)),0)
 }
}
for(let t=0;t<=1100;t+=.25){
 const {heavy,column}=traffic(t)
 assert.equal(heavy,column[0])
 for(const [i,q] of column.entries()){
  near(heavyTravel(q.angle),q.s||q.y-plan.roads[1][0].y)
  if(i>0){
   const prev=column[i-1]
   assert.ok(Math.hypot(q.x-prev.x,q.y-prev.y)>=12.999,'convoy clearance')
  }
 }
}
assert.equal(JSON.stringify(plan),expected)
console.log('PASS rendered fleet, wheel support, clearances, cabs, hoist reaches and encoder on ascent')
