import assert from 'node:assert/strict'
import './future-machines.mjs'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {suitModel} from '../src/suit-model.mjs'
import {fixtureLight} from '../src/future-visor.mjs'
import {plan,rideAt} from '../src/future-plan.mjs'
import {rideState,traffic,rideDuration} from '../src/future-ride.mjs'
import {curtain,distantDiggers} from '../src/future-traffic.mjs'
import {drawBudget} from '../src/future-grain-launch.mjs'
import {suspension,contactHeight} from '../src/future-suspension.mjs'
import {updateTracks,roadDust} from '../src/future-tracks.mjs'
import {terrainState} from '../src/terrain.mjs'
import {recentTracks} from '../src/wheel-marks.mjs'
import {printing,toothDepth} from '../src/track-surface.mjs'
import {contactBed} from '../src/earth-surface.mjs'

const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`)
const vehicle=car(carSpec,{mesh:fn=>new T.Mesh(pack(fn))})
vehicle.cabin(plan.airlock,0)
const box=new T.Box3().setFromObject(vehicle.root,true)
const size=box.getSize(new T.Vector3())
near(size.x,4.4)
near(size.y,2.64)
near(size.z,2.62,.001)
assert.equal(carSpec.seats.length,4)
near(carSpec.seats[2][2],2.47,.001)
for(const [name,index] of [['EVA',0],['passenger',3]]){
 const rider=vehicle.root.getObjectByName(name)
 const shader={...T.ShaderLib.standard,uniforms:{}}
 rider.children[0].material.onBeforeCompile(shader)
 const {lockAxis,lockBounds}=shader.uniforms
 assert.match(shader.fragmentShader,/indirectSpecular=cabinImage/)
 near(lockBounds.value.x,plan.airlock.length/2)
 near(lockBounds.value.y,plan.airlock.diameter/2)
 near(lockAxis.value.w,0)
 vehicle.cabin(plan.airlock,1)
 near(lockAxis.value.w,2.35)
 vehicle.cabin(plan.airlock,0)
 const helmet=rider.userData.links.find(q=>q.name==='helmet')
 const eye=rider.localToWorld(new T.Vector3().setFromMatrixPosition(helmet.matrix))
 near(eye.distanceTo(new T.Vector3(...carSpec.seats[index])),0)
 const {position}=rider.children[0].geometry.attributes
 for(const boot of rider.userData.links.filter(q=>q.name.startsWith('boot'))){
  let heel=Infinity
  for(let i=boot.first;i<boot.end;i++)heel=Math.min(heel,position.getZ(i))
  near(heel,0,.001)
 }
}
// The same linked program serves the lock and open ground. Neither
// updating the door nor rendering a passenger can transfer its bounds.
const observer=suitModel({far:true}).children[0],driver=vehicle.root.getObjectByName('EVA').children[0]
fixtureLight(observer)
fixtureLight(driver)
assert.equal(observer.material.customProgramCacheKey(),driver.material.customProgramCacheKey())
const outside={...T.ShaderLib.standard,uniforms:{}}
observer.material.onBeforeCompile(outside)
vehicle.cabin(plan.airlock,1)
assert.deepEqual(outside.uniforms.lockBounds.value.toArray(),[0,0])
assert.notEqual(outside.uniforms.lockAxis,driver.material.userData.optical.enclosure.uniforms.lockAxis)
vehicle.cabin(plan.airlock,0)
const front=new T.Raycaster(new T.Vector3(...carSpec.seats[2]),new T.Vector3(1,0,0))
assert.equal(front.intersectObject(vehicle.root).length,0,'the rear passenger can see straight ahead')
for(let i=0;i<10;i++){
 vehicle.roll(.017*i)
 for(const wheel of vehicle.root.children.slice(-4)){
  const b=new T.Box3().setFromObject(wheel,true)
  near(b.min.z,0,.002)
 }
}
const ride=rideState(carSpec,1)
ride.sit()
let gap=0,stroke=0,pitch=0,roll=0,accel=0,sway=0
const dt=.025,deg=180/Math.PI
let z0=ride.frame.car.z,z1=z0
for(let i=0;i<(rideDuration()+10)/dt;i++){
 const {car:p,driver,rear,lead,dust,stopped}=ride.advance(dt)
 accel=Math.max(accel,Math.abs((p.z-2*z1+z0)/(dt*dt)),Math.abs(p.accel))
 z0=z1;z1=p.z
 for(const axle of [p,lead]){
  pitch=Math.max(pitch,Math.abs(axle.pitch)*deg)
  roll=Math.max(roll,Math.abs(axle.roll)*deg)
  sway=Math.max(sway,Math.hypot(axle.sway.roll,axle.sway.pitch))
  for(const q of axle.wheels){
   gap=Math.max(gap,Math.abs(q.z+q.h-contactHeight(q.x,q.y)))
   stroke=Math.max(stroke,Math.abs(q.travel))
  }
 }
 for(const q of dust.filter(e=>e.source==='lead')){
  const a=lead.wheels.find((w,j)=>w.side===q.side&&carSpec.wheels[j][0]<0)
  near(Math.hypot(a.x-q.x,a.y-q.y,a.z-q.z),0)
 }
 if(i%48===0){
  const {root}=vehicle
  root.position.set(p.x,p.y,p.z)
  root.rotation.set(p.roll,-p.pitch,p.yaw,'ZYX')
  vehicle.roll(p.s,p.steer,p)
  root.updateMatrixWorld(true)
  for(const [j,wheel] of root.children.slice(-4).entries()){
   const v=wheel.localToWorld(new T.Vector3(0,0,-carSpec.radius))
   const q=p.wheels[j]
   near(Math.hypot(v.x-q.x,v.y-q.y,v.z-q.z),0)
  }
  const pilot=root.getObjectByName('EVA')
  const helmet=pilot.userData.links.find(q=>q.name==='helmet')
  const eye=pilot.localToWorld(new T.Vector3().setFromMatrixPosition(helmet.matrix))
  near(eye.distanceTo(new T.Vector3(...driver)),0)
  near(root.localToWorld(new T.Vector3(...carSpec.seats[2])).distanceTo(new T.Vector3(...rear)),0)
 }
 if(stopped)break
}
// The cubic body's second derivative is piecewise linear. Check the
// knots too, including the lip, even if they fall between two frames.
for(let s=0;s<=plan.route.at(-1).s;s+=.25){
 const p=suspension(s)
 accel=Math.max(accel,Math.abs(p.accel))
}
assert.ok(gap<.001,'lost contact '+gap)
assert.ok(stroke<.16,'suspension end stop '+stroke)
assert.ok(accel<1.2,'peak vertical acceleration '+accel)
assert.ok(pitch<=10&&roll<=8&&roll>0&&sway>0,'attitude '+[pitch,roll,sway])
const site={terrain:terrainState()}
const drive=d=>updateTracks(site,{car:suspension(d)})
drive(0)
assert.equal(site.terrain.trackRev,0)
drive(32)
const drops=site.terrain.trackRev
assert.ok(drops>0)
drive(32)
assert.equal(site.terrain.trackRev,drops)
const tracks=recentTracks.get(site.terrain.pressure).marks
assert.ok(tracks.every(q=>q.x>=plan.airlock.x+plan.airlock.length*.5))
assert.ok(tracks.every(q=>site.terrain.pressure[q.node]>0&&q.acrossScale===carSpec.tread/.8))
const signed=printing(),shader={uniforms:{}}
signed.bind(shader)
const centre=rideAt(31)
signed.update(site.terrain.pressure,centre,2,site)
assert.ok(15*shader.uniforms.uWindow.value.z<.4)
const {width:n,data}=shader.uniforms.uPrint.value.image
const sample=tracks.find(q=>Math.abs(Math.hypot(q.x-centre.x,q.y-centre.y)-15)<.06)
assert.ok(sample,'a tyre passed through the 15 m viewing band')
const box2D=shader.uniforms.uWindow.value
const sx=Math.round((sample.x-box2D.x)/box2D.w+n/2-.5)
const sy=Math.round((sample.y-box2D.y)/box2D.w+n/2-.5)
let marked=false
for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)if(data[(sy+y)*n+sx+x])marked=true
assert.ok(marked,'grouser relief at 15 m')
let imprint=0
for(const h of shader.uniforms.uPrint.value.image.data)if(h)imprint=Math.max(imprint,-T.DataUtils.fromHalfFloat(h))
near(imprint,toothDepth(carSpec.pressure),.0001)
for(const q of site.treads.contacts){
 near(contactBed(0,0,0,q.h,q.D,q.b),-q.h,.0001)
 assert.ok(contactBed(0,0,q.b/2+.086,q.h,q.D,q.b)>0)
}
drive(0)
assert.equal(Object.keys(site.terrain.pressure).length,0)
assert.ok(!recentTracks.has(site.terrain.pressure))
const {heavy,column}=traffic(rideDuration())
updateTracks(site,{car:suspension(0),heavy,column})
const marks=recentTracks.get(site.terrain.pressure).marks
assert.ok(marks.length&&marks.every(q=>q.layer===roadDust*.52))
assert.equal(column.length,3)
for(const q of column){
 const hubs=site.treads.contacts.filter(p=>p.layer===roadDust&&Math.hypot(p.x-q.x,p.y-q.y)<4)
 assert.equal(hubs.length,4)
 for(const p of hubs){
  near(p.h,roadDust)
  assert.ok(marks.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<.22))
 }
}
const dust=curtain({x:1,y:0,z:0})
// Only the clock and optical parameters may change on a seek. The
// former CPU packet ring has been replaced by a static GPU draw.
const source=dust.root.geometry.attributes.position
const {now,grainHand}=dust.root.material.uniforms
for(const t of [134,rideDuration(),134]){
 dust.update(t)
 assert.equal(now.value,t)
 assert.equal(source.version,0)
 assert.equal(dust.root.geometry.index,null)
 assert.equal(dust.root.geometry.drawRange.count,source.count)
 assert.equal(source.count,drawBudget(3))
 assert.ok(now.value>0&&dust.root.material.uniforms.grainSlots.value<=1000000)
}
dust.stopAt({x:1,y:2,z:3},.079)
assert.deepEqual(grainHand.value.toArray(),[1,2,3,.079])
dust.stopAt()
assert.equal(grainHand.value.w,0)
dust.update(rideDuration()+4)
assert.equal(dust.root.geometry.drawRange.count,0)
{
 const group=new T.Group(),batch=distantDiggers(group,3)
 const parts=[0,1,2].map(i=>{
  const o=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4)
  o.name='heavy-'+(i+1)+'-wheel'+(i===2?1:0)
  for(let j=0;j<4;j++)o.setMatrixAt(j,new T.Matrix4().makeTranslation(i,j,i+j/16))
  group.add(o)
  return o
 })
 const combined=group.children.find(o=>!o.name)
 batch.show(true)
 assert.deepEqual(parts.map(o=>o.visible),[false,false,true])
 assert.equal(combined.count,8)
 for(let i=0;i<2;i++)assert.deepEqual(combined.instanceMatrix.array.slice(i*64,(i+1)*64),parts[i].instanceMatrix.array)
 batch.restore()
 parts[1].visible=false
 batch.show(true)
 assert.equal(combined.count,4)
 batch.restore()
 batch.show(false)
 assert.deepEqual(parts.map(o=>o.visible),[true,false,true])
 assert.equal(combined.visible,false)
}
console.log('PASS tender dimensions, suspension, crew, signed impressions and rewind',{gap,stroke,pitch,roll,accel,sway})
