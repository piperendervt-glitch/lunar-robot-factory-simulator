import * as T from 'three'

// Capture the visible draws while the mirror masks, camera, environment
// and light rig are in place. Both linear passes use the same programs.
// Do not clone geometries or detach anything from the live scene.
export function prepareView(renderer){
 const passes=[]
 function collect(scene,camera,target){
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
   if(!o.material.isMeshStandardMaterial&&renderer.properties.get(o.material).currentProgram?.isReady())return
   if(o.frustumCulled&&!(o.isSprite?frustum.intersectsSprite(o):frustum.intersectsObject(o)))return
   if(o.material.clippingPlanes?.length)clipped.push(o)
   else batch.push(o)
  })
  passes.push({rig,camera,target,batch,clipped})
 }
 // Submit a few new links together. Filling every compiler thread at
 // once can deprive Chrome's compositor of frames even with KHR enabled.
 // Cached objects go straight through without a per-batch frame delay.
 function batchOf({rig,camera,target},objects,clip){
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
 function* submit(){
  const initial=renderer.info.programs.length
  for(const pass of passes)for(const objects of [pass.batch,pass.clipped]){
   while(objects.length){
    const programs=batchOf(pass,objects,objects===pass.clipped)
    for(const p of programs)while(p.program&&!p.isReady())yield
    // ANGLE can still spend tens of milliseconds on the first uniform
    // query after completion. Spread reflection over successive frames.
    let start=performance.now()
    for(const p of programs){
     if(p.program)p.getUniforms()
     if(performance.now()-start>8){yield;start=performance.now()}
    }
   }
  }
  return renderer.info.programs.length!==initial
 }
 return {collect,submit}
}
