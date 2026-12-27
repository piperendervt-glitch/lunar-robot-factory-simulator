import assert from 'node:assert/strict'
import * as T from 'three'
import {tourShadowCache} from '../src/future-shadow.mjs'

// Four columns in the distant window. Simulate the depth test as well
// as the packed colour a receiver will read. The truck moves behind
// the wall before entering an empty column and exposing the old one.
const scene=new T.Scene(),camera=new T.PerspectiveCamera()
const near=new T.DirectionalLight(),far=new T.DirectionalLight()
for(const light of [near,far]){
 scene.add(light,light.target)
 light.position.set(0,0,5)
 light.castShadow=true
 light.shadow.map=new T.WebGLRenderTarget(4,1)
}
tourShadowCache(scene,near,far)
function box(name,x,z){
 const mesh=new T.Mesh(new T.BoxGeometry(.25,.25,.25),new T.MeshStandardMaterial())
 mesh.name=name
 mesh.position.set(x,0,z)
 mesh.castShadow=true
 scene.add(mesh)
 return mesh
}
const wall=box('wall',1,1),tower=box('tower',3,2),truck=box('truck',0,0)
const props=new WeakMap()
function get(target){
 if(!props.has(target))props.set(target,{__webglFramebuffer:{depth:[],colour:[]}})
 return props.get(target)
}
let src,dst,passes,copies,pairs
const gl={
 READ_FRAMEBUFFER:8,NEAREST:4,COLOR_BUFFER_BIT:1,DEPTH_BUFFER_BIT:2,
 bindFramebuffer(kind,target){assert.equal(kind,this.READ_FRAMEBUFFER);src=target},
 blitFramebuffer(...args){
  assert.deepEqual(args,[0,0,4,1,0,0,4,1,3,4])
  copies++
  dst.depth=src.depth.slice()
  dst.colour=src.colour.slice()
 }
}
function render(lights,world,eye){
 if(lights.length===2)pairs++
 for(const light of lights){
  const s=light.shadow
  if(!s.autoUpdate)continue
  dst=get(s.map).__webglFramebuffer
  dst.colour=Array(4).fill('.')
  dst.depth=Array(4).fill(-Infinity)
  s.updateMatrices(light)
  const draws=[]
  world.traverseVisible(o=>{
   if(!o.geometry||!o.castShadow||!o.layers.test(eye.layers)||!s.getFrustum().intersectsObject(o))return
   const {x,z}=o.position
   draws.push(o.name)
   if(z>=dst.depth[x]){dst.depth[x]=z;dst.colour[x]=o.name[0]}
  })
  if(light===far)passes.push(draws.join(','))
  else if(world.children.includes(tower))assert.ok(draws.includes('tower'))
 }
}
const renderer={shadowMap:{enabled:true,autoUpdate:true,render},xr:{isPresenting:false},
 properties:{get},getContext:()=>gl}
function draw(expected){
 passes=[];copies=pairs=0
 scene.updateMatrixWorld()
 scene.onBeforeRender(renderer,scene,camera)
 renderer.shadowMap.render([near,far],scene,camera)
 scene.onAfterRender(renderer,scene,camera)
 assert.equal(renderer.shadowMap.render,render)
 assert.equal(pairs,1)
 assert.equal(get(far.shadow.map).__webglFramebuffer.colour.join(''),expected)
 assert.equal(copies,Number(!!passes.length))
 for(const mesh of [wall,tower,truck])assert.ok(mesh.castShadow)
 return passes
}
draw('tw.t')
truck.position.x=1
draw('.w.t')
truck.position.x=2
assert.deepEqual(draw('.wtt'),['truck'])
assert.deepEqual(draw('.wtt'),[])
truck.position.x=1
truck.position.z=3
assert.deepEqual(draw('.t.t'),['truck'])
truck.visible=false
assert.deepEqual(draw('.w.t'),[''])
truck.visible=true
draw('.t.t')
wall.visible=false
assert.equal(draw('.t.t').length,2)
truck.visible=false
draw('...t')
const beam=box('beam',1,2)
draw('.b.t')
beam.geometry.attributes.position.needsUpdate=true
draw('.b.t')
far.position.x+=.25
assert.equal(draw('.b.t').length,2)
far.shadow.map.dispose()
far.shadow.map=new T.WebGLRenderTarget(4,1)
assert.equal(draw('.b.t').length,2)
renderer.xr.isPresenting=true
truck.visible=true
assert.deepEqual(draw('.t.t'),['truck'])
far.shadow.autoUpdate=false
truck.position.x=2
assert.deepEqual(draw('.t.t'),[])
far.shadow.autoUpdate=true
assert.deepEqual(draw('.btt'),['truck'])
console.log('PASS distant solar background, moving depth, vacated columns, layer changes and XR')
