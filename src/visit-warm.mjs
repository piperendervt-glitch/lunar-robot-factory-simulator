import * as T from 'three'
import {prepareView} from './prepare-view.mjs'
import {indexMaterial,uploadVisit,visitObjects} from './visit-geometry.mjs'

// Capture the cuts outside the closed vessel as well as the current
// draws. A depth pass can see casters that neither eye can see.
// Use the same packing and face reversal as Three's WebGLShadowMap.
export function collectVisit(job,scene,camera,target,additional){
 job.upload=(renderer,indexed,transfers)=>uploadVisit(renderer,scene,camera,target,additional,indexed,transfers)
 scene.userData?.collectSun?.()
 const shadow=[],depth=new Map()
 visitObjects(scene,o=>{
  if(!o.material||!o.geometry)return
  // In XR the boarder is always first person. Its outward-facing film
  // is a monitor-only draw. Queue the two seated films in its place.
  if(o.material.userData?.room==='rider'&&o.geometry.userData.film&&!o.material.defines.SEATED_FOIL)return
  additional.push(o)
  if(o.userData.depthPrograms)additional.push(...o.userData.depthPrograms())
  if(!o.castShadow)return
  for(const m of [o.material].flat()){
   // The fracture batches cast from the entry face, unlike loose fines
   // using the same material. Match the per-object onBeforeShadow.
   const side=o.userData.visitShadowSide??m.shadowSide??[T.BackSide,T.FrontSide,T.DoubleSide][m.side]
   const key=side+':'+(m.map?.id??'')
   let material=o.customDepthMaterial||depth.get(key)
   if(!material){
    material=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side,map:m.map||null})
    depth.set(key,material)
   }
   // A reference to the same geometry and instance/skin attributes,
   // without reparenting the mesh or changing its visible material.
   shadow.push(Object.assign(Object.create(o),{material}))
  }
 })
 job.collect(scene,camera,target,additional.concat(shadow))
}

// Finish on a real XR frame so that both eyes, the visor displays and
// native MSAA attachments are ready before the waiting sign comes down.
export function* prepareVisit(view,u,wait,rooms,firstRoom){
 const {renderer,detector}=view.host
 const passes=detector.link(true)
 passes.next()
 const extra=prepareView(renderer,true)
 // The trial can start on any yield of the card. Submit visible and
 // hidden cuts together, with the same lights and just one final wait.
 if(rooms||u.walker){
  // The first two steps install the walking and seated materials.
  // Issue each as soon as it exists, before assembling the shuttle.
  // The full queue collects the same programs and waits for both.
  const early=rooms&&u.walker&&renderer.extensions.has('KHR_parallel_shader_compile')?['wearer','visitor']:[]
  for(const step of view.prepare(u,null,null,extra)){
   yield step
   if(!early.length||!renderer.xr.isPresenting)continue
   const suit=view.scene.getObjectByName(early.shift())?.children[0]
   if(suit?.material.defines.TOUR_SOFT_SUN){
    detector.prime(view.scene,renderer.xr.getCamera(),[suit])
    renderer.getContext().flush()
   }
  }
 }else view.collectVisit(extra,u)
 if(view.scene?.userData?.bakeSun)yield* view.scene.userData.bakeSun()
 // Keep the zero-element program alive across rooms and outdoor cuts.
 // Relinking and releasing it once per room can race ANGLE's deferred
 // program queries while the rest of the shaders are still compiling.
 const indexed=indexMaterial()
 const queued=[]
 function* surfaces(transfers){
  if(rooms||u.walker)yield* view.prepareLighting()
  if(u.graphics?.tourVR&&extra.upload)yield* extra.upload(renderer,indexed,transfers)
 }
 try{
  yield* extra.submit(function*(){
   const indoor=rooms&&(yield* rooms)
   if(!indoor)return yield* surfaces()
   // Submit both sets of links before waiting for either. Both fences
   // and the preview below still precede the end of the loading sign.
   yield* indoor.submit(function*(){
    // Keep room order (the first suit owns the shared close geometry).
    // Prepare the outdoor lighting and LODs while both link queues run.
    yield* indoor.upload(indexed,queued)
    yield* surfaces(queued)
   })
  })
  // Keep the CPU work above concurrent with compilation. A buffer
  // upload or a zero-index draw can otherwise block behind every
  // outstanding link, freezing the waiting sign for several seconds.
  for(const draw of view.scene?.userData?.crewDepthJobs||[]){
   if(!renderer.xr.isPresenting)break
   draw()
   yield
  }
  let start=performance.now()
  for(const send of queued){
   yield* send
   if(performance.now()-start>6){yield;start=performance.now()}
  }
  view.scene?.userData?.tagSunCuts?.()
 }finally{indexed.dispose()}
 yield* passes
 // A change of date already runs on tracked frames behind the fade.
 if(!wait)return
 if(firstRoom)yield* firstRoom()
 // A suspended session may not deliver any frames until it resumes.
 // The QA single-step driver can withhold the first frame until entry.
 if(__QA__&&!wait())return
 while(!wait()&&renderer.xr.isPresenting)yield
 if(!renderer.xr.isPresenting)throw new Error('XR session ended during preparation')
 let ready=false,error
 wait().preview((frame,space,now)=>{
  try{
   // Upload both notice sheets now, but start the hint and calibration
   // clocks on the first picture the visitor actually sees.
   if(u.walker){
    u.helmet.preview=true
    try{u.walker.sample(u,frame,space,now)}finally{delete u.helmet.preview}
   }
   // Resolve once at each sample count, before the wearer can walk.
   try{u.primeAA=4;view.draw(u,0)}finally{delete u.primeAA}
   view.draw(u,0)
  }catch(e){error=e}
  ready=true
 })
 while(!ready&&renderer.xr.isPresenting)yield
 if(error)throw error
 if(!ready)throw new Error('XR session ended during preparation')
 // The first real draws can enqueue uploads and native pipeline work
 // even after KHR reports the links complete. Let the sign keep drawing
 // until both eye buffers from that preview have finished on the GPU.
 const gl=renderer.getContext(),fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 if(!fence)return
 try{
  gl.flush()
  while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
   if(!renderer.xr.isPresenting)throw new Error('XR session ended during preparation')
   yield
  }
 }finally{gl.deleteSync(fence)}
}
