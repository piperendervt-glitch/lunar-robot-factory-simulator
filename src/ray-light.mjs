import * as T from 'three'
import {rayDevice,RayScene} from './ray-trace.mjs'

const workerSource=typeof __RAY_WORKER__==='undefined'?'':__RAY_WORKER__
import {FEATURES,visible,diffuse,glossy,temporal,spatial,classify,arrange,penumbra,copy} from './ray-light-kernel.mjs'

// Lighting traced on the WebGPU device and read by the WebGL shaders of the
// same frame. The raster picture stays the picture: rays only answer how
// much sunlight, indirect light and reflected light reaches each point.
export function radianceCut(previous,current){
 return Math.abs(current-previous)>.25*Math.max(.001,current,previous)
}
export const rayUniforms={
 rayAtlas:{value:null},rayTile:{value:new T.Vector4()},rayScale:{value:new T.Vector2(1,1)},rayAmbient:{value:new T.Vector3()},rayMode:{value:new T.Vector3()}
}
export const rayDeclarations=`
#ifndef RAY_ATLAS
#define RAY_ATLAS
uniform highp sampler2D rayAtlas;
uniform vec4 rayTile;
uniform vec2 rayScale;
uniform vec3 rayAmbient;
uniform vec3 rayMode;
#endif
`
const ITERATIONS=[1,2,4,8]
// Frames averaged: one second at 60 fps.
const HISTORY=60
// Side of the traced grid as a fraction of the picture.
const LADDER=[.28,.32,.36,.4,.45,.5,.56,.63]
// Time for one frame at 60 fps, less a reserve for the browser and display.
const TARGET=14.8
// Milliseconds between frames above which one was missed at 60 fps.
const LATE=20.5
// A headset wants two pictures within 13.9 ms (72 Hz). It traces sunlight
// alone, on coarser grids. The edge of a shadow is resolved per pixel anyway.
const HEADSET={ladder:[.2,.24,.28,.32,.36],scale:.24,budget:11.5,late:16.2,features:FEATURES.shadow|FEATURES.temporal|FEATURES.outline}
const SCREEN={ladder:LADDER,scale:.36,budget:TARGET,late:LATE}

export function rayLight(renderer){
 let device,failed=false,pending,world,pipelines
 let queries,resolved,timing=null,clock=null,pace=SCREEN
 let previous=0,calm=0,late=0,trial=-1,wait=0,ceiling=LADDER.length-1
 // Each eye has its own past and its own images.
 const eyes=[],blank=()=>({size:'',index:0,last:null,history:0,grid:null})
 const state={uniforms:rayUniforms,ready:false,admitted:false,preparing:false,ms:{},stats:null,features:63,samples:6,scale:.36,timed:true,dynamic:true,history:HISTORY,budget:TARGET,raster:0}
 const uniform=new Float32Array(72),words=new Uint32Array(uniform.buffer)
 async function start(){
  // Without parallel linking the switch would freeze the page.
  if(!renderer.extensions?.has('KHR_parallel_shader_compile')){failed=true;return}
  device=await rayDevice()
  if(!device){failed=true;return}
  device.lost.then(()=>{state.ready=false;failed=true})
  world=new RayScene(device,workerSource)
  const make=async(code,entryPoint)=>{
   const module=device.createShaderModule({code}),info=await module.getCompilationInfo()
   const bad=info.messages.filter(m=>m.type==='error')
   if(bad.length)throw Error(entryPoint+' '+bad.map(m=>m.lineNum+': '+m.message+' | '+code.split('\n')[m.lineNum-1]).join('\n'))
   return device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}})
  }
  const code={visible,diffuse,glossy,temporal,spatial,classify,arrange,penumbra,copy}
  pipelines=Object.fromEntries(await Promise.all(Object.entries(code).map(async([k,v])=>[k,await make(v,'main').catch(e=>{throw Error(k+': '+e.message)})])))
  state.compiled=true
 }
 // The previous lighting stays on screen until every part has its tree and
 // the shaders that read the rays are linked. `preparing` is set while the
 // view links and warms them. The links do not have to wait for the trees.
 function begin(scene){
  if(!failed&&!pending)pending=start().catch(e=>{failed=true;state.error=String(e?.message||e);console.warn('Ray tracing unavailable:',state.error)})
  if(state.compiled&&!state.ready&&!failed&&scene){
   scene.updateMatrixWorld()
   world.update(scene)
   state.ready=world.complete
  }
  // Whoever prepares views in the background is told. Without anyone to do
  // so, as in the tests, the change takes effect at once.
  // A headset has no background preparation either.
  if(scene&&state.ready&&!state.admitted&&!state.preparing)state.onready&&!renderer.xr?.isPresenting?state.onready():state.admitted=true
  return state.ready?state.admitted||state.preparing:state.preparing&&!!device&&!failed
 }
 const release=v=>{if(v.buffers)for(const b of Object.values(v.buffers).flat())b.destroy();v.buffers=null}
 // Without gathered light the canvas holds the sunlight alone.
 function resize(v,W,H,w,h,plain){
  const key=[W,H,w,h,plain].join()
  if(v.size===key)return
  Object.assign(v,{size:key,history:0,last:null,grid:null})
  release(v)
  const n=w*h,{STORAGE,UNIFORM,COPY_DST,COPY_SRC,MAP_READ}=GPUBufferUsage
  const store=bytes=>device.createBuffer({size:bytes,usage:STORAGE|COPY_DST|COPY_SRC})
  v.buffers={g:[store(16*n),store(16*n)],motion:[store(16*n)],raw:[store(48*n)],light:[store(48*n),store(48*n)],
   frame:[device.createBuffer({size:uniform.byteLength,usage:UNIFORM|COPY_DST})],
   edges:[store(4*W*H)],shiny:[store(4*n)],
   work:[store(48*n),store(48*n)],
   counts:[0,1].map(()=>device.createBuffer({size:16,usage:STORAGE|COPY_DST|COPY_SRC|GPUBufferUsage.INDIRECT})),
   steps:ITERATIONS.map(s=>{const b=device.createBuffer({size:16,usage:UNIFORM|COPY_DST});device.queue.writeBuffer(b,0,new Uint32Array([s,0,0,0]));return b})}
  const canvas=v.canvas??=new OffscreenCanvas(1,1)
  canvas.width=plain?W:Math.max(W,2*w);canvas.height=plain?H:H+h
  v.context??=canvas.getContext('webgpu')
  v.context.configure({device,format:'rgba16float',alphaMode:'opaque',usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING})
  const gl=renderer.getContext()
  v.texture??=new T.Texture()
  const p=renderer.properties.get(v.texture)
  if(p.__webglTexture)gl.deleteTexture(p.__webglTexture)
  p.__webglTexture=gl.createTexture();p.__webglInit=true
  renderer.state.activeTexture(gl.TEXTURE0)
  renderer.state.bindTexture(gl.TEXTURE_2D,p.__webglTexture)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,canvas.width,canvas.height)
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 }
 function pack(v,features,camera,W,H,w,h,light,turn){
  const e=camera.matrixWorld.elements,p=camera.projectionMatrix.elements,u=uniform
  const right=[0,1,2].map(k=>e[k]/p[0]),up=[0,1,2].map(k=>e[4+k]/p[5])
  const ahead=[0,1,2].map(k=>-e[8+k]+right[k]*p[8]+up[k]*p[9])
  u.set([e[12],e[13],e[14],0],0);u.set([...right,0],4);u.set([...up,0],8);u.set([...ahead,0],12)
  const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  u.set((v.last?.clip??clip).elements,16)
  u.set([...(v.last?.eye??[e[12],e[13],e[14]]),0],32)
  u.set([light.sun.x,light.sun.y,light.sun.z,light.disc],36)
  u.set([...light.sunlight,light.glow],40)
  u.set([light.earth.x,light.earth.y,light.earth.z,0],44)
  u.set([...light.earthlight,0],48)
  words.set([W,H,w,h],52)
  const eye=[e[12],e[13],e[14]]
  // A cut to another view has no usable past.
  // A cut across sunrise or a time skip must invalidate the *unlit*
  // half of the chequerboard too. Otherwise old daytime rays, even
  // those outside the current picture, survive the long night exposure.
  const beam=light.sunlight[0]
  if(v.last&&(Math.hypot(...eye.map((x,k)=>x-v.last.eye[k]))>3||
   radianceCut(v.last.beam,beam)))v.history=0
  words.set([v.index,Math.min(v.history,state.history),features,state.debug||0],56)
  words.set([...(v.grid??[w,h]),state.scale<.34?2:state.scale<.39?4:state.samples,turn],60);v.grid=[w,h]
  u.set([...light.below,0],64);u.set([...light.around,0],68)
  v.last={clip,eye,beam}
 }
 // Returns false when the previous lighting method has to be used.
 function frame(scene,camera,W,H,light,{eye=0,headset=false,turn=0}={}){
  if(!begin(scene)||!state.ready)return false
  if(typeof __QA__!=='undefined'&&__QA__)state.again=()=>{frame(scene,camera,W,H,light,{eye,headset});stop();return device.queue.onSubmittedWorkDone()}
  const next=headset?HEADSET:SCREEN
  if(pace!==next){
   // Into or out of the headset. The other picture's times mean nothing here.
   pace=next;state.scale=pace.scale;state.budget=pace.budget;state.raster=0;state.ms={}
   if(clock)clock.recent=[]
   for(const v of eyes.splice(1)){release(v);if(v.texture){renderer.getContext().deleteTexture(renderer.properties.get(v.texture).__webglTexture);renderer.properties.remove(v.texture)}}
   previous=calm=late=wait=0;trial=-1;ceiling=pace.ladder.length-1
  }
  // Both eyes show one moment: one step of the grid, one step of the world.
  if(state.dynamic&&!eye)steer()
  const v=eyes[eye]??=blank(),features=pace.features??state.features
  const w=Math.ceil(W*state.scale),h=Math.ceil(H*state.scale)
  if(state.hold&&v.last){rayUniforms.rayAtlas.value=v.texture;rayUniforms.rayTile.value.w=1;return true}
  // Room for the finest grid, so that a change of scale keeps the history.
  const most=state.dynamic?pace.ladder.at(-1):state.scale
  resize(v,W,H,Math.ceil(W*most),Math.ceil(H*most),headset)
  scene.updateMatrixWorld();if(camera.parent===null)camera.updateMatrixWorld()
  if(!eye){
   const t0=performance.now()
   world.update(scene)
   state.cpu=performance.now()-t0;state.stats=world.stats
  }
  pack(v,features,camera,W,H,w,h,light,turn)
  const {buffers,texture,context}=v
  const q=device.queue
  q.writeBuffer(buffers.frame[0],0,uniform)
  const now=v.index&1,old=now^1
  const g=buffers.g[now],before=buffers.g[old],motion=buffers.motion[0],raw=buffers.raw[0],past=buffers.light[old],fresh=buffers.light[now]
  const buffer=(binding,b)=>({binding,resource:{buffer:b}})
  const encoder=device.createCommandEncoder()
  const names=[];let slot=0
  const time=state.timed&&!timing
  if(time&&!queries){
   queries=device.createQuerySet({type:'timestamp',count:32})
   resolved=device.createBuffer({size:256,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC})
  }
  const run=(name,entries,size,rays)=>{
   const pipeline=pipelines[name]
   const pass=encoder.beginComputePass(time?{timestampWrites:{querySet:queries,beginningOfPassWriteIndex:slot++,endOfPassWriteIndex:slot++}}:undefined)
   names.push(name)
   pass.setPipeline(pipeline)
   if(rays)pass.setBindGroup(0,device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:world.entries()}))
   pass.setBindGroup(rays===null?0:1,device.createBindGroup({layout:pipeline.getBindGroupLayout(rays===null?0:1),entries}))
   if(Array.isArray(size))pass.dispatchWorkgroups(Math.ceil(size[0]/8),Math.ceil(size[1]/8))
   else pass.dispatchWorkgroupsIndirect(size,4)
   pass.end()
  }
  const listed=k=>{
   // One workgroup writes the size of the next dispatch.
   const pass=encoder.beginComputePass()
   pass.setPipeline(pipelines.arrange)
   pass.setBindGroup(0,device.createBindGroup({layout:pipelines.arrange.getBindGroupLayout(0),entries:[buffer(0,buffers.counts[k])]}))
   pass.dispatchWorkgroups(1);pass.end()
  }
  const f=buffer(0,buffers.frame[0]),[edge,shiny]=buffers.counts
  for(const b of buffers.counts)encoder.clearBuffer(b)
  run('visible',[f,buffer(1,g),buffer(2,motion),buffer(3,raw),buffer(4,shiny),buffer(5,buffers.shiny[0])],[w,h],true)
  let light2=fresh
  if(features&(FEATURES.reflection|FEATURES.diffuse|FEATURES.shadow)){
   if(features&FEATURES.diffuse)run('diffuse',[f,buffer(1,g),buffer(2,raw)],[features&FEATURES.chequer?w/2+1:w,h],true)
   if(features&FEATURES.reflection){
    listed(1)
    run('glossy',[f,buffer(1,g),buffer(2,raw),buffer(3,shiny),buffer(4,buffers.shiny[0])],shiny,true)
   }
   run('temporal',[f,buffer(1,g),buffer(2,before),buffer(3,motion),buffer(4,raw),buffer(5,past),buffer(6,fresh)],[w,h])
   if(features&FEATURES.spatial)ITERATIONS.forEach((_,k)=>{
    const target=buffers.work[k&1]
    run('spatial',[f,buffer(1,g),buffer(2,light2),buffer(3,target),buffer(4,buffers.steps[k])],[w,h])
    light2=target
   })
  }
  const atlas={binding:5,resource:context.getCurrentTexture().createView()}
  {
   run('classify',[f,buffer(1,g),buffer(2,motion),buffer(3,edge),buffer(4,buffers.edges[0]),atlas,buffer(6,light2)],[W,H])
   listed(0)
   run('penumbra',[f,buffer(1,g),buffer(3,edge),buffer(4,buffers.edges[0]),atlas,buffer(6,light2)],edge,true)
  }
  if(!headset)run('copy',[f,buffer(3,light2),atlas],[w,h])
  if(time){
   const count=slot,read=device.createBuffer({size:272,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST})
   encoder.resolveQuerySet(queries,0,count,resolved,0)
   encoder.copyBufferToBuffer(resolved,0,read,0,8*count)
   encoder.copyBufferToBuffer(edge,0,read,256,4)
   encoder.copyBufferToBuffer(shiny,0,read,260,4)
   timing=read
   q.submit([encoder.finish()])
   read.mapAsync(GPUMapMode.READ).then(()=>{
    const stamp=new BigUint64Array(read.getMappedRange(0,8*count).slice(0)),out={}
    names.forEach((name,k)=>{out[name]=(out[name]||0)+Number(stamp[2*k+1]-stamp[2*k])/1e6})
    out.total=Number(stamp[count-1]-stamp[0])/1e6;out.scale=state.scale;out.raster=state.raster
    const [a,b]=new Uint32Array(read.getMappedRange(256,8).slice(0))
    out.edge=a/(W*H);out.shiny=b/(w*h)
    state.ms=out;(state.log??=[]).push(out);if(state.log.length>240)state.log.shift()
    read.destroy();timing=null
   }).catch(()=>{timing=null})
  }else q.submit([encoder.finish()])
  // Hand the picture over on the GPU.
  const gl=renderer.getContext(),p=renderer.properties.get(texture)
  renderer.state.activeTexture(gl.TEXTURE0)
  renderer.state.bindTexture(gl.TEXTURE_2D,p.__webglTexture)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.HALF_FLOAT,v.canvas)
  rayUniforms.rayAtlas.value=texture
  rayUniforms.rayScale.value.set(w/W,h/H)
  rayUniforms.rayMode.value.set(+!!(features&FEATURES.reflection),+!!(features&FEATURES.shadow),+!!(features&FEATURES.diffuse))
  rayUniforms.rayAmbient.value.fromArray(light.ambient)
  rayUniforms.rayTile.value.set(w,h,H,1)
  v.index++;v.history++
  return true
 }
 // Choose the grid by whether frames arrive late. GPU time alone misleads:
 // an idle GPU lowers its clock until even little work fills the frame.
 // It only tells a late frame of ours from one the simulation held up.
 function steer(now=performance.now()){
  const gap=now-previous
  previous=now
  if(!(gap<250)){calm=late=0;return}
  const {ladder}=pace,at=ladder.reduce((a,x,i)=>Math.abs(x-state.scale)<Math.abs(ladder[a]-state.scale)?i:a,0)
  // The times are those of one picture.
  const busy=((state.ms.total||0)+state.raster)*(pace===HEADSET?2:1)>state.budget*.8
  calm++
  if(gap>pace.late&&busy)late++
  if(calm>=24&&late>=3||late>=6){
   // Too fine. Remember it: half a minute after a failed trial, a quarter
   // after the scene itself became heavier. Many at once: two steps.
   ceiling=Math.max(0,at-1);wait=trial===at?1800:900
   state.scale=ladder[Math.max(0,at-(late>=6&&calm<24?2:1))]
   calm=late=0;trial=-1
   return
  }
  if(wait&&!--wait)ceiling=ladder.length-1
  if(calm<90)return
  if(late<=1&&at<Math.min(ceiling,ladder.length-1)){trial=at+1;state.scale=ladder[trial]}
  else trial=-1
  calm=late=0
 }
 // GPU time of the WebGL picture, polled a few frames later.
 function raster(draw){
  const gl=renderer.getContext()
  clock??={ext:gl.getExtension('EXT_disjoint_timer_query_webgl2'),query:null,busy:false}
  if(!clock.ext||!state.dynamic&&!state.timed)return draw()
  if(clock.busy&&gl.getQueryParameter(clock.query,gl.QUERY_RESULT_AVAILABLE)){
   if(!gl.getParameter(clock.ext.GPU_DISJOINT_EXT)){
    // The two devices share one GPU, so a query also counts time given to
    // the other. The quickest of the last few is the nearest to the truth.
    clock.recent=[...(clock.recent||[]).slice(-9),gl.getQueryParameter(clock.query,gl.QUERY_RESULT)/1e6]
    state.raster=Math.min(...clock.recent)
   }
   clock.busy=false
  }
  if(clock.busy||gl.getQuery(clock.ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY))return draw()
  clock.query??=gl.createQuery()
  gl.beginQuery(clock.ext.TIME_ELAPSED_EXT,clock.query)
  try{return draw()}finally{gl.endQuery(clock.ext.TIME_ELAPSED_EXT);clock.busy=true}
 }
 const stop=()=>{rayUniforms.rayTile.value.w=0}
 // Another base: wait for its trees with the previous lighting on screen.
 const forget=()=>{for(const v of eyes)if(v)v.history=0}
 state.renew=()=>{state.ready=state.admitted=false;forget();if(world)world.complete=false}
 // Steps for the background preparation of a view.
 function* known(){begin();while(!device&&!failed)yield}
 function* finish(scene){
  while(!state.ready&&!failed){state.preparing=true;try{begin(scene)}finally{state.preparing=false}yield}
  // A later prepared view can introduce new mesh detail after initial
  // admission. Give the workers that geometry before the first frame.
  // Never wait for a tree in the normal animation loop.
  if(state.ready&&!failed){
   scene.updateMatrixWorld()
   world.update(scene)
   // A blank or continuously changing scene might never settle. Hand
   // unfinished work back to the animation loop after a bounded warmup.
   for(let i=0;i<64&&world.stats?.missing&&!failed;i++){yield;world.update(scene)}
  }
 }
 return {frame,begin,stop,raster,known,finish,state,reset:forget,get failed(){return failed}}
}

// Reads the traced images from a lit fragment.
export const rayRead=`
vec3 rayNormal(float code){
 float k=abs(code)-1.;
 vec2 p=vec2(mod(k,32.),floor(k/32.))/15.5-1.;
 vec3 n=vec3(p,1.-abs(p.x)-abs(p.y));
 float t=max(-n.z,0.);
 n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;
 return normalize(n);
}
// The four nearest texels, weighted by how well distance and orientation
// match this fragment. A strut thinner than the grid may match none of
// them: then look one ring further along it.
void rayGather(int from,int to,float reach,vec3 n,float t,vec2 slope,inout vec4 a,inout vec4 c){
 vec2 p=gl_FragCoord.xy*rayScale-.5;
 vec2 b=floor(p);
 // Half floats step by a two-thousandth of the distance.
 float tolerance=.0022*t+.12*length(slope)+.002;
 for(int y=from;y<=to;y++)for(int x=from;x<=to;x++){
  vec2 at=clamp(b+vec2(x,y),vec2(0.),rayTile.xy-1.);
  vec2 guide=texelFetch(rayAtlas,ivec2(at),0).gb;
  if(guide.x<=0.)continue;
  ivec2 q=ivec2(at+vec2(0.,rayTile.z));
  // Distance this surface would have at the centre of that texel.
  float expected=t+dot(slope,(at+.5)/rayScale-gl_FragCoord.xy);
  float same=max(0.,dot(rayNormal(guide.y),n));
  same*=same;same*=same;
  vec2 k=max(vec2(0.),1.-abs(at-p)/reach);
  float w=(k.x*k.y+.004)*(.004+exp(-abs(guide.x-expected)/tolerance)*(same+.002));
  a+=w*vec4(texelFetch(rayAtlas,q,0).rgb,1.);
  if(guide.y>0.)c+=w*vec4(texelFetch(rayAtlas,q+ivec2(rayTile.x,0),0).rgb,1.);
 }
}
void rayTaps(vec3 n,float t,vec2 slope,out vec4 diffuse,out vec4 glossy){
 vec4 a=vec4(0.),c=vec4(0.);
 rayGather(0,1,1.,n,t,slope,a,c);
 if(a.a<.12){a=c=vec4(0.);rayGather(-1,2,2.,n,t,slope,a,c);}
 diffuse=a.a>1e-6?vec4(a.rgb/a.a,1.):vec4(0.);
 glossy=c.a>1e-6?vec4(c.rgb/c.a,1.):vec4(0.);
}
`
