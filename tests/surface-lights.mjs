import assert from 'node:assert/strict'
import {Mesh,Plane,BoxGeometry,Group,Scene,SpotLight,PerspectiveCamera} from 'three'
import {roverLights} from '../src/rover-view.mjs'
import {surfaces} from '../src/surface.mjs'
import {prepareView} from '../src/prepare-view.mjs'
import {preset} from '../src/graphics.mjs'

const scene=new Scene(),fleet=[],setLights=roverLights(scene)
function count(expected,desktop=true){
 setLights(fleet,desktop)
 const lamps=[]
 scene.traverseVisible(o=>{if(o.isSpotLight)lamps.push(o)})
 assert.equal(lamps.length,expected)
 const on=fleet.flatMap(({o,beam,task})=>o.visible?[beam,task]:[]).filter(l=>l.intensity)
 assert.deepEqual(lamps.filter(l=>l.intensity).map(l=>l.id),on.map(l=>l.id))
}
count(4)
for(let i=0;i<5;i++){
 const o=new Group(),beam=new SpotLight(0xffffff,0),task=new SpotLight(0xffaaaa,0)
 o.add(beam,task)
 scene.add(o)
 fleet.push({o,beam,task})
 if(i<4)(i%2?beam:task).intensity=i+1
 count(4)
}
// Switch to a later collector. Keep the rig steady even when more than
// two vehicles are moving, and never hide a beam switched on manually.
fleet[1].beam.intensity=0
fleet[4].task.intensity=1
count(4)
fleet[4].beam.intensity=1
count(5)
fleet[4].task.intensity=0
count(5)
count(10,false)
count(5)
for(const f of fleet.slice(1))f.o.visible=false
count(2,false)
count(5)

// Exercise both actual clipped printer materials with the preparation
// pass. The initial frame has no in-progress job or installed workshop.
const saved=['__QA__','__TEXTURES__','__VISIBILITY__'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
try{
 Object.assign(globalThis,{__QA__:false,__TEXTURES__:{},__VISIBILITY__:{}})
 const plane=new Plane(),kit=surfaces({value:1},plane)
 kit.detail(3,2,preset('cinematic'))
 const prints=kit.printMaterials(),compiled=[]
 assert.equal(prints.length,2)
 for(const [i,name] of ['frame','belt'].entries()){
  const part=new Mesh(new BoxGeometry())
  kit.bind(name,[part],true)
  assert.equal(part.material,prints[i])
  assert.equal(part.material.clippingPlanes[0],plane)
  part.frustumCulled=false
  scene.add(part)
 }
 const driver={
  clippingPlanes:[],autoClear:true,info:{programs:[]},getRenderTarget(){},setRenderTarget(){},render(){},
  properties:{get:()=>({currentProgram:{}})},getContext:()=>({fenceSync:()=>null}),
  compile(batch,camera,rig){
   assert.deepEqual(this.clippingPlanes,[plane])
   assert.equal(rig.children.filter(c=>c.isSpotLight).length,5)
   batch.traverse(o=>compiled.push(o.material))
  }
 }
 const job=prepareView(driver)
 job.collect(scene,new PerspectiveCamera(),null)
 for(const _ of job.submit()){}
 assert.deepEqual(new Set(compiled),new Set(prints))
 assert.deepEqual(driver.clippingPlanes,[])
 assert.equal(driver.autoClear,true)
}finally{
 for(const [key,d] of saved)if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key]
}
console.log('Rover lamp allocation and prelinked clipped printer materials OK')
