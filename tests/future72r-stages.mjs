import assert from 'node:assert/strict'
import * as T from 'three'
import {plan,futureGround,rideAt} from '../src/future-plan.mjs'
import {errands,errandAt,blocks,gantryY,blockHeat} from '../src/future-stages.mjs'
import {factories} from '../src/future-factory.mjs'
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

// Three couriers run along the street, each at its own beat, and one
// inspector stands at the gate of the last site.
const gaps=[],tenders=errands.map((_,i)=>get('stageTender'+(i+1)))
const trays=get('inspectionTrays'),hubs=tenders.map(o=>o.children.find(p=>p.isInstancedMesh))
assert.ok(trays.isInstancedMesh&&trays.parent===root&&!moving.includes(trays))
assert.ok(trays.castShadow&&trays.receiveShadow)
assert.equal(trays.count,tenders.length)
const fixed=trays.instanceMatrix.array.slice(),parkedVersion=hubs.at(-1).instanceMatrix.version
for(const [i,tender] of tenders.entries()){
 const arm=get('gauge'+(i+1))
 assert.ok(arm.parent===tender&&moving.includes(tender))
 assert.equal(get('lot'+(i+1)).parent,tender)
 // Neither a cloned carrier nor the inspector has the ground stand
 // baked into its body. The foremost lamps stop at x = 613.5 mm.
 tender.geometry.computeBoundingBox()
 near(tender.geometry.boundingBox.max.x,.6135)
 const dock=new T.Matrix4(),point=V(),tray=trays.geometry.attributes.position
 trays.getMatrixAt(i,dock)
 let feet=0
 for(let j=0;j<tray.count;j++)if(tray.getZ(j)<0){
  point.fromBufferAttribute(tray,j).applyMatrix4(dock)
  const depth=futureGround(point.x,point.y)-point.z
  assert.ok(depth>0&&depth<.06,[i,depth])
  feet++
 }
 assert.ok(feet>0)
 // Meet the two trays at the original 270 mm level on the actual
 // local grade. Sample the first arm dip after each delivery.
 const {path,offset}=errands[i],[x,y]=path.at(-1),[u,v]=path[0]
 const stop=Math.hypot(x-u,y-v)/.5-offset,step=Math.PI/.32
 const hit=step*(Math.ceil(stop/step+i/2)-i/2)
 pose(hit)
 assert.ok(errandAt(i,hit).busy)
 const local=dock.clone().invert().multiply(arm.matrixWorld)
 const tool=new T.Box3(),tip=arm.geometry.attributes.position
 for(let j=0;j<tip.count;j++){
  point.fromBufferAttribute(tip,j).applyMatrix4(local)
  if(point.z<.315)tool.expandByPoint(point)
 }
 near(tool.min.z,.27)
 assert.ok(tool.min.x>.721&&tool.max.x<1.089)
 if(i<3){
  // At turnaround, even the outer corner of a drum clears the stand.
  const wheel=hubs[i].boundingBox.max
  const nearest=tender.worldToLocal(V(.678,0,.18).applyMatrix4(dock))
  assert.ok(nearest.x>Math.hypot(wheel.x,wheel.y))
  const version=hubs[i].instanceMatrix.version
  pose(hit+.1)
  assert.equal(hubs[i].instanceMatrix.version,version)
 }
}
for(let t=0;t<600;t+=7.3){
 pose(t)
 assert.deepEqual(trays.instanceMatrix.array,fixed)
 assert.equal(hubs.at(-1).instanceMatrix.version,parkedVersion)
 const at=tenders.map(o=>o.position)
 for(const [i,tender] of tenders.entries()){
  assert.ok(hubs[i].instanceMatrix.array.every(Number.isFinite))
  near(tender.position.x,errandAt(i,t).x,.004)
  near(tender.position.y,errandAt(i,t).y,.004)
  // All six 320 mm drums seat on the actual terrain.
  for(const x of [-.418,0,.418])for(const y of [-.457,.457]){
   const w=tender.localToWorld(V(x,y,.02))
   near(w.z,futureGround(w.x,w.y),.012)
  }
  const road=Math.min(...plan.route.map(q=>Math.hypot(q.x-at[i].x,q.y-at[i].y)))
  assert.ok(road<30&&road>plan.car.width/2+1.5,[i,t,road])
  assert.equal(get('lot'+(i+1)).visible,errandAt(i,t).full)
 }
 gaps.push([at[0].distanceTo(at[1]),at[1].distanceTo(at[2]),at[2].distanceTo(at[3])])
}
// They used to stand at one even spacing. Now the longest gap is at
// least a quarter longer than the shortest, most of the time.
const uneven=gaps.filter(g=>Math.max(...g)>1.25*Math.min(...g)).length/gaps.length
assert.ok(uneven>.9,uneven)

pose(200)
const results=[]
for(const [i,p] of plan.stages.entries()){
 const stage=get('stage'+p.stage)
 let shops=0
 stage.traverse(o=>{if(o.name==='workshop')shops++})
 assert.equal(shops,[0,0,1,0,2,4][i])
 const box=new T.Box3().setFromObject(stage,true)
 const h=box.max.z-p.z,over=i===4?.12:.02 // the jib reaches past the edge
 assert.ok(box.min.x>=p.x-p.width/2-over&&box.max.x<=p.x+p.width/2+over,[i,box.min.x-p.x,box.max.x-p.x,p.width/2])
 assert.ok(box.min.y>=p.y-p.length/2-over&&box.max.y<=p.y+p.length/2+over,[i,box.min.y-p.y,box.max.y-p.y,p.length/2])
 // Width of the upper fifth as seen from the road, a useful
 // distinction between mast, beam, open portals and pitched crown.
 const q=plan.route.reduce((a,b)=>Math.hypot(b.x-p.x,b.y-p.y)<Math.hypot(a.x-p.x,a.y-p.y)?b:a)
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
    if((w.z-camera.position.z)<-9)continue
    const high=w.z>box.max.z-h/5,x=w.applyMatrix4(clip).x
    if(high){lo=Math.min(lo,x);hi=Math.max(hi,x)}
    left=Math.min(left,x);right=Math.max(right,x)
   }
  }
 })
 const crown=(hi-lo)/(right-left)
 results.push({stage:p.stage,h,crown,road:Math.hypot(q.x-p.x,q.y-p.y),span:right-left})
}
console.table(results)

// A complete inspection cycle. The low corner of the held coupon
// meets the two 270 mm trays. Its 106 mm width fits the opposing jaws.
const arm=get('gauge4'),begin=-3*Math.PI/2/.32,sample=V(.647,0,-.145),a=V(),last=V()
let v=0,high=-Infinity,low=Infinity
for(let j=0;j<=160;j++){
 const step=2*Math.PI/.32/160
 pose(begin+j*step)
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
 assert.ok(lift.min.z-plan.stages[5].z>3.49)
 range.push(load.parent.position.y)
}
near(Math.max(...range)-Math.min(...range),5.78)
// The baking head passes over every row, and a block cools behind it.
const rows=Array.from({length:127},(_,t)=>gantryY(t))
near(Math.min(...rows),blocks.first,.01)
near(Math.max(...rows),blocks.first+blocks.pitch[1]*(blocks.along-1),.05)
assert.ok(blockHeat(0)===blocks.hot&&blockHeat(60)<800&&blockHeat(120)<blockHeat(60))
console.log('PASS six sites, high stock and couriers at uneven intervals',{common,v,uneven})
