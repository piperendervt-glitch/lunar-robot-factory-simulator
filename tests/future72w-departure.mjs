import assert from 'node:assert/strict'
import {BufferGeometry,DirectionalLight,Float32BufferAttribute,MeshPhysicalMaterial,
 MeshStandardMaterial,Scene,ShaderLib,Vector3} from 'three'
import {WebGLPrograms} from 'three/src/renderers/webgl/WebGLPrograms.js'
import {workingSurface} from '../src/earth-surface.mjs'
import {terrainState} from '../src/terrain.mjs'
import {plan} from '../src/future-plan.mjs'
import {updateTracks} from '../src/future-tracks.mjs'
import {rideState,speed} from '../src/future-ride.mjs'
import {tourShadowMaterials} from '../src/future-shadow.mjs'
import {solarMaps,solarShader} from '../src/shadows.mjs'

// Drive the actual contact generator across the threshold. The early
// link must use the same shader and pose and never reveal a pile inside.
const start=plan.airlock
const site={terrain:terrainState()}
const ride=rideState(plan.car)
ride.sit()
function surface(){
 const g=new BufferGeometry().setAttribute('position',new Float32BufferAttribute([0,0,0],3))
 const bed=workingSurface(g,{texture:{image:{}}})
 const scene=new Scene(),draw=bed.fragments(scene)
 return {scene,prepare:draw.prepare,update(eye){
  bed.begin(site,Math.round(eye.x/10)*10,Math.round(eye.y/10)*10,null,true)
  draw(eye,3,()=>start.z,site.terrain)
 }}
}
const early=surface(),late=surface()
let previous=0,initial
for(const s of [0,3.26,8.40,8.56,9.01,12.08]){
 const t=7.5+(s<2*speed?Math.sqrt(s*8/speed):2+s/speed)
 const frame=ride.advance(t-previous)
 previous=t
 assert.ok(Math.abs(frame.car.s-s)<1e-6)
 updateTracks(site,frame)
 const [x,y,z]=frame.rear
 for(const a of [early,late])a.update({x,y,z})
 initial??=early.prepare()
 assert.equal(early.prepare(),initial)
 if(s<8.45){
  assert.equal(late.scene.children.length,0)
  assert.equal(initial.visible,false)
 }else{
  const normal=late.scene.children[0]
  assert.equal(initial.visible,true)
  assert.ok(initial.count>0)
  assert.equal(initial.count,normal.count)
  assert.deepEqual(initial.instanceMatrix.array,normal.instanceMatrix.array)
  assert.equal(initial.material.type,normal.material.type)
  assert.deepEqual(initial.material.color,normal.material.color)
 }
}
console.log('PASS first loose fines before and after the sill, 8.40 m to 8.56 m')

// Mirror the real projection and program lookup, including an interrupted
// preview, a headset, shadowless graphics and materials added after entry.
const programs=WebGLPrograms({},null,null,null,{})
const key=m=>programs.getProgramCacheKey({shaderID:'physical',isRawShaderMaterial:false,
 defines:m.defines,customProgramCacheKey:m.customProgramCacheKey()})
function shader(m){
 const sh={...ShaderLib.standard,uniforms:{},defines:m.defines}
 solarShader(sh)
 return sh
}
const ordinary=shader(new MeshStandardMaterial()).fragmentShader
const beam=new Vector3(0,-1,0)
for(const tour of [false,true]){
 const scene=new Scene(),sun=new DirectionalLight()
 scene.add(sun,sun.target)
 const maps=solarMaps(scene,sun,8192,tour)
 const far=scene.children.find(o=>o.isDirectionalLight&&o!==sun)
 const materials=tourShadowMaterials(far)
 const metal=new MeshPhysicalMaterial(),stone=new MeshStandardMaterial()
 const generic=key(metal)
 let firstKey
 materials.add(metal)
 function check(g,expected,stagger=true){
  scene.userData.staggerSun=stagger
  maps(beam,true,g)
  materials.sync()
  const paired=tour&&expected
  assert.equal(!!metal.defines.TOUR_PAIRED_SUN,paired)
  assert.equal(key(metal)!==generic,paired)
  const version=metal.version
  materials.sync()
  materials.add(metal)
  materials.add(stone)
  assert.equal(metal.version,version)
  assert.equal(!!stone.defines.TOUR_PAIRED_SUN,paired)
  const {uniforms:u,fragmentShader:source}=shader(stone)
  if(!paired){
   if(tour){
    assert.equal(u.rowOffset.value,0)
    assert.equal(far.shadow.rowOffset,0)
   }
   return assert.equal(source,ordinary)
  }
  firstKey??=key(metal)
  assert.equal(key(metal),firstKey)
  assert.equal(u.rowOffset.value,far.shadow.mapSize.y/(2*far.shadow.mapSize.x))
  assert.ok(u.rowOffset.value>0&&u.sunDisk.value.w>=2&&u.farHeight.value>100)
  // The program differs only in comparisons whose values the actual
  // map already guarantees. Keep the light quality and shear dynamic.
  assert.equal(source,ordinary.replace('pairedRows=rowOffset>0.;','pairedRows=true;')
   .replaceAll(/sunDisk\.w>=2\.(?!\d)|sunDisk\.w>1\.5|farHeight>100\./g,'true'))
  assert.ok(source.includes('sunDisk.w>2.5')&&source.includes('q.x-=rowOffset*'))
 }
 check({shadow:3,solarDisc:true},true)
 check({shadow:2},true)
 check({shadow:3,tourVR:true},false)
 check({shadow:1,tourVR:true,soft:false},false)
 check({shadow:0},false)
 check({shadow:1},false)
 check({shadow:3},false,false)
 check({shadow:3},true)
 check({shadow:0},false)
 check({shadow:2},true)
 check({shadow:2,traced:true},false)
}
console.log('PASS tour solar window layout, shader conditions and Three.js cache keys')
