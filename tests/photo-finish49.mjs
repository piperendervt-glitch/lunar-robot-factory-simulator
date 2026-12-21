import assert from 'node:assert/strict'
import {MeshStandardMaterial,ShaderLib} from 'three'
import {hardwareFinish} from '../src/finish.mjs'
import {preset} from '../src/graphics.mjs'
import {photoFinish} from '../src/photo-finish.mjs'
import {specimenPaint} from '../src/surface.mjs'

const ultra=preset('ultra')
const both={...ultra,photoFinish:true,specularAA:true}
function program(m){
 const sh={...(m.isMeshPhysicalMaterial?ShaderLib.physical:ShaderLib.standard),uniforms:{}}
 m.onBeforeCompile(sh)
 return {
  key:m.customProgramCacheKey(),vertex:sh.vertexShader,fragment:sh.fragmentShader,
  bindings:Object.keys(sh.uniforms),surface:[m.metalness,m.roughness,m.anisotropy,m.clearcoat,m.iridescence]
 }
}

// Exercise the same material instance with both switches in either state.
// Merely rendering another frame must not invalidate its program.
for(const [m,kind] of [[specimenPaint(),'paint'],[new MeshStandardMaterial({vertexColors:true}),'pack']]){
 const plain=program(m),compile=m.onBeforeCompile,cacheKey=m.customProgramCacheKey
 const keys=new Set([plain.key])
 const version=m.version
 for(const k of ['low','medium','high','ultra','vr'])photoFinish(m,preset(k),kind)
 assert.equal(m.version,version)
 for(const [photoFinishOn,aa] of [[true,false],[false,true],[true,true]]){
  const g={photoFinish:photoFinishOn,specularAA:aa}
  photoFinish(m,g,kind)
  const next=program(m),updated=m.version
  keys.add(next.key)
  assert.equal(next.fragment.includes('fwidth(phase)'),photoFinishOn)
  assert.equal(next.fragment.includes('dFdx(normal)'),aa)
  assert.deepEqual(next.bindings,plain.bindings)
  assert.deepEqual(next.surface,plain.surface)
  photoFinish(m,g,kind)
  assert.equal(m.version,updated)
 }
 assert.equal(keys.size,4)
 photoFinish(m,ultra,kind)
 assert.equal(m.onBeforeCompile,compile)
 assert.equal(m.customProgramCacheKey,cacheKey)
 assert.deepEqual(program(m),plain)
}

// Detailed lander and rover panels retain the registered photo coordinate
// system, wear and dust coverage. New panels inherit the selected mode.
const finish=hardwareFinish()
function panel(){
 const m=finish.panel()
 m.onBeforeCompile=sh=>finish.compile(sh,0)
 m.customProgramCacheKey=()=>'projection'
 return finish.prepare(m)
}
const change=g=>finish.detail(g.density,g.texture,g)
change(ultra)
const first=panel(),plain=program(first)
change(both)
const detailed=program(first)
assert.match(detailed.vertex,/part=reference0/)
assert.match(detailed.fragment,/partUV=vUv/)
assert.match(detailed.fragment,/exposed=1\.-coating/)
assert.match(detailed.fragment,/material\.clearcoatRoughness=max/)
assert.match(detailed.fragment,/abrasion=clear\*vFinish\.y/)
assert.deepEqual(detailed.bindings,plain.bindings)
const late=panel()
assert.deepEqual(program(late),detailed)
change(ultra)
for(const m of [first,late])assert.deepEqual(program(m),plain)
console.log('PASS 49  Hardware finish and specular filtering switch independently and restore Ultra shaders')
