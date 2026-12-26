import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import * as T from 'three'
import {tag} from '../src/selection.mjs'
import {identify,makeTag,pickTarget,pickSky,targets,rockAt,debugPlot} from '../src/debug-target.mjs'
import {debugWorld} from '../src/debug-suit.mjs'
import {packWorld,worldFile} from '../src/debug-store.mjs'
import {drawMember} from '../src/town-hardware.mjs'
import {pack} from '../src/assemblies.mjs'
import {townView} from '../src/town-view.mjs'

for(const [kind,[ja,en,file]] of Object.entries(targets)){
 assert.ok(ja&&en&&existsSync(new URL('../src/'+file+'.mjs',import.meta.url)),kind)
}
const w=await debugWorld('moonwalk')
const scene=new T.Scene(),ray=new T.Ray(new T.Vector3(0,0,8),new T.Vector3(0,0,-1))
const cube=()=>new T.Mesh(new T.BoxGeometry(2,2,2),new T.MeshBasicMaterial())
const near=tag(new T.Group(),'rover',0),far=tag(cube(),'cell',12),hidden=cube(),wheel=cube()
wheel.name='wheel'
near.add(wheel)
near.position.z=4
hidden.position.z=6
hidden.material.visible=false
scene.add(far,near,hidden)
scene.updateMatrixWorld()
const pick=()=>pickTarget(scene,w,ray,true)
const hit=pick()
assert.deepEqual(hit.position,[0,0,5])
assert.deepEqual(hit.normal,[0,0,1])
assert.equal(hit.distance,3)
assert.deepEqual(hit.target,{id:0,kind:'rover',name:{ja:'ローバー 1',en:'Rover 1'},source:'src/rover-view.mjs',part:'wheel'})
near.visible=false
assert.equal(pick().target.id,12)
near.visible=true
wheel.material.clippingPlanes=[new T.Plane(new T.Vector3(0,0,-1),0)]
assert.equal(pick().target.id,12)
// A line that ends in the sky still makes a tag, and Earth is told apart.
const up=pickSky(new T.Ray(new T.Vector3(1,2,3),new T.Vector3(0,0,1)),w)
assert.deepEqual(up.position,[1,2,43])
assert.equal(up.target.kind,'sky')
assert.equal(pickSky(new T.Ray(new T.Vector3(),new T.Vector3(...w.sun.earthDir)),w).target.kind,'earth')
assert.equal(pickSky(new T.Ray(new T.Vector3(),new T.Vector3(w.sun.x,w.sun.y,w.sun.z).normalize()),w).target.kind,'sun')
const unknown=identify({object:cube()},w)
assert.equal(unknown.source,'不明')
assert.equal(unknown.part,'不明')
const hab=new T.Group()
debugPlot(hab,w.habitats[0],true)
assert.equal(identify({object:hab},w).id,w.habitats[0].id)
const batch=new T.Group(),members=w.buildings.slice(0,3)
const mesh=new T.Mesh(pack(()=>members.forEach(m=>drawMember(m,false,false))),new T.MeshBasicMaterial())
batch.add(mesh)
debugPlot(batch,members,false)
assert.equal(identify({object:mesh,faceIndex:mesh.geometry.attributes.position.count/3-1},w).id,members.at(-1).id)
// Every finish level has its own triangles. The ranges must end exactly at the
// last triangle of the batch, or a tag names the wrong part of the building.
const bay=w.buildings[0]
for(const graphics of [{level:'low',density:1},{level:'photoreal',density:2}])for(const range of [5,22,60]){
 const town=new T.Scene(),draw=townView(town)
 draw(w,null,{x:bay.x+range,y:bay.y,z:bay.z},undefined,false,undefined,graphics,debugPlot)
 let seen=0
 town.traverse(o=>{
  const n=o.isMesh&&o.geometry.attributes.position?.count/3
  if(!n||identify({object:o,faceIndex:0},w).kind!=='building')return
  seen++
  assert.ok(identify({object:o,faceIndex:n-1},w).part!=='不明',graphics.level+' '+range+' m: last triangle')
  assert.equal(identify({object:o,faceIndex:n},w).part,'不明',graphics.level+' '+range+' m: past the end')
 })
 assert.ok(seen)
}
let rock
for(let x=0;x<10&&!rock;x+=.01)if(rockAt(x,0))rock=x
assert.ok(rock)
far.material.userData.soil=true
delete far.userData.selection
assert.equal(identify({object:far,point:{x:rock,y:0}},w).kind,'rock')
const camera={position:[1,2,3],direction:[0,1,0],vr:true},quality={level:'high'}
const record=makeTag(hit,1,{camera,w,start:'moonwalk',quality})
for(const k of ['id','uid','created','updated','text','category','priority','status','note','position','normal',
 'distance','target','camera','time','start','quality','version','build'])assert.notEqual(record[k],undefined,k)
assert.equal(record.time.seconds,w.t)
assert.equal(record.time.day,Math.floor(w.t/86400))
assert.match(record.time.clock,/^\d\d:\d\d:\d\d$/)
assert.equal(record.status,'open')
quality.level='low'
assert.equal(record.quality.level,'high')
const copy=await debugWorld(worldFile(await packWorld(w)))
assert.equal(copy.t,w.t)
assert.deepEqual(copy.rovers,w.rovers)
console.log('PASS 66 · tag, visible geometry, source files, world snapshot')
await import('./debug-keyboard.mjs')
await import('./debug-suit.mjs')
await import('./debug-warp.mjs')
await import('./debug-server.mjs')
