import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {tourCar,carSpec} from '../src/future-car.mjs'
import {headsetPictures} from '../src/vr-demo.mjs'
import {rideState,rideDuration} from '../src/future-ride.mjs'
import {drives} from '../src/trial-path.mjs'
import {withDetail} from '../src/mesh.mjs'
import {visitTargets} from '../src/visit-picture.mjs'
import {indexedSkin} from '../src/future-skin.mjs'

// A run can include an identical corner, an attribute seam, and a hash
// collision. The same low byte in two 16-bit samples isn't a match.
{
 const skin=new T.BufferGeometry()
 const x=[-0,0,0,0,0,0,2,0,0]
 skin.setAttribute('position',new T.Float32BufferAttribute(x.flatMap(a=>[a,0,0]),3))
 skin.setAttribute('weather',new T.Uint16BufferAttribute([1,1,1,257,257,257,257,257,257],1,true))
 skin.setAttribute('skinIndex',new T.Uint8BufferAttribute([1,1,1,1,2,2,2,2,2],1))
 indexedSkin(skin)
 assert.deepEqual([...skin.index.array],[0,0,0,1,2,2,3,4,4])
 assert.deepEqual([...skin.attributes.weather.array],[1,257,257,257,257])
 assert.ok(skin.attributes.weather.normalized&&Object.is(skin.attributes.position.getX(0),-0))
}

const V=(...a)=>new T.Vector3(...a)
const kit={mesh(fn,fine){
 const g=fine?withDetail(()=>pack(fn)):pack(fn)
 return new T.Mesh(g,new T.MeshPhysicalMaterial({side:T.DoubleSide}))
}}
const g=headsetPictures.smooth('visit'),rear=V(...carSpec.seats[2])
assert.equal(g.density,1)
assert.equal(g.rideCab,true)
assert.equal(g.rideCrew,true)
const auto=tourCar(carSpec,kit)
const light=auto.root.children[0],frame=root=>root.children.find(o=>o.isMesh)
const size=m=>(m.geometry.index||m.geometry.attributes.position).count/3
const linked=r=>Object.fromEntries(r.userData.links.map(l=>[l.name,(l.end-l.first)/3]))
auto.select(g,rear)
assert.equal(auto.root.children.length,1)
// There is no boarding on the shuttle visit, even when standing by a car.
const landing=headsetPictures.smooth('visit',true)
auto.prepareSeat(landing)
auto.select(landing,rear)
assert.equal(auto.root.children.length,1)
auto.prepareSeat(g)
auto.prepareSeat(g)
auto.select(g,rear)
const seat=auto.root.children[1]
// Cancel between parts. Neither the car nor any light receiver becomes
// visible until the fresh attempt can commit the complete seat.
{
 const installed=[]
 const staged=tourCar(carSpec,{...kit,install:m=>installed.push(m)})
 const pending=staged.seatParts(g)
 assert.equal(pending.next().done,false)
 pending.return()
 const initial=staged.root.children[0]
 for(const _ of staged.seatParts(g)){
  assert.equal(staged.root.children.length,1)
  assert.equal(staged.root.children[0],initial)
  assert.equal(installed.length,0)
 }
 assert.equal(staged.root.children.length,2)
 const count=installed.length
 assert.ok(count>0)
 staged.prepareSeat(g)
 assert.equal(staged.root.children.length,2)
 assert.equal(installed.length,count)
 const meshes=root=>{
  const list=[]
  root.traverse(o=>{if(o.isMesh)list.push(o)})
  return list
 }
 const before=meshes(seat),after=meshes(staged.root.children[1])
 assert.equal(after.length,before.length)
 const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 for(const [i,o] of before.entries()){
  const a=o.geometry,b=after[i].geometry
  assert.equal(after[i].name,o.name)
  assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes))
  for(const k of Object.keys(a.attributes))
   assert.ok(bytes(a.attributes[k].array).equals(bytes(b.attributes[k].array)),o.name+' '+k)
  assert.equal(!!a.index,!!b.index)
  if(a.index)assert.ok(bytes(a.index.array).equals(bytes(b.index.array)),o.name)
 }
 console.log('PASS interrupted seat preparation, single commit and identical geometry')
}
assert.equal(light.visible,false)
assert.equal(seat.visible,true)
assert.equal(size(frame(seat)),37866)
assert.equal(size(frame(light)),12580)
assert.ok(frame(seat).userData.depthPrograms)
assert.equal(size(seat.getObjectByName('steering lever')),364)
assert.equal(size(seat.children[3]),size(light.children[3]))
for(const o of auto.moving.slice(2,6))assert.equal(size(o),2732)
// The whole viewport uses one car. Only the shadow passes may reuse
// the distant occupants. Both eye targets use ordinary depth textures.
{
 const session=new EventTarget(),distant=new Set()
 light.traverse(o=>{if(o.isMesh)distant.add(o.geometry)})
 seat.traverse(o=>{
  if(!o.isMesh)return
  assert.ok(!distant.has(o.geometry))
  assert.equal(o.material.stencilWrite,false)
 })
 const buffers=visitTargets({xr:{getSession:()=>session},capabilities:{maxSamples:4},initRenderTarget(){}},
  ()=>new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)}))
 for(const samples of [0,4]){
  const target=buffers({width:1651,height:1766},false,samples)
  assert.equal(target.samples,samples)
  assert.equal(target.depthTexture.format,T.DepthFormat)
  assert.equal(target.stencilBuffer,false)
 }
 session.dispatchEvent(new Event('end'))
}
let seatIndexBytes=0
for(const name of ['EVA','passenger']){
 const rider=seat.getObjectByName(name),[suit,film]=rider.children
 const before=light.getObjectByName(name),cut=linked(rider)
 assert.equal(cut.helmet+size(film),40702)
 assert.equal(cut.plss,29668)
 assert.equal(cut.console,19092)
 for(const [part,n] of Object.entries(linked(before))){
  if(/^(pelvis|thigh|knee|shin|boot)/.test(part))assert.equal(cut[part],n)
  else assert.ok(cut[part]>n,part)
 }
 assert.equal(suit.userData.cabCaster,before.children[0].geometry)
 assert.equal(suit.castShadow,false)
 const proxy=suit.children.find(o=>o.castShadow)
 for(const part of suit.children)if(part.userData.seatCount){
  const indices=part.geometry.index.array
  assert.ok(indices instanceof Uint16Array)
  seatIndexBytes+=indices.byteLength
 }
 assert.equal(proxy.geometry.attributes.position,suit.userData.cabCaster.attributes.position)
 assert.equal(proxy.skeleton,suit.skeleton)
 assert.equal(film.material.defines.SEATED_FOIL,1)
 const sh={...T.ShaderLib.standard,uniforms:{}}
 film.material.onBeforeCompile(sh)
 assert.match(sh.fragmentShader,/reflect\(-normalize\(vViewPosition\),nonPerturbedNormal\)/)
 assert.equal(sh.uniforms.mirrorCar.value,seat.matrixWorld)
 assert.equal(sh.uniforms.mirrorSeat.value[1],seat.children[1].matrix)
}
assert.ok(seatIndexBytes>0&&seatIndexBytes<=40*1024*1024,seatIndexBytes)
const geometry=()=>{
 const ids=[]
 auto.root.traverse(o=>{if(o.geometry)ids.push(o.geometry.id)})
 return ids
}
const initial=geometry(),ride=rideState(carSpec),camera=new T.PerspectiveCamera()
// The same instrument seen by the two eyes must appear at different
// points on the curved foil. Solve on the smooth ellipsoid of the
// passenger in the actual reduced rig (see future72y-visor).
function reflection(eye){
 const rider=auto.moving[1],helmet=rider.children[0].skeleton.getBoneByName('helmet')
 const shell=rider.matrix.clone().multiply(helmet.matrixWorld)
  .multiply(new T.Matrix4().makeTranslation(0,-.094,.007))
 const local=shell.clone().invert(),target=V(1.65,0,1.25).applyMatrix4(local)
 eye.applyMatrix4(local)
 const radii=V(.173,.198,.193),p=V(),toward=q=>q.clone().sub(p).normalize()
 for(let i=0;i<40;i++){
  const n=toward(eye).add(toward(target)).normalize()
  p.lerp(n.multiply(radii).normalize().multiply(radii),.5)
 }
 const n=p.clone().divide(radii).divide(radii).normalize()
 assert.ok(toward(eye).negate().reflect(n).distanceTo(toward(target))<1e-8)
 const angle=Math.atan2(p.z/.193,p.y/.198)
 assert.ok(angle<.667&&angle>-.703-.095*(p.x/.173)**2)
 return p
}
ride.sit()
let maximum=0
// The first drive uses the excursion's clock. Each further leg starts
// its own clock for the suspension, hand signals and head movements.
const first={duration:rideDuration(),car:t=>ride.advance(7.5+t-ride.frame.time).car}
for(const drive of [first,...drives])for(const t of drive===first?
 [-1.7,0,50,58,100,155,drive.duration]:[-1.7,drive.duration/2,drive.duration]){
 const p=drive.car(t)
 auto.roll(p.s,0,p)
 auto.root.updateMatrixWorld()
 if(drive===first&&t===50){
  const [left,right]=[-1,1].map(s=>reflection(rear.clone().add(V(.032*s,0,0))))
  const mm=left.distanceTo(right)*1000
  assert.ok(mm>1&&mm<10,mm)
  console.log('Passenger visor, 64 mm IPD, separation on foil (mm)',mm)
 }
 for(const x of [-.432,0,.432])for(const y of [-.432,0,.432])for(const z of [-.2,0,.2]){
  camera.position.copy(rear).add(V(x,y,z))
  camera.updateMatrixWorld()
  let count=0
  for(const rider of auto.moving.slice(0,2))rider.traverseVisible(o=>{
   if(!o.isMesh)return
   o.onBeforeRender(null,null,camera)
   const {index,drawRange:r}=o.geometry
   count+=Math.min(size(o),r.count/3)
   if(!o.name||!index||!o.isSkinnedMesh)return
   // Verify samples of the omitted tail against the actual articulated
   // triangles, including the turn over the shoulder and both hands.
   const pos=o.geometry.attributes.position
   const corner=i=>o.applyBoneTransform(i,V().fromBufferAttribute(pos,i)).applyMatrix4(o.matrixWorld)
   if(!r.start)return
   const key=i=>(index.getX(i)*65536+index.getX(i+1))*65536+index.getX(i+2)
   const visible=new Set()
   for(let i=r.start;i<r.start+r.count;i+=3)visible.add(key(i))
   for(let i=0;i<o.userData.seatCount;i+=3*233){
    if(visible.has(key(i)))continue
    const a=corner(index.getX(i)),b=corner(index.getX(i+1)),c=corner(index.getX(i+2))
    const n=b.sub(a).cross(c.sub(a))
    assert.ok(n.dot(a.sub(camera.position))>=-1e-10,o.name)
   }
  })
  maximum=Math.max(maximum,count)
 }
}
assert.ok(maximum<=260000,maximum)
auto.select(g,V(30,0,0))
assert.equal(light.visible,true)
auto.select(g,rear)
assert.deepEqual(geometry(),initial)
auto.prepareSeat(landing)
auto.select(landing,rear)
assert.equal(light.visible,true)
assert.equal(seat.visible,false)
assert.equal(seat.userData.skipVisit,true)
auto.prepareSeat(g)
assert.equal(seat.userData.skipVisit,false)
const lead=tourCar(carSpec,kit,true)
lead.prepareSeat(g)
lead.select(g,rear)
assert.equal(lead.root.children.length,1)
const cab=tourCar(carSpec,kit),cabOnly={...g,rideCrew:false}
cab.prepareSeat(cabOnly)
cab.select(cabOnly,rear)
assert.equal(size(cab.moving[0].children[0]),10628)
assert.equal(size(frame(cab.root.children[1])),37866)
const people=tourCar(carSpec,kit),crewOnly={...g,rideCab:false}
people.prepareSeat(crewOnly)
people.select(crewOnly,rear)
assert.equal(size(frame(people.root.children[1])),12580)
assert.equal(people.moving[0].children[1].material.defines.SEATED_FOIL,1)
auto.select({density:2},rear)
assert.equal(seat.visible,false)
assert.equal(size(auto.moving[0].children[0]),246194)
assert.equal(size(auto.moving[2]),14100)
console.log('PASS rear seat, both helmets, continuous sleeves, seated shadow and unmodified desktop cut',maximum)
