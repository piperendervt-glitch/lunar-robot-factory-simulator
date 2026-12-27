import {Matrix4} from 'three'

// Keep the wide projection's stationary casters separately. Newcomers
// join the live pass immediately. If a stationary caster moves, changes
// cut or disappears, rebuild the background before drawing this frame.
export function sunLayers(scene,light,identical){
 const {shadow,target}=light,entries=new WeakMap(),fixed=[],live=[]
 const aim=new Matrix4(),pose=new Matrix4(),projection=new Matrix4()
 let pass=0,previous,count=0,background
 function reset(){
  previous?.removeEventListener('dispose',reset)
  previous=null
  background?.dispose()
  background=null
 }
 function select(camera){
  const map=shadow.map
  if(previous&&previous!==map)reset()
  const shifted=previous!==map||!pose.equals(light.matrixWorld)||!aim.equals(target.matrixWorld)||
    !projection.equals(shadow.camera.projectionMatrix)
  if(shifted){
   aim.copy(target.matrixWorld)
   pose.copy(light.matrixWorld)
   projection.copy(shadow.camera.projectionMatrix)
   shadow.updateMatrices(light)
   previous=map
  }
  const view=shadow.getFrustum()
  let rebuild=shifted||!background,changed=rebuild
  const last=fixed.length
  pass++
  fixed.length=live.length=0
  scene.traverseVisible(o=>{
   if(!o.castShadow||!o.geometry||(!o.material?.visible&&!Array.isArray(o.material))||
      !o.layers.test(camera.layers)||o.frustumCulled&&!view.intersectsObject(o))return
   let entry=entries.get(o)
   if(!entry)entries.set(o,entry={matrix:new Matrix4()})
   const same=identical(o,entry)
   const present=entry.pass===pass-1
   if(!present||!same)changed=true
   // The road and stones publish fresh positions while the survey
   // advances. Keep them live even during gaps between uploads.
   const a=o.geometry.attributes
   if(shifted||!background){
    // Reconsider a formerly moving object only after the grid moves.
    // This keeps a parked machine or an earlier cut of a whole hall
    // from permanently bloating the list of moving casters.
    entry.fixed=!o.isSkinnedMesh&&!a.disturbed&&!a.bed&&!!entry.geometry&&(!entry.pass||same)
   }else if(!present||!same)entry.fixed=false
   entry.pass=pass
   if(entry.fixed)fixed.push(o)
   else live.push(o)
  })
  if(last!==fixed.length)changed=rebuild=true
  if(count!==fixed.length+live.length)changed=true
  count=fixed.length+live.length
  return {rebuild,changed}
 }
 // WebGLShadowMap clears each map before updating its camera. Restore
 // both the packed colour *and* the hardware depth at that boundary.
 // Keeping only packed colour would let a moving train shine through
 // a nearer wall. Both attachments come from identical render targets.
 function restore(renderer){
  const gl=renderer.getContext(),map=shadow.map,w=map.width,h=map.height
  const src=renderer.properties.get(background).__webglFramebuffer
  const dst=renderer.properties.get(map).__webglFramebuffer
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,src)
  try{
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
  }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,dst)}
 }
 function draw(renderer,render,lights,world,camera,rebuild){
  const map=shadow.map,update=shadow.updateMatrices
  if(rebuild){
   if(!background){
    background=map.clone()
    map.addEventListener('dispose',reset)
   }
   for(const o of live)o.castShadow=false
   shadow.map=background
   try{render([light],world,camera)}
   finally{
    shadow.map=map
    for(const o of live)o.castShadow=true
   }
  }
  // Keep the near window's full caster set until that pass completes.
  // Only the last light can use the restored wide depth instead.
  shadow.updateMatrices=()=>{
   restore(renderer)
   for(const o of fixed)o.castShadow=false
  }
  try{render(lights,world,camera)}
  finally{
   shadow.updateMatrices=update
   for(const o of fixed)o.castShadow=true
  }
 }
 return {select,reset,draw}
}
