import assert from 'node:assert/strict'
import {ShaderLib,MeshStandardMaterial} from 'three'
import {launcher,shellRadius} from '../src/launcher.mjs'
import {hardwareFinish} from '../src/finish.mjs'
import {preset} from '../src/graphics.mjs'
import {surfaces,specimenPaint} from '../src/surface.mjs'
import {photoFinish} from '../src/photo-finish.mjs'
import {cinematicHardware} from '../src/cinematic-hardware.mjs'

const photo=preset('photoreal'),cinema=preset('cinematic'),vr=preset('vr')
function source(m){
 const sh={...(m.isMeshPhysicalMaterial?ShaderLib.physical:ShaderLib.standard),uniforms:{},defines:{...m.defines}}
 m.onBeforeCompile(sh)
 assert.doesNotMatch(sh.fragmentShader,/undefined|\$\{/)
 return {fragment:sh.fragmentShader,vertex:sh.vertexShader,bindings:Object.keys(sh.uniforms),key:m.customProgramCacheKey()}
}
for(const g of [vr,{...cinema,tourVR:true},{...cinema,headset:true},{...cinema,photoFinish:false}])
 assert.equal(cinematicHardware(g),false)

// The unit tests use real Three meshes, not a browser. Only the decal
// painter is stubbed. Its two pieces remain attached to the same stages.
const saved=new Map(['document','Path2D','__QA__','__TEXTURES__','__VISIBILITY__'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
try{
 globalThis.__QA__=false
 globalThis.__TEXTURES__={}
 globalThis.__VISIBILITY__={}
 const kit=surfaces({value:1},null)
 const tour=kit.tourMetal()
 const frame=kit.assembly('frame')
 const change=g=>kit.detail(1,2,g)
 change(photo)
 const before=source(kit.metal),brick=source(frame.meshes[0].material),visit=source(tour)
 change(cinema)
 const during=source(kit.metal),fired=source(frame.meshes[0].material)
 assert.match(during.fragment,/lunarStockFinish\(uv\+offset/)
 assert.match(during.fragment,/lunarMottle\(uv\*vec2/)
 assert.ok(during.fragment.indexOf('lunarStockFinish(uv+offset')<during.fragment.indexOf('vec3 wearMask='))
 assert.equal(during.vertex,before.vertex)
 assert.deepEqual(during.bindings,before.bindings)
 assert.notEqual(during.key,before.key)
 assert.match(fired.fragment,/firedVisible/)
 assert.notEqual(fired.key,brick.key)
 assert.deepEqual(source(tour),visit)
 const late=kit.wirePrint(null)
 assert.match(source(late).fragment,/lunarStockFinish\(uv\+offset/)
 const version=kit.metal.version
 change(cinema)
 assert.equal(version,kit.metal.version)
 change(photo)
 assert.deepEqual(source(kit.metal),before)
 assert.deepEqual(source(frame.meshes[0].material),brick)
 assert.doesNotMatch(source(late).fragment,/lunarStockFinish/)
 change(vr)
 assert.doesNotMatch(source(kit.metal).fragment,/lunarStockFinish/)

 const finish=hardwareFinish({xr:{isPresenting:true},capabilities:{getMaxAnisotropy:()=>1}})
 const ceramic=finish.stone(specimenPaint())
 finish.detail(1,2,cinema)
 assert.doesNotMatch(source(ceramic).fragment,/firedVisible/)

 for(const [m,kind] of [[specimenPaint(),'paint'],[new MeshStandardMaterial({vertexColors:true}),'pack']]){
  const original=source(m)
  photoFinish(m,cinema,kind)
  assert.match(source(m).fragment,/lunarMottle\(partUV/)
  photoFinish(m,vr,kind)
  assert.deepEqual(source(m),original)
 }
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
 globalThis.Path2D=class {}
 const vehicle=launcher(),parts=[vehicle.first,vehicle.upper.children[0],...vehicle.halves]
 const stock=parts.map(o=>o.geometry),paint=vehicle.first.material
 const lamps=vehicle.pad.children.find(o=>o.isPoints)
 const spots=[]
 vehicle.lights.traverse(o=>{if(o.isSpotLight)spots.push(o)})
 const standardAngles=spots.map(o=>o.angle)
 const standardCount=lamps.geometry.drawRange.count
 assert.ok(standardCount>0&&Number.isFinite(standardCount))
 assert.ok(spots.every(o=>!o.castShadow))
 const normal=source(paint)
 vehicle.resize(.77,false)
 vehicle.finish(true)
 assert.ok(lamps.geometry.drawRange.count>standardCount)
 assert.equal(spots.filter(o=>o.castShadow).length,1)
 vehicle.fire(0,1,0,0)
 const light=spots.find(o=>o.castShadow)
 assert.ok(light.shadow.needsUpdate)
 vehicle.pad.visible=false
 vehicle.fire(1,.9,30,2000)
 assert.equal(light.shadow.needsUpdate,false)
 assert.ok(spots.every(o=>o.intensity===0))
 vehicle.pad.visible=true
 photoFinish(paint,cinema,'launcher')
 const cut=parts.map(o=>o.geometry)
 for(const [i,g] of cut.entries()){
  const {position,normal}=g.attributes
  assert.ok(position.count>stock[i].attributes.position.count)
  assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
  if(i>=2){
   let normals=0
   for(let k=0;k<position.count;k++){
    const z=position.getZ(k)
    if(z<=63||z>=70.4)continue
    const x=position.getX(k),y=position.getY(k)
    if(Math.abs(Math.hypot(x,y)-shellRadius(z))>.00001)continue
    assert.ok(Math.abs(normal.getX(k)*y-normal.getY(k)*x)<.00001)
    assert.ok(normal.getZ(k)>0)
    normals++
   }
   assert.ok(normals>=80*6)
  }
 }
 assert.equal(vehicle.first.scale.x,.77)
 const film=source(paint)
 assert.match(film.fragment,/tube=vec2\(radius\*atan/)
 assert.match(film.fragment,/slope\+=fine/)
 assert.deepEqual(film.bindings,[...normal.bindings,'uStack'])
 assert.match(film.fragment,/apronScene\(vTank,mirror\)/)
 assert.doesNotMatch(normal.fragment,/apronScene|uStack/)
 assert.notEqual(film.key,normal.key)
 vehicle.finish(false)
 assert.equal(lamps.geometry.drawRange.count,standardCount)
 assert.deepEqual(spots.map(o=>o.angle),standardAngles)
 assert.ok(spots.every(o=>!o.castShadow))
 photoFinish(paint,vr,'launcher')
 assert.deepEqual(source(paint),normal)
 for(const [i,o] of parts.entries())assert.equal(o.geometry,stock[i])
 vehicle.finish(true)
 for(const [i,o] of parts.entries())assert.equal(o.geometry,cut[i])
}finally{
 for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d)
 else delete globalThis[k]
}
console.log('PASS cinematic airframe, launcher, metal, masonry, remote and tour isolation')
