// A stand-in for a PC headset, for the browser checks. It provides what the
// game and three.js use of WebXR: two asymmetric eyes, a framebuffer of any
// size, a tracked head and a 'local' space. Add it before the page loads.
// window.fakeHeadset={width,height,ipd,rate,pose(t)} changes it. rate 0 asks
// for the next frame at once, so frame times show what the PC can do.
// Set window.fakeLayers=true before this script for a browser with WebXR Layers
// (Chrome 147 and later). Count actual layer selections separately.
// delay (ms), manual/step, visibility(state), noPose, oneEye and throwPose
// (number of frames, or Infinity) can be combined independently.
(()=>{
 const S=window.fakeHeadset={width:2064,height:2208,ipd:.064,rate:0,pose:()=>({yaw:0,pitch:0,x:0,y:0,z:0}),frames:0,
  requests:[],projections:0,bases:0,afterEnd:0,maxPending:0,overlap:0}
 S.visibility=state=>{
  S.session.visibilityState=state
  S.session.dispatchEvent(new Event('visibilitychange'))
 }
 const mat=(yaw,pitch,p)=>{
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch)
  return Float32Array.of(a,0,-b,0,b*d,c,a*d,0,b*c,-d,a*c,0,...p,1)
 }
 // A pose may give a quaternion q, as a recorded one does, for yaw and pitch.
 const turned=({q:[x,y,z,w],...p})=>({position:{x:p.x,y:p.y,z:p.z,w:1},orientation:{x,y,z,w},
  matrix:Float32Array.of(1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,p.x,p.y,p.z,1)})
 const transform=(yaw,pitch,x,y,z)=>({matrix:mat(yaw,pitch,[x,y,z]),position:{x,y,z,w:1},
  orientation:{x:Math.cos(yaw/2)*Math.sin(pitch/2),y:Math.sin(yaw/2)*Math.cos(pitch/2),z:-Math.sin(yaw/2)*Math.sin(pitch/2),w:Math.cos(yaw/2)*Math.cos(pitch/2)}})
 // Optional tracked controllers. Existing pad-only tests supply no spaces.
 S.hands=()=>{
  S.pulses=0
  S.session.inputSources=['left','right'].map((handedness,i)=>{
   const pose={x:i?.22:-.22,y:-.23,z:-.26,yaw:i?-.1:.1,pitch:-.26}
   const gamepad={axes:[0,0,0,0],buttons:Array.from({length:7},()=>({pressed:false})),
    hapticActuators:[{pulse(){S.pulses++;return Promise.resolve(true)}}]}
   return {handedness,gamepad,targetRaySpace:{pose},gripSpace:{pose}}
  })
 }
 const getPose=space=>{
  if(!space?.pose)return null
  const {yaw,pitch,x,y,z,q,guessed}=space.pose
  return {emulatedPosition:!!guessed,transform:q?turned(space.pose):transform(yaw,pitch,x,y,z)}
 }
 // Tangents of a Quest 3 eye: wider towards the temple than the nose.
 const project=(right,near,far)=>{
  const [l,r]=right?[-.84,1.38]:[-1.38,.84],b=-1.43,t=1
  return Float32Array.of(2/(r-l),0,0,0,0,2/(t-b),0,0,(r+l)/(r-l),(t+b)/(t-b),-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0)
 }
 class Layer{
  constructor(session,gl,{framebufferScaleFactor:k=1}={}){
   this.w=Math.round(S.width*k);this.h=Math.round(S.height*k)
   Object.assign(this,{framebufferWidth:2*this.w,framebufferHeight:this.h,ignoreDepthValues:true,fixedFoveation:0,antialias:false})
   const fbo=gl.getParameter(gl.FRAMEBUFFER_BINDING),rb=gl.getParameter(gl.RENDERBUFFER_BINDING)
   this.framebuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer)
   for(const [at,format] of [[gl.COLOR_ATTACHMENT0,gl.RGBA8],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24]]){
    const b=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,b)
    gl.renderbufferStorage(gl.RENDERBUFFER,format,2*this.w,this.h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,at,gl.RENDERBUFFER,b)
   }
   gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);S.layer=this;S.gl=gl
  }
  getViewport(view){return {x:view.eye==='right'?this.w:0,y:0,width:this.w,height:this.h}}
 }
 // One side-by-side texture for both eyes, the default of createProjectionLayer.
 class Binding{
  constructor(session,gl){this.gl=gl}
  createProjectionLayer({scaleFactor:k=1}={}){
   S.projections++
   const gl=this.gl,w=Math.round(S.width*k),h=Math.round(S.height*k),bound=gl.getParameter(gl.TEXTURE_BINDING_2D)
   const texture=format=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,format,2*w,h);return t}
   const color=texture(gl.RGBA8),depth=texture(gl.DEPTH_COMPONENT24)
   gl.bindTexture(gl.TEXTURE_2D,bound)
   const fbo=gl.getParameter(gl.FRAMEBUFFER_BINDING),framebuffer=gl.createFramebuffer()
   gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0)
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);S.gl=gl
   return S.layer={w,h,color,depth,framebuffer,textureWidth:2*w,textureHeight:h,ignoreDepthValues:false,fixedFoveation:0}
  }
  getViewSubImage({w,h,color,depth},view){return {colorTexture:color,depthStencilTexture:depth,viewport:{x:view.eye==='right'?w:0,y:0,width:w,height:h}}}
 }
 class Session extends EventTarget{
  constructor(){super();Object.assign(this,{inputSources:[],renderState:{depthNear:.1,depthFar:1000},environmentBlendMode:'opaque',visibilityState:S.initialVisibility||'visible',enabledFeatures:['local']});this.waiting=new Map();this.id=0}
  updateRenderState(s){
   if(s.baseLayer instanceof Layer)S.bases++
   Object.assign(this.renderState,s)
  }
  async requestReferenceSpace(type){
   const space=new EventTarget()
   if(type==='bounded-floor'){
    if(!S.bounds)throw Error('No bounded floor')
    Object.defineProperty(space,'boundsGeometry',{get:()=>S.bounds})
    space.pose=S.floorPose||{x:0,y:-1.6,z:0,yaw:0,pitch:0}
    S.floor=space
   }else if(type==='local'){
    S.localRequests=(S.localRequests||0)+1
    if(S.rejectLocal)throw new DOMException('Simulated local failure','NotSupportedError')
    if(S.holdLocal)await new Promise(resolve=>{S.releaseLocal=resolve})
    if(!this.ended)S.local=space
   }
   return space
  }
  requestAnimationFrame(f){
   if(this.ended)S.afterEnd++
   const id=++this.id,go=()=>{
    if(!this.waiting.delete(id)||this.ended)return
    const now=S.clock??performance.now(),p=S.pose(now/1000),{depthNear:n,depthFar:far}=this.renderState
    this.last=now;S.frames++
    const head=p.q?turned(p):transform(p.yaw,p.pitch,p.x,p.y,p.z),m=head.matrix
    const pose={transform:head,views:['left','right'].map((eye,i)=>{
     const d=(i-.5)*S.ipd
     if(p.q)return {eye,transform:turned({...p,x:p.x+d*m[0],y:p.y+d*m[1],z:p.z+d*m[2]}),projectionMatrix:project(i,n,far)}
     return {eye,transform:transform(p.yaw,p.pitch,p.x+d*Math.cos(p.yaw),p.y,p.z-d*Math.sin(p.yaw)),projectionMatrix:project(i,n,far)}
    })}
    if(S.oneEye)pose.views.length=1
    const fail=S.throwPose>0
    if(fail)S.throwPose--
    f(now,{session:this,getViewerPose(){
     if(fail)throw new Error('Simulated viewer pose failure')
     return S.noPose?null:pose
    },getPose})
    S.observe?.()
    S.log?.push([now,p.yaw,performance.now()-now])
    // Like a compositor, keep at most one picture waiting on the GPU.
    this.before=this.fence;this.fence=S.gl?.fenceSync(S.gl.SYNC_GPU_COMMANDS_COMPLETE,0);S.gl?.flush()
   }
   this.waiting.set(id,go)
   S.maxPending=Math.max(S.maxPending,this.waiting.size)
   if(S.manual)S.step=go
   else{
    // With a rate, a picture starts on a beat of the display. One that is not
    // done by then waits for the next beat, as in a headset.
    const c=new MessageChannel(),period=S.rate?1000/S.rate:0
    const next=t=>{this.beat+=period*(1+Math.floor((t-this.beat)/period))}
    let asked
    c.port1.onmessage=()=>{
     const t=performance.now()
     if(period&&!asked){asked=true;this.beat??=t;if(t>this.beat)next(t)}
     if(period&&t<this.beat&&!this.ended)return c.port2.postMessage(0)
     if(this.before&&S.gl.clientWaitSync(this.before,0,0)===S.gl.TIMEOUT_EXPIRED&&!this.ended){
      if(period)next(t)
      return c.port2.postMessage(0)
     }
     if(period)next(t)
     if(this.before)S.gl.deleteSync(this.before)
     this.before=null;c.port1.close();go()
    }
    c.port2.postMessage(0)
   }
   return id
  }
  cancelAnimationFrame(id){this.waiting.delete(id)}
  async end(){
   if(this.ended)return
   if(S.rejectEnd){S.rejectEnd--;throw new DOMException('Simulated end failure','OperationError')}
   if(S.endDelay)await new Promise(resolve=>setTimeout(resolve,S.endDelay))
   this.ended=true
   this.waiting.clear()
   this.dispatchEvent(Object.assign(new Event('end'),{session:this}))
  }
 }
 Object.defineProperty(Navigator.prototype,'xr',{configurable:true,get:()=>({isSessionSupported:async()=>true,requestSession:async(mode,options)=>{
  if(S.pending||S.session&&!S.session.ended)S.overlap++
  S.pending=true
  S.requests.push({mode,...options})
  if(S.delay)await new Promise(resolve=>setTimeout(resolve,S.delay))
  S.pending=false
  if(S.deny)throw new DOMException('Simulated denial','NotAllowedError')
  return S.session=new Session()
 }})})
 window.XRWebGLLayer=Layer;window.XRWebGLBinding=window.fakeLayers?Binding:undefined
 WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{}
 // What one eye was shown, as a picture for a file or a comparison.
 S.picture=eye=>{
  const {gl,layer:{w,h,framebuffer}}=S,data=new Uint8ClampedArray(4*w*h),fbo=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer);gl.readPixels(eye*w,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
  const c=document.createElement('canvas'),x=c.getContext('2d');c.width=w;c.height=h
  const image=x.createImageData(w,h)
  for(let y=0;y<h;y++)image.data.set(data.subarray(4*w*(h-1-y),4*w*(h-y)),4*w*y)
  for(let i=3;i<image.data.length;i+=4)image.data[i]=255
  x.putImageData(image,0,0)
  return c.toDataURL('image/png')
 }
})()
