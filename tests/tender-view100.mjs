import assert from 'node:assert/strict'
import * as T from 'three'
import {geometry} from '../src/mesh.mjs'
import {newPillar} from '../src/pillar.mjs'
import {newWorm,carPoses} from '../src/worm.mjs'
import {newTender,tenderEnd,tenderInterval} from '../src/tender.mjs'
import {TENDER} from '../src/mapping-spec.mjs'
import {mappingPose} from '../src/mapping-pose.mjs'
import {mappingView} from '../src/mapping-view.mjs'
import {tenderPose,bays} from '../src/tender-pose.mjs'
import {board,battery} from '../src/tender-shapes.mjs'
import {inspect} from '../src/selection.mjs'

const flat=()=>0
const close=(x,y,d=.003)=>assert.ok(Math.abs(x-y)<=d,x+' vs '+y)
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const same=(a,b,d=.005)=>close(dist(a,b),0,d)
function bounds(part){
 const values=geometry(()=>part(0)),box=new T.Box3()
 for(let i=0;i<values.length;i+=6)box.expandByPoint(new T.Vector3().fromArray(values,i))
 return box
}
const b=bounds(board),cell=bounds(battery)
same(b.min.toArray(),[-.75,-.45,.42],.003)
same(b.max.toArray(),[.75,.45,.47],.003)
close(cell.min.z,.22)
close(cell.max.z,.42)

function start(){
 const t={...newTender(5,0,0),parts:10,scan:false}
 const m={tenders:[t],left:[],pillars:[],worms:[],tiles:{},stock:[]}
 const w={mapping:m,t:0,terrain:{estimated:true},spares:0}
 const pose=(h=flat)=>{
  const {cars,pillars}=mappingPose(w,h)
  return tenderPose(w,h,cars.concat(pillars))[0]
 }
 return {w,t,m,pose}
}
const {w,t,pose}=start()
for(const h of [flat,(x,y)=>.18*x-.12*y,(x,y)=>.023*Math.cos(5*x+2*y)]){
 const {wheels,Z,p}=pose(h)
 assert.equal(wheels.length,4)
 for(const q of wheels){
  const foot=q.p.map((v,i)=>v-.2*Z[i])
  close(foot[2],h(foot[0],foot[1]),.005)
  const axle=q.p.reduce((s,x,i)=>s+(x-p[i])*Z[i],0)
  assert.ok(axle+.2<.42)
 }
}
const scene=new T.Scene(),camera=new T.Vector3()
const draw=mappingView({scene,metal:new T.MeshStandardMaterial(),support:flat})
draw({mapping:{}},camera,0)
assert.equal(scene.children.length,0)
for(const [d,max] of [[0,80000],[10,16000],[45,2500]]){
 draw(w,camera.set(0,d,0),0)
 const visible=scene.children.filter(o=>o.visible)
 assert.ok(visible.length<=12)
 assert.ok(visible.reduce((n,o)=>n+o.geometry.attributes.position.count*o.count/3,0)<=max)
}
t.rack=bays.map((p,i)=>({id:'spare.'+i,fault:i===1?'wheel':''}))
for(const [i,p] of pose().load.entries())same(p.p,bays[i])
draw(w,camera.set(0,0,0),0)
scene.updateMatrixWorld()
assert.equal(inspect(new T.Raycaster(new T.Vector3(.18,.225,5),new T.Vector3(0,0,-1)),scene).id,'tender:5')
t.fault='wheel'
assert.ok(!pose().lit&&pose().wheels.some(w=>w.tilt))
t.fault='eye'
assert.ok(pose().tilt>0)

function verify(q){
 const [shoulder,elbow,wrist,finger]=q.arm
 close(dist(shoulder,elbow),.60)
 close(dist(elbow,wrist),.52)
 close(dist(wrist,finger),.08)
 assert.ok(q.reach<=TENDER.arm+1e-6,q.kind+' '+q.reach)
}
for(const kind of ['pick','attach','lead','jump','mend','fix','line']){
 const {w,t,m,pose}=start()
 const train=newWorm(1,kind==='attach'?9.16:1.16,0)
 const left={id:'1.4',x:1.16,y:0,a:0,fault:'wheel'}
 if(kind==='pick')m.left.push(left)
 if(kind==='line')m.feeds=[{id:1,ready:true,open:true,fault:{id:1,x:1.16,y:0}}]
 if(kind==='fix'||kind==='attach')t.rack.push({id:'spare.0',fault:kind==='fix'?'wheel':''})
 if(kind==='mend')m.pillars.push({...newPillar(2,1.54,0),mast:1,fault:'wheel'})
 if(['attach','lead','jump'].includes(kind))m.worms.push(train)
 if(kind==='jump')train.kwh=0
 if(kind==='lead')train.cars[0].fault='eye'
 if(kind==='attach')train.target=11
 const id=kind==='fix'?t.rack[0].id:kind==='pick'?left.id:kind==='mend'?2:1
 const seconds=kind==='attach'?180:kind==='pick'?300:kind==='jump'?2960:600
 t.phase='work'
 t.leg={kind,id,seconds,x:0,y:0}
 const before=pose()
 if(kind==='pick')same(before.load[0].p,[1.16,0,0])
 if(kind==='attach')same(before.load[0].p,bays[0])
 for(let i=0;i<=seconds;i+=5){
  t.elapsed=i
  const q=pose()
  verify(q)
  if(i===75){
   if(kind==='line')same(q.arm.at(-1),[1.08,0,.085])
   if(kind==='fix')assert.ok(q.load[0].hatch>Math.PI/2)
   if(kind==='jump'||kind==='fix'){
    draw(w,camera,0)
    const lamp=scene.children.find(o=>o.name==='mapping-lamp0')
    const color=new T.Color()
    lamp.getColorAt(lamp.userData.instances.indexOf('tender:5'),color)
    assert.equal(color.r>color.g,kind==='jump')
    if(kind==='fix')assert.ok(scene.children.some(o=>o.visible&&o.name==='mapping-carPlate0'))
   }
  }
  if(kind==='jump'&&i>15&&i<seconds-15)assert.ok(q.jump)
  if(i<seconds){
   t.elapsed+=1/60
   const next=pose()
   for(const [j,v] of next.arm.entries())same(v,q.arm[j],.02)
   if(q.load.length)same(q.load[0].p,next.load[0].p,.02)
  }
 }
 const end=pose()
 if(kind==='pick'||kind==='attach'){
  const leg=t.leg
  t.leg=null
  tenderEnd(w,t,leg)
  if(kind==='pick')same(end.load[0].p,pose().load[0].p)
  else{
   const p=carPoses(train).at(-1)
   same(end.load[0].p,[p.x,p.y,0])
   same(end.load[0].hose.at(-1),mappingPose(w,flat).cars.at(-1).hose.at(-1))
  }
 }
}
// Verify the actual stand-off from approach() for both parked and
// deployed masts. The service port is on the near face of the waist.
for(const size of [1.8,3,5])for(const mast of [0,1]){
 const {w,m,t,pose}=start()
 const p={...newPillar(8,4,0,size),mast,fault:'wheel'}
 m.pillars.push(p)
 const {leg}=tenderInterval(w,t,()=>{})
 assert.ok(leg?.from)
 const [x,y]=t.path.at(-1)
 t.x=x;t.y=y;t.path=[]
 t.phase='work'
 t.leg={kind:'mend',id:p.id,seconds:600,x,y}
 t.elapsed=75
 const q=pose()
 verify(q)
 same(q.arm.at(-1),[p.x-.17,p.y,.38])
}
