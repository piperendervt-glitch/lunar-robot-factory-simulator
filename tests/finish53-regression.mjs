import assert from 'node:assert/strict'
import {Mesh,PerspectiveCamera,Scene,ShaderLib,Vector3} from 'three'
import {Projector} from 'three/addons/renderers/Projector.js'
import {model,pack} from '../src/assemblies.mjs'
import {stain} from '../src/deposition.mjs'
import {levels,manualLevels,photoOptions,preset} from '../src/graphics.mjs'
import {plant} from '../src/hardware.mjs'
import {nearLight} from '../src/photo-light.mjs'
import {roverRig} from '../src/rover-view.mjs'
import {writeMission} from '../src/save.mjs'
import {init,SAVE_VERSION} from '../src/sim.mjs'
import {surfaces} from '../src/surface.mjs'
import {attachCharts} from '../src/surface-chart.mjs'

// Full preset snapshots at aaca0202, independent of property order.
assert.deepEqual(levels,['low','medium','high','ultra'])
assert.deepEqual(manualLevels,[...levels,'photoreal','vr'])
// Request 52 adds one switch to the snapshot. All earlier keys, their order
// and values, and the lower-tier draw and program expectations stay fixed.
assert.deepEqual(photoOptions,['solarDisc','indirectAO','screenBounce','particulate','photoFinish','specularAA','localSky','microRelief','weathering','rayTracing'])
const low={filmTone:false,scale:65,cap:30,shadow:0,distance:80,soft:false,ao:false,bounce:false,earth:true,texture:0,
 density:0,reach:4,particles:25,stars:1000,galaxy:false,bloom:false,aa:0,dof:false,grain:false,adaptive:false,stats:false}
const medium={...low,scale:85,cap:60,shadow:1,distance:240,ao:true,bounce:true,texture:1,density:1,
 reach:8,particles:50,stars:4000,galaxy:true,bloom:true,aa:1}
const high={...medium,scale:100,shadow:2,distance:600,soft:true,texture:2,density:2,reach:14,particles:75,stars:9096,aa:4}
const ultra={...high,scale:135,cap:0,shadow:3,distance:800,density:3,reach:24,particles:100}
// 1920 x 1080 without supersampling since ray tracing shares the frame. Averaged over time.
const photoreal={...ultra,scale:100,bloom:false,aa:8}
const vr={...low,scale:80,cap:0,stars:0,particles:0,stats:true}
for(const [level,settings] of Object.entries({low,medium,high,ultra,photoreal,vr})){
 const switches=Object.fromEntries(photoOptions.map(k=>[k,level==='photoreal']))
 assert.deepEqual(preset(level),{level,preset:level,...settings,...switches})
}
console.log('PASS 53 · graphics ladder, manual profiles and all preset fields')

// Exercise the CPU projection of an equipped rover, a machine and a frame.
// Each visible opaque single-material triangle mesh costs exactly one draw
// per pass. The browser checks measure the actual GPU calls with scenery.
const world=init(),rover=world.rovers[0]
function save(){
 let bytes
 writeMission(text=>{bytes=Buffer.from(text)},world)
 return bytes
}
const before=save()
assert.equal(SAVE_VERSION,40)
assert.equal(world.v,40)
const camera=new PerspectiveCamera(50,16/9,.1,30)
camera.position.set(2,-5,3)
camera.lookAt(0,0,.4)
const projector=new Projector()
let draws
function draw(scene,camera){
 const {objects}=projector.projectScene(scene,camera,false,false)
 for(const {object:o} of objects){
  assert.ok(o.isMesh&&!Array.isArray(o.material)&&!o.material.transparent&&!o.material.transmission)
  assert.ok(o.geometry.attributes.position.count>0)
  const key=o.material.customProgramCacheKey()
  draws[key]=(draws[key]||0)+1
 }
}
const render=nearLight({shadowMap:{},getRenderTarget:()=>null,setRenderTarget(){},render:draw})
globalThis.__QA__=false
globalThis.__TEXTURES__={}
globalThis.__VISIBILITY__={}
try{
 const rig=surfaces({value:0},null)
 const frame=rig.assembly('frame')
 frame.position.x=-1.5
 for(const g of [preset('photoreal'),{...preset('photoreal'),photoFinish:false},...levels.map(k=>preset(k)),preset('vr')]){
  rig.detail(g.density,g.texture,g)
  const scene=new Scene()
  scene.userData.groundFlux=1
  const car=rig.build(()=>model('rover',rig.metal))
  const make=(parent,fn)=>{
   const o=new Mesh(rig.build(()=>pack(fn)),rig.metal)
   parent.add(o)
   return o
  }
  scene.add(car,frame)
  make(scene,()=>plant('fab')).position.x=1.5
  const {shell,wrist}=roverRig(car,make)(rover,new Vector3(1,0,0))
  stain(shell.geometry,'rover',rover)
  stain(wrist.geometry,'scoop',rover)
  for(const wheel of car.parts.wheels)stain(wheel.geometry,'wheel',rover)
  if(g.photoFinish)scene.traverseVisible(o=>{
   if(o.material?.isMeshPhysicalMaterial)attachCharts(o.geometry)
  })
  draws={}
  render(scene,camera,g,1920,1080,()=>{
   rig.metal.onBeforeCompile({...ShaderLib.physical,uniforms:{}})
   draw(scene,camera)
  })
  // A near-light prepass exists only for the two photoreal cases. The
  // reduced frame uses the regular metal material on low and VR.
  const expected=g.level==='photoreal'
   ?{[g.photoFinish?'metal-finish-paint3':'metal-finish-paint2']:20,ceramic:2}
   :g.density?{metal:10,ceramic:1}:{metal:11}
  assert.deepEqual(draws,expected,g.level)
  assert.deepEqual(save(),before,g.level)
 }
}finally{
 delete globalThis.__TEXTURES__
 delete globalThis.__VISIBILITY__
 delete globalThis.__QA__
}
console.log('PASS 53 · projected hardware draws by program key and byte-identical v40 mission across finish changes')
