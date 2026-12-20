import assert from 'node:assert/strict'
import * as T from 'three'
import {driverScene} from './driver-scenes.mjs'
import {portScene} from './port29-scenes.mjs'
import {driverView} from '../src/driver-view.mjs'
import {spaceportView} from '../src/port-view.mjs'
import {driverMap} from '../src/driver-map.mjs'
import {installed} from '../src/driver-chart.mjs'
import {shotPlan} from '../src/driver.mjs'
import {driverMotion} from '../src/driver-physics.mjs'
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
const q=shotPlan(w,{target:'surface'}),ui={D:(en,ja)=>ja}
const map=driverMap(w,d,q,ui)
assert.ok(map.includes('警戒半径')&&map.includes('10.01 km')&&!map.includes('NaN'))
const pending=driverMap(w,{...d,delivery:q.prediction.nominal},q,ui)
assert.ok(pending.includes('制動網を輸送中')&&!pending.includes('NaN'))
const unknown=driverMap({...w,terrain:{estimated:true}},d,null,ui)
assert.ok(unknown.includes('未観測')&&!unknown.includes('切土'))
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
