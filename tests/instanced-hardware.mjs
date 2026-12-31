// Exercise the actual lamp and lens batches from the title's survey trial.
// WebGL 2 guarantees 16 input locations. Budget Three's complete prefix
// (including UV), even on drivers which optimise an unused input away.
import assert from 'node:assert/strict'
import {Scene,ShaderLib,Vector3} from 'three'
import {surfaces} from '../src/surface.mjs'
import {preset,profiles} from '../src/graphics.mjs'
import {surveyTrial} from '../src/mapping-trial.mjs'
import {mappingView} from '../src/mapping-view.mjs'

function vertex(m,instancing,instancingColor){
 const sh={...ShaderLib.physical,uniforms:{},defines:{...m.defines},instancing,instancingColor}
 m.onBeforeCompile(sh)
 return sh.vertexShader
}
function inputs(src){
 const declarations=src.matchAll(/attribute\s+(\w+)\s+([^;]+);/g)
 let count=0
 for(const [,type,names] of declarations)count+=names.split(',').length*Number(type.match(/^mat(\d)/)?.[1]||1)
 return count
}
const saved=new Map(['__QA__','__TEXTURES__','__VISIBILITY__'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
try{
 Object.assign(globalThis,{__QA__:false,__TEXTURES__:{},__VISIBILITY__:{}})
 const scene=new Scene(),kit=surfaces({value:1},null)
 const draw=mappingView({scene,metal:kit.metal,support:()=>0})
 draw(surveyTrial(),new Vector3(9,5,2),3)
 const coloured=scene.children.filter(o=>o.visible&&o.isInstancedMesh&&o.instanceColor)
 assert.ok(coloured.some(o=>o.name.startsWith('mapping-lamp')))
 assert.ok(coloured.some(o=>o.name.startsWith('mapping-lens')))
 for(const o of coloured){
  assert.equal(o.material,kit.metal)
  assert.equal(o.geometry.attributes.visibility,o.geometry.attributes.stowed)
 }
 for(const g of [...profiles.map(k=>preset(k)),{...preset('photoreal'),weathering:false},
   {...preset('cinematic'),photoFinish:false},preset('cinematic')]){
  kit.detail(g.density,g.texture,g)
  const m=kit.metal
  for(const tint of [false,true]){
   const src=vertex(m,true,tint)
   const locations=4+4+Number(tint)+inputs(src) // position, normal, UV, colour, instanceMatrix, optional instanceColor
   assert.ok(locations<=16,g.preset+' uses '+locations+' vertex attributes')
   assert.doesNotMatch(src,/\bstowed\b/)
   assert.match(src,/clamp\(visibility,0\.,1\.\)/)
   if(g.weathering)assert.match(src,/weather\.w\*65535/)
   if(g.photoFinish||g.weathering)assert.match(src,/vSheet=chart;vSheetInfo=chartInfo;vEdge=edgeDist/)
  }
  assert.match(vertex(m,false,false),/mix\(stowed,visibility,uEnable.z\)/)
 }
}finally{
 for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d)
 else delete globalThis[k]
}
console.log('PASS  Survey lamps, lenses and weathered panels fit 16 vertex attributes')
