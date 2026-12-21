import assert from 'node:assert/strict'
import {MeshStandardMaterial,ShaderLib} from 'three'
import {SUN_RADIUS} from '../src/physics.mjs'
import {minerals} from '../src/ryugu-minerals.mjs'
import {discScale} from '../src/photo-disc.mjs'
import {photoSoil} from '../src/photo-soil.mjs'
import {lunarDisk} from '../src/regolith.mjs'

// Undo the orthographic projection. A ten metre gap at 1 au gives a
// 93 mm penumbra regardless of the shadow map's coverage and depth range.
const near={left:-14,right:14,near:.1,far:56}
const globe={left:-580,right:580,near:.1,far:2320}
const width=(au,c,gap)=>2*gap*discScale(au,c)*(c.right-c.left)/(c.far-c.near)
for(const c of [near,globe]){
 assert.equal(width(1,c,0),0)
 assert.ok(Math.abs(width(1,c,10)-20*Math.tan(SUN_RADIUS))<1e-12)
 assert.ok(Math.abs(width(1,c,10)-.093)<.0001)
 assert.ok(width(2,c,10)<width(1,c,10)/2)
 assert.ok(width(.95,c,10)>width(1,c,10))
}
// Opposition is bright at the limb too. The law adds no direct light
// to grains facing away from the source.
assert.equal(lunarDisk(.01,.01,1),lunarDisk(1,1,1))
assert.ok(lunarDisk(.5,.5,1)>lunarDisk(.5,.5,.99))
assert.equal(lunarDisk(0,.5,.5),0)

const rock=minerals(),moon=new MeshStandardMaterial({roughness:1})
const materials=[rock.bed.m,rock.block.m,rock.loose.m]
const asteroid=photoSoil(materials,true),lunar=photoSoil(moon)
const list=[moon,...materials]
const shader=m=>{
 const sh={...ShaderLib.standard,uniforms:{}}
 m.onBeforeCompile(sh)
 return sh
}
const snapshot=()=>list.map(m=>({
 defines:{...m.defines},metalness:m.metalness,roughness:m.roughness,
 color:m.color.toArray(),fragment:shader(m).fragmentShader
}))
const before=snapshot(),versions=()=>list.map(m=>m.version),initial=versions()
asteroid();lunar()
assert.deepEqual(versions(),initial)
for(let i=0;i<16;i++){
 const g=Object.freeze({microRelief:!!(i&1),particulate:!!(i&2),solarDisc:!!(i&4),indirectAO:!!(i&8)})
 asteroid(g);lunar(g)
 const current=versions()
 asteroid(g);lunar(g)
 assert.deepEqual(versions(),current)
 for(const m of list)assert.equal(!!m.defines.PHOTO_RELIEF,g.microRelief)
 assert.equal(!!moon.defines.PHOTO_DISK,false)
 for(const m of materials){
  const {fragmentShader:src,uniforms}=shader(m)
  assert.equal(m.userData.soil,true)
  assert.equal(src.includes('mix(dotNL,disk,dustFraction)'),g.particulate)
  assert.equal(src.includes('discShadow( directionalShadowMap'),g.solarDisc)
  if(g.solarDisc){
   rock.sunDisc(1,near)
   assert.equal(uniforms.discUV.value,discScale(1,near))
   rock.sunDisc(1.3,globe)
   assert.equal(uniforms.discUV.value,discScale(1.3,globe))
  }
  const contact=g.indirectAO&&m===rock.bed.m
  assert.equal(!!m.defines.PHOTO_CONTACT,contact)
  assert.equal(src.includes('diffuseColor.rgb/=bedVisibility'),contact)
  for(const term of ['Diffuse','Specular']){
   assert.equal(src.includes('reflectedLight.indirect'+term+'*=bedVisibility'),contact)
   assert.ok(!src.includes('reflectedLight.direct'+term+'*=bedVisibility'))
  }
 }
}
for(const g of [{soft:false},{shadow:0}]){
 asteroid({...g,solarDisc:true})
 assert.ok(!shader(rock.bed.m).fragmentShader.includes('discShadow('))
}
asteroid({});lunar({})
assert.deepEqual(snapshot(),before)
console.log('PASS 49 granular phase, solar angular diameter, 16 soil variants and restored materials')
