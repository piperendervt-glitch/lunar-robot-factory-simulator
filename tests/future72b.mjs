import assert from 'node:assert/strict'
import {atStation} from './helpers/station.mjs'
import * as T from 'three'
import {plan as p,futureGround} from '../src/future-plan.mjs'
import {rideState} from '../src/future-ride.mjs'
import {crewAt} from '../src/future-crew.mjs'
import {armAt} from '../src/future-weld.mjs'
import {pack} from '../src/assemblies.mjs'
import {concourse} from '../src/future-concourse.mjs'
import {terraceBuildings} from '../src/future-retaining.mjs'
import './future-port72b.mjs'
import './future-rail.mjs'
import './future-estimate.mjs'
import './future-bounce.mjs'
import './future-room-light.mjs'
import './future-clearance.mjs'

const {hypot,abs,atan2,PI,sin,cos}=Math
const near=(a,b,e=1e-6)=>assert.ok(abs(a-b)<e,a+' vs '+b)
const shells=[p.hall,...p.homes,...p.greenhouses]
const vertices=[...shells,...p.hubs,...p.elbows],graph=new Map(vertices.map(o=>[o,new Set()]))
function endpoint(a){
 if(graph.has(a))return a
 // A wall penetration must enter a single shell, below the vault,
 // inside the straight portion and at the pipe elevation.
 const candidates=shells.filter(b=>abs(abs(a.x-b.x)-(b.radius-.3))<1e-4&&
  abs(a.y-b.y)<=b.length/2-b.radius&&a.z-b.z>1.5&&b.z+b.height-a.z>1.5)
 assert.equal(candidates.length,1,JSON.stringify(a))
 return candidates[0]
}
for(const link of p.links){
 const a=endpoint(link.a),b=endpoint(link.b)
 assert.notEqual(a,b)
 graph.get(a).add(b)
 graph.get(b).add(a)
 for(let i=0;i<=100;i++){
  const q=link.at(i/100)
  assert.ok(q.z-futureGround(q.x,q.y)>1.68,'buried pipe')
 }
}
assert.equal(shells.length,21)
assert.equal(p.hubs.length,8)
for(const q of p.elbows)assert.equal(graph.get(q).size,2)
for(const source of shells){
 const open=new Set([source])
 for(const a of open)for(const b of graph.get(a))open.add(b)
 assert.equal(open.size,vertices.length)
}
for(const a of p.supports)near(a.base,futureGround(a.x,a.y))
assert.equal(p.lamps.length,40)
assert.equal(p.lamps.reduce((s,o)=>s+o.watts,0),1200000)
for(const q of p.lamps){
 assert.ok(q.height>=12&&q.height<=15)
 near(q.z,futureGround(q.x,q.y))
}

const seated=atStation(),[x,y,z]=seated.frame.rear
const front=p.hall.y-p.hall.length/2-y
const gate=hypot(p.factory.x-x,p.factory.y+p.factory.length/2-y)
const angle=atan2(p.hall.z+p.hall.height-z,front+p.hall.radius)*180/PI
assert.ok(front>=90&&front<=120&&angle>=15)
assert.ok(gate>=60&&gate<=100)
assert.ok(abs(seated.frame.car.yaw+PI/2)<.01)
assert.ok(p.comms.x>x&&p.pads[p.lander.pad].x<x)
assert.equal(p.excavators.filter(q=>q.service).length,1)
const fixed=Object.values(p.teams)
for(const station of fixed)assert.equal(station.length,2)
for(const seats of [p.teams.lead,p.teams.car]){
 assert.equal(new Set(seats).size,2)
 for(const n of seats)assert.ok(p.car.seats[n])
}
for(let i=0;i<1000;i++){
 const time=i*.125,walk=crewAt(p,time)
 const shifts=new Set(walk.map(a=>a.pair))
 assert.equal(shifts.size,2)
 assert.ok(walk.length+fixed.flat().length<=12)
 for(const pair of shifts){
  const group=walk.filter(a=>a.pair===pair)
  assert.equal(group.length,2)
  const [a,b]=group,d=hypot(a.x-b.x,a.y-b.y)
  assert.ok(d>1&&d<2.5)
  near(a.z,futureGround(a.x,a.y))
  near(b.z,futureGround(b.x,b.y))
 }
 const q=armAt(p.welder,time)
 near(1.75+3.95*(cos(q.shoulder)+cos(q.elbow)),q.y)
 near(1.934+3.95*(sin(q.shoulder)+sin(q.elbow)),q.z)
 near(hypot(p.welder.y+q.y-p.welder.seam.y,p.welder.z+q.z-p.welder.seam.z),1.64)
}
assert.notDeepEqual(crewAt(p,21),crewAt(p,22))
assert.deepEqual(crewAt(p,21),crewAt(p,21))
const kit={mesh:fn=>new T.Mesh(pack(fn)),ground:futureGround}
const view=concourse(p,kit)
const terraces=terraceBuildings(p,{...kit,metal:new T.MeshStandardMaterial()}).root
const top=terraces.getObjectByName('skyline')
near(new T.Box3().setFromObject(top).max.z,Math.fround(Math.max(...p.radioPoles.map(q=>q.z+q.height))))
assert.ok(p.terraceTower.height>=12)
assert.equal(p.terraceDishes.length,2)
assert.equal(p.terraceCranes.length,2)
const footprints=[...[...p.watchPoles,...p.radioPoles].map(q=>({...q,width:3.5,length:3.5})),...p.terraces.filter(r=>r.tier===3),p.terraceTower,...p.terraceDishes,...p.terraceCranes,...p.galleries]
const tower=p.terraceTower
// The new cabin faces the apron. Check actual front mullions from the rear seat.
// Sample left, centre and right along the sloping observation glass.
const observer=new T.Vector3(x,y,z),axis=new T.Vector3(0,0,1)
for(const u of [-5.8,0,5.8]){
 const target=new T.Vector3(u,-5.75,36).multiplyScalar(tower.height/41)
  .applyAxisAngle(axis,tower.yaw).add(new T.Vector3(tower.x,tower.y,tower.z))
 const ray=new T.Raycaster(observer,target.clone().sub(observer).normalize())
 const hit=ray.intersectObject(terraces)[0]
 assert.ok(hit&&hit.object.parent===top&&hit.point.distanceTo(target)<.6,JSON.stringify([hit?.point,target]))
}
// Include the southern lock and the embedded edges of its flange.
footprints.push({x:tower.x,y:tower.y,z:tower.z-.12,width:17,length:17,height:tower.height+.12})
// Only the overhead head extends beyond the threshold. The 680 mm
// housing is centred 8.92 m out on the cantilever at 3.859 m high.
footprints.push({x:tower.x,y:tower.y-8.92,z:tower.z+3.69,width:1.73,length:.68,height:.29})
for(const r of p.terraceRacks){
 const bottom=Math.min(...[-1,1].map(s=>futureGround(r.x+s*(r.width/2-1),r.y)))-.2
 footprints.push({...r,z:bottom,height:r.z+r.height-bottom})
}
for(const mesh of top.children){
 const {position,normal}=mesh.geometry.attributes
 assert.ok(normal.array.every(Number.isFinite))
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  assert.ok(footprints.some(r=>abs(x-r.x)<=r.width/2+.02&&abs(y-r.y)<=r.length/2+.02&&
   z>=r.z-.02&&z<=r.z+r.height+(r.tier===3?6:0)+.02),[x,y,z].join(' '))
 }
}
// Both banks have six free-standing fins. The lenses use the same
// instance transforms as the steelwork, including the relocated masts.
const poles=view.root.getObjectByName('floodlights')
const lenses=view.root.getObjectByName('lenses')
assert.equal(poles.count,p.lamps.length)
assert.deepEqual(lenses.instanceMatrix.array,poles.instanceMatrix.array)
const matrix=new T.Matrix4()
for(const [i,q] of p.lamps.entries()){
 poles.getMatrixAt(i,matrix)
 near(matrix.elements[12],q.x);near(matrix.elements[13],q.y)
 near(matrix.elements[14],q.z,.001)
 near(q.height,p.lamps[0].height)
}
const fins=poles.geometry.attributes
let painted=0
for(let i=0;i<fins.position.count;i++){
 if((fins.finish.getX(i)&31)!==6)continue
 assert.ok(fins.color.getY(i)>0&&fins.color.getY(i)<.15)
 painted++
}
assert.equal(painted,2*6*12*3)
for(const [eye,density] of [[p.stop,1],[p.welder,3],[p.stop,2]]){
 view.update(new T.Vector3(eye.x,eye.y,eye.z),seated.advance(1),{density})
 view.root.updateMatrixWorld(true)
 view.root.traverseVisible(o=>{
  if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  assert.ok(o.matrixWorld.elements.every(Number.isFinite))
 })
}
console.log('PASS base tour, rear seat to hall and works (m), roof angle (deg)',{front,gate,angle})
