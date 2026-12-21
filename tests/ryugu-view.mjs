import assert from 'node:assert/strict'
import {Scene,Vector3,Raycaster} from 'three'
import {planetFlux,siteFrame,ecliptic,rubble,landedPods,onBed} from '../src/ryugu-view.mjs'
import {AU,ryuguSky} from '../src/ryugu-orbit.mjs'
import {illumination} from '../src/ryugu-surface.mjs'
import {bodyFrame,groundPoint,latLon,tangent,landscape,unit} from '../src/ryugu-landscape.mjs'
import {rocks,rockById,radius,height,normal} from '../src/ryugu-world.mjs'
import {STEP} from '../src/ryugu-shape.mjs'
import {chart,moveChart,zoomChart} from '../src/ryugu-atlas.mjs'
import {inspect} from '../src/selection.mjs'

const V=(...v)=>new Vector3(...v),{PI}=Math
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b)
// A body 2 au away, radius .02 au and geometric albedo .3. The full
// phase ratio is .3 × .01² = .00003, quadrature gives 1/π of that and
// the new phase is black. Twice the Sun-body distance gives a quarter.
const body=V(2*AU,0,0)
const flux=(x,y=0)=>planetFlux(.02*AU,.3,body,V(x*AU,y*AU,0))
near(flux(1),.00003)
near(flux(2,1),.000009549296585514)
near(flux(3),0)
near(flux(0),.0000075)

// The synthetic orbital X is ecliptic +Y. At longitudes 0°, 90° and
// 180° a vector along X is respectively up, west and down.
const same=(a,b)=>a.toArray().forEach((v,i)=>near(v,b[i]))
same(V(1,0,0).applyMatrix3(ecliptic),[0,-1,0])
same(V(1,0,0).applyMatrix3(siteFrame(0)),[0,0,1])
same(V(1,0,0).applyMatrix3(siteFrame(PI/2)),[-1,0,0])
same(V(1,0,0).applyMatrix3(siteFrame(PI)),[0,0,-1])
for(const s of [{t:0,lat:0,lon:0},{t:4320000,lat:60,lon:14.5},{t:34992000,lat:-23,lon:155}]){
 const {east,north,up}=illumination(s)
 same(V(...ryuguSky(s.t).sun).applyMatrix3(bodyFrame(s.t)).applyQuaternion(tangent(s).invert()),[east,north,up])
 near(latLon(unit(s)).lat,s.lat)
 near(latLon(unit(s)).lon,s.lon)
}

const shape=rubble(false)
shape.computeBoundingBox()
// The +X extremum and the highest point in the measured model are
// displaced from the prime meridian and from the pole, respectively.
assert.ok(Math.abs(shape.boundingBox.max.x-512.73)<1)
assert.ok(Math.abs(shape.boundingBox.max.z-475.63)<1)
const pos=shape.attributes.position
for(let i=0;i<pos.count;i++){
 const p=V().fromBufferAttribute(pos,i)
 // Recover the sampled coordinates from Float32 positions. A few millionths
 // of a degree matter near the polar overhang.
 const {lat,lon}=latLon(p),snap=x=>Math.round(x*64/STEP)*STEP/64
 assert.ok(Math.abs(p.length()-radius(snap(lat),snap(lon)))<.0001)
}
assert.deepEqual(shape.attributes.position.array,rubble(false).attributes.position.array)
const region=rubble(true,{lat:89,lon:0},shape)
assert.ok(region.attributes.position.array.every(Number.isFinite))
assert.ok(region.attributes.position.count>shape.attributes.position.count)
// Each edge is paired in opposite directions, including the shared poles,
// longitude wrap and transitions between different subdivision levels.
for(const mesh of [shape,region]){
 const idx=mesh.index.array,n=mesh.attributes.position.count,open=new Set()
 assert.equal(idx.length/3,2*n-4)
 const centre=V(),point=V()
 let peak=0,sum=0
 function edge(a,b){
  assert.notEqual(a,b)
  if(!open.delete(b*n+a)){
   assert.ok(!open.has(a*n+b))
   open.add(a*n+b)
  }
 }
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2]
  edge(a,b);edge(b,c);edge(c,a)
  centre.set(0,0,0)
  for(let k=i;k<i+3;k++)centre.add(point.fromBufferAttribute(mesh.attributes.position,idx[k]))
  centre.divideScalar(3)
  const {lat,lon}=latLon(centre),error=centre.length()-radius(lat,lon)
  peak=Math.max(peak,Math.abs(error));sum+=error*error
 }
 assert.equal(open.size,0)
 const count=idx.length/3,rms=Math.sqrt(sum/count)
 assert.ok(peak<.04&&rms<.007)
 if(process.argv[1]?.endsWith('ryugu-view.mjs'))console.log({count,peak,rms})
}
// The same solid and ID must be hit through both the far and close meshes.
const rocky=new Scene(),land=landscape(rocky)
land.detail({kind:'rock',id:691},{lat:0,lon:0,pitPoints:{a:{lat:0,lon:0}},pits:{a:10}})
land.detail(null,null)
for(const rock of [rocks()[0],rocks()[16],rocks()[690],rockById(691)]){
 for(const focus of [null,rock]){
  land.refresh(focus)
  const ray=new Raycaster(unit(rock).multiplyScalar(650),unit(rock).negate())
  const hit=land.hit(ray)
  assert.equal(hit.id,rock.id)
  assert.ok(Math.abs(ray.intersectObject(rocky)[0].distance-(650-groundPoint(rock).length()))<.001)
 }
}
// The Earth departure test lands on the far side of #691. Its irregular
// drawn face is about a metre behind the edge of the physical cap.
const held={lat:-1.005,lon:1.158,z:0,rock:691}
land.refresh(held)
const grip=land.gripPoint(held)
assert.ok(grip&&grip.point.distanceTo(groundPoint(held))<4)
const probe=new Raycaster(grip.point.clone().addScaledVector(grip.normal,.05),grip.normal.clone().negate())
assert.equal(land.hit(probe).id,held.rock)
assert.ok(Math.abs(probe.intersectObject(rocky)[0].distance-.05)<.0001)
// Wheel ground contacts in the tilted vehicle frame. The terrain
// beneath any single wheel can include a local boulder.
for(const [lat,lon] of [[58.9,-168.3],[63.65,163.23],[-66.38,-140.14],[0,0]]){
 const p={lat,lon},position=groundPoint(p),quaternion=tangent(p,true)
 if(lat)assert.ok(normal(p).up<Math.cos(10*PI/180))
 for(const x of [-.395,.395])for(const y of [-.416,.416]){
  const point=V(x,y,onBed({position,quaternion},x,y)).applyQuaternion(quaternion).add(position)
  assert.ok(point.distanceTo(groundPoint(latLon(point)))<.0001)
 }
}
// Off-grid ground rays on both sides of the longitude seam and near
// both poles. The nearby mesh must also pass through the origin site.
for(const [lat,lon] of [[0,0],[-34.37,27.14],[-30.43,-179.97],[5.231,179.97],[-89.75,22.34],[89.75,-73.91]]){
 const p={lat,lon},ray=new Raycaster(unit(p).multiplyScalar(650),unit(p).negate())
 assert.equal(height(p),0)
 for(const focus of [null,p]){
  land.refresh(focus)
  assert.equal(land.hit(ray).kind,'ground')
  const r=650-ray.intersectObject(rocky)[0].distance
  assert.ok(Math.abs(r-radius(lat,lon))<(focus?.001:.02))
 }
}
// At 2 px/degree, Greenwich, the antimeridian and a point 60° north.
const view={zoom:1,lat:0,lon:0}
for(const [lat,lon,x,y] of [[0,0,378,300],[0,-180,18,300],[60,90,558,180]]){
 const c=chart(view,756,600)
 assert.deepEqual(c.project({lat,lon}),{x,y})
 assert.deepEqual(c.point(x,y),{lat,lon})
}
moveChart(view,756,600,20,-60)
assert.deepEqual(view,{lat:-30,lon:-10,zoom:1})
const point=chart(view,756,600).point(354,272)
zoomChart(view,756,600,354,272,4)
assert.deepEqual(chart(view,756,600).point(354,272),point)
moveChart(view,756,600,-1600,0)
assert.equal(view.lon,-179)
// Passive feet stay at the landing site's ground height. Redrawing
// or switching saves cannot create new canisters.
const scene=new Scene(),draw=landedPods(scene)
const sites=[{x:-24,y:-38,id:7}],before=JSON.stringify(sites)
const road=(x,y)=>x*.03-y*.02
draw(sites,road)
draw(sites,road)
assert.equal(scene.children.length,1)
scene.updateMatrixWorld()
const pickPod=()=>inspect(new Raycaster(V(-24,-38,road(-24,-38)+1),V(0,0,-1)),scene)
assert.equal(pickPod().kind,'samplePod')
assert.equal(pickPod().id,7)
for(let i=0;i<3;i++){
 const a=i*2*PI/3,x=-24+.346*Math.cos(a),y=-38+.346*Math.sin(a)
 const ray=new Raycaster(V(x,y,road(x,y)+1),V(0,0,-1))
 const hits=ray.intersectObject(scene)
 assert.ok(hits.length>0&&hits.some(q=>Math.abs(q.distance-.98)<1e-5))
}
assert.equal(JSON.stringify(sites),before)
draw(null,road)
assert.equal(scene.children.length,0)
assert.equal(pickPod(),null)
