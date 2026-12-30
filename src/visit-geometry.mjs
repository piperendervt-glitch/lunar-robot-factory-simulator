// Compiling a material doesn't transfer any vertex buffers. Collect the
// actual cuts, including the alternatives held outside the scene by LODs.
// No camera, vehicle or clock is moved to discover a future viewpoint.
import * as T from 'three'

// A second visit on the same day shares the scene. Traverse hidden
// cuts too, except for branches reserved for a different visit.
export function visitObjects(o,fn){
 if(o.userData.skipVisit)return
 fn(o)
 for(const child of o.children)visitObjects(child,fn)
}

export function indexMaterial(){
 return new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:false})
}

// A transfer queue spans the rooms and outdoor scene of just one visit.
// Share only uploads completed in this queue, never across XR sessions.
const queueTextures=new WeakMap()

export function* uploadVisit(renderer,scene,camera,target,additional,shared,transfers){
 const session=renderer.xr.getSession(),work=new Set(),stock=new Set()
 visitObjects(scene,o=>{
  if(o.userData.visitGeometry)work.add(o.userData.visitGeometry)
  if(o.geometry?.userData.visitGeometry)work.add(o.geometry.userData.visitGeometry)
 })
 // Inactive, detached cuts escape scene.traverse at teardown. Live
 // ones stay with the scene, which can be reopened on a monitor.
 session?.addEventListener('end',()=>{
  scene.traverse(o=>stock.delete(o.geometry))
  for(const g of stock)g.dispose()
 },{once:true})
 let start=performance.now()
 for(const prepare of work){
  if(session&&session!==renderer.xr.getSession())return
  for(const g of prepare(session)||[]){
   // A bare yield marks a safe pause after an entire model. Attached
   // meshes are collected below, in scene order, after all builds.
   if(g!==undefined)stock.add(g)
   if(performance.now()-start>6){
    yield
    if(session&&session!==renderer.xr.getSession())return
    start=performance.now()
   }
  }
  if(performance.now()-start>6){yield;start=performance.now()}
 }
 // A link alone leaves signs, room displays and the bones of hidden
 // crew without storage. Include uniforms added by onBeforeCompile,
 // but leave live render targets and the strip-based scan loader alone.
 const images=new Set(),materials=new Set()
 function picture(t){
  if(t?.isTexture&&!t.isRenderTargetTexture&&!t.isDepthTexture&&t.source.dataReady&&t.image)images.add(t)
 }
 function collect(o){
  if(o.geometry)stock.add(o.geometry)
  if(o.skeleton){
   if(!o.skeleton.boneTexture)o.skeleton.computeBoneTexture()
   picture(o.skeleton.boneTexture)
  }
  if(o.material)for(const m of [o.material].flat())materials.add(m)
 }
 for(const o of additional)collect(o)
 visitObjects(scene,collect)
 for(const m of materials){
  for(const v of Object.values(m))picture(v)
  const uniforms=renderer.properties?.get(m).uniforms||m.uniforms
  if(uniforms)for(const u of Object.values(uniforms)){
   if(Array.isArray(u?.value))u.value.forEach(picture)
   else picture(u?.value)
  }
 }
 // Starting a transfer can block on the programs just submitted.
 // Finish the other rooms and the outdoor cuts on the CPU first.
 if(transfers){
  if(!queueTextures.has(transfers))queueTextures.set(transfers,new WeakMap())
  transfers.push(transfer(renderer,session,camera,target,shared,images,stock,queueTextures.get(transfers)))
  if(performance.now()-start>6)yield
 }else yield* transfer(renderer,session,camera,target,shared,images,stock,null,start)
}

function* transfer(renderer,session,camera,target,shared,images,stock,uploaded,start=performance.now()){
 for(const t of images){
  if(session&&session!==renderer.xr.getSession())return
  if(uploaded?.has(t)&&uploaded.get(t)===t.version)continue
  renderer.initTexture(t)
  uploaded?.set(t,t.version)
  if(performance.now()-start>6){yield;start=performance.now()}
 }

 // Three r180 transfers attributes before checking material.visible,
 // but indices only in bindingStates.setup. For those submit zero
 // elements using the existing unlit program from the cab depth pass.
 // No skinned or instanced variants, lights or changes to live materials.
 const batch=new T.Scene(),hidden=new T.MeshBasicMaterial({visible:false})
 const indexed=shared||indexMaterial()
 function upload(){
  const old=renderer.getRenderTarget(),{autoClear,sortObjects}=renderer,xr=renderer.xr.enabled
  const ranges=[]
  try{
   renderer.xr.enabled=renderer.autoClear=renderer.sortObjects=false
   renderer.setRenderTarget(target)
   for(const {geometry:g} of batch.children)if(g.index){
    ranges.push([g.drawRange,g.drawRange.count])
    g.drawRange.count=0
   }
   renderer.render(batch,camera)
  }finally{
   for(const [range,count] of ranges)range.count=count
   renderer.setRenderTarget(old)
   renderer.xr.enabled=xr
   renderer.autoClear=autoClear
   renderer.sortObjects=sortObjects
   batch.clear()
  }
 }
 const seen=new Set()
 let bytes=0
 try{
  for(const g of stock){
   if(session&&session!==renderer.xr.getSession())return
   const mesh=new T.Mesh(g,g.index?indexed:hidden)
   mesh.frustumCulled=false
   batch.add(mesh)
   for(const a of [...Object.values(g.attributes),g.index])if(a&&!seen.has(a)){
    bytes+=a.array.byteLength
    seen.add(a)
   }
   // Small fittings can accumulate thousands of VAO setups well below
   // the byte limit. Yield between complete draws with ranges restored.
   if(bytes>=16*1024*1024||batch.children.length>=128){upload();bytes=0;yield}
  }
  if(batch.children.length)upload()
 }finally{if(!shared)indexed.dispose()}
}
