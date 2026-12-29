// Compiling a material doesn't transfer any vertex buffers. Collect the
// actual cuts, including the alternatives held outside the scene by LODs.
// No camera, vehicle or clock is moved to discover a future viewpoint.
import * as T from 'three'

export function* uploadVisit(renderer,scene,camera,target,additional){
 const session=renderer.xr.getSession(),work=new Set(),stock=new Set()
 scene.traverse(o=>{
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
  for(const g of prepare(session)||[])stock.add(g)
  if(performance.now()-start>6){yield;start=performance.now()}
 }
 for(const o of additional)if(o.geometry)stock.add(o.geometry)
 scene.traverse(o=>{if(o.geometry)stock.add(o.geometry)})

 // Three r180 transfers attributes before checking material.visible,
 // but indices only in bindingStates.setup. For those submit zero
 // elements using the existing unlit program from the cab depth pass.
 // No skinned or instanced variants, lights or changes to live materials.
 const batch=new T.Scene(),hidden=new T.MeshBasicMaterial({visible:false})
 const indexed=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:false})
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
   if(bytes>=16*1024*1024){upload();bytes=0;yield}
  }
  if(batch.children.length)upload()
 }finally{indexed.dispose()}
}
