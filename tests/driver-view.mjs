import assert from 'node:assert/strict'
import * as T from 'three'
import {driverScene} from './driver-scenes.mjs'
import {portScene} from './port29-scenes.mjs'
import {driverView} from '../src/driver-view.mjs'
import {spaceportView} from '../src/port-view.mjs'
import {driverMap} from '../src/driver-map.mjs'
import {installed} from '../src/driver-chart.mjs'
import {shotPlan} from '../src/driver.mjs'
import {driverFootprint,driverMotion,driverPoint} from '../src/driver-physics.mjs'
import {loadingSeconds} from '../src/driver-load.mjs'
import {computeOrder} from '../src/compute-orders.mjs'
import {ground} from '../src/terrain.mjs'

const scene=new T.Scene(),metal=new T.MeshStandardMaterial()
const driver=driverView(scene,metal)
const terminal=spaceportView(scene,metal,({x,y},_,road)=>road(x,y))
const eye={x:-3,y:-19,z:3}
function draw(w){
 const before=structuredClone(w)
 const road=(x,y)=>ground(x,y,w)
 terminal.draw(w,road)
 driver(w,eye,road,eye)
 scene.updateMatrixWorld(true)
 const live=[]
 scene.traverseVisible(o=>{
  if(!o.isMesh)return
  assert.ok(o.matrixWorld.elements.every(Number.isFinite))
  assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  live.push(o)
 })
 assert.deepEqual(w,before)
 return live
}
const w=driverScene(),d=w.driver
assert.equal(installed(d),100)
d.job={phase:'out',trip:2,trips:5,s:15}
assert.equal(installed(d),140)
d.job.phase='lay';d.job.s=147
assert.equal(installed(d),147)
d.job.phase='back';d.job.s=123
assert.equal(installed(d),160)
const construction=draw(w)
assert.ok(construction.length>0)
assert.deepEqual(draw(w),construction)
d.job=null
const shot=shotPlan(w,{target:'test'})
d.shot={...shot,launch:0,phase:'pulse'}
w.t=.22
const motion=driverMotion(w,d,shot,w.t)
const live=draw(w)
const onSled=live.filter(o=>o.position.distanceTo(motion.bucket)<1e-7)
assert.equal(onSled.length,2)
assert.ok(live.every(o=>o.parent.userData.selection.kind==='driver'))
{
 // Reuse the very same meshes for a large cart, each lift, a free
 // capsule in flight, the empty return and finally the small trial.
 const [cart,cargo]=onSled
 assert.equal(cart.scale.x,1)
 assert.equal(cargo.scale.x,1)
 const rig=driverScene(100,128,{bucket:230,supports:22})
 rig.driver.sections[0].banks=20
 rig.feed=3100
 const rail=rig.driver,s=shotPlan(rig,{target:'surface',kg:3000})
 assert.equal(s.err,'')
 const head=driverPoint(rig,rail,0)
 const extent=(m,p)=>{
  m.geometry.computeBoundingBox()
  const {min,max}=m.geometry.boundingBox
  const offset=m.position.clone().sub(p).applyQuaternion(m.quaternion.clone().invert()).x
  return {rear:offset+m.scale.x*min.x,front:offset+m.scale.x*max.x,width:(max.y-min.y)*m.scale.y}
 }
 rail.shot={...s,phase:'load',onBucket:100,elapsed:loadingSeconds(rail,100)}
 draw(rig)
 const first=extent(cargo,head)
 assert.ok(first.front>.31&&first.rear>-.32)
 rail.shot.phase='charge'
 draw(rig)
 const deck=extent(cart,head),full=extent(cargo,head)
 assert.ok(deck.rear>-.47&&deck.front>1)
 assert.ok(full.rear>deck.rear&&full.front<deck.front&&full.width<deck.width)
 assert.ok(Math.abs(full.rear-first.rear)<1e-6&&full.front>first.front)
 rail.shot.phase='brake';rail.shot.launch=0
 rail.flying=[{...rail.shot,due:200}]
 rig.t=s.release+.005
 draw(rig)
 const free=extent(cargo,driverMotion(rig,rail,s,rig.t).payload)
 assert.ok(cargo.visible&&Math.abs(free.rear-full.rear)<1e-6&&Math.abs(free.front-full.front)<1e-6)
 rail.shot.phase='return';rail.flying=[]
 rig.t=s.stop+.5
 draw(rig)
 const empty=extent(cart,driverMotion(rig,rail,s,rig.t).bucket)
 assert.ok(!cargo.visible&&Math.abs(empty.rear-deck.rear)<1e-6&&Math.abs(empty.front-deck.front)<1e-6)
 draw(w)
 assert.ok(cargo.visible&&cargo.scale.x===1&&cart.scale.x===1)
}
const q=shotPlan(w,{target:'surface'}),ui={D:(en,ja)=>ja}
const map=driverMap(w,d,q,ui)
assert.ok(map.includes('警戒半径')&&map.includes('10.01 km')&&!map.includes('NaN'))
const pending=driverMap(w,{...d,delivery:q.prediction.nominal},q,ui)
assert.ok(pending.includes('受け取り設備を輸送中')&&!pending.includes('NaN'))
const unknown=driverMap({...w,terrain:{estimated:true}},d,null,ui)
assert.ok(unknown.includes('未観測')&&!unknown.includes('切土'))
{
 // The far mesh must not straddle the 300 m repair boundary even
 // when the camera transitions from 10 m to 100 m cache blocks.
 const state=driverScene(400,45,{fillHeight:0}),line=state.driver
 const p=driverPoint(state,line,355),low=driverPoint(state,line,10)
 assert.ok(low.z-low.ground>1&&low.z-low.ground<2)
 const before=draw(state)
 const along=(x,y)=>(x-line.x+y-line.y)*Math.SQRT1_2
 let foot=false
 for(const m of before){
  if(m.position.x||m.position.y)continue
  const attr=m.geometry.attributes.position
  let lo=Infinity,hi=-Infinity
  for(let i=0;i<attr.count;i++){
   const a=along(attr.getX(i),attr.getY(i))
   lo=Math.min(lo,a);hi=Math.max(hi,a)
   if(Math.abs(a-10)<1.1&&attr.getZ(i)<low.ground-.1)foot=true
  }
  assert.ok(hi<301||lo>299)
 }
 assert.ok(foot)
 assert.equal(driverFootprint(state,p.x,p.y,.6),false)
 line.sections[3].broken={t:4}
 assert.equal(driverFootprint(state,p.x,p.y,.6),true)
 assert.equal(driverFootprint(state,p.x+2,p.y-2,.6),false)
 assert.equal(computeOrder(state,'route',0),'')
 const surveyed=state.offload.job.packet
 assert.equal(driverFootprint(surveyed,p.x,p.y,.6),true)
 const debris=draw(state).filter(m=>!before.includes(m))
 assert.equal(debris.length,1)
 debris[0].geometry.computeBoundingBox()
 assert.ok(debris[0].geometry.boundingBox.max.z<line.z0-5)
 line.sections[3].fillHeight=100
 const bank=draw(state).filter(m=>!before.includes(m))
 assert.equal(bank.length,1)
 bank[0].geometry.computeBoundingBox()
 assert.ok(bank[0].geometry.boundingBox.max.z>line.z0+.15)
 delete line.sections[3].broken
 line.sections[3].fillHeight=0
 assert.equal(driverFootprint(state,p.x,p.y,.6),false)
 assert.equal(driverFootprint(surveyed,p.x,p.y,.6),true)
}
const large=draw(driverScene(10000,45))
assert.ok(large.length<160)
driver(null,eye,ground,eye)
assert.equal(scene.children.length,0)
for(const phase of ['transfer','corridor']){
 const state=portScene(phase),hardware=draw(state)
 assert.ok(hardware.length>=4)
 terminal.draw(null)
 assert.equal(scene.children.length,0)
}
console.log('PASS  Port hardware, survey, reel, docking, partial track and retained 10 km geometry')
