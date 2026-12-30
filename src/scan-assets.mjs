import * as T from 'three'
import stock from './scan/materials.json' with {type:'json'}

export const scanFiles=typeof __SCAN_FILES__==='undefined'?null:__SCAN_FILES__
export const scanLevel=g=>!g?.tourVR&&['high','ultra','photoreal'].includes(g?.level)
export const layers=Object.keys(stock)
export const scanStock=stock
// Indexed by the low five bits of the finish attribute. The final three
// layers are also used as overlays on other substrates.
export const substrates=[
 null,'Metal009','Metal062C','Metal038','Foil002','Foil002','PaintedMetal001',
 'Plastic018B','Scratches005','Scratches005','Fabric048','PaintedMetal001',
 'Metal009','Plastic018B','Metal062C','Metal009','Metal038',
 'PaintedMetal001','Metal009','Fabric019','Metal062C','PaintedMetal001','Metal038','Metal009','Concrete034'
]

// Both loaders share one upload slot and a CPU budget. Do not wait for
// asynchronous decoders inside the frame callback.
const queues=new WeakMap()
// Loading rests while a headset is worn, unless the visit asks for it: the
// rooms are bare without their stock, and the wearer stands in the dark.
let worn=false
export function scansWhileWorn(on){worn=on}
export function scanStep(renderer,work,upload=false){
 return new Promise((resolve,reject)=>{
  let queue=queues.get(renderer)
  if(!queue){
   queues.set(renderer,queue=[])
   const gl=renderer.getContext()
   let fence
   requestAnimationFrame(function frame(){
    const presenting=renderer.xr?.isPresenting
    if(presenting&&!worn){requestAnimationFrame(frame);return}
    // A burst of links can fill Chrome's GL command buffer even when a
    // single strip is small. Check completion without waiting on the GPU.
    if(fence&&gl.clientWaitSync(fence,0,0)!==gl.TIMEOUT_EXPIRED){
     gl.deleteSync(fence)
     fence=null
    }
    if(queue.length&&(!fence||!queue[0].upload)){
     const task=queue.shift(),start=performance.now()
     try{
      task.resolve(task.work(start+3))
      if(task.upload)fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
     }catch(e){task.reject(e)}
     if(typeof __QA__!=='undefined'&&__QA__)
      performance.measure(task.upload?'scan upload':'scan preparation',{start,end:performance.now()})
    }
    if(queue.length||fence){if(presenting)setTimeout(frame,4);else requestAnimationFrame(frame)}
    else queues.delete(renderer)
   })
  }
  queue.push({resolve,reject,work,upload})
 })
}
let worker,index=0,idle,starting
const tasks=new Map()
function close(){
 worker?.terminate()
 worker=null
}
async function openDecoder(renderer){
 const url=await scanStep(renderer,()=>URL.createObjectURL(new Blob([__SCAN_WORKER__],{type:'text/javascript'})))
 try{
  await scanStep(renderer,()=>{
   try{worker=new Worker(url)}
   finally{URL.revokeObjectURL(url)}
   worker.onmessage=({data:{id,result,error}})=>{
    const task=tasks.get(id)
    tasks.delete(id)
    if(error)task.reject(Error(error))
    else task.resolve(result)
    if(!tasks.size)idle=setTimeout(close,2000)
   }
   worker.onerror=e=>{
    for(const task of tasks.values())task.reject(Error(e.message))
    tasks.clear()
    close()
   }
  })
 }finally{starting=null}
}
export async function decodeScan(renderer,request){
 clearTimeout(idle)
 if(!worker)await (starting??=openDecoder(renderer))
 return scanStep(renderer,()=>new Promise((resolve,reject)=>{
  clearTimeout(idle)
  const id=++index
  tasks.set(id,{resolve,reject})
  worker.postMessage({id,...request})
 }))
}
export async function scanTexture(renderer,file,size){
 const {data,width,height}=await decodeScan(renderer,{file:scanFiles[file],size})
 const texture=new T.DataTexture(data,width,height)
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.generateMipmaps=true
 texture.needsUpdate=true
 return texture
}

// A large single texSubImage2D can exhaust the driver's staging space
// even with an already decoded bitmap. Reserve the complete mip chain,
// submit at most half a 1K image per frame, then reduce this image only.
export async function uploadScan(renderer,t){
 const {data,width,height}=t.image
 const gl=renderer.getContext(),state=renderer.state,target=gl.TEXTURE_2D
 t.source.dataReady=false
 t.generateMipmaps=false
 t.mipmaps=Array.from({length:1+Math.floor(Math.log2(Math.max(width,height)))},
  (_,i)=>({width:Math.max(1,width>>i),height:Math.max(1,height>>i)}))
 let y=0
 while(y<height){
  await scanStep(renderer,deadline=>{
   if(!y)renderer.initTexture(t)
   state.bindTexture(target,renderer.properties.get(t).__webglTexture,gl.TEXTURE0)
   try{
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    const end=Math.min(height,y+512)
    do{
     const rows=Math.min(128,end-y)
     gl.texSubImage2D(target,0,0,y,width,rows,gl.RGBA,gl.UNSIGNED_BYTE,data,4*y*width)
     y+=rows
    }while(y<end&&performance.now()<deadline)
   }finally{state.unbindTexture()}
  },true)
 }
 await scanStep(renderer,()=>{
  state.bindTexture(target,renderer.properties.get(t).__webglTexture,gl.TEXTURE0)
  try{gl.generateMipmap(target)}finally{state.unbindTexture()}
 },true)
 // Keep Three's normal restore path available after context loss.
 t.mipmaps=[]
 t.source.dataReady=true
 t.generateMipmaps=true
}

// Generate mips on one temporary RGBA8 texture. Copy from the read
// framebuffer into one array slice, without changing unpack parameters
// or generating a new chain for every slice in the destination.
function copyLevels(renderer,fb,src,dst,layer,level,deadline){
 const gl=renderer.getContext(),state=renderer.state,read=gl.READ_FRAMEBUFFER
 const from=renderer.properties.get(src).__webglTexture,to=renderer.properties.get(dst).__webglTexture
 if(!from||!to)throw Error('Missing scan texture')
 const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
 if(target)renderer.setRenderTarget(null)
 state.bindFramebuffer(read,fb)
 state.bindTexture(gl.TEXTURE_2D_ARRAY,to,gl.TEXTURE0)
 try{
  while(level<dst.mipmaps.length&&performance.now()<deadline){
   const side=1024>>level
   gl.framebufferTexture2D(read,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,from,level)
   gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,level,0,0,layer,0,0,side,side)
   level++
  }
  return level
 }finally{
  gl.framebufferTexture2D(read,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,null,0)
  state.bindFramebuffer(read,null)
  state.unbindTexture()
  if(target)renderer.setRenderTarget(target,face,mip)
 }
}
async function upload(renderer,texture,tour){
 const gl=renderer.getContext(),fb=gl.createFramebuffer()
 if(!fb)throw Error('Missing scan framebuffer')
 try{
  for(const [k,name] of layers.entries()){
   if((name==='Fabric019')!==tour)continue
   const pair=await Promise.all([stock[name].A,stock[name].B].map(file=>
    scanTexture(renderer,file,{resizeWidth:1024,resizeHeight:1024})))
   // The two scans share the exact UV, mip footprint and linear filter.
   // Carry photographed albedo in the unused alpha of slope/roughness.
   // Build all four mip chains together, leaving the original RGB intact.
   packFinish(pair[0].image.data,pair[1].image.data)
   for(const [j,source] of pair.entries()){
    try{
     await uploadScan(renderer,source)
     let level=0
     do{
      level=await scanStep(renderer,deadline=>copyLevels(renderer,fb,source,texture,2*k+j,level,deadline),true)
     }while(level<texture.mipmaps.length)
    }finally{source.dispose()}
   }
  }
 }finally{gl.deleteFramebuffer(fb)}
}
export function packFinish(slope,paint){
 for(let i=0;i<slope.length;i+=4)slope[i+3]=paint[i]
}
const sets=new WeakMap()
export function scanSet(renderer){
 if(sets.has(renderer))return sets.get(renderer)
 const map={value:null},ready={value:false},tourReady={value:false}
 let job,extra
 async function common(){
  const texture=new T.DataArrayTexture(null,1024,1024,layers.length*2)
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  // Three r180 reserves the declared mip count even without CPU data.
  texture.generateMipmaps=false
  texture.mipmaps=Array.from({length:11},(_,i)=>({width:1024>>i,height:1024>>i,depth:layers.length*2}))
  texture.source.dataReady=false
  texture.needsUpdate=true
  try{
   await scanStep(renderer,()=>renderer.initTexture(texture),true)
   await upload(renderer,texture,false)
   map.value=texture
   ready.value=true
   if(typeof __QA__!=='undefined'&&__QA__)performance.mark('scan materials ready')
  }catch(e){
   texture.dispose()
   console.warn('Surface scan unavailable',e)
  }
 }
 function prepare(tour=false){
  if(!scanFiles||!renderer||renderer.xr?.isPresenting&&!worn)return
  job??=common().catch(error=>{job=extra=null;throw error})
  if(!tour)return job
  return extra??=job.then(async()=>{
   if(!ready.value)return
   try{
    await upload(renderer,map.value,true)
    tourReady.value=true
   }catch(e){console.warn('Strap scan unavailable',e)}
  })
 }
 const set={map,ready,tourReady,prepare}
 if(renderer)sets.set(renderer,set)
 return set
}
