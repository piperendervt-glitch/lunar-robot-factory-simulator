// Puts the page on a clock that only the film script moves. Until
// __film.hold() the clock follows real time, so that the page can load.
// Afterwards nothing in the page advances except by __film.step(ms).
(()=>{
 const real={now:performance.now.bind(performance),raf:requestAnimationFrame.bind(window),later:setTimeout.bind(window),every:setInterval.bind(window)}
 const epoch=Date.UTC(2026,11,22),start=real.now()
 let held=false,V=0,id=0,frames=new Map(),timers=new Map()
 const now=()=>held?V:real.now()-start
 performance.now=now
 Date.now=()=>epoch+Math.floor(now())
 window.requestAnimationFrame=fn=>{frames.set(++id,fn);return id}
 window.cancelAnimationFrame=i=>{frames.delete(i)}
 const timer=(fn,ms,repeat,args)=>{timers.set(++id,{at:now()+Math.max(repeat?1:0,+ms||0),fn,args,repeat:repeat&&Math.max(1,+ms||0)});return id}
 window.setTimeout=(fn,ms,...args)=>timer(fn,ms,false,args)
 window.setInterval=(fn,ms,...args)=>timer(fn,ms,true,args)
 window.clearTimeout=window.clearInterval=i=>{timers.delete(i)}
 // The same take gives the same pictures every time.
 let seed=20261222
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // The simulation stops a batch at a real-time limit. Slow its clock so
 // that a slow picture never costs simulated time.
 const Real=Blob,slow='{const n=performance.now.bind(performance);performance.now=()=>n()*1e-4}\n'
 window.Blob=function(parts,options){return new Real(options?.type==='text/javascript'?[slow,...parts]:parts,options)}
 window.Blob.prototype=Real.prototype
 function due(){
  for(let guard=0;guard<10000;guard++){
   let next
   for(const [i,t] of timers)if(t.at<=now()&&(!next||t.at<next[1].at))next=[i,t]
   if(!next)return
   const [i,t]=next
   if(t.repeat)t.at+=t.repeat;else timers.delete(i)
   if(typeof t.fn==='function')t.fn(...t.args)
  }
 }
 function paint(){
  const list=frames;frames=new Map()
  const t=now()
  for(const fn of list.values())fn(t)
 }
 // CSS transitions and animations belong to the browser's own clock.
 const moving=new Map()
 function animate(){
  for(const a of document.getAnimations()){
   if(!moving.has(a)){moving.set(a,V-(a.currentTime||0));a.pause()}
   const at=V-moving.get(a),end=a.effect?.getComputedTiming().endTime
   if(end!=null&&at>=end){moving.delete(a);a.finish()}else a.currentTime=at
  }
 }
 real.every(()=>{if(!held)due()},4)
 const pump=()=>{if(!held){paint();real.raf(pump)}}
 real.raf(pump)
 // One finished picture is the mean, in linear light, of several pictures of
 // the same instant. Each one looks through a slightly different part of the
 // pixel, so outlines and shadow edges come out smooth. Labels are placed by
 // the last one, which looks through the centre.
 let jitter=[0,0],stack,drawn=0
 function lens(){
  const {T,renderer}=rtScene,proto=T.PerspectiveCamera.prototype,project=proto.updateProjectionMatrix,render=renderer.render
  const wide=c=>c.isPerspectiveCamera&&c.aspect>1.2
  proto.updateProjectionMatrix=function(){
   project.call(this)
   if(!wide(this))return
   this.shifted=jitter
   if(!jitter[0]&&!jitter[1])return
   const e=this.projectionMatrix.elements
   e[8]+=jitter[0]*2/renderer.domElement.width;e[9]+=jitter[1]*2/renderer.domElement.height
   this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
  }
  renderer.render=function(scene,camera){
   drawn++
   if(wide(camera)&&camera.shifted!==jitter)camera.updateProjectionMatrix()
   return render.call(this,scene,camera)
  }
  const from=renderer.domElement,to=document.createElement('canvas'),gl=to.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  if(!gl.getExtension('EXT_color_buffer_float')||!gl.getExtension('EXT_float_blend'))throw Error('no float blending')
  to.id='__mean';from.after(to)
  const program=body=>{
   const p=gl.createProgram()
   for(const [kind,text] of [[gl.VERTEX_SHADER,'#version 300 es\nout vec2 at;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;at=p;gl_Position=vec4(p*2.-1.,0,1);}'],
    [gl.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;precision highp sampler2D;in vec2 at;out vec4 c;uniform sampler2D map;uniform float share;'+body]]){
    const x=gl.createShader(kind);gl.shaderSource(x,text);gl.compileShader(x);gl.attachShader(p,x)
   }
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   return {p,share:gl.getUniformLocation(p,'share')}
  }
  const add=program('void main(){vec3 x=texture(map,at).rgb;c=vec4(mix(x/12.92,pow((x+.055)/1.055,vec3(2.4)),step(.04045,x))*share,1);}')
  const show=program('void main(){vec3 x=texelFetch(map,ivec2(gl_FragCoord.xy),0).rgb;c=vec4(mix(x*12.92,1.055*pow(max(x,vec3(1e-9)),vec3(1./2.4))-.055,step(.0031308,x)),1);}')
  const near=()=>{for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)}
  const picture=gl.createTexture(),sum=gl.createTexture(),target=gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D,picture);near()
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
  let size=''
  return {
   start(){
    const {width:w,height:h}=from
    for(const k of ['objectFit','width','height','transform','opacity','display'])to.style[k]=from.style[k]
    to.style.pointerEvents='none'
    to.style.visibility='visible'
    gl.bindFramebuffer(gl.FRAMEBUFFER,target)
    if(size!==w+','+h){
     size=w+','+h;to.width=w;to.height=h
     gl.bindTexture(gl.TEXTURE_2D,sum);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null);near()
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sum,0)
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('no float target')
    }
    gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)
   },
   add(share){
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
    gl.useProgram(add.p);gl.uniform1f(add.share,share)
    gl.bindTexture(gl.TEXTURE_2D,picture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,from)
    gl.drawArrays(gl.TRIANGLES,0,3)
   },
   hide(){to.style.visibility='hidden'},
   finish(){
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.BLEND)
    gl.useProgram(show.p);gl.bindTexture(gl.TEXTURE_2D,sum);gl.drawArrays(gl.TRIANGLES,0,3)
   }
  }
 }
 // Offsets that fill the pixel and a little of its neighbours evenly, with a
 // mean of zero, centre last.
 function offsets(n){
  if(n<2)return [[0,0]]
  const p=Array.from({length:n},(_,i)=>[1.3*((.5+(i+1)*.7548776662)%1-.5),1.3*((.5+(i+1)*.5698402910)%1-.5)])
  const m=[0,1].map(k=>p.reduce((s,x)=>s+x[k],0)/n)
  for(const x of p){x[0]-=m[0];x[1]-=m[1]}
  p.sort((a,b)=>Math.hypot(...b)-Math.hypot(...a))
  const c=p.at(-1),k=n/(n-1)
  // Moving the last one to the centre shifts the mean by a hair. Undo it.
  for(const x of p.slice(0,-1)){x[0]+=c[0]*(k-1);x[1]+=c[1]*(k-1)}
  p[n-1]=[0,0]
  return p
 }
 const glides=[]
 const film=window.__film={
  get t(){return V},get held(){return held},
  hold(){V=now();held=true},
  // Draw again without moving the clock.
  again(){paint()},
  offsets,
  // The finished picture of this instant: `views` pictures through different
  // parts of the pixel, with `samples` ray samples shared between them.
  async expose(views,samples){
   stack??=lens()
   const S=window.rtLight?.state,list=offsets(views)
   let traced=0
   stack.start()
   for(const [i,at] of list.entries()){
    jitter=at
    let done
    const more=Math.max(0,Math.round(samples*(i+1)/views)-traced-1)
    for(let k=0;k<more&&S?.again;k++){done=S.again();traced++}
    if(S)S.again=null
    drawn=0
    paint()
    // The title is a still picture that the game stops drawing. Ask for it
    // once more. Any other view at rest stays on the screen as it is.
    if(!drawn&&document.getElementById('home')){dispatchEvent(new Event('resize'));paint()}
    if(!drawn){jitter=[0,0];stack.hide();return [0,traced]}
    if(S?.again)traced++
    stack.add(1/views)
    if(i&1&&S?.again)await done
   }
   stack.finish()
   return [views,traced]
  },
  step(ms){
   V+=ms
   due()
   for(const g of [...glides]){
    const k=Math.min(1,(V-g.at)/g.ms),e=k*k*(3-2*k)
    g.node.scrollTop=g.from+(g.to-g.from)*e
    if(k===1)glides.splice(glides.indexOf(g),1)
   }
   animate()
   paint()
  },
  // Scroll the panel around an element instead of jumping to it.
  glide(e,block='nearest',ms=600){
   const chain=[];for(let n=e.parentElement;n;n=n.parentElement)if(n.scrollHeight>n.clientHeight+1)chain.push([n,n.scrollTop])
   e.scrollIntoView({block,behavior:'instant'})
   let far=0
   for(const [node,from] of chain){const to=node.scrollTop;node.scrollTop=from;if(Math.abs(to-from)>1){glides.push({node,from,to,at:V,ms});far=Math.max(far,Math.abs(to-from))}}
   return far
  },
  // Work in flight outside the clock: the simulation worker, pictures.
  async settle(){
   for(let i=0;i<4000;i++){
    if(!window.lab?.busy&&![...document.images].some(m=>m.src&&!m.complete))return true
    await new Promise(r=>real.later(r,i<50?0:4))
   }
   return false
  },
  wait:ms=>new Promise(r=>real.later(r,ms))
 }
})()
