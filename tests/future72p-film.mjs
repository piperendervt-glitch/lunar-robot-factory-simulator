import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {sampleProjection,sensor} from '../src/sensor.mjs'

const camera=new PerspectiveCamera(60,16/9,.055,13000)
const original=camera.projectionMatrix.clone(),eye=camera.matrixWorld.clone()
// 1/4 px right, 3/8 px below centre. An unmoved point on the optical
// axis consequently shifts left 1/4 px and up 3/8 px.
const clear=sampleProjection(camera,1920,1080,{x:.25,y:-.375})
const p=new Vector3(0,0,-1).project(camera)
assert.equal(p.x*960,-.25)
assert.equal(p.y*540,.375)
const product=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.projectionMatrixInverse)
assert.ok(product.elements.every((x,i)=>Math.abs(x-(i%5?0:1))<1e-12))
clear()
assert.ok(original.equals(camera.projectionMatrix)&&eye.equals(camera.matrixWorld))
assert.throws(()=>sampleProjection(camera,1920,1080,{x:NaN}),RangeError)

let reads=0,screen,last,phase
const renderer={
 xr:{isPresenting:false},capabilities:{maxSamples:4},
 getDrawingBufferSize:s=>s.set(1920,1080),
 setRenderTarget(t){screen=t},
 readRenderTargetPixels(t,x,y,w,h,data){reads++;data.fill(192)},
 render(mesh){
  if(!mesh.material)return
  const u=mesh.material.uniforms
  if(u.jitter)phase=u.jitter.value.toArray()
  if(!screen)last=u
 }
}
const old=globalThis.__QA__
globalThis.__QA__=true
try{
 const world=new Scene(),detector=sensor(renderer),beam=new Vector3(0,0,1)
 Object.assign(world.userData,{lensHood:true,lunarGround:true})
 camera.userData.moving=[]
 for(const [level,aa] of [['high',4],['photoreal',8]]){
  const options={graphics:{level,aa}}
  const draw=()=>detector.draw(world,camera,beam,1,1/96,options,true)
  const meter=draw()
  assert.ok(last.picture.value.isTexture)
  draw()
  assert.notDeepEqual(phase,[0,0])
  const before=reads
  options.filmSample={x:-.4375,y:.4375}
  const first=draw()
  assert.equal(reads,before+1)
  assert.ok(last.frame.value.isTexture)
  for(const x of [-.3125,.0625,.4375]){
   options.filmSample={x,y:.4375,hold:true}
   const held=draw()
   assert.equal(held.ev,first.ev)
   assert.equal(held.printEV,first.printEV)
   assert.equal(reads,before+1)
   assert.ok(camera.projectionMatrix.equals(original))
  }
  assert.ok(Number.isFinite(meter.ev))
 }
}finally{globalThis.__QA__=old}
console.log('PASS pixel offsets, projection restoration, developed image, fixed exposure in both tour qualities')
