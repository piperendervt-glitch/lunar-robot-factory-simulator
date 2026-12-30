import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plan} from '../src/future-plan.mjs'
import {rideCar} from '../src/future-ride.mjs'
import {wallBoxes,wallCone,wallCut,fleetHulls} from '../src/future-wall-cut.mjs'
import {envelope,serviceCourt} from '../src/future-terraces.mjs'
import {distantDiggers} from '../src/future-traffic.mjs'
import {poses} from '../src/future-shadow.mjs'
import {wheelEnvelope} from '../src/future-stages.mjs'
import {stationSigns} from '../src/future-signs.mjs'
import {inspectSpan} from '../src/future-field.mjs'

const stock=new T.MeshStandardMaterial()
const camera=(x,y,z,dx,dy,dz)=>{
 const c=new T.PerspectiveCamera(100,1,.05,4000)
 c.position.set(x,y,z)
 c.up.set(0,0,1)
 c.lookAt(x+dx,y+dy,z+dz)
 c.updateMatrixWorld()
 return c
}
{
 // Complete backing plates only. No rays through a garage, a loading
 // bay, a service-court recess or the 4 m aisle behind the water plant.
 for(const row of plan.terraces){
  const boxes=wallBoxes([row])
  if(row.hangar||row.tier===1){assert.equal(boxes.length,0);continue}
  const q=envelope(row),d=serviceCourt(q)?.depth||0
  assert.equal(boxes.length,1)
  assert.ok(boxes[0][1]>q.y-q.length/2+d)
  assert.ok(boxes[0][4]<q.y+q.length/2)
 }
 // Independent ray/slab test including eyes inside one or two slabs.
 const b=[-2,-3,-4,2,3,4],cone=wallCone()
 let seed=7297
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(const x of [-10,0,10])for(const y of [-9,0,9])for(const z of [-11,0,11]){
  if(!x&&!y&&!z)continue
  const cam=camera(x,y,z,-x,-y,-z)
  assert.equal(cone.project(b,cam.matrixWorld.elements,cam),true)
  for(let j=0;j<240;j++){
   const eye=[x,y,z],u=eye.map(a=>-a*2+26*(random()-.5))
   let lo=0,hi=1
   for(let i=0;i<3;i++){
    const a=(b[i]-eye[i])/u[i],d=(b[i+3]-eye[i])/u[i]
    lo=Math.max(lo,Math.min(a,d))
    hi=Math.min(hi,Math.max(a,d))
   }
   assert.equal(cone.covers(...u,0),lo<hi)
  }
 }
 // A tiny object on a projected edge is visible to just one pupil.
 // Reverse the order and turn away. Neither eye inherits the old list.
 const prune=wallCut([{tier:3,x:3,y:0,z:-2,width:2,length:4,height:4}])
 const wall=new T.Mesh(new T.BoxGeometry(2,4,4),stock)
 wall.name='retaining-walls'
 wall.position.x=3
 wall.updateMatrixWorld()
 const o=new T.Mesh(new T.BoxGeometry(.01,.01,.01),stock)
 o.castShadow=true
 o.position.set(20,20*1.8/2.2,0)
 o.updateMatrixWorld()
 o.geometry.computeBoundingSphere()
 function visible(y,dx=1,near=.05,solid=true){
  const list=(solid?[wall,o]:[o]).map(object=>({object,material:stock}))
  const c=camera(0,y,0,dx,0,0)
  c.near=near
  prune(list,c)
  assert.ok(o.castShadow&&o.visible)
  return list.some(q=>q.object===o)
 }
 assert.equal(visible(-.032),false)
 assert.equal(visible(.032),true)
 assert.equal(visible(-.032,-1),true)
 assert.equal(visible(-.032,1,2),true)
 assert.equal(visible(-.032,1,.05,false),true)
 assert.equal(visible(-.032),false)
 o.onBeforeRender=()=>{}
 assert.equal(visible(-.032),true)
}
{
 // A passenger's moving skeleton can be excluded with the whole car.
 const fleet=new T.Group(),car=new T.Group(),pilot=new T.SkinnedMesh(new T.BoxGeometry(),stock)
 fleet.add(car)
 car.add(pilot)
 pilot.castShadow=true
 fleetHulls(fleet)
 const prune=wallCut(plan.terraces),cam=camera(349.55,-1831.56,-172.83,0,-1,-.03)
 const wall=new T.Mesh(new T.BoxGeometry(),stock)
 wall.name='retaining-walls'
 function draw(x,y,z){
  car.position.set(x,y,z)
  fleet.updateMatrixWorld()
  const list=[wall,pilot].map(object=>({object,material:stock}))
  prune(list,cam)
  assert.ok(pilot.castShadow&&pilot.visible)
  return list.length
 }
 assert.equal(draw(316,-2019,-192.52),1)
 assert.equal(draw(447,-1999,-184.4),1)
 assert.equal(draw(669,-2256,-201.7),1)
 assert.equal(draw(349,-1838,-173),2)
}
{
 // Late LOD cuts may be discovered in a different order on each visit.
 const group=new T.Group(),batch=distantDiggers(group,6)
 const geometry=new T.BoxGeometry()
 const rig=(id,key,lod=0)=>{
  const o=key==='wheel'?new T.InstancedMesh(geometry,stock,4):new T.Mesh(geometry,stock)
  o.name='heavy-'+id+'-'+key+lod
  if(o.isInstancedMesh)for(let i=0;i<4;i++)o.setMatrixAt(i,new T.Matrix4().makeRotationY(i*.3).setPosition(id,i,i*.117))
  else{o.position.set(id,-2110+id/3,2);o.updateMatrix()}
  group.add(o)
  return o
 }
 const parked=rig(5,'wheel'),live=rig(1,'wheel'),fine=rig(3,'wheel',1)
 rig(5,'upper')
 const moving=rig(1,'upper')
 batch.show(true,true)
 group.updateMatrixWorld()
 const sorted=group.children.filter(o=>o.userData.diggerVisible)
 assert.equal(sorted.length,2)
 const [wheels,upper]=sorted
 assert.ok(!live.visible&&!parked.visible&&fine.visible)
 assert.equal(wheels.count,8)
 assert.equal(wheels.userData.parkedFrom.value,4)
 assert.equal(upper.userData.parkedFrom.value,1)
 assert.deepEqual(wheels.instanceMatrix.array.slice(0,64),live.instanceMatrix.array)
 assert.deepEqual(wheels.instanceMatrix.array.slice(64,128),parked.instanceMatrix.array)
 assert.deepEqual(upper.instanceMatrix.array.slice(0,16),new Float32Array(moving.matrix.elements))
 const stamp={count:wheels.count}
 assert.equal(poses(wheels,stamp),false)
 assert.equal(poses(wheels,stamp),true)
 const revision=wheels.instanceMatrix.version
 batch.restore()
 batch.show(true,true)
 assert.equal(wheels.instanceMatrix.version,revision)
 assert.equal(wheels.userData.diggerVisible({intersectsObject:o=>o===fine}),false)
 assert.equal(wheels.userData.diggerVisible({intersectsObject:o=>o===live}),true)
 const away=camera(-12,0,0,-1,0,0)
 wheels.onBeforeShadow(null,wheels,null,away)
 assert.equal(wheels.count,0)
 wheels.onAfterShadow()
 assert.equal(wheels.count,8)
 batch.restore()
 batch.show(true)
 assert.equal(wheels.userData.parkedFrom.value,wheels.count)
 assert.equal(poses(wheels,stamp),false)
 batch.restore()
 parked.visible=false
 live.setMatrixAt(3,new T.Matrix4().makeTranslation(1,3,.8))
 batch.show(true,true)
 assert.equal(wheels.count,4)
 assert.deepEqual(wheels.instanceMatrix.array.slice(0,64),live.instanceMatrix.array)
 batch.restore()
 batch.show(false)
 assert.ok(live.visible&&!parked.visible&&!wheels.visible)
}
{
 const tyre=new T.CylinderGeometry(.19,.18,.112,17)
 const box=wheelEnvelope(tyre),sphere=box.getBoundingSphere(new T.Sphere())
 const pos=tyre.attributes.position,m=new T.Matrix4(),p=new T.Vector3()
 for(const s of [-1,1])for(const x of [-.418,0,.418])for(let i=0;i<43;i++){
  m.makeRotationY((.4*i-s*.457*i/8)/.16).setPosition(x,s*.457,.18)
  for(let j=0;j<pos.count;j++){
   p.fromBufferAttribute(pos,j).applyMatrix4(m)
   assert.ok(box.containsPoint(p)&&sphere.containsPoint(p))
  }
 }
 const parent=new T.Group(),span=new T.Mesh(tyre,stock)
 span.position.set(5,-1,3)
 span.updateMatrix()
 span.matrixAutoUpdate=false
 span.updateMatrixWorld=inspectSpan
 parent.add(span)
 parent.updateMatrixWorld()
 span.visible=false
 parent.position.x=81
 parent.updateMatrixWorld()
 assert.equal(span.matrixWorld.elements[12],5)
 span.visible=true
 span.updateMatrixWorld()
 assert.equal(span.matrixWorld.elements[12],86)
}
{
 const kit={metal:stock,boardMetal:stock.clone(),mesh(fn){
  const m=new T.Mesh(pack(fn),stock)
  m.castShadow=m.receiveShadow=true
  return m
 }}
 const old=globalThis.document,ctx=new Proxy({},{get:()=>()=>{}})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 let root
 try{root=stationSigns(plan,kit,{capabilities:{getMaxAnisotropy:()=>1}}).root}
 finally{if(old===undefined)delete globalThis.document
  else globalThis.document=old}
 const scene=new T.Scene()
 scene.add(root)
 const casters=[]
 root.traverse(o=>{if(o.castShadow)casters.push(o)})
 root.userData.visitGeometry()
 const rows=root.children.filter(o=>o.userData.signVisible)
 assert.equal(rows.length,4)
 assert.ok(rows.every(o=>!o.visible&&!o.castShadow))
 const cut=wallCut([])
 function draws(t,side,combine){
  const {x,y,z,yaw}=rideCar(t)
  const c=camera(x,y,z+2,Math.cos(yaw),Math.sin(yaw),-.03)
  c.projectionMatrix.makePerspective(side>0?-.84:-1.38,side>0?1.38:.84,1,-1.43,1,4000)
  const frustum=new T.Frustum().setFromProjectionMatrix(c.projectionMatrix.clone().multiply(c.matrixWorldInverse))
  scene.userData.signRows(combine?c:null)
  const list=[]
  root.traverseVisible(o=>{if(o.isMesh&&frustum.intersectsObject(o))list.push({object:o,material:o.material})})
  if(combine)cut(list,c)
  assert.ok(casters.every(o=>o.castShadow&&o.visible))
  return list.length
 }
 const total=(t,combine)=>draws(t,-1,combine)+draws(t,1,combine)
 assert.equal(total(155,true),8)
 assert.equal(total(295,false),66)
 assert.equal(total(295,true),12)
 const board=root.getObjectByName('board')
 const face=board.children.find(o=>o.material.isMeshPhysicalMaterial)
 const cabinet=board.children.find(o=>o.material===kit.boardMetal)
 assert.ok(face.userData.signInRow()&&!cabinet.userData.signInRow)
 face.geometry.attributes.uv.setXY(0,.125,.875)
 face.geometry.attributes.uv.needsUpdate=true
 total(295,true)
 const plates=rows.find(o=>o.material===face.material&&o.geometry.attributes.position.count>100)
 const source=face.geometry.attributes.uv.array
 const merged=plates.geometry.attributes.uv.array
 const off=merged.findIndex((v,i)=>v===.125&&merged[i+1]===.875)
 assert.ok(off>=0)
 assert.deepEqual(merged.slice(off,off+source.length),source)
 const metal=rows.find(o=>o.material===stock&&o.geometry.attributes.position.count>20000)
 const {position,instanceMatrix}=metal.geometry.attributes
 for(const o of rows)if(o.isInstancedMesh){
  assert.equal(o.geometry.attributes.rowIdentity,o.instanceMatrix)
  assert.notEqual(o.instanceMatrix,o.geometry.attributes.instanceMatrix)
  assert.equal(o.instanceMatrix.count,1)
 }
 assert.equal(instanceMatrix.itemSize,16)
 assert.equal(position.count,instanceMatrix.count)
 const m=new T.Matrix4(),p=new T.Vector3(),bounds=metal.geometry.boundingBox
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i).applyMatrix4(m.fromArray(instanceMatrix.array,16*i))
  assert.ok(bounds.containsPoint(p))
 }
 scene.userData.signRows({position:board.position})
 assert.ok(!face.userData.signInRow())
 scene.userData.signRows(null)
 assert.ok(rows.every(o=>!o.visible))
}
console.log('P8: individual solar tags, eye-specific solid walls, wheel sweep, road signs and hidden spans')
