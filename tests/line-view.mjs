import assert from 'node:assert/strict'
import * as T from 'three'
import {init,ground} from '../src/sim.mjs'
import {dock} from '../src/realism.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {lineView,stationLines} from '../src/line-view.mjs'
import {routeAt,laidRoute} from '../src/line-chart.mjs'
import {initEarth} from '../src/earth.mjs'
import {motionBetween,integrator} from '../src/sim-batch.mjs'
import {simulationBridge} from '../src/sim-bridge.mjs'

const w=init(),scene=new T.Scene(),mat=new T.MeshStandardMaterial()
const draw=lineView(scene,mat,mat,new T.Group())
const road=(x,y)=>ground(x,y,w),eye={x:2,y:-20,z:4}
const live=()=>{
 const items=[]
 scene.traverseVisible(m=>{if(m.isMesh)items.push(m)})
 return items
}
function render(preview=null){
 const prior=structuredClone(w)
 draw(w,preview,eye,road)
 scene.updateMatrixWorld(true)
 for(const m of live()){
  assert.ok(m.matrixWorld.elements.every(Number.isFinite))
  assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
 }
 assert.deepEqual(w,prior)
}
render()
assert.equal(scene.children.length,0)

for(const [kind,options] of [['road',{}],['rail',{signals:true}],['rope',{}],['pipe',{insulated:true}],
 ['pipe',{buried:true}],['grid',{overhead:true,ac:true}],['grid',{}]]){
 const l=lineQuote(w,kind,[dock,{x:12,y:-37},{x:12,y:-93}],options)
 w.lines=[l]
 render(l)
 assert.equal(live().length,0)
 assert.equal(laidRoute(l).length,0)
 l.built=4.75
 render()
 const start=live()[0]
 assert.ok(start?.parent.userData.selection.id===l.id)
 assert.equal(laidRoute(l).at(-1).s,4.75)
 start.geometry.computeBoundingBox()
 assert.ok(start.geometry.boundingBox.min.y>-10)
 l.built=34
 render()
 const intermediate=live()[0]
 l.ready=true;l.built=l.length
 if(l.hopper)l.carts.push({s:10,load:100,dir:-1})
 render()
 if(options.overhead||kind==='rope'){
  // The final pole of the second span also raises its portion of the
  // wire on the preceding render section.
  assert.notEqual(live()[0],intermediate)
 }
 const root=scene.children.find(g=>g.userData.selection)
 const mesh=root.children.find(m=>m.isMesh)
 render()
 assert.ok(live().includes(mesh))
 if(l.carts.length){
  const car=root.children.at(-1)
  const prior=car.position.clone()
  l.carts[0].s=12
  render()
  assert.ok(car.position.distanceTo(prior)>1.9)
  const p=routeAt(l.points,12)
  if(kind==='rail'){
   const axleZ=[-.283,.283].map(d=>routeAt(l.points,12+d).z)
   assert.ok(Math.abs(car.position.z-(axleZ[0]+axleZ[1])/2-.122)<1e-10)
  }else assert.ok(car.position.z>p.z+1)
 }
 if(kind==='grid'||kind==='rope'){
  l.fault=kind==='grid'?'break':'snap';l.faultAt=15
  render()
  assert.ok(!live().includes(mesh))
  if(kind==='rope'||options.overhead){
   // The unsupported side of a cut comes down onto the soil.
   const p=routeAt(l.points,9)
   const pos=root.children.find(m=>m.isMesh).geometry.attributes.position
   let min=Infinity
   for(let i=0;i<pos.count;i++){
    if(Math.hypot(pos.getX(i)-p.x,pos.getY(i)-p.y)<.6)min=Math.min(min,pos.getZ(i))
   }
   assert.ok(Math.abs(min-p.z)<.12)
  }
 }
 w.lines=[]
 render()
 assert.equal(live().length,0)
}

// The alternate instrument display receives only a delayed, independent
// plan. Re-entering the range camera hides every exterior route.
const feeder=lineQuote(w,'grid',[dock,{x:6,y:-20},{x:13,y:-50}],{overhead:true})
feeder.built=25
w.lines=[feeder]
w.realism.earthOnly=true
initEarth(w)
const packet=w.downlink.report,copy=packet.lines[0]
assert.ok(copy.points.length===3&&copy.points.every(p=>!('z' in p)))
assert.equal(copy.spans.length,0)
assert.ok(!('breakAge' in copy.grid)&&!('dustLimit' in copy.grid))
feeder.built=30
assert.equal(copy.built,25)
const report=stationLines(scene)
report({report:packet})
assert.equal(live().length,1)
report(null)
assert.equal(live().length,0)

// Immutable route geometry crosses a command boundary only once. Drawing
// may interpolate a moving cart but never a transfer or reversal.
const base=init(),rail=lineQuote(base,'rail',[dock,{x:12,y:-49}],{})
rail.ready=true;rail.built=rail.length;rail.carts=[{s:2,dir:1,load:0}]
base.lines.push(rail)
const next=structuredClone(base)
next.t+=1/30
next.lines[0].carts[0].s=2.02
assert.equal(motionBetween(base,next,.5).lines[0].carts[0].s,2.01)
next.lines[0].carts[0].load=50
assert.equal(motionBetween(base,next,.5).lines[0].carts[0].s,2.02)
assert.equal(rail.carts[0].s,2)

const step=integrator()
const worker={postMessage(input){
 const data=step(structuredClone(input))
 assert.equal(data.world.lines[0].points,null)
 assert.equal(data.world.lines[0].spans,null)
 this.onmessage({data:structuredClone(data)})
}}
const bridge=simulationBridge(worker)
let current=base
for(let i=0;i<2;i++)bridge.run(current,{ticks:1,speed:1,steer:[0,0]},result=>{
 assert.equal(result.lines[0].points,rail.points)
 assert.equal(result.lines[0].spans,rail.spans)
 current=result
})
console.log('PASS  Surface routes, station plan, in-progress spans, cart interpolation and geometry reuse')
