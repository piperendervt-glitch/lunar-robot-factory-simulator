// Read the two actual visor canvases. A hidden controls sheet is still
// painted at entry, so a search across all canvases would be misleading.
import assert from 'node:assert/strict'
import {Matrix4,Quaternion,Vector3,ShaderLib} from 'three'
import {visorHud} from '../src/visor-hud.mjs'
import {openSuit,SUIT} from '../src/eva-physics.mjs'
import {suitModel} from '../src/suit-model.mjs'
import {tourShadowMaterials} from '../src/future-shadow.mjs'
import {headsetPictures} from '../src/vr-demo.mjs'
import {preset} from '../src/graphics.mjs'

function canvas(){
 const words=new Set(),noop=()=>{}
 const ctx={save:noop,restore:noop,beginPath:noop,moveTo:noop,lineTo:noop,roundRect:noop,fill:noop,stroke:noop,fillRect:noop,
  clearRect(){words.clear()},fillText(text){words.add(text)},measureText:text=>({width:text.length*16})}
 return {words,getContext:()=>ctx}
}
const previous=globalThis.document
try{
 globalThis.document={createElement:canvas}
 for(const ja of [true,false]){
  const hud=visorHud(),pages=new Map(),rig=new Matrix4()
  const pose={transform:{position:new Vector3(),orientation:new Quaternion(),matrix:rig.elements}}
  const renderer={xr:{isPresenting:true},render(scene){
   scene.traverseVisible(o=>{
    const image=o.material?.map?.image
    if(image&&o.geometry.drawRange.count)pages.set(image.width,image.words)
   })
  }}
  const v={ja,visit:true,waitForBridge:true,tracking:{time:0}}
  const state={pressure:SUIT.pressure,remaining:5400,back:1200,grip:120}
  const data={eva:{visor:true},suit:openSuit(),state,seated:true,inside:true,pos:{x:0,y:0}}
  const show=(where,hint)=>{
   pages.clear()
   v.tracking.time+=.1
   hud.tell(data)
   hud.draw(renderer,null,v,rig,pose,{first:true})
   assert.ok(pages.get(1700).has(where),where)
   assert.ok(!pages.get(1700).has('S04'))
   assert.equal(pages.get(1700).has('LTV'),where==='LTV')
   assert.equal(pages.get(1320).has('R STICK PUSH'),hint)
   assert.equal(pages.get(1320).has(ja?'操作の一覧':'CONTROLS'),hint)
  }
  show('CABIN',false)
  assert.ok(!pages.has(1200))
  // The reserves did not change between the seat and the bridge.
  v.waitForBridge=false
  data.seated=false
  show('CABIN',true)
  data.inside=false
  show('EVA',true)
  data.seated=true
  show('LTV',true)
  v.waitForBridge=true
  state.remaining=1300
  show('CABIN',false)
  assert.ok(pages.get(1320).has(ja?'帰還注意':'RETURN NOW'))
 }
}finally{
 if(previous===undefined)delete globalThis.document
 else globalThis.document=previous
}

// The far opaque suit carries its own visor probes in addition to the
// bone map. Drop only the unused fragment fetch for headset visits.
const m=suitModel({far:true}).children[0].material
const pool=tourShadowMaterials({castShadow:true,shadow:{rowOffset:0}})
pool.add(m)
function shader(g){
 pool.sync(g)
 const sh={...ShaderLib.standard,uniforms:{},defines:m.defines}
 m.onBeforeCompile(sh)
 assert.match(sh.fragmentShader,/if\(receiveShadow\)directLight\.color\*=solarVisibility/)
 assert.match(sh.fragmentShader,/probeGarment\(suitMirror/)
 return sh.fragmentShader
}
const before=shader(preset('high'))
assert.match(before,/texelFetch\(rayAtlas,/)
for(const landing of [false,true]){
 const g=headsetPictures.smooth('visit',landing)
 assert.equal(g.rayTracing,false)
 const src=shader(g)
 assert.doesNotMatch(src,/\brayAtlas\b/)
 assert.match(src,/sampler2D sunRanges/)
}
assert.equal(shader(preset('high')),before)
assert.match(shader(preset('photoreal')),/texelFetch\(rayAtlas,/)
console.log('PASS P6 · shuttle seat, bridge hint and headset suit samplers')
