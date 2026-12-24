// Software drivers cannot share a WebGPU canvas with WebGL. Give the page a
// plain texture, read it back and upload the picture of the previous call.
// Only right for a stopped clock.
// Drawn in software the links are ready at once; say so, as rays require.
(()=>{
 const own=new WeakMap(),get=OffscreenCanvas.prototype.getContext,P=WebGL2RenderingContext.prototype,up=P.texSubImage2D
 window.softPending=0
 OffscreenCanvas.prototype.getContext=function(kind,...a){
  if(kind!=='webgpu')return get.call(this,kind,...a)
  const k={configure:o=>{k.o=o;k.t?.destroy();k.t=null},getCurrentTexture:()=>k.t??=k.o.device.createTexture({size:[this.width,this.height],format:k.o.format,usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC})}
  own.set(this,k);return k
 }
 P.texSubImage2D=function(...a){
  const k=own.get(a.at(-1))
  if(!k)return up.apply(this,a)
  const {device}=k.o,{width:w,height:h}=k.t,row=Math.ceil(8*w/256)*256
  const b=device.createBuffer({size:row*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),e=device.createCommandEncoder()
  e.copyTextureToBuffer({texture:k.t},{buffer:b,bytesPerRow:row},[w,h]);device.queue.submit([e.finish()])
  softPending++
  b.mapAsync(GPUMapMode.READ).then(()=>{
   const s=new Uint16Array(b.getMappedRange()),d=new Uint16Array(4*w*h)
   for(let y=0;y<h;y++)d.set(s.subarray(y*row/2,y*row/2+4*w),4*w*y)
   k.last={w,h,d};b.destroy();softPending--
  })
  if(k.last?.w===w&&k.last.h===h)up.call(this,this.TEXTURE_2D,0,0,0,w,h,this.RGBA,this.HALF_FLOAT,k.last.d)
 }
})()
;(()=>{
 const P=WebGL2RenderingContext.prototype,ext=P.getExtension,get=P.getProgramParameter,list=P.getSupportedExtensions
 P.getExtension=function(n){return n==='KHR_parallel_shader_compile'?{COMPLETION_STATUS_KHR:37297}:ext.call(this,n)}
 P.getSupportedExtensions=function(){return [...list.call(this),'KHR_parallel_shader_compile']}
 P.getProgramParameter=function(p,k){return k===37297?true:get.call(this,p,k)}
})()
