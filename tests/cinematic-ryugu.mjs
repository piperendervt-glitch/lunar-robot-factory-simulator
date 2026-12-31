import assert from 'node:assert/strict'
import {Scene,Group,Mesh,Vector3,ShaderLib} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail,geometry} from '../src/mesh.mjs'
import {machine,landedPods,samplePod,updateSamplePod} from '../src/ryugu-view.mjs'
import {observedVehicle} from '../src/remote-view.mjs'
import {minerals} from '../src/ryugu-minerals.mjs'
import {preset} from '../src/graphics.mjs'

const film=preset('cinematic'),photo=preset('photoreal'),xr={...film,headset:true}
const parts=root=>{
 const result=[]
 root.traverseVisible(o=>{if(o.isMesh)result.push(o)})
 return result
}
const count=root=>parts(root).reduce((n,o)=>n+(o.geometry.index??o.geometry.attributes.position).count/3,0)
const articulate=(o,fn)=>{
 const g=o.geometry,arr=geometry(g.userData.detailed?()=>withDetail(fn):fn)
 assert.equal(arr.length,6*g.attributes.position.count)
 assert.ok(arr.every(Number.isFinite))
}
const check=root=>{
 for(const o of parts(root)){
  for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
 }
}

// The same capsule flies alone, stands on three independent crush legs
// and is then transferred to the cargo tray. Leave all four poses intact.
const world=new Group(),pose=machine(world)
const show=(graphics,back=false)=>pose({back,local:false,m:{},sun:new Vector3(.8,0,.6),articulate,graphics})
show(photo)
const simple=count(world),calls=parts(world).length
show(film)
const trim=count(world)
assert.ok(trim>simple)
assert.equal(parts(world).length,calls)
check(world)
show(film,true)
const [pod]=parts(world)
assert.equal(parts(world).length,1)
const returning=pod.geometry,body=returning.attributes.position.array
const mount=new Mesh(withDetail(()=>pack(samplePod))),plain=mount.geometry
updateSamplePod(mount,true)
assert.deepEqual(mount.geometry.attributes.position.array,body)
updateSamplePod(mount,false)
assert.equal(plain,mount.geometry)
show(xr)
assert.equal(count(world),simple)
show(film,true)
assert.equal(parts(world)[0].geometry,returning)
const scene=new Scene(),draw=landedPods(scene)
const site=Object.freeze([{x:5,y:-7,id:4}]),road=(x,y)=>.04*x-.01*y
draw(site,road)
const [landed]=parts(scene),previous=landed.geometry.attributes.position.array
draw(site,road,true)
assert.equal(landed,parts(scene)[0])
const grounded=landed.geometry
assert.deepEqual(grounded.attributes.position.array.slice(0,body.length),body)
assert.deepEqual(previous.slice(plain.attributes.position.array.length),grounded.attributes.position.array.slice(body.length))
draw(site,road,true)
assert.equal(grounded,landed.geometry)
draw(site,road,false)
assert.deepEqual(landed.geometry.attributes.position.array,previous)
draw(null,road,true)
assert.equal(scene.children.length,0)

// Compact physical paint uses each part's original stock ID. Only the
// observed vehicle gets the dense geometry. Forecast outlines stay blue.
const observed=observedVehicle(scene,articulate)
for(const kind of ['rover','builder']){
 const target={kind,x:4,y:5,z:.4,arm:.2,wrist:.4}
 const present=(graphics,full=true,forecast=false)=>observed(target,full,forecast,null,graphics)
 present(photo)
 const base=count(scene),objects=parts(scene)
 present(film)
 const close=count(scene)
 assert.ok(close>base)
 assert.ok(parts(scene).every(o=>o.material.isMeshStandardMaterial&&o.geometry.userData.detailed))
 check(scene)
 const shader={...ShaderLib.standard,uniforms:{}}
 parts(scene)[0].material.onBeforeCompile(shader)
 assert.match(shader.fragmentShader,/metalnessFactor=vAlloy.x/)
 assert.match(shader.fragmentShader,/lunarMottle/)
 target.wrist=.14
 present(film,false)
 assert.equal(parts(scene).length,1)
 present(film,false,true)
 assert.equal(parts(scene).length,1)
 assert.equal(parts(scene)[0].material.color.getHex(),0x5efdeb)
 present(xr)
 assert.deepEqual(parts(scene),objects)
 present(film)
 assert.equal(count(scene),close)
 present(null)
 assert.equal(count(scene),base)
}
const rocks=minerals()
function mineralPrograms(g){
 rocks.relief(g)
 return [rocks.bed,rocks.block,rocks.loose].map(({m})=>{
  const shader={...ShaderLib.standard,uniforms:{}}
  m.onBeforeCompile(shader)
  return shader.fragmentShader
 })
}
const standard=mineralPrograms(photo)
for(const src of mineralPrograms(film)){
 assert.match(src,/ryFacet/)
 assert.ok(src.indexOf('float vein=')<src.indexOf('float ryPit='))
 assert.ok(src.indexOf('float ryPit=')<src.indexOf('vec3 dir=mat3(viewMatrix)'))
 assert.match(src,/indirectDiffuse\*=1\.-\.52\*ryPit/)
}
assert.deepEqual(mineralPrograms(xr),standard)
console.log('PASS cinematic Ryugu flight, rock shaders, sample transfer, remote observation and XR isolation')
