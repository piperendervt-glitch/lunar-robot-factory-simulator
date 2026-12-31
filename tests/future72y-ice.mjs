import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {DataUtils,Scene,ShaderLib,Vector3} from 'three'
import {init} from '../src/sim.mjs'
import {NEAR_ICE,excavate,ground} from '../src/terrain.mjs'
import {preset} from '../src/graphics.mjs'
import {photoSoil} from '../src/photo-soil.mjs'
import {photoFlag} from '../src/photo-light.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {seenUtc,setSeen} from '../src/future-date.mjs'
import {excursionDesk} from '../src/future-ui.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {firedRoad} from '../src/future-road.mjs'
import {opticalBeds} from '../src/future-beds.mjs'
import {footprint} from '../src/future-apron-light.mjs'

// Expose the game's private ground constructor in a separate module
// instance. Skip image loading and the asynchronous soil tile worker.
// Keep both onBeforeCompile paths, their real shadow maps and uniforms.
const url=new URL('../src/view.mjs?ice72y',import.meta.url)
const hook=registerHooks({load(name,context,next){
 const result=next(name,context)
 if(name!==url.href)return result
 const source=Buffer.from(result.source).toString('utf8')
  .replace('new T.TextureLoader().load(name)','new T.Texture()')
  .replace('const layers=strata()','const layers={value:new T.DataArrayTexture()}')
 return {...result,source:source+'\nexport {landscape}\n'}
}})
let landscape
try{({landscape}=await import(url))}finally{hook.deregister()}

// A screen entry and Escape go through the same desk as a live visit.
// As in the game the mission keeps its own scene and terrain material.
const output={style:{},remove(){}}
const globals={__QA__:false,window:{addEventListener(){}},document:{
 getElementById:()=>({}),createElement:()=>output,body:{append(){}}}}
const saved=Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
const previousDay=seenUtc()
function link(material){
 const shader={...ShaderLib.standard,uniforms:{},defines:material.defines}
 material.onBeforeCompile(shader)
 return shader
}

// The receiver is at the crater centre. Compare the actual half-float
// height field to the top of the solar disc at the shader's 36 distances.
function blocked(shader,w){
 const {uBasin,uBeam}=shader.uniforms
 const {x,y,z,w:spread}=uBeam.value
 assert.deepEqual([x,y,z],[w.sun.x,w.sun.y,w.sun.z])
 assert.ok(spread>.004)
 const {width,height,data}=uBasin.value.image
 assert.deepEqual([width,height],[201,201])
 const at=(a,b)=>DataUtils.fromHalfFloat(data[a+b*width])
 const bottom=ground(NEAR_ICE.x,NEAR_ICE.y,w)
 assert.ok(Math.abs(at(100,100)-bottom)<.002)
 let horizon=-Infinity
 for(let d=1;d<=36;d++){
  const u=100+2*d*x,v=100+2*d*y,i=Math.floor(u),j=Math.floor(v)
  const row=k=>(1-u+i)*at(i,k)+(u-i)*at(i+1,k)
  const h=(1-v+j)*row(j)+(v-j)*row(j+1)
  horizon=Math.max(horizon,(h-bottom-.025)/d)
 }
 assert.ok(horizon>z+spread,'rim must hide the whole Sun')
 return horizon
}

try{
 Object.assign(globalThis,globals)
 const w=init(),g=preset('photoreal')
 const play=landscape(new Scene()),terrain=play.terrain.material
 photoSoil(terrain)(g)
 photoFlag(terrain,'PHOTO_TILES',true)
 const before=link(terrain),key=terrain.customProgramCacheKey()
 play.basin.update(w,NEAR_ICE,g.soft)
 const horizon=blocked(before,w)
 const map=before.uniforms.uBasin.value,version=map.version
 const entry={x:plan.airlock.x-5,y:plan.airlock.y+1.65}
 // Leave the working area to ensure return requires reactivation.
 play.basin.update(w,entry,g.soft)
 assert.equal(before.uniforms.uBeam.value.w,0)
 const road=landscape(new Scene(),futureGround,entry)
 const tour=road.terrain.material
 const beds=opticalBeds()
 // The road shader only needs the highland texture object for binding.
 beds.hills=new Uint8Array(2048*2048*4)
 firedRoad(road.terrain,plan,new Vector3().copy(lunarSky(plan.utc)),{bind(){}},
  new Float32Array(footprint.w*footprint.h),beds)
 assert.notEqual(tour.customProgramCacheKey(),key)
 let visit,returned=false
 const view={preload(){},*prepare(u,g,ready){ready()},draw(u){
  photoSoil(tour)(u.graphics)
  photoFlag(tour,'PHOTO_TILES',true)
  photoFlag(tour,'BROAD_BANKS',true)
  visit=link(tour)
 }}
 const desk=excursionDesk({D:s=>s},{excursion:()=>view},{},()=>{},()=>{returned=true},()=>g)
 await desk.action()
 await desk.action('flat')
 assert.ok(desk.entered&&visit.uniforms.highlands.value.isTexture)
 assert.match(visit.fragmentShader,/uniform sampler2D highlands;/)
 assert.doesNotMatch(visit.fragmentShader,/uBasin|ridgeDisc/)
 assert.ok(!visit.uniforms.uBasin&&!visit.uniforms.uBeam)
 desk.key({code:'Escape',preventDefault(){}})
 assert.ok(returned&&!desk.active&&!desk.entered)
 const released=new Set()
 for(const k of ['routeBed','highlands','earlyBed','bankHorizon','uRelief']){
  visit.uniforms[k].value.addEventListener('dispose',()=>released.add(k))
 }
 tour.dispose()
 assert.equal(released.size,5,'release uniform textures on the retired visit')
 assert.equal(terrain.customProgramCacheKey(),key)
 assert.equal(map.version,version)
 // A cached program must see the reactivated beam. A fresh program
 // must get the same texture and follow subsequent excavation too.
 play.basin.update(w,NEAR_ICE,g.soft)
 assert.equal(blocked(before,w),horizon)
 const after=link(terrain)
 assert.equal(after.fragmentShader,before.fragmentShader)
 assert.match(after.fragmentShader,/directLight\.color\*=min\(solarVisibility\(\),ridgeDisc\(vWorld\)\)/)
 assert.equal(after.uniforms.uBasin.value,map)
 assert.equal(after.uniforms.uBeam.value,before.uniforms.uBeam.value)
 assert.ok(!after.uniforms.highlands)
 excavate(w,{...NEAR_ICE},85,.9)
 play.basin.update(w,NEAR_ICE,g.soft)
 assert.ok(map.version>version)
 const deeper=blocked(after,w)
 assert.ok(deeper>horizon)
 console.log('PASS 72y mission ice shadow after Escape, before and after excavation',horizon,deeper)
}finally{
 setSeen(previousDay)
 for(const [key,d] of saved)if(d)Object.defineProperty(globalThis,key,d)
 else delete globalThis[key]
}
