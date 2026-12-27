import {Matrix4,VSMShadowMap} from 'three'

// The two windows can have different moving casters. A train moving
// outside the narrow window need not invalidate the wheel shadows in it.
// Compare the exact poses after world matrices update, before Three draws
// the depth maps. Any projection change takes the ordinary render path.
function poses(o,entry){
 let same=true
 if(o.isSkinnedMesh){
  const joints=o.skeleton.bones
  if(entry.rig!==o.skeleton){
   entry.rig=o.skeleton
   entry.joints=joints.map(()=>new Matrix4())
   same=false
  }
  for(let i=0;i<joints.length;i++){
   const matrix=joints[i].matrixWorld
   if(!entry.joints[i].equals(matrix)){
    entry.joints[i].copy(matrix)
    same=false
   }
  }
 }
 if(o.isInstancedMesh){
  const m=o.instanceMatrix
  if(entry.source!==m||entry.revision!==m.version||entry.count!==o.count){
   // The crane and excavator batches can be reissued with identical
   // transforms. Compare every active float, even on a version bump.
   if(entry.source!==m){
    entry.instances=new Float32Array(m.array.length)
    entry.source=m
    same=false
   }
   for(let i=0;i<o.count*16;i++)if(entry.instances[i]!==m.array[i]){
    entry.instances[i]=m.array[i]
    same=false
   }
   entry.revision=m.version
  }
 }
 return same
}
function identical(o,entry){
 const g=o.geometry,m=o.material,p=g.attributes.position,b=g.attributes.bladeST
 const side=m.shadowSide??m.side
 if(Array.isArray(m)||m.clipShadows||m.displacementMap||m.alphaTest||m.alphaHash||
    o.morphTargetInfluences||(o.customDepthMaterial&&!b))return false
 const same=poses(o,entry)&&entry.geometry===g&&entry.position===p&&entry.epoch===p.version&&
  entry.index===g.index&&entry.topology===g.index?.version&&entry.count===o.count&&
  entry.first===g.drawRange.start&&entry.size===g.drawRange.count&&entry.side===side&&
  entry.blade===b&&entry.form===b?.version&&entry.matrix.equals(o.matrixWorld)
 if(!same){
  entry.geometry=g
  entry.position=p;entry.epoch=p.version
  entry.index=g.index;entry.topology=g.index?.version
  entry.first=g.drawRange.start;entry.size=g.drawRange.count
  entry.count=o.count;entry.side=side;entry.blade=b;entry.form=b?.version
  entry.matrix.copy(o.matrixWorld)
 }
 return same
}
function windowState(scene,light){
 const {shadow,target}=light,entries=new WeakMap()
 const aim=new Matrix4(),pose=new Matrix4(),projection=new Matrix4()
 let valid=false,previous,pass=0,count=0,moving
 return (enabled,camera)=>{
  if(!enabled||!light.castShadow||!shadow.autoUpdate||shadow.needsUpdate||!shadow.map){
   valid=false
   previous=null
   return false
  }
  if(previous!==shadow.map||!pose.equals(light.matrixWorld)||!aim.equals(target.matrixWorld)||
     !projection.equals(shadow.camera.projectionMatrix)){
   previous=shadow.map
   aim.copy(target.matrixWorld)
   pose.copy(light.matrixWorld)
   projection.copy(shadow.camera.projectionMatrix)
   valid=false
   return false
  }
  // The previous frustum is current since both projection and pose
  // agree. Compare all its casters, including those behind the viewer.
  const view=shadow.getFrustum()
  // Most running views have a continuously moving caster. One
  // changed pose is sufficient to require the normal depth pass.
  if(moving&&moving.visible&&moving.castShadow&&view.intersectsObject(moving)&&
     !identical(moving,entries.get(moving))){
   valid=false
   return false
  }
  moving=null
  let stable=valid,seen=0
  pass++
  scene.traverseVisible(o=>{
   if(!o.castShadow||!o.geometry||(!o.material?.visible&&!Array.isArray(o.material))||
      !o.layers.test(camera.layers)||o.frustumCulled&&!view.intersectsObject(o))return
   let entry=entries.get(o)
   if(!entry)entries.set(o,entry={matrix:new Matrix4()})
   if(!identical(o,entry)){
    if(entry.pass===pass-1&&!Array.isArray(o.material))moving=o
    stable=false
   }
   if(entry.pass!==pass-1)stable=false
   entry.pass=pass
   seen++
  })
  valid=true
  if(count!==seen)stable=false
  count=seen
  return stable
 }
}

export function tourShadowCache(scene,near,far){
 const windows=[windowState(scene,near),windowState(scene,far)],lights=[near,far]
 const before=scene.onBeforeRender,after=scene.onAfterRender,reused=[]
 scene.userData.sunDepthPass=0
 scene.onBeforeRender=function(renderer,world,camera,...rest){
  before.call(this,renderer,world,camera,...rest)
  const map=renderer.shadowMap
  const enabled=map.enabled&&map.autoUpdate&&!map.needsUpdate&&map.type!==VSMShadowMap&&!renderer.xr.isPresenting
  for(let i=0;i<windows.length;i++)if(windows[i](enabled,camera)){
   const {shadow}=lights[i]
   reused.push(shadow)
   shadow.autoUpdate=false
  }
  // The next indirect-light gather samples the maps from this render.
  // Retain its inputs only if neither depth image can be written.
  if(reused.length!==windows.length)scene.userData.sunDepthPass++
 }
 scene.onAfterRender=function(...args){
  for(const shadow of reused)shadow.autoUpdate=true
  reused.length=0
  after.apply(this,args)
 }
}
