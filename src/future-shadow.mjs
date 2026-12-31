import {Matrix4,Vector3,VSMShadowMap} from 'three'
import {sunSurvey} from './future-ground-sun.mjs'
import {daylightAt,seenUtc} from './future-date.mjs'
import {sunLayers} from './future-sun-cache.mjs'
import {wallCut} from './future-wall-cut.mjs'
import {plan} from './future-plan.mjs'
import {photoFlag} from './photo-light.mjs'

// Seated eyes look through the same cab but their draw lists differ.
// Submit the close opaque hull and suits before the expensive beds,
// walls and their depth passes. Keep both sublists stable, including
// the order of equal-depth joins and the car's own depth pass.
export function cabinFirst(list,body,rest){
 let front=0,back=0
 for(const item of list){
  let o=item.object
  while(o&&o!==body)o=o.parent
  if(o&&item.material.depthWrite&&item.material.depthTest)list[front++]=item
  else rest[back++]=item
 }
 for(let i=0;i<back;i++)list[front+i]=rest[i]
 rest.length=0
}

// All receivers, even those primed on the card, use the same projection.
// The switch near the lock is a uniform, never a new program.
export function tourShadowMaterials(far){
 const receivers=new Set()
 let paired=false,headset=false
 function flags(m){
  photoFlag(m,'TOUR_PAIRED_SUN',paired)
  photoFlag(m,'TOUR_SOFT_SUN',headset)
 }
 function add(m){
  if(!m?.isMeshStandardMaterial||receivers.has(m))return
  receivers.add(m)
  flags(m)
 }
 function sync(g){
  const now=far.castShadow&&far.shadow.rowOffset>0
  const xr=!!g?.tourVR&&g.shadow===2&&g.soft===true
  if(now===paired&&xr===headset)return
  paired=now
  headset=xr
  for(const m of receivers)flags(m)
 }
 return {add,sync}
}

// Snap the *cropped* window, including the altitude offset of the distant
// map. A translation parallel to the beam should not change the depth
// quantisation. The reference is fixed at the middle of the survey.
const right=new Vector3(),up=new Vector3()
export function anchorSun(light,beam,reference){
 const {camera:c,mapSize:size}=light.shadow,p=light.target.position
 right.set(-beam.y,beam.x,0).normalize()
 up.crossVectors(beam,right)
 const column=(c.right-c.left)/size.x,row=(c.top-c.bottom)/size.y
 const u=(c.left+c.right)/2,v=(c.top+c.bottom)/2
 // Recentre in groups of whole texels. Small frame-to-frame camera
 // moves then preserve the actual projection matrix as well as its
 // lattice. Keep the close crop within 25 cm of the desired strip.
 const group=(c.right-c.left===32)?size.x/64:32
 const step=group*column
 const x=Math.round((right.dot(p)+u)/step)*step
 const stride=group*row
 const y=Math.round((up.dot(p)+v)/stride)*stride
 const range=(c.far-c.near)/2
 const origin=beam.dot(reference),d=beam.dot(p)-origin
 // A remote inspection camera can leave the surveyed road entirely.
 const depth=origin+(Math.abs(d)<.8*range?0:Math.round(d/range)*range)
 c.left=-column*size.x/2;c.right=-c.left
 c.bottom=-row*size.y/2;c.top=-c.bottom
 c.updateProjectionMatrix()
 if(light.shadow.rowOffset){
  // Orthographic shear: one half-column from one row to the next.
  c.projectionMatrix.elements[4]=light.shadow.rowOffset*c.projectionMatrix.elements[5]
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
 }
 p.copy(right).multiplyScalar(x).addScaledVector(up,y).addScaledVector(beam,depth)
 light.position.copy(p).addScaledVector(beam,range+c.near)
}

// The two windows can have different moving casters. A train moving
// outside the narrow window need not invalidate the wheel shadows in it.
// Compare the exact poses after world matrices update, before Three draws
// the depth maps. Any projection change takes the ordinary render path.
export function poses(o,entry){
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
  const first=o.userData?.parkedFrom?.value
  if(first!==entry.parked){entry.parked=first;same=false}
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
    o.morphTargetInfluences||(o.customDepthMaterial&&!b&&!o.customDepthMaterial.userData?.surveyed))return false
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

export function tourShadowCache(scene,near,far,day){
 scene.userData.staggerSun=true
 if(typeof __SURVEY_WORKER__!=='undefined')scene.userData.sunSurvey=sunSurvey(day??daylightAt(seenUtc()))
 const windows=[windowState(scene,near),windowState(scene,far)],lights=[near,far]
 const before=scene.onBeforeRender,after=scene.onAfterRender,reused=[]
 const layers=sunLayers(scene,far,identical)
 const prune=wallCut(plan.terraces)
 const behindCab=[]
 let original
 scene.userData.sunDepthPass=0
 scene.onBeforeRender=function(renderer,world,camera,...rest){
  before.call(this,renderer,world,camera,...rest)
  if(renderer.xr.isPresenting&&camera.isPerspectiveCamera&&!camera.isArrayCamera&&!scene.overrideMaterial)
   scene.userData.machineEye?.(camera)
  const map=renderer.shadowMap
  const ready=map.enabled&&map.autoUpdate&&!map.needsUpdate&&map.type!==VSMShadowMap
  const enabled=ready&&!renderer.xr.isPresenting
  const wide=far.shadow
  const split=ready&&far.castShadow&&wide.autoUpdate&&!wide.needsUpdate&&wide.map?.isWebGLRenderTarget
  if(map.needsUpdate||map.type===VSMShadowMap||wide.needsUpdate||!far.castShadow)layers.reset()
  if(split){
   const {changed,rebuild}=layers.select(camera)
   if(!changed){
    reused.push(wide)
    wide.autoUpdate=false
   }else{
    // Submit each portion through Three's own depth-material path,
    // including its per-mesh clipping, rig and instance callbacks.
    const render=map.render
    original=render
    map.render=function(lights,world,eye){
     map.render=render
     original=null
     // The far light follows the near one in this scene. Keep the
     // ordinary pass intact if another light is added after it.
     if(world!==scene||lights.at(-1)!==far){
      layers.reset()
      return render.call(map,lights,world,eye)
     }
     layers.draw(renderer,render.bind(map),lights,world,eye,rebuild)
    }
   }
  }
  for(let i=0;i<(split?1:windows.length);i++)if(windows[i](enabled,camera)){
   const {shadow}=lights[i]
   reused.push(shadow)
   shadow.autoUpdate=false
  }
  // Reduce the maps that actually reached the GPU, including any
  // restored background. The second eye reuses exactly this pair.
  const reduce=ready&&scene.userData.afterCast
  const drive=scene.userData.drive
  const crop=renderer.xr.isPresenting&&camera.isPerspectiveCamera&&!camera.isArrayCamera&&
   !scene.overrideMaterial&&scene.userData.cropEye
  const tower=renderer.xr.isPresenting&&camera.userData?.towerPane&&!scene.overrideMaterial
  const ride=renderer.xr.isPresenting&&drive?.onboard&&camera.isPerspectiveCamera&&!camera.isArrayCamera&&
   !scene.overrideMaterial&&drive.near&&camera.position.distanceToSquared(drive.near.position)<25
  if(ride)scene.userData.signRows?.(camera)
  if(reduce||ride||crop||tower){
   const render=map.render
   original??=render
   map.render=function(...args){
    map.render=render
    original=null
    render.apply(map,args)
    if(reduce)scene.userData.afterCast()
    // This callback is the boundary between build and submission of
    // the eye list, even for the second eye with shadows switched off.
    if(ride||crop||tower){
     const list=renderer.renderLists.get(scene,0).opaque
     prune(list,camera)
     if(crop)crop(list,camera)
     if(ride)cabinFirst(list,drive.near,behindCab)
    }
   }
  }
  // The next indirect-light gather samples the maps from this render.
  // Retain its inputs only if neither depth image can be written.
  if(map.enabled&&(map.autoUpdate||map.needsUpdate)&&reused.length!==windows.length)
   scene.userData.sunDepthPass++
 }
 scene.onAfterRender=function(...args){
  if(original){args[0].shadowMap.render=original;original=null}
  scene.userData.signRows?.(null)
  for(const shadow of reused)shadow.autoUpdate=true
  reused.length=0
  after.apply(this,args)
 }
}
