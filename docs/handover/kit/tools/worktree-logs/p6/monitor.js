() => {
 // Install before the visit. Rewriting a known display texture is different
 // from its first upload. Render-target storage carries no picture data.
 const T = window.T = lab.trial, S = window.S = fakeHeadset
 const p = WebGL2RenderingContext.prototype, uploaded = new WeakSet()
 let draw
 const hud=window.m1Hud={uploads:[],visible:{}}
 const identify=o=>{
  if(!o)return
  const path=[]
  for(let q=o;q;q=q.parent)path.unshift([q.name||q.type,q.id])
  return path
 }
 const owner=g=>{
  let found
  for(const s of [T.view?.scene,T.inside?.scene?.scene]){
   s?.traverse(o=>{if(!found&&o.geometry===g)found=identify(o)})
   if(found)return found
  }
 }
 const changes = window.changes = [], counts = window.counts = {
  links:0,registered:0,disposed:0,indices:0,indexUpdates:0,images:0,updates:0,gl:0
 }
 window.phase = 'entry'
 const changed = (kind, ...details) => {
  if (!T.entered) return
  counts[kind]++
  if (counts[kind] <= 30) changes.push({phase,kind,details,frame:S.frames,
   draw:draw&&{path:identify(draw.o),gid:draw.g.id,m:[draw.m?.type,draw.m?.name,draw.m?.id],
    indexBytes:draw.g.index?.array?.byteLength,keywords:Object.keys(draw.m?.defines||{})},
   stack:new Error().stack.split('\n').slice(2,9).map(s=>s.replace(/file:.*\/play\//g,''))})
 }
 const observe = (k,fn) => {
  const f=p[k]
  p[k]=function(...args){
   const result=f.apply(this,args)
   if (this===S.gl || !S.gl) fn.call(this,result,...args)
   return result
  }
 }
 observe('getError',code=>{if(code)changed('gl',code)})
 observe('linkProgram',function(_,program){
  if(T.entered)changed('links',this.getAttachedShaders(program).map(s=>{
   const code=this.getShaderSource(s)
   return {bytes:code.length,defines:code.split('\n').filter(l=>l.startsWith('#define ')).slice(0,35)}
  }))
 })
 observe('bufferData',function(_,target,a){
  if(target===this.ELEMENT_ARRAY_BUFFER) changed('indices',a.byteLength??a)
 })
 observe('bufferSubData',function(_,target,offset,a){
  if(target===this.ELEMENT_ARRAY_BUFFER)changed('indexUpdates',a.byteLength)
 })
 // Follow bindings directly. A blocking query per HUD and bone image
 // would serialize GPU and browser many times for every tracked frame.
 const bound=new WeakMap()
 function unit(gl){
  if(!bound.has(gl))bound.set(gl,{slots:new Map(),active:gl.getParameter(gl.ACTIVE_TEXTURE)})
  return bound.get(gl)
 }
 observe('activeTexture',function(_,id){unit(this).active=id})
 observe('bindTexture',function(_,t,tex){
  const b=unit(this)
  b.slots.set(65536*b.active+t,tex)
 })
 for(const k of ['texImage2D','texSubImage2D','texImage3D','texSubImage3D',
                 'compressedTexImage2D','compressedTexImage3D','compressedTexSubImage2D','compressedTexSubImage3D']){
  observe(k,function(_,...args){
   const source=args.findLast(a=>a&&typeof a==='object')
   if (!source) return
   const t=args[0], binding=t===this.TEXTURE_2D?this.TEXTURE_BINDING_2D:
    t===this.TEXTURE_3D?this.TEXTURE_BINDING_3D:
    t===this.TEXTURE_2D_ARRAY?this.TEXTURE_BINDING_2D_ARRAY:this.TEXTURE_BINDING_CUBE_MAP
   const b=unit(this),target=binding===this.TEXTURE_BINDING_CUBE_MAP?this.TEXTURE_CUBE_MAP:t
   const texture=b.slots.get(65536*b.active+target)??this.getParameter(binding)
   if(!texture)return
   if(source.width===1200&&source.height===700)
    hud.uploads.push({phase,entered:T.entered,frame:S.frames,update:uploaded.has(texture)})
   if(uploaded.has(texture)){if(T.entered)counts.updates++;return}
   uploaded.add(texture)
   changed('images',k,source.constructor.name,source.width,source.height,source.byteLength,
           args.map(a=>typeof a==='number'?a:null))
  })
 }
 const hook=()=>{
  const scene=T.view?.scene
  if(!scene)return false
  let g
  scene.traverse(o=>{g??=o.geometry})
  if(!g)return false
  let proto=Object.getPrototypeOf(g)
  while(!Object.hasOwn(proto,'dispose'))proto=Object.getPrototypeOf(proto)
  const dispose=proto.dispose,listen=proto.addEventListener
  proto.addEventListener=function(k,fn){
   if(k==='dispose'&&T.entered)changed('registered',this.id,this.name,this.attributes.position?.count,
      this.index?.count,Object.keys(this.attributes),owner(this))
   return listen.call(this,k,fn)
  }
  proto.dispose=function(){
   changed('disposed',this.id,this.name,this.attributes.position?.count,this.index?.count)
   return dispose.call(this)
  }
  const renderer=T.view.renderer,buffer=renderer.renderBufferDirect
  renderer.renderBufferDirect=function(c,s,g,m,o,group){
   if(m?.map?.image?.width===1200&&m.map.image.height===700&&m.opacity>.01&&g.drawRange.count){
    const v=hud.visible[phase]??={first:S.frames,draws:0,room:T.inside?.door.room,opacity:0}
    v.last=S.frames;v.draws++;v.opacity=Math.max(m.opacity,v.opacity)
   }
   draw={g,m,o}
   try{return buffer.call(this,c,s,g,m,o,group)}finally{window.p6Units?.draw(renderer,m,o);draw=null}
  }
  window.hooked=true
  return true
 }
 if(!hook()){
  const watch=setInterval(()=>{if(hook())clearInterval(watch)},12)
 }
}
