import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {DataArrayTexture,MeshStandardMaterial,ShaderLib} from 'three'
import {model,pack} from '../src/assemblies.mjs'
import {stain} from '../src/deposition.mjs'
import {hardwareFinish} from '../src/finish.mjs'
import {automatic,levels,manualLevels,preferences,preset} from '../src/graphics.mjs'
import * as H from '../src/hardware.mjs'
import {localPlants} from '../src/machine-hardware.mjs'
import {panelCount,seamDistance} from '../src/manufactured.mjs'
import {box,detailed,geometry,withDetail} from '../src/mesh.mjs'
import {models} from '../src/projection.mjs'
import {init,SAVE_VERSION} from '../src/sim.mjs'
import {specimenPaint,surfaces} from '../src/surface.mjs'
import {attachCharts} from '../src/surface-chart.mjs'
import {applyVisibility,bakeVisibility} from '../src/visibility.mjs'

// Reference 5259b79d. Include raw xyz/rgb, packed vertex ordering, and
// the original metalness, roughness and emission. The reduced bake visits
// every vertex in every assembly in the same traversal as build.mjs.
function hardware(){
 const arrays=createHash('sha256'),visible=createHash('sha256'),counts=[]
 for(const fn of [H.ship,H.roverBody,H.tire,()=>H.carriage(0),H.frame,H.shiplet,()=>H.plant('fab'),()=>H.plant('battery')]){
  const raw=geometry(fn)
  assert.equal(raw.length%18,0)
  assert.deepEqual(geometry(fn,[],[]),raw)
  arrays.update(raw)
 }
 for(const name of models){
  const o=model(name),bytes=bakeVisibility(o,64,6)
  applyVisibility(o.meshes,bytes)
  let count=0
  for(const {geometry:g} of o.meshes){
   const {position,color,surf,finish,visibility,chart,chartInfo,edgeDist}=attachCharts(g).attributes
   if(detailed){
    assert.ok(finish.array.every((x,j)=>j%3||x%32),name)
    for(const attribute of [chart,chartInfo,edgeDist]){
     assert.equal(attribute.count,position.count,name)
     assert.ok(attribute.array.every(Number.isFinite),name)
    }
   }else assert.equal(chart,undefined)
   assert.equal(visibility.count,position.count)
   count+=position.count
   arrays.update(position.array).update(color.array).update(surf.array)
   visible.update(visibility.array)
  }
  counts.push(count)
 }
 return {counts,arrays:arrays.digest('hex'),visible:visible.digest('hex')}
}
// The carriage has carried a second wheel set and its jacks since request 61.
assert.deepEqual(hardware(),{
 counts:[108672,108672,30108,11748,5568,8316],
 arrays:'5962f63d17d649944cdc26f88bfb4aff5b562ebccbafc4693ec72e7c5e104c83',
 visible:'45f75ef6d13f69d6f29f6507f266eed877507bd34f2f38abc715219b8c3011e8'
})
assert.deepEqual(withDetail(hardware),{
 counts:[163368,163368,151608,47388,8352,40332],
 arrays:'d1159dabdb0e5f33e71ce1319b83a6bf9a66330ad7fc2e39bd64aecf2ddb7a8b',
 visible:'47c793f67494016d9edbe1818d4a6ff0e58f768d508cad1cb2c17850e99892f8'
})
console.log('PASS 51 · hardware triangle streams, vertex order and baked visibility at both densities')

// Bit 5 marks an existing photograph. It must never be introduced
// on a previously unregistered pigment when assigning a finish.
const paints={
 a3acb8:1,'586574':2,'8a949d':3,edb84d:4,d9d7cf:5,f2f0e6:6,'07090a':7,
 '194388':8,'204968':9,e4e7e9:38,f3f1e8:42,de511b:43,'377c94':43,ffa128:43,ffd779:43,
 '242d38':12,'17202c':12,'111922':13,'74faff':13,'4de3af':13,'454e56':14,'384351':14,b77943:15,
 '958676':16,b4a79a:16,d0c1aa:16
}
withDetail(()=>{
 for(const [color,code] of Object.entries(paints)){
  const {finish}=pack(()=>box(0,0,0,1,1,1,color)).attributes
  assert.ok(finish.array.every((x,j)=>j%3||x===code),color)
 }
 for(const k of [...localPlants,'film','block','insulation','pv','solar','mirror','belt','coil','fab','reactor','battery']){
  const {finish}=pack(()=>H.plant(k)).attributes
  assert.ok(finish.count&&finish.array.every((x,j)=>j%3||x%32),k)
 }
})
assert.deepEqual([2.9,1,.9].map(panelCount),[5,2,1])
for(const [u,d] of [[.57,.01],[.29,.29],[.58,0],[.59,.01],[1.15,.01]]){
 assert.ok(Math.abs(seamDistance(u,.58)-d)<1e-9)
}
console.log('PASS 51 · paint and photograph codes, equipment coverage, metric panel pitches and joint distances')

// Use the same hardware material and its real key, without browser-only
// embedded photographs. The legacy GLSL predicates all reject 12..31,
// just as they did finish 0. This also covers reuse after switching back.
const w=init(),before=JSON.stringify(w)
assert.equal(SAVE_VERSION,40)
assert.equal(w.v,40)
globalThis.__QA__=false
globalThis.__TEXTURES__={}
try{
 const rig=surfaces({value:0},null)
 const specimen=specimenPaint()
 for(const m of [rig.metal,specimen]){
  assert.deepEqual(m.defaultAttributeValues.chart,[0,0,0,0])
  assert.deepEqual(m.defaultAttributeValues.edgeDist,[100,100,100])
 }
 for(const level of ['photoreal',...levels,'vr']){
  const g=preset(level)
  rig.detail(g.density,g.texture,g)
  const shell=rig.build(()=>pack(H.roverBody))
  stain(shell,'rover',w.rovers[0])
  assert.equal(shell.attributes.position.count,shell.attributes.dust.count)
  assert.equal(JSON.stringify(w),before)
  if(level==='photoreal')continue
  assert.equal(rig.metal.customProgramCacheKey(),'metal')
  assert.equal(rig.wirePrint(null).customProgramCacheKey(),'metal')
  assert.equal(specimen.customProgramCacheKey(),'specimen')
  const sh={...ShaderLib.physical,uniforms:{}}
  rig.metal.onBeforeCompile(sh)
  const selectors=Array.from(sh.fragmentShader.matchAll(/float\((id[^)]+)\)/g),m=>m[1])
  assert.deepEqual(selectors,g.density?['id==4.','id==5.','id==10.','id==8.','id==9.','id==6.||id==11.','id>=1.&&id<=3.','id==1.']:[])
  if(g.density)assert.match(sh.fragmentShader,/photoMask=step\(31\.5,vFinish\.x\)/)
 }
}finally{
 delete globalThis.__TEXTURES__
 delete globalThis.__QA__
}
for(const level of manualLevels){
 const g=preset(level)
 assert.equal(g.photoFinish,level==='photoreal')
 const legacy={...g,preset:'custom'}
 delete legacy.photoFinish
 assert.equal(preferences(legacy).photoFinish,g.photoFinish)
 assert.equal(preferences({...legacy,photoFinish:false}).photoFinish,false)
 assert.equal(preferences({...legacy,photoFinish:true}).photoFinish,level!=='vr')
 assert.ok(levels.includes(preferences({level,preset:'auto'}).level))
}
for(const ms of [0,12,13,18,19,28,29,100])assert.ok(levels.includes(automatic(ms)))
console.log('PASS 51 · unchanged lower-tier program keys and selectors, legacy controls, manual selection and v40')

// Three can reuse the old uniform dictionary on a cache hit. Switch both
// ways at fixed resolution, without recompiling that dictionary.
function maps(limit){
 const photo=new DataArrayTexture()
 const finish=hardwareFinish({capabilities:{getMaxAnisotropy:()=>limit}},[photo])
 const panel={...ShaderLib.physical,uniforms:{}},stone={...ShaderLib.standard,uniforms:{}}
 finish.detail(1,2,preset('ultra'))
 finish.compile(panel,0)
 finish.stone(new MeshStandardMaterial()).onBeforeCompile(stone)
 const {uFinish,uMicro}=panel.uniforms
 const original=uFinish.value,micro=uMicro.value
 assert.equal(original.image.depth,2)
 const g=preset('photoreal')
 finish.detail(1,2,g)
 Array.from(finish.prepareMaps())
 const extended=uFinish.value
 assert.ok(extended.image.depth>2)
 assert.deepEqual(extended.image.data.subarray(0,original.image.data.length),original.image.data)
 for(const t of [extended,uMicro.value,photo])assert.equal(t.anisotropy,Math.min(limit,16))
 assert.equal(stone.uniforms.uMicro.value,micro)
 assert.equal(micro.anisotropy,1)
 // The fourth layer also serves the independent dust option in 52.
 for(const off of [{...g,photoFinish:false,weathering:false},preset('ultra')]){
  finish.detail(1,2,off)
  assert.equal(uFinish.value,original)
  assert.equal(uMicro.value,micro)
  for(const t of [original,micro,photo])assert.equal(t.anisotropy,1)
  finish.detail(1,2,g)
  assert.equal(uFinish.value,extended)
 }
 return extended.image.data
}
assert.deepEqual(maps(8),maps(32))
console.log('PASS 51 · repeatable finish layers, capped hardware filtering and exact restoration of unfiltered maps')
