import assert from 'node:assert/strict'
import {ShaderLib,MeshStandardMaterial,PerspectiveCamera} from 'three'
import {automatic,preset,preferences,manualLevels,levels,photoOptions} from '../src/graphics.mjs'
import {localLight,nearLight} from '../src/photo-light.mjs'
import {photoSoil} from '../src/photo-soil.mjs'
import {contactField} from '../src/shadows.mjs'
import {init,SAVE_VERSION} from '../src/sim.mjs'
import {writeMission} from '../src/save.mjs'

assert.equal(SAVE_VERSION,40)
assert.deepEqual(manualLevels,['low','medium','high','ultra','photoreal','vr'])
assert.equal(automatic(0),'ultra')
assert.ok(levels.includes(preferences({level:'photoreal',preset:'auto'}).level))
const old=preferences({level:'medium',preset:'custom',grain:true,scale:87})
assert.equal(old.scale,87)
assert.equal(old.grain,true)
const w=init(),save=()=>{let bytes;writeMission(s=>{bytes=s},w);return bytes}
const before=save()
for(const level of manualLevels){
 const g=preset(level)
 assert.deepEqual(preferences(JSON.parse(JSON.stringify(g))),g)
 for(const k of photoOptions){
  assert.equal(old[k],false)
  if(level!=='photoreal')assert.equal(g[k],false)
  const custom=preferences({...g,preset:'custom',[k]:!g[k]})
  // Only the ninth switch requires a Photoreal base, even in a custom profile.
  const disabled=level==='vr'||(k==='weathering'&&level!=='photoreal')
  assert.equal(custom[k],disabled?false:!g[k])
  for(const j of photoOptions)if(k!==j)assert.equal(custom[j],g[j])
 }
 assert.equal(save(),before)
}
const g=preset('photoreal')
assert.ok(!g.dof&&!g.grain&&!g.bloom&&!g.adaptive)
const sh={...ShaderLib.standard,uniforms:{}}
contactField().bind(sh,true)
localLight(sh,{defines:{PHOTO_FIELD:1},userData:{soil:true}})
assert.match(sh.fragmentShader,/reflectedLight\.indirectDiffuse\*=footing/)
assert.match(sh.fragmentShader,/reflectedLight\.indirectSpecular\*=irradianceSample\.a/)
assert.match(sh.fragmentShader,/groundReturn\(hemisphereLights/)
assert.doesNotMatch(sh.fragmentShader,/outgoingLight\*=|reflectedLight\.direct(Diffuse|Specular)\*=/)
// A blended sprite must never change stored depth. The regular view and
// mirror views retain neither the auxiliary target nor its sampling state.
const soil=new MeshStandardMaterial(),dust=new MeshStandardMaterial({transparent:true})
soil.userData.soil=true
const scene={userData:{groundFlux:1},traverseVisible(fn){fn({material:[soil,dust]})}}
let target=null,passes=0
const renderer={
 shadowMap:{autoUpdate:true},getRenderTarget:()=>target,setRenderTarget(value){target=value},
 render(){
  passes++
  assert.equal(dust.colorWrite,false)
  assert.equal(sh.uniforms.localImage.value.x,0)
  assert.equal(target.width,480)
 }
}
const render=nearLight(renderer),camera=new PerspectiveCamera()
render(scene,camera,{screenBounce:true,localSky:false},1920,1080,()=>{
 assert.equal(soil.defines.PHOTO_ENV,1)
 assert.equal(soil.defines.PHOTO_FIELD,1)
 assert.equal(dust.colorWrite,true)
 assert.equal(sh.uniforms.localImage.value.x,1/1920)
 assert.ok(sh.uniforms.localField.value)
 assert.equal(target,null)
})
assert.equal(sh.uniforms.localField.value,null)
assert.equal(sh.uniforms.localImage.value.x,-1)
assert.equal(renderer.shadowMap.autoUpdate,true)
render(scene,camera,preset('ultra'),1920,1080,()=>{})
assert.equal(passes,1)
assert.equal(soil.defines.PHOTO_ENV,undefined)
assert.equal(soil.defines.PHOTO_FIELD,undefined)
// A stereo view configures the receivers once, then draws both eyes.
const lighting=render.configure(scene,g)
for(let eye=0;eye<2;eye++)render(scene,camera,g,1920,1080,()=>assert.equal(dust.colorWrite,true),lighting)
assert.equal(passes,3)
// Three uses the insertion order of defines in the program cache key.
const terrain=photoSoil(soil)
const flags=()=>JSON.stringify(soil.defines)
terrain(g)
render.configure(scene,g)
const combined=flags()
terrain({...g,microRelief:false})
scene.userData.distant=true
render.configure(scene,g)
assert.equal(soil.defines.PHOTO_FIELD,undefined)
assert.equal(soil.defines.PHOTO_ENV,1)
scene.userData.distant=false
render.configure(scene,g)
terrain(g)
assert.equal(flags(),combined)
terrain({})
render.configure(scene,preset('ultra'))
assert.deepEqual(soil.defines,new MeshStandardMaterial().defines)
console.log('PASS 49  Manual Photoreal, legacy settings, independent controls, indirect-only occlusion and v40')
