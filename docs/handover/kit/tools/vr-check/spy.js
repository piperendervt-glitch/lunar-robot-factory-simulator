// Records what a page does with the headset and sends it to the local server. Changes nothing but what ?old asks for.
(()=>{
 const T0=performance.now(),lines=[],kind=document.currentScript?.dataset.kind||''
 const say=(...a)=>{lines.push(((performance.now()-T0)/1000).toFixed(2)+' '+a.map(x=>typeof x==='string'?x:x instanceof Error||x?.message?`${x.name||'Error'}: ${x.message} ${String(x.stack||'').slice(0,700)}`:JSON.stringify(x)).join(' ').slice(0,1500))}
 window.vrSay=say
 let sending=false
 const send=async()=>{
  if(sending||!lines.length)return
  sending=true;const n=lines.length
  try{await fetch('/log?kind='+kind,{method:'POST',body:lines.slice(0,n).join('\n')});lines.splice(0,n)}catch{}
  sending=false
 }
 setInterval(send,500)
 addEventListener('pagehide',()=>navigator.sendBeacon('/log?kind='+kind,lines.concat('page left').join('\n')))
 for(const k of ['warn','error']){const f=console[k];console[k]=function(...a){say('console.'+k,...a);return f.apply(this,a)}}
 addEventListener('error',e=>say('uncaught',e.error||e.message||'resource'))
 addEventListener('unhandledrejection',e=>say('unhandled promise',e.reason))
 document.addEventListener('visibilitychange',()=>say('page is',document.visibilityState))
 say('start',kind,navigator.userAgent)
 const OLD=kind.includes('old')
 if(OLD)try{Object.defineProperty(window,'XRWebGLBinding',{value:undefined,configurable:true,writable:true})}catch(e){say('binding stays',e)}
 say('new way of handing over pictures offered by Chrome:',typeof XRWebGLBinding!=='undefined'&&'createProjectionLayer' in XRWebGLBinding.prototype)
 const get=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(type,o){
  const g=get.call(this,type,o)
  if(g&&/webgl/.test(type)&&!this.spied){
   this.spied=true
   const d=g.getExtension('WEBGL_debug_renderer_info')
   say('canvas',type,{ask:o,card:d&&g.getParameter(d.UNMASKED_RENDERER_WEBGL)})
   this.addEventListener('webglcontextlost',e=>say('CONTEXT LOST',e.statusMessage||''))
   this.addEventListener('webglcontextrestored',()=>say('context restored'))
   if(g.makeXRCompatible){const f=g.makeXRCompatible.bind(g);g.makeXRCompatible=()=>{const t=performance.now();say('makeXRCompatible asked');return f().then(v=>{say('makeXRCompatible done',Math.round(performance.now()-t),'ms');return v},e=>{say('makeXRCompatible failed',e);throw e})}}
  }
  return g
 }
 if(typeof XRWebGLBinding!=='undefined')for(const k of ['createProjectionLayer','getViewSubImage']){
  const f=XRWebGLBinding.prototype[k];if(!f)continue
  let told=0
  XRWebGLBinding.prototype[k]=function(...a){
   try{const r=f.apply(this,a);if(told++<2)say(k,{w:r.textureWidth||r.colorTextureWidth,h:r.textureHeight||r.colorTextureHeight,layout:r.layout,noDepth:r.ignoreDepthValues});return r}
   catch(e){if(told++<6)say(k+' THREW',e);throw e}
  }
 }
 let c=null,flat=0,gap=0,last=performance.now(),box
 const count=()=>{flat++;requestAnimationFrame(count)};requestAnimationFrame(count)
 setInterval(()=>{const t=performance.now();gap=Math.max(gap,t-last-100);last=t},100)
 if(navigator.xr){
  const ask=navigator.xr.requestSession.bind(navigator.xr)
  const wrapped=async(mode,o={})=>{
   if(OLD&&o.optionalFeatures)o={...o,optionalFeatures:o.optionalFeatures.filter(x=>x!=='layers')}
   say('ask for the headset',mode,o)
   let s
   try{s=await ask(mode,o)}catch(e){say('headset refused',e);throw e}
   c={asked:0,begun:0,done:0,threw:0,nopose:0,longest:0,at:0}
   const mine=c,t0=performance.now()
   say('session',{state:s.visibilityState,features:s.enabledFeatures&&Array.from(s.enabledFeatures),rate:s.frameRate,rates:s.supportedFrameRates&&Array.from(s.supportedFrameRates)})
   s.addEventListener('visibilitychange',()=>say('headset is',s.visibilityState))
   s.addEventListener('end',()=>{say('session over',mine);if(c===mine)c=null})
   for(const k of ['updateRenderState','updateTargetFrameRate']){
    const f=s[k]?.bind(s);if(!f)continue
    s[k]=a=>{try{const r=f(a);say(k,a&&typeof a==='object'?Object.keys(a):a);r?.then?.(()=>say(k,'done'),e=>say(k,'failed',e));return r}catch(e){say(k+' THREW',e);throw e}}
   }
   const raf=s.requestAnimationFrame.bind(s)
   s.requestAnimationFrame=f=>{
    mine.asked++
    return raf((t,frame)=>{
     mine.begun++;const a=performance.now()
     if(mine.begun===1)say('first picture asked of the page after',Math.round(a-t0),'ms')
     const pose=frame.getViewerPose.bind(frame)
     try{Object.defineProperty(frame,'getViewerPose',{configurable:true,value:space=>{try{const p=pose(space);if(!p)mine.nopose++;return p}catch(e){if(mine.threw<5)say('getViewerPose THREW',e);throw e}}})}catch{}
     try{f(t,frame);mine.done++}
     catch(e){if(mine.threw++<5)say('PICTURE THREW',e);throw e}
     finally{const b=performance.now();mine.at=b;if(b-a>mine.longest){mine.longest=b-a;if(b-a>300)say('a picture took',Math.round(b-a),'ms (number '+mine.begun+')')}}
    })
   }
   return s
  }
  try{Object.defineProperty(navigator.xr,'requestSession',{configurable:true,value:wrapped})}catch(e){say('cannot wrap',e)}
 }else say('no WebXR here')
 setInterval(()=>{
  const m=c&&{...c,longest:Math.round(c.longest),at:undefined,quiet:c.at?Math.round(performance.now()-c.at):-1}
  if(c)c.longest=0
  if(m)say('count',m,{flat,gap:Math.round(gap)});else if(gap>1500)say('page held up',Math.round(gap),'ms')
  flat=0;gap=0
  if(!box&&document.body){box=document.createElement('div');box.style.cssText='position:fixed;right:6px;bottom:6px;z-index:99999;background:#000c;color:#ffb547;font:13px/1.5 "Yu Gothic UI",sans-serif;padding:3px 9px;border-radius:5px;pointer-events:none';document.body.append(box)}
  if(box)box.textContent='記録中 '+kind+(m?'　ヘッドセットに描いた枚数 '+m.done+(m.threw?'　失敗 '+m.threw:''):'　ヘッドセットには入っていません')
 },2000)
})()
