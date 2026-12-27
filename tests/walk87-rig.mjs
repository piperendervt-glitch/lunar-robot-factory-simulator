import assert from 'node:assert/strict'
import {Vector3,Matrix4} from 'three'
import {cloth} from '../src/suit-cloth-data.mjs'
import {suitFit,suitModel,soilSuit} from '../src/suit-model.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {suitGait} from '../src/suit-gait.mjs'

const v=(...a)=>new Vector3(...a)
const close=(x,y,t=1e-9)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y)
const sides=[-1,1]
const rest=suitGait({},{x:0,y:0,z:0,time:0,yaw:0,ground:()=>0},suitFit)
function lengths(joints){
 for(const s of sides)for(const [a,b,key] of [['thigh','knee','thighLength'],['knee','boot','shinLength'],
  ['arm','elbow','upperLength'],['elbow','hand','forearmLength']]){
  close(joints[a+s].position.distanceTo(joints[b+s].position),suitFit[key])
 }
}
let gap=0,contact=0
for(const far of [true,false]){
 const root=suitModel({far}),[solid,glass]=root.children
 soilSuit(root,.32)
 const {position,weather,wear}=solid.geometry.attributes
 const initial=[position,weather,wear].map(a=>a.array.slice())
 const rig=suitRig(root)
 const links=Object.fromEntries(root.userData.links.map(l=>[l.name,l]))
 function standing(){
  rig.pose(rest)
  root.updateMatrixWorld(true)
  assert.equal(root.children[0],solid)
  if(glass)assert.ok(glass.matrixWorld.equals(new Matrix4()))
  for(const [i,a] of [position,weather,wear].entries())assert.deepEqual(a.array,initial[i])
 }
 standing()
 // Sample both copies of each chart boundary in the deformed meshes.
 const seams=[]
 for(const s of sides)for(const [a,b] of [['shin','knee'],['knee','thigh']]){
  const n=far?12:48,m=cloth[a+s+'0'][1],rows=far?Math.ceil(m/5):m
  for(let k=0;k<n;k++)seams.push([links[a+s].first+6*(n*(rows-1)+k)+5,links[b+s].first+6*k])
 }
 const state={}
 for(let i=0;i<=180;i++){
  const time=i/90,yaw=.4,d=1.8*time
  const x=1660-d*Math.sin(yaw),y=1705+d*Math.cos(yaw)
  const ground=(u,w)=>.17*(w-1705)-.06*(u-1660)
  const g=suitGait(state,{x,y,z:ground(x,y),time,yaw,ground},suitFit)
  rig.pose(g,{headYaw:.18,headPitch:-.09})
  lengths(rig.joints)
  const mesh=root.children[0]
  assert.ok(mesh.isSkinnedMesh&&mesh.castShadow&&mesh.receiveShadow)
  if(i%4===0)for(const [a,b] of seams){
   gap=Math.max(gap,mesh.getVertexPosition(a,v()).distanceTo(mesh.getVertexPosition(b,v())))
  }
  for(const f of g.feet){
   const sole=v(0,0,-suitFit.ankleHeight).applyMatrix4(rig.joints['boot'+f.side].matrixWorld).applyMatrix4(root.matrix)
   contact=Math.max(contact,sole.distanceTo(f))
   const {first,matrix}=links['boot'+f.side]
   const vertex=v().fromBufferAttribute(position,first).applyMatrix4(matrix.clone().invert())
   vertex.applyMatrix4(rig.joints['boot'+f.side].matrixWorld)
   close(vertex.distanceTo(mesh.getVertexPosition(first,v())),0)
  }
 }
 standing()
 rig.dispose()
}
assert.ok(gap<1e-6,'open knee seam '+gap)
assert.ok(contact<1e-6,'sole error '+contact)

const root=suitModel({far:true}),rig=suitRig(root,{firstPerson:true})
const eye=v(.05,.09,1.57)
assert.equal(rig.pose(rest,{eye}).display,null)
for(const {name,matrix} of root.userData.links){
 const current=rig.joints[name].matrixWorld.elements
 matrix.elements.forEach((x,k)=>close(x,current[k]))
}
const mesh=root.children[0],g=mesh.geometry
const count=g.drawRange.count
mesh.onBeforeShadow()
assert.equal(g.drawRange.start,0)
assert.ok(g.drawRange.count>=g.index.count)
mesh.onAfterShadow()
assert.equal(g.drawRange.count,count)
assert.ok(count<g.index.count)
for(const [x,y,z] of [[.22,.32,1.34],[.3,.43,.86],[.24,.805,1.1],[.08,.51,1.35]]){
 const left=v(-x,y,z),right=v(x,y,z)
 const {display}=rig.pose(rest,{eye,left,right})
 lengths(rig.joints)
 for(const s of sides){
  const centre=v(-s*.044,0,-.096).applyMatrix4(rig.joints['hand'+s].matrixWorld)
  close(centre.distanceTo(s<0?left:right),0)
 }
 assert.ok(display)
 const normal=v(0,0,1).transformDirection(display)
 const centre=v().setFromMatrixPosition(display)
 assert.ok(normal.dot(eye.clone().sub(centre))>0)
 const axis=v().subVectors(rig.joints['hand-1'].position,rig.joints['elbow-1'].position).normalize()
 close(axis.dot(v(1,0,0).transformDirection(display)),1)
}
rig.pose(rest,{eye,right:eye})
assert.equal(g.drawRange.count,count)
rig.pose(rest,{eye,right:v(.24,.42,.98),tool:true})
assert.equal(g.drawRange.count,count)
rig.dispose()
console.log('PASS standing cut, articulated knee seams, contact, grip centres, cuff and shadow',{gap,contact})
