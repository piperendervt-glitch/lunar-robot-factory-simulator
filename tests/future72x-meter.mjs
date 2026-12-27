import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector3,FloatType} from 'three'
import {meterSize} from '../src/exposure.mjs'
import {sensor} from '../src/sensor.mjs'

// Use the actual sensor state machine and inspect the render passes.
// Driver measurements also compare all four floats against the CPU path.
const was=globalThis.__QA__
globalThis.__QA__=true
try{
 const camera=new PerspectiveCamera(60,16/9,.055,13000),world=new Scene()
 const beam=new Vector3(0,0,1)
 camera.userData.maxFilmGain=512
 Object.assign(world.userData,{lunarGround:true,lensHood:true,meterEntry:true})
 let frame,output,read=0,async=0,counts=0,bins,prior,reduce=0
 let fences=0,signal
 const gl={
  SYNC_GPU_COMMANDS_COMPLETE:1,SYNC_FLUSH_COMMANDS_BIT:2,TIMEOUT_EXPIRED:3,WAIT_FAILED:4,
  fenceSync(mode){assert.equal(mode,1);return ++fences},flush(){},bindBuffer(){},
  clientWaitSync(sync,flags,timeout){assert.deepEqual([sync,flags,timeout],[fences,2,0]);return 5},
  deleteSync(){signal()}
 }
 const renderer={
  xr:{isPresenting:false},extensions:{has:()=>true},autoClear:true,autoClearColor:true,
  setRenderTarget(t){frame=t},getDrawingBufferSize:s=>s.set(1920,1080),
  getClearColor(c){return c.set(0)},getClearAlpha:()=>1,setClearColor(){},
  getContext:()=>gl,
  readRenderTargetPixels(t,x,y,w,h,bytes){
   read++
   if(w===1){assert.equal(t,prior.renderTarget);bytes.set([2,5,3,6])}
   else bytes.fill(190)
  },
  async readRenderTargetPixelsAsync(t,x,y,w,h,bytes){async++;bytes.fill(190)},
  render(mesh){
   const u=mesh.material?.uniforms
   if(!u)return
   if(mesh.isPoints){
    counts++
    assert.deepEqual([frame.width,frame.height,frame.texture.type],[256,1,FloatType])
    assert.equal(mesh.geometry.attributes.position.count,meterSize[0]*meterSize[1])
    bins=frame.texture
   }else if(u.bins){
    assert.equal(u.bins.value,bins)
    assert.equal(u.ceiling.value,9)
    assert.equal(u.first.value,!reduce)
    if(reduce)assert.equal(u.prior.value,prior)
    assert.notEqual(frame.texture,u.prior.value)
    assert.deepEqual([frame.width,frame.height],[1,1])
    prior=frame.texture
    reduce++
   }else if(!frame)output=u
  }
 }
 const detector=sensor(renderer)
 const draw=(dt,manual=false)=>detector.draw(world,camera,beam,1,dt,{graphics:{level:'high',aa:0}},manual)
 draw(0)
 world.userData.meterEntry=false
 for(let i=0;i<30;i++){
  const before=fences
  draw(.025)
  if(before!==fences){
   assert.equal(reduce,before)
   await new Promise(resolve=>{signal=resolve})
  }
 }
 assert.deepEqual([read,async,counts,reduce],[1,0,7,7])
 assert.equal(output.readings.value,prior)
 assert.ok(Math.abs(output.sinceReading.value-.05)<1e-10)
 draw(.1,true)
 assert.equal(read,3) // one exposure handoff and one current card
 assert.equal(output.sinceReading.value,-1)
 assert.equal(output.readings.value,null)
 world.userData.lensHood=false
 draw(.11)
 assert.equal(async,1)
 assert.equal(counts,7)
}finally{
 if(was===undefined)delete globalThis.__QA__
 else globalThis.__QA__=was
}
console.log('PASS live tour metering, cadence, history, reference and ordinary play')
