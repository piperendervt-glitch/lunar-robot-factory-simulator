import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {boarder} from '../src/future-boarder.mjs'
import {boarding,boardSeconds} from '../src/future-board.mjs'
import {carSpec} from '../src/future-car.mjs'
import {suitFit} from '../src/suit-model.mjs'

const {root,pose}=boarder({mesh:f=>new T.Mesh(pack(f))})
const [body,glass]=root.children,g=body.geometry,{bones}=body.skeleton
const joints=Object.fromEntries(bones.map(b=>[b.name,b]))
function at(t,inside=false){
 const state=boarding(t,carSpec.seats[2])
 pose(state,inside)
 root.updateMatrixWorld()
 body.skeleton.update()
 return state
}
// Work on the real post-skinning faces, including the material over the
// fingertips. An edge between two clear vertices can still cross a rail.
function faces(pattern){
 const ids=bones.map(b=>pattern.test(b.name))
 const points=new Map(),tri=[]
 for(const i of g.index.array){
  if(!ids[g.attributes.skinIndex.getX(i)])continue
  if(!points.has(i))points.set(i,new T.Vector3())
  tri.push(points.get(i))
 }
 assert.ok(tri.length>3000&&tri.length%3===0)
 return visit=>{
  for(const [i,v] of points)body.getVertexPosition(i,v)
  for(let i=0;i<tri.length;i+=3)visit(tri[i],tri[i+1],tri[i+2])
 }
}
const hand=faces(/^(hand-1|finger\d|thumb)$/)
function edge(a,b){
 const x=a.x+.869,y=a.y+1.015,u=b.x-a.x,v=b.y-a.y
 const t=T.MathUtils.clamp(-(x*u+y*v)/(u*u+v*v||1),0,1)
 return (x+t*u)**2+(y+t*v)**2
}
const area=(a,b)=>(a.x+.869)*(b.y+1.015)-(a.y+1.015)*(b.x+.869)
function clearance(){
 let d=Infinity
 hand((a,b,c)=>{
  if(Math.min(a.z,b.z,c.z)>1.813||Math.max(a.z,b.z,c.z)<.834)return
  const i=area(a,b),j=area(b,c),k=area(c,a)
  d=(i>0&&j>0&&k>0)||(i<0&&j<0&&k<0)?0:Math.min(d,edge(a,b),edge(b,c),edge(c,a))
 })
 return Math.sqrt(d)-.029
}
at(9)
const contact=clearance()
let worst=contact
for(let i=0;i<=180;i++){
 const t=7.4+i/50
 const state=at(t)
 if(state.grip===1){
  const shaft=new T.Vector3(.044,0,-.084).applyMatrix4(joints['hand-1'].matrixWorld)
  assert.ok(shaft.distanceTo(new T.Vector3(-.869,-1.015,1.601))<1e-6)
 }else worst=Math.min(worst,clearance())
}
assert.ok(contact<=.01&&worst>=-.005,`grip ${contact}, worst ${worst}`)

// Clip each face to the 6 mm x 202 mm flat on each actual tread ridge.
function cut(p,axis,sign,u){
 const q=[]
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length]
  const x=(a[axis]-u)*sign,y=(b[axis]-u)*sign
  if(x>=0)q.push(a)
  if((x>=0)!==(y>=0))q.push(a.clone().lerp(b,x/(x-y)))
 }
 return q
}
function tread(t,k){
 const sample=faces(k===1?/^boot-1$/:/^boot1$/)
 const y=-1.174+.115*(k-1),z=.92*k/3+.004
 at(t)
 let lowest=Infinity,d=Infinity
 const patch=new T.Box3()
 sample((a,b,c)=>{
  lowest=Math.min(lowest,a.z,b.z,c.z)
  if(Math.min(a.z,b.z,c.z)>z+.01)return
  const p=cut(cut([a,b,c],'y',1,y-.101),'y',-1,y+.101)
  if(!p.length)return
  for(let j=-5;j<=5;j++){
   const x=-.403+.051*j
   const q=cut(cut(p,'x',1,x-.003),'x',-1,x+.003)
   for(const v of q){
    d=Math.min(d,v.z-z)
    if(v.z<z+.001)patch.expandByPoint(v)
   }
  }
 })
 assert.ok(lowest>=z-.005&&d<=.01&&patch.max.x-patch.min.x>.04,`step ${k} gap ${d}`)
 return d
}
const left=tread(8.9,1),right=tread(9.58,2)
// Look direction is independent of hip yaw. The shadow still includes
// the whole helmet when the observer is looking through it.
at(boardSeconds)
const full=g.drawRange.count
assert.ok(glass.visible&&root.getObjectByName('buckle').visible)
at(9,true)
const inside=g.drawRange.count
assert.ok(!glass.visible&&inside<full)
body.onBeforeShadow()
assert.equal(g.drawRange.count,full)
body.onAfterShadow()
assert.equal(g.drawRange.count,inside)
for(let i=0;i<=Math.floor(boardSeconds*60);i++){
 const before=joints['hand-1'].quaternion.clone()
 at(i/60)
 if(i)assert.ok(before.angleTo(joints['hand-1'].quaternion)<.4,'wrist flipped')
 for(const side of [-1,1]){
  const span=(a,b)=>joints[a+side].position.distanceTo(joints[b+side].position)
  for(const [a,b,length] of [['thigh','knee',suitFit.thighLength],['shin','boot',suitFit.shinLength],
   ['arm','elbow',suitFit.upperLength],['forearm','hand',suitFit.forearmLength]])
   assert.ok(Math.abs(span(a,b)-length)<1e-6,`${i}: ${a} ${side}`)
 }
}
console.log('boarder, gap mm (hold, worst incl. release, step 1, step 2)',[contact,worst,left,right].map(x=>(1000*x).toFixed(4)))
