// Included inside replay(). Project the actual two depth textures into
// each light film. Broad padding allows for the soft disc and depth error.
const w=640,h=512
const lights=[...eyeset].filter(([,k])=>!['L','R'].includes(k))
const masks=Object.fromEntries(lights.map(([,k])=>[k,new Uint8Array(w*h)]))
const vp=c=>c.projectionMatrix.clone().multiply(c.matrixWorldInverse)
function bounds(o,g,c,main){
 if(o.isSkinnedMesh||g.attributes.disturbed||g.attributes.position.count>200000)return null
 const shape=o.isInstancedMesh?o:g
 if(!shape.boundingBox)shape.computeBoundingBox?.()
 const b=shape.boundingBox
 if(!b||b.isEmpty())return null
 const e=vp(c).multiply(o.matrixWorld).elements
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,mask=127
 for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
  const a=e[0]*x+e[4]*y+e[8]*z+e[12],b=e[1]*x+e[5]*y+e[9]*z+e[13]
  const d=e[2]*x+e[6]*y+e[10]*z+e[14],p=e[3]*x+e[7]*y+e[11]*z+e[15]
  mask&=(a< -p?1:0)|(a>p?2:0)|(b< -p?4:0)|(b>p?8:0)|(d< -p?16:0)|(d>p?32:0)|(p<=0?64:0)
  x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)
 }
 if(main)return mask
 // Bounding rectangles are in light clip coordinates, including the
 // local translation of the 4096 x 3072 cab shadow scene.
 const pad=c===cam ? .12 : 3.6
 const dx=2*pad/(c.right-c.left),dy=2*pad/(c.top-c.bottom)
 return [Math.floor(w*.5*(1+x0-dx)),Math.floor(h*.5*(1+y0-dy)),
     Math.ceil(w*.5*(1+x1+dx)),Math.ceil(h*.5*(1+y1+dy))]
}
function sampleEye(eye){
 const get=k=>gl.getParameter(k)
 const source=r.properties.get(mainTarget.depthTexture).__webglTexture
 if(!source)throw Error('missing depth')
 const tex=get(gl.ACTIVE_TEXTURE),program=get(gl.CURRENT_PROGRAM),vao=get(gl.VERTEX_ARRAY_BINDING)
 const read=get(gl.READ_FRAMEBUFFER_BINDING),draw=get(gl.DRAW_FRAMEBUFFER_BINDING),
    viewport=get(gl.VIEWPORT),colors=get(gl.COLOR_WRITEMASK)
 const flags=[gl.DEPTH_TEST,gl.SCISSOR_TEST,gl.STENCIL_TEST,gl.BLEND,gl.CULL_FACE,gl.DITHER].filter(k=>gl.isEnabled(k))
 gl.activeTexture(gl.TEXTURE0)
 const original=get(gl.TEXTURE_BINDING_2D)
 const out=gl.createTexture(),fbo=gl.createFramebuffer(),prog=gl.createProgram(),array=gl.createVertexArray()
 try{
  const shader=(kind,s)=>{
   const q=gl.createShader(kind)
   gl.shaderSource(q,'#version 300 es\nprecision highp float;precision highp int;\n'+s)
   gl.compileShader(q)
   if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q))
   gl.attachShader(prog,q);gl.deleteShader(q)
  }
  shader(gl.VERTEX_SHADER,'uniform highp sampler2D src;uniform mat4 light;' +
   'void main(){ivec2 d=textureSize(src,0);ivec2 at=ivec2(gl_VertexID%d.x,gl_VertexID/d.x);'+
   'float z=texelFetch(src,at,0).x;vec2 xy=(vec2(at)+.5)/vec2(d);'+
   'vec4 p=light*vec4(vec3(xy,z)*2.-1.,1.);'+
   'gl_Position=z==1.?vec4(3.,0.,0.,1.):vec4(p.xy,0.,p.w);gl_PointSize=1.;}')
  shader(gl.FRAGMENT_SHADER,'out vec4 pixel;void main(){pixel=vec4(1.);}')
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  for(const k of flags)gl.disable(k)
  gl.colorMask(true,true,true,true)
  gl.bindVertexArray(array);gl.useProgram(prog)
  gl.bindTexture(gl.TEXTURE_2D,out);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h)
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,out,0)
  gl.viewport(0,0,w,h);gl.bindTexture(gl.TEXTURE_2D,source)
  const data=new Uint8Array(4*w*h)
  for(const [c,k] of lights){
   const project=vp(c)
   if(k==='cab')project.multiply(car.matrixWorld)
   project.multiply(eye.matrixWorld).multiply(eye.projectionMatrixInverse)
   gl.uniformMatrix4fv(gl.getUniformLocation(prog,'light'),false,project.elements)
   gl.clearBufferfv(gl.COLOR,0,new Float32Array(4))
   gl.drawArrays(gl.POINTS,0,mainTarget.width*mainTarget.height)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
   const mask=masks[k]
   for(let i=0;i<w*h;i++)if(data[4*i])mask[i]=1
  }
 }finally{
  gl.useProgram(program);gl.bindVertexArray(vao);gl.bindTexture(gl.TEXTURE_2D,original)
  gl.activeTexture(tex);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw)
  for(const k of flags)gl.enable(k)
  gl.viewport(...viewport);gl.colorMask(...colors)
  gl.deleteFramebuffer(fbo);gl.deleteTexture(out);gl.deleteProgram(prog);gl.deleteVertexArray(array)
 }
}
function misses(d){
 if(!d.box)return false
 const [x,y,u,v]=d.box,mask=masks[d.type]
 for(let j=Math.max(y-1,0);j<Math.min(h,v+1);j++)
  for(let i=Math.max(x-1,0);i<Math.min(w,u+1);i++)if(mask[j*w+i])return false
 return true
}
async function coverage(){
 const tests={
  passed:null,
  empty:()=>true,
  minusCar:k=>k==='car'||k.startsWith('car/'),
  minusSoil:k=>['terrain','stones','ejecta'].includes(k),
  minusBuildings:k=>/^(stage[1-6]|factory|shells|concourse|terraces|docks|domes|airlock)$/.test(k)
 }
 const index=new Map(),positions={}
 for(const d of full){
  const k=d.type+'/'+d.id
  if(!index.has(k))index.set(k,[])
  index.get(k).push(d)
 }
 r.renderBufferDirect=inspect
 r.setRenderTarget(mainTarget)
 for(const eye of eyes){
  for(const [test,hide] of Object.entries(tests)){
   cut=hide;query=null
   world.background=prior.background;r.autoClear=true
   render(world,eye)
   if(test==='passed')sampleEye(eye)
   // The depth renderbuffer is retained in this desktop Chrome
   // (WebGLTextures only invalidates it on OculusBrowser). Replay
   // with depth writes off, including commands which were hidden.
   cut=null;query=test
   world.background=null;r.autoClear=false
   render(world,eye)
  }
 }
 query=null;r.renderBufferDirect=direct
 world.background=prior.background;r.autoClear=prior.clear
 await drain()
 let missed=0
 for(const [q,type,id,test,i] of queries){
  const k=type+'/'+id,pos=k+'/'+test
  const dst=['L','R'].includes(type)?index.get(k)?.[positions[pos]??0]:full[i]
  positions[pos]=(positions[pos]??0)+1
  if(!dst)missed++
  else dst[test]=!!gl.getQueryParameter(q,gl.QUERY_RESULT)
  gl.deleteQuery(q)
 }
 const projected=Object.fromEntries(lights.map(([,k])=>[k,masks[k].reduce((a,b)=>a+b,0)]))
 for(const d of full)if(masks[d.type]){
  if(projected[d.type]>0)d.noReceiver=misses(d)
  delete d.box
 }
 return {missed,projected,size:[w,h],queries:queries.length}
}
