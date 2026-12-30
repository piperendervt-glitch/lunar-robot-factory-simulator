import * as T from 'three'
import {made} from './loading.mjs'

// Capture the visible draws while the mirror masks, camera, environment
// and light rig are in place. Both linear passes use the same programs.
// Do not clone geometries or detach anything from the live scene.
// `around` also takes what lies outside the camera's view.
export function prepareView(renderer,around=false){
 const passes=[]
 function collect(scene,camera,target,additional=[]){
  scene.updateMatrixWorld()
  if(!camera.parent)camera.updateMatrixWorld()
  const frustum=new T.Frustum().setFromProjectionMatrix(
   new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const batch=[],clipped=[],rig=new T.Scene()
  // The launcher payload is detached again when the camera pass ends.
  // Retain the lights that were actually present during this pass.
  rig.environment=scene.environment
  rig.fog=scene.fog
  scene.traverseVisible(o=>{
   if(o.isLight)rig.children.push(o)
   if(!o.material||!o.layers.test(camera.layers)||o.material.visible===false)return
   // Unlit sky and particle programs do not depend on the light count.
   if(!o.material.isMeshStandardMaterial){
    const last=renderer.properties.get(o.material).currentProgram
    if(last?.program&&last.isReady())return
   }
   if(!around&&o.frustumCulled&&!(o.isSprite?frustum.intersectsSprite(o):frustum.intersectsObject(o)))return
   if(o.material.clippingPlanes?.length)clipped.push(o)
   else batch.push(o)
  })
  // Optional imminent LODs use the same lights, with no change to
  // their visibility, transforms or parentage in the live scene.
  if(additional.length){
   const queued=new Set(batch)
   for(const o of additional)if(!queued.has(o)){queued.add(o);batch.push(o)}
  }
  passes.push({rig,camera,target,batch,clipped})
 }
 // Submit a few new links together. Filling every compiler thread at
 // once can deprive Chrome's compositor of frames even with KHR enabled.
 // In XR even cached draws can hold the compositor up. Bound each
 // slice independently of how many new programs Three actually links.
 function batchOf({rig,camera,target},objects,clip,paced){
  const deadline=paced?performance.now()+4:Infinity
  const left=objects.length
  const previous=renderer.getRenderTarget(),programs=new Set()
  const first=renderer.info.programs.length
  const remember=m=>{
   const state=renderer.properties.get(m)
   programs.add(state.currentProgram)
   // An interrupted request may have cached both faces before either
   // was ready. Only the front is current when compile() returns.
   if(m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass)
    for(const p of state.programs.values())programs.add(p)
  }
  // Flat traversal avoids counting lamps parented to a mesh twice.
  // r180 compileAsync polls only the last program for each material.
  // Here the same metal can be instanced or not, in two environments.
  const batch={
   traverseVisible(){},
   traverse(fn){
    while(objects.length&&renderer.info.programs.length-first<5){
     const o=objects.pop()
     fn(o)
     if(Array.isArray(o.material))o.material.forEach(remember)
     else remember(o.material)
     if(paced&&(left-objects.length>=96||performance.now()>=deadline))break
    }
   }
  }
  try{
   renderer.setRenderTarget(target)
   if(!clip)renderer.compile(batch,camera,rig)
   else{
    // r180 compile() inherits the last plane count. Both printers use
    // one local plane. Establish that count with an empty offscreen pass.
    const empty=new T.Scene(),planes=renderer.clippingPlanes,clear=renderer.autoClear
    try{
     renderer.autoClear=false
     renderer.clippingPlanes=objects[0].material.clippingPlanes
     renderer.render(empty,camera)
     renderer.compile(batch,camera,rig)
    }finally{
     renderer.clippingPlanes=planes
     renderer.render(empty,camera)
     renderer.autoClear=clear
    }
   }
  }finally{renderer.setRenderTarget(previous)}
  return programs
 }
 function* submit(prepareSurfaces,queueTogether=false){
  const initial=renderer.info.programs.length
  const pending=new Set()
  const total=passes.reduce((n,p)=>n+p.batch.length+p.clipped.length,0)
  // A link counts half when it is sent off and half when it is back.
  let sent=0,most=1
  const tell=()=>{most=Math.max(most,pending.size);made('light',sent*(2-pending.size/most),2*total)}
  // pop() the longest links first. A lander uses two projection sets.
  // Submit the long pressure-shell, deck and walking-suit links in
  // the first XR batch, while later rooms and skins are being built.
  const xr=renderer.xr?.isPresenting
  const paced=around&&xr&&!queueTogether
  const weight=o=>xr&&o.material?.userData?.head?5:
   xr&&o.geometry?.attributes.lockChart&&o.material?.isMeshStandardMaterial?6:
   o.isInstancedMesh&&o.material?.userData?.hardware?4:
   o.geometry?.attributes.reference1?3:o.geometry?.attributes.reference0?2:
   o.material?.userData?.hardware&&o.material.isMeshPhysicalMaterial?1:0
  // A program that reports itself linked still has the rest of the queue
  // before its answers, and asking stops the page until they come. With
  // forty links in flight that was eight seconds. Wait for the end of the
  // queue first, then ask.
  function* drained(){
   const gl=renderer.getContext(),fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   if(!fence)return
   try{
    gl.flush()
    while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){tell();yield}
   }finally{gl.deleteSync(fence)}
  }
  function* finishBatch(){
   if(pending.size)yield* drained()
   while(pending.size){
    const start=performance.now()
    for(const p of pending){
     if(p.program&&!p.isReady())continue
     // Reflection can still block after ANGLE reports completion.
     if(p.program)p.getUniforms()
     pending.delete(p)
     if(performance.now()-start>8)break
    }
    tell()
    if(pending.size)yield
   }
  }
  for(const pass of passes)for(const objects of [pass.batch,pass.clipped]){
   objects.sort((a,b)=>weight(a)-weight(b))
   while(objects.length){
    const before=renderer.info.programs.length,left=objects.length
    for(const p of batchOf(pass,objects,objects===pass.clipped,paced))pending.add(p)
    sent+=left-objects.length;tell()
    // Keep independent links in flight while ANGLE compiles the larger
    // material programs. Still give the compositor a frame between bursts.
    if(!queueTogether&&(renderer.info.programs.length!==before||paced&&objects.length))yield
   }
  }
  if(prepareSurfaces)yield* prepareSurfaces()
  yield* finishBatch()
  return renderer.info.programs.length!==initial
 }
 return {collect,submit}
}
