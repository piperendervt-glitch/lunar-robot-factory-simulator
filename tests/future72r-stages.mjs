import assert from 'node:assert/strict'
import * as T from 'three'
import {plan,futureGround,rideAt,cleared} from '../src/future-plan.mjs'
import {inspectionBays,inspectionPoint} from '../src/future-stages.mjs'
import {factories} from '../src/future-factory.mjs'
import {rideState} from '../src/future-ride.mjs'
import {blockTile} from '../src/future-blocks.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {trailStones} from '../src/stones.mjs'
import {withDetail} from '../src/mesh.mjs'
import {pack} from '../src/assemblies.mjs'

const metal=new T.MeshStandardMaterial({side:T.DoubleSide})
const {root,update,moving}=factories(plan,{metal,terrain:{map:new T.Texture()},
 mesh(draw,fine=true){return new T.Mesh(fine?withDetail(()=>pack(draw)):pack(draw),metal)}})
const get=name=>root.getObjectByName(name)
const V=(...v)=>new T.Vector3(...v),near=(x,y,e=.001)=>assert.ok(Math.abs(x-y)<e,[x,y])
const eye=V().copy(plan.stages[2])
function pose(time){
 update(eye,{time},{density:3})
 root.updateMatrixWorld()
}
pose(200)

// Compare the actual manufactured shapes after stripping off the two
// different mounting transforms. Rounded to a tenth of a millimetre.
function part(name,x,y,z,yaw,extent){
 const p=get(name).geometry.attributes.position
 const q=V(),points=new Set(),turn=new T.Matrix4().makeRotationZ(yaw).setPosition(x,y,z).invert()
 for(let i=0;i<p.count;i++){
  q.fromBufferAttribute(p,i).applyMatrix4(turn)
  if(Math.abs(q.x)>extent[0]||Math.abs(q.y)>extent[1]||Math.abs(q.z)>extent[2])continue
  points.add(q.toArray().map(x=>Math.round(10000*x)).join(','))
 }
 return points
}
function match(a,b,min){
 const n=[...a].filter(p=>b.has(p)).length
 assert.ok(n>=min,[n,min])
 return n
}
const shoe=[.163,.034,.116],web=[2.16,.14,.451],drive=[.94,.56,1.08],tyre=[1.11,.46,1.11]
const common=[
 match(part('spliceRack',-5.43+.573*Math.sin(.49),5.79+.573*Math.cos(.49),.682,-.49,shoe),
       part('trussLine',-5.27,5.1,2.49,0,shoe),75),
 match(part('frameTrolley',0,0,2.636,0,web),part('driveBench',-6.45,5.982,4.876,0,web),140),
 match(part('driveBench',5.77,7.56,.324,.32,drive),part('wheelBridge',0,0,10.103,0,drive),1200),
 match(part('wheelRack',4.893,16.627,1.424,0,tyre),part('wheelLoad',0,0,-5.03,0,tyre),400)]
// Measure the actual angular gaps in each turned section. A matching
// vertex count alone would miss extra vertices along only part of a rim.
function round(points,x,r,min){
 const angles=[]
 for(const key of points){
  const [a,y,z]=key.split(',').map(v=>Number(v)/10000)
  if(Math.abs(a-x)<.0001&&Math.abs(Math.hypot(y,z)-r)<.0001)angles.push(Math.atan2(y,z))
 }
 angles.sort((a,b)=>a-b)
 assert.ok(angles.length>=min,[x,r,angles.length])
 angles.push(angles[0]+2*Math.PI)
 for(let i=1;i<angles.length;i++)assert.ok(angles[i]-angles[i-1]<2*Math.PI/min+.001)
}
for(const drum of [
 part('driveBench',5.77,7.56,.934,.32,drive),
 part('driveBench',8.02,7.56,.934,.32,drive),
 part('wheelBridge',0,0,10.713,0,drive)
]){
 round(drum,.92,.165,24)
 round(drum,.417,.302,48)
 for(let i=-3;i<=3;i++)round(drum,.041+.106*i,.321,48)
 for(const s of [-1,1]){
  round(drum,s*.507,.456,48)
  round(drum,s*.801,.354,48)
 }
}
const stock=part('driveBench',-3.28,9.62,.913,0,[1.48,.46,.46])
for(let i=-4;i<=4;i++)round(stock,.263*i+.074,.456,48)
round(part('driveBench',-3.28,9.62,.92,0,[1.48,.46,.46]),1.388,.158,24)
const rack=get('deliveredPlates')
match(part('deliveredPlates',0,.573,.682,0,shoe),part('trussLine',-5.27,5.1,2.49,0,shoe),75)
// The two runners bear in the powder. Neither floats over the slope.
for(const x of [-.702,.702])for(const y of [-.565,.565]){
 const p=rack.localToWorld(V(x,y,-.014))
 const penetration=futureGround(p.x,p.y)-p.z
 assert.ok(penetration>0&&penetration<.02)
}

const sun=lunarSky(plan.utc),ride=rideState(plan.car)
// The step on the right-hand board is a physical shadow corner. Rays
// from the receiving face meet two different parts of the other rack.
function shadowAt(x,z){
 const stage=get('stage1'),dir=V().copy(sun)
 const rack=x=>new T.Matrix4().makeRotationZ(-.49).setPosition(x,5.79,0)
 const o=stage.localToWorld(V(x,.556,z).applyMatrix4(rack(-5.43)))
 const hit=new T.Raycaster(o,dir,.001).intersectObject(stage,true)[0]
 if(!hit)return null
 assert.equal(hit.object.name,'spliceRack')
 return stage.worldToLocal(hit.point).applyMatrix4(rack(-3.27).invert())
}
assert.equal(shadowAt(.027,.888),null)
near(shadowAt(.01,.888).y,.492) // rear of board
near(shadowAt(.027,.866).x,-.857) // side plate
ride.advance(4.5);ride.sit()
const results=[]
for(const [i,p] of plan.stages.entries()){
 const stage=get('stage'+p.stage),tender=get('stageTender'+p.stage),arm=get('gauge'+p.stage)
 assert.equal(stage.children.filter(x=>x.name==='workshop').length,[0,0,1,4][i])
 assert.ok(arm.parent===tender&&moving.includes(arm))
 assert.equal(get('lot'+p.stage).parent,tender)
 const bay=inspectionBays[i],at=inspectionPoint(bay)
 const q=rideAt(bay[0]),nearRoad=V().copy(q).distanceTo(tender.position)
 assert.ok(nearRoad<30&&nearRoad>plan.road.width/2+2)
 const t=[167,185,197,213][i],f=ride.advance(t-ride.frame.time)
 const car=tender.position.distanceTo(f.car),rear=tender.position.distanceTo(V(...f.rear))
 assert.ok(car<30&&rear<30)
 if(!i)assert.ok(rack.position.distanceTo(V(...f.rear))<30)
 // All six 320 mm drums seat on the actual terrain. Check the
 // shoulder outside the traffic test's 7 m rock survey as well.
 for(const x of [-.418,0,.418])for(const y of [-.457,.457]){
  const w=tender.localToWorld(V(x,y,.02))
  near(w.z,futureGround(w.x,w.y),.005)
 }
 const c=Math.cos(at.yaw),s=Math.sin(at.yaw)
 function clear(r){
  const a=r.x-at.x,b=r.y-at.y
  const gap=Math.hypot(Math.max(0,Math.abs(a*c+b*s-.33)-1.01),Math.max(0,Math.abs(b*c-a*s+.05)-.68))
  assert.ok(gap>.7*r.d+.08,[i,gap,r.d])
 }
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)
  for(const r of blockTile(plan,sun,Math.floor(at.x/12)+a,Math.floor(at.y/12)+b))clear(r)
 for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)
  for(const r of trailStones(Math.floor(at.x)+a,Math.floor(at.y)+b))if(r.d>.075&&!cleared(r.x,r.y))clear(r)
 const box=new T.Box3().setFromObject(stage,true)
 const h=box.max.z-p.z
 near(h,[6.098,5.883,8.142,11.939][i],.004)
 assert.ok(box.min.x>=p.x-p.width/2&&box.max.x<=p.x+p.width/2)
 assert.ok(box.min.y>=p.y-p.length/2&&box.max.y<=p.y+p.length/2)
 // Width of the upper fifth as seen from the road, a useful
 // distinction between mast, beam, open portals and pitched crown.
 const camera=new T.PerspectiveCamera(60,16/9,.055,13000)
 camera.position.copy(q);camera.position.z+=2
 camera.up.set(0,0,1)
 camera.lookAt(p.x,p.y,p.z+3);camera.updateMatrixWorld()
 const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 let lo=Infinity,hi=-Infinity,left=Infinity,right=-Infinity
 stage.traverseVisible(o=>{
  if(!o.isMesh)return
  const points=o.geometry.attributes.position,w=V(),m=new T.Matrix4()
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh){o.getMatrixAt(j,m);m.premultiply(o.matrixWorld)}
   else m.copy(o.matrixWorld)
   for(let k=0;k<points.count;k++){
    w.fromBufferAttribute(points,k).applyMatrix4(m)
    const high=w.z>box.max.z-h/5,x=w.applyMatrix4(clip).x
    if(high){lo=Math.min(lo,x);hi=Math.max(hi,x)}
    left=Math.min(left,x);right=Math.max(right,x)
   }
  }
 })
 const crown=(hi-lo)/(right-left)
 results.push({stage:p.stage,h,crown,nearRoad,car,rear})
}
assert.ok(results[0].crown<.4&&results[1].crown>.52)
assert.ok(results[2].crown>.8&&results[3].crown<.3)

// A complete inspection cycle. The low corner of the held coupon
// meets the two 270 mm trays. Its 106 mm width fits the opposing jaws.
const arm=get('gauge1'),sample=V(.647,0,-.145),a=V(),last=V()
let v=0,high=-Infinity,low=Infinity
for(let j=0;j<=160;j++){
 const step=2*Math.PI/.32/160
 pose(j*step)
 a.copy(sample).applyMatrix4(arm.matrix)
 if(j)v=Math.max(v,a.distanceTo(last)/step)
 last.copy(a)
 high=Math.max(high,a.z);low=Math.min(low,a.z)
 const bottom=V(.668,0,-.166).applyMatrix4(arm.matrix)
 assert.ok(bottom.z>.269)
 if(j%80===0){
  near(bottom.z,.27)
  near(bottom.y,-.13+.269*(j===80?-1:1),.05)
  assert.ok(bottom.x>.72&&bottom.x<1.09)
 }
}
assert.ok(high-low>.39&&v<.15,[v,high,low])
const range=[]
for(let j=0;j<=32;j++){
 pose(j*2*Math.PI/.141/32)
 const load=get('wheelLoad'),lift=new T.Box3().setFromObject(load,true)
 assert.ok(lift.min.z-plan.stages[3].z>3.49)
 range.push(load.parent.position.y)
}
near(Math.max(...range)-Math.min(...range),5.78)
console.log('PASS successive stage products, high stock and active roadside tenders',{common,v,results})
