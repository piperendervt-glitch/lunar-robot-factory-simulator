import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {tourCar,carSpec} from '../src/future-car.mjs'
import {rideState,rideDuration} from '../src/future-ride.mjs'
import {suitFit} from '../src/suit-model.mjs'

const V=(...v)=>new T.Vector3(...v)
const car=tourCar(carSpec,{mesh(fn){
 const o=new T.Mesh(pack(fn))
 o.castShadow=true
 return o
}})
const ride=rideState(carSpec)
ride.sit()
const at=t=>ride.advance(7.5+t-ride.frame.time)
const seat=name=>{
 const root=car.root.children.find(o=>o.visible).getObjectByName(name)
 const [mesh,glass]=root.children
 const bones=Object.fromEntries(mesh.skeleton.bones.map(b=>[b.name,b]))
 const rest=Object.fromEntries(root.userData.links.map(l=>[l.name,l.matrix]))
 return {root,mesh,glass,bones,rest,bind:root.matrix.clone()}
}
const range={shoulder:0,elbow:0,wrist:0,gap:0,lengthError:0,steer:0,switchGap:0,penetration:0}
function contact({root,rest,mesh,bind},s,lever){
 const link=root.userData.links.find(l=>l.name==='hand'+s)
 const axis=bind.clone().multiply(rest[link.name])
 if(lever&&s===1){
  const c=lever.position
  axis.premultiply(new T.Matrix4().makeTranslation(-c.x,-c.y,-c.z)).premultiply(lever.matrix)
 }
 const toGrip=axis.invert().multiply(root.matrix),v=V()
 let closest=Infinity
 for(let i=link.first;i<link.end;i++){
  mesh.applyBoneTransform(i,v.fromBufferAttribute(mesh.geometry.attributes.position,i)).applyMatrix4(toGrip)
  if(Math.abs(v.y)<.068)closest=Math.min(closest,Math.hypot(v.x+s*.044,v.z+.084)-.025)
 }
 range.penetration=Math.max(range.penetration,-closest)
 assert.ok(closest> -1e-5&&closest<.005,'glove contact '+closest)
}
function checkSeat(rider,lever,pose){
 const {root,bones:j,rest,bind,glass}=rider
 const down=q=>V(0,0,-1).applyQuaternion(q)
 for(const side of [-1,1]){
  const upper=j['arm'+side],lower=j['forearm'+side],hand=j['hand'+side]
  const arm=lower.position.clone().sub(upper.position)
  const fore=hand.position.clone().sub(lower.position)
  const angles=[arm.angleTo(down(j.hut.quaternion)),fore.angleTo(arm),fore.angleTo(down(hand.quaternion))]
  for(const [i,key] of ['shoulder','elbow','wrist'].entries())
   range[key]=Math.max(range[key],T.MathUtils.radToDeg(angles[i]))
  range.lengthError=Math.max(range.lengthError,
   arm.distanceTo(down(upper.quaternion).multiplyScalar(suitFit.upperLength)),
   fore.distanceTo(down(lower.quaternion).multiplyScalar(suitFit.forearmLength)),
   j['elbow'+side].position.distanceTo(lower.position))
  if(lever&&side===-1&&(pose.signal||pose.reach))continue
  for(const u of [-.044,0,.044]){
   // Probe the hand at three points on the cut of the 50 mm cylinder.
   const held=V(-side*.044,u,-.084).applyMatrix4(hand.matrixWorld).applyMatrix4(root.matrix)
   let rail
   if(lever&&side===1){
    // The first cylinder of the moving mesh is the grip itself. Locate
    // the centres of its two 16-sided caps from opposite rim vertices.
    const p=lever.geometry.attributes.position
    // The second triangle fan has reversed winding.
    const cap=i=>V().fromBufferAttribute(p,i).lerp(V().fromBufferAttribute(p,i+(i?19:20)),.5)
    rail=cap(42).lerp(cap(0),(u+.089)/.173).applyMatrix4(lever.matrix)
   }else{
    // The passenger slides up the saddle rail when regaining a hold.
    rail=V(-side*.044,u+(lever?0:.006*pose.regrip),-.084)
     .applyMatrix4(rest['hand'+side]).applyMatrix4(bind)
   }
   range.gap=Math.max(range.gap,held.distanceTo(rail))
  }
 }
 for(const name of ['plss','hatch','console']){
  const fromBody=j.hut.matrixWorld.clone().multiply(rest.hut.clone().invert()).multiply(rest[name])
  assert.ok(V().setFromMatrixPosition(fromBody).distanceTo(j[name].position)<1e-7)
 }
 if(glass){
  glass.updateMatrix()
  const h=glass.matrix.clone().multiply(rest.helmet)
  assert.ok(h.elements.every((v,i)=>Math.abs(j.helmet.matrixWorld.elements[i]-v)<1e-6))
 }
}
for(const density of [2,1]){
 car.select({density},V())
 const front=seat('EVA'),rear=seat('passenger')
 const lever=front.root.parent.getObjectByName('steering lever')
 assert.ok(lever.castShadow)
 for(const r of [front,rear]){
  const {mesh}=r
  assert.ok(mesh.isSkinnedMesh)
  const caster=mesh.castShadow?mesh:mesh.children.find(o=>o.castShadow)
  assert.equal(caster.skeleton,mesh.skeleton)
  for(const id of ['skinIndex','skinWeight'])assert.equal(caster.geometry.attributes[id].count,caster.geometry.attributes.position.count)
  if(caster!==mesh){
   caster.onBeforeShadow()
   assert.equal(caster.geometry.drawRange.count,Infinity)
   caster.onAfterShadow()
   assert.equal(caster.geometry.drawRange.count,0)
  }
 }
 const render=t=>{
  const state=at(t),p=density===2?state.car:state.lead
  // Supply just the carriage and crew, omitting the wheel travel which
  // has its own test in future-vehicle.
  car.roll(p.s,p.steer,{sway:p.sway,crew:p.crew})
  checkSeat(front,lever,p.crew[0])
  checkSeat(rear,null,p.crew[1])
  range.steer=Math.max(range.steer,Math.abs(lever.rotation.x))
 }
 for(let i=-16;i<=rideDuration()*4;i++)render(i/4)
 if(density===2){
  for(const start of [-2.67,57])for(let i=0;i<=240;i++)render(start+i/96)
  render(-1.8)
  assert.ok(front.bones['hand-1'].position.z>1.2)
  render(58)
  const tip=V(-.046,.047,-.003).applyMatrix4(front.bones.console.matrixWorld)
  const link=front.root.userData.links.find(l=>l.name==='hand-1')
  const p=front.mesh.geometry.attributes.position
  let gap=Infinity
  for(let i=link.first;i<link.end;i++){
   const v=front.mesh.applyBoneTransform(i,V().fromBufferAttribute(p,i))
   gap=Math.min(gap,v.distanceTo(tip))
  }
  assert.ok(gap<.005,'glove to switch '+gap)
  range.switchGap=gap
 }
 render(90.5)
 for(const s of [-1,1]){
  contact(front,s,lever)
  contact(rear,s,null)
 }
 const snapshot=front.mesh.skeleton.bones.flatMap(b=>b.matrixWorld.toArray())
 render(58)
 render(90.5)
 assert.deepEqual(front.mesh.skeleton.bones.flatMap(b=>b.matrixWorld.toArray()),snapshot)
}
assert.ok(range.steer>.18&&range.steer<.27,range.steer)
assert.ok(range.shoulder<100&&range.elbow<135&&range.wrist<56,JSON.stringify(range))
assert.ok(range.gap<.005&&range.lengthError<1e-7,JSON.stringify(range))
console.log('PASS seated crew, grip contact, link lengths, cast shadows and seek',range)
