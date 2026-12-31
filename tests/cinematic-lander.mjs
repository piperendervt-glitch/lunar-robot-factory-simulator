import assert from 'node:assert/strict'
import {Mesh,MeshStandardMaterial,ShaderLib,Vector3} from 'three'
import {model,pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {stain} from '../src/deposition.mjs'
import {landerDetail} from '../src/lander-detail.mjs'
import {surfaces} from '../src/surface.mjs'
import {preset} from '../src/graphics.mjs'
import {lensScale} from '../src/cinematic-flight.mjs'
import {attachCharts} from '../src/surface-chart.mjs'

const base=withDetail(()=>model('lander-open'))
const doors=['port','starboard'].map(k=>base.getObjectByName('hatch-'+k))
const metal=new MeshStandardMaterial(),shell=metal.clone(),pieces=[]
const draw=landerDetail(base,doors,(parent,fn)=>{
 const mesh=new Mesh(withDetail(()=>pack(fn)),metal)
 pieces.push(mesh)
 parent.add(mesh)
 return mesh
},stain,new MeshStandardMaterial(),()=>shell)
const pose=(distance,cinematic,t=0,quality=3,fov=37)=>{
 base.deploy(t,1)
 draw(new Vector3(-4.4,distance,1.61),quality,{dust:{landing:0}},t,()=>0,cinematic,lensScale(fov))
 base.updateMatrixWorld(true)
 const seen=[]
 base.traverseVisible(o=>{if(o.isMesh)seen.push(o)})
 return seen
}
const distant=pose(36,false)
assert.equal(pieces.length,0)
const close=pose(5,false,9)
assert.ok(close.every(m=>m.material!==shell))
const ordinary=pieces[0].material
const cruise=pose(36,true),frames=doors.map(o=>o.children.find(m=>m.visible))
assert.equal(cruise.filter(m=>m.material===shell).length,4)
assert.equal(pieces[0].material,shell)
for(const m of cruise.filter(m=>m.material===shell)){
 attachCharts(m.geometry)
 for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
}
for(const [k,m] of frames.entries()){
 const {position:p}=m.geometry.attributes
 assert.ok(p.count/3<11000)
 assert.equal(m.parent,doors[k])
 for(let i=0;i<p.count;i++)assert.ok((k?-1:1)*p.getY(i)>=-.003)
}
const before=frames.map(m=>m.matrixWorld.clone())
for(const t of [4.35,5.45,6.8,8.4,9]){
 pose(6,true,t)
 frames.forEach((m,k)=>{
  assert.ok(m.visible)
  assert.deepEqual(m.matrixWorld,doors[k].matrixWorld)
  assert.ok(!m.matrixWorld.equals(before[k]))
 })
}
const n=pieces.length
assert.deepEqual(pose(5,false,9),close)
assert.equal(pieces[0].material,ordinary)
assert.deepEqual(pose(36,false),distant)
assert.deepEqual(pose(36,true),cruise)
assert.deepEqual(pose(60,true),distant)
assert.deepEqual(pose(100,true,0,3,5),cruise)
assert.deepEqual(pose(100,true),distant)
assert.deepEqual(pose(5,true,0,1),distant)
assert.equal(n,pieces.length)

const globals=['__QA__','__VISIBILITY__','__TEXTURES__'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
try{
 Object.assign(globalThis,{__QA__:false,__VISIBILITY__:{},__TEXTURES__:{}})
 const kit=surfaces({value:1},null)
 const shader=m=>{
  const sh={...ShaderLib.physical,uniforms:{},defines:{...m.defines}}
  m.onBeforeCompile(sh)
  return sh.fragmentShader
 }
 kit.detail(1,2,preset('cinematic'))
 const m=kit.landerMetal(),source=shader(m)
 assert.match(source,/bool radiator=/)
 assert.ok(source.includes('kind!=4.&&!(white&&kind==0.)'))
 assert.match(source,/photoMask=step\(42.5/)
 assert.match(source,/pigment\*=mix\(1.,detailS,clean\*\(woven/)
 assert.doesNotMatch(shader(kit.metal),/bool radiator=/)
 for(const g of [preset('photoreal'),preset('vr'),{...preset('cinematic'),headset:true}]){
  kit.detail(1,2,g)
  assert.doesNotMatch(shader(m),/bool radiator=/)
 }
 kit.detail(1,2,preset('cinematic'))
 assert.equal(shader(m),source)
}finally{
 for(const [k,d] of globals)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]
}
console.log('PASS cinematic lander shells, unfolding, LOD and shader isolation')
