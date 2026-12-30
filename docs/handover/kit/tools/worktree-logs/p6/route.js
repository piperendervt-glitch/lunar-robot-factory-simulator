// The timings and occlusion queries never share a frame. Only M1's own
// QA pages, running at rate 0. This file is evaluated by route.py.
async ([operation, key, n, aligned]) => {
 const {scene:world,renderer:r,ground,models,fieldLight}=T.view
 const gl=r.getContext(),sm=r.shadowMap,info=r.info.render,now=()=>performance.now()
 const delay=t=>new Promise(ok=>setTimeout(ok,t)),round=x=>+x.toFixed(3)
 const turn=key==='stop-back'?Math.PI:0
 const status=()=>{
  const q=J.status(),az=J.F.car.yaw-Math.PI/2
  q.vehicleAz=az
  q.errorDeg=round(Math.atan2(Math.sin(q.az-az),Math.cos(q.az-az))*180/Math.PI)
  return q
 }
 const average=a=>a.reduce((x,y)=>x+y,0)/a.length
 const middle=a=>[...a].sort((x,y)=>x-y)[a.length>>1]
 const undo=[]
 function hook(o,k,wrap){
  const fn=o[k],own=Object.hasOwn(o,k)
  undo.push(()=>{if(own)o[k]=fn;else delete o[k]})
  o[k]=wrap(fn.bind(o))
 }
 const passes=['left','right','sun','cab','hud','other']
 // Except for useProgram, no per-draw wrappers are installed at speed.
 async function live(){
  const events=[],rows=[]
  let cur,eye=0,start=0,cull=0,track,cab
  const empty=()=>Object.fromEntries([...passes,'matrix','list'].map(k=>[k,[0,0,0,0]]))
  function mark(to){
   const t=now()
   if(cur){
    const a=stats[cur]
    a[0]+=t-start
    a[1]+=info.calls-call0
    a[2]+=info.triangles-tri0
   }
   cur=to;start=t;call0=info.calls;tri0=info.triangles
  }
  let stats=empty(),call0=0,tri0=0,layout={},first
  function span(label,fn,...args){
   const prev=cur;mark(label)
   try{return fn(...args)}finally{mark(prev)}
  }
  hook(gl,'useProgram',f=>program=>{
   if(cur&&program)stats[cur][3]++
   return f(program)
  })
  hook(r,'render',f=>(s,c)=>{
   const t=r.getRenderTarget()
   const what=s===world?(eye++===0?'left':'right'):
    t?.width===4096&&t.height===3072&&s.isScene?'cab':
    s.isScene&&t?.width===2*S.layer.w?'hud':'other'
   return span(what,f,s,c)
  })
  hook(world,'updateMatrixWorld',f=>force=>span('matrix',f,force))
  hook(world,'onBeforeRender',f=>(...args)=>{
   span('sun',f,...args)
   cull=now()
  })
  hook(sm,'render',f=>(lights,s,c)=>{
   if(s!==world)return f(lights,s,c)
   if(cull){
    // From scene.onBeforeRender through projection, traversal,
    // object uploads, render-list sort and background preparation.
    const dt=now()-cull
    stats[cur][0]-=dt;stats.list[0]+=dt;cull=0
   }
   return span('sun',f,lights,s,c)
  })
  hook(T.view,'draw',f=>(u,dt)=>{
   first=now()
   return f(u,dt)
  })
  hook(performance,'measure',f=>(k,opts,...rest)=>{
   if(k==='tour tracks')track=opts
   if(k==='tour terrain'&&track){
    layout={fit:track.start-first,tracks:track.end-track.start,
      traffic:opts.start-track.end,ground:opts.end-opts.start}
    cab=opts.end
   }
   return f(k,opts,...rest)
  })
  hook(fieldLight,'cabLight',f=>(...args)=>{
   layout.visor=now()-cab
   return span('cab',f,...args)
  })
  const origin=now()*.001+1.2
  S.pose=t=>({yaw:turn+1.4*Math.sin(.5*(t-origin)),pitch:.12*Math.sin(1.1*(t-origin)),
    x:.03*Math.sin(t-origin),y:.02*Math.sin(1.7*(t-origin)),z:0})
  await delay(1200)
  if(aligned)T.u.az=J.F.car.yaw-Math.PI/2
  const begin=status()
  S.log={push(a){
   if(rows.length>0||events.length>0){
    const page=a[2],sum=Object.values(stats).reduce((s,v)=>s+v[0],0)
    layout.loop=page-sum-Object.values(layout).reduce((s,v)=>s+v,0)
    rows.push({page:round(page),gap:round(a[0]-events.at(-1)),passes:Object.fromEntries(
       Object.entries(stats).map(([k,b])=>[k,[round(b[0]),...b.slice(1)]])),
     update:Object.fromEntries(Object.entries(layout).map(([k,v])=>[k,round(v)])),
     calls:info.calls,tris:info.triangles,eyes:eye})
   }
   events.push(a[0]);stats=empty();layout={};eye=0
  }}
  T.follow(null)
  await delay(1000*n)
  J.follow();S.log=null
  const end=status()
  if(rows.length<10||rows.some(x=>x.eyes!==2))throw Error('missing eyes')
  const summary={ms:round(middle(rows.map(v=>v.page))),gap:round(middle(rows.map(v=>v.gap))),
    calls:Math.round(average(rows.map(v=>v.calls))),frames:rows.length}
  return {begin,end,rows,summary}
 }
 // A fixed pose uses the same cameras, targets, callbacks and draw
 // functions. Repeat full depth maps as a separate diagnostic so the
 // cache and the staggered update cannot bias a hidden pair.
 async function replay(){
  S.pose=()=>({yaw:turn,pitch:-.03,x:0,y:0,z:0})
  await delay(800)
  if(aligned)T.u.az=J.F.car.yaw-Math.PI/2
  let eyes=[],mainTarget,cabTarget,car,cam
  const render=r.render.bind(r),shadow=sm.render.bind(sm)
  function copyEye(c){
   const a=new c.constructor()
   for(const k of ['position','quaternion','scale','projectionMatrix','projectionMatrixInverse',
    'matrixWorldInverse','matrixWorld','matrix'])a[k].copy(c[k])
   for(const k of ['fov','aspect','near','far'])a[k]=c[k]
   a.userData={...c.userData};a.layers.mask=c.layers.mask
   return a
  }
  hook(r,'render',f=>(s,c)=>{
   const t=r.getRenderTarget()
   if(s===world){
    if(eyes.length===2)eyes=[]
    eyes.push(copyEye(c));mainTarget=t
   }else if(t?.width===4096&&t.height===3072&&s.isScene){
    car=s;cam=c;cabTarget=t
   }
   return f(s,c)
  })
  T.follow({dt:.001,due:()=>true})
  if(aligned){
   // Moving the head and returning to centre invalidates the parked
   // cab map. Save its real camera and target on the return frame.
   const rest=S.pose
   S.pose=()=>({...rest(),x:.03})
   await delay(200)
   S.pose=rest
   await delay(200)
  }
  for(let i=0;i<120&&(!car||eyes.length!==2);i++)await delay(16)
  S.manual=true
  while(!S.step)await delay(1)
  J.follow()
  if(eyes.length!==2)throw Error('no snapshot')
  const begin=status(),oldTarget=r.getRenderTarget(),xr=r.xr.enabled
  const prior={matrices:world.matrixWorldAutoUpdate,before:world.onBeforeRender,after:world.onAfterRender,
   shadow:sm.render,map:sm.autoUpdate,background:world.background,clear:r.autoClear}
  const labels=new Map(Object.entries(models).map(([k,o])=>[o,k]))
  const cache=new Map(),proxy=new Map(),all=new Map()
  labels.set(ground.terrain,'terrain')
  if(aligned){
   for(const o of models.field.children)if(o.name)labels.set(o,'field/'+o.name)
   const works=models.factory?.parent
   if(works)labels.set(works,'works')
   for(const o of works?.children||[])if(o.name&&!labels.has(o))
    labels.set(o,'works/'+o.name.replace(/^stageTender\d+$/,'stageTender'))
  }
  function branch(o){
   if(cache.has(o))return cache.get(o)
   let top=o,label
   while(top&&top!==world){
    if(labels.has(top)){label=labels.get(top);break}
    if(top.parent===world)break
    top=top.parent
   }
   if(label==='car')for(let p=o;p!==models.car;p=p.parent)
    if(['EVA','passenger','visitor'].includes(p.name)){label+='/'+p.name;break}
   if(label==='works/stageTender'&&o.isInstancedMesh&&!o.frustumCulled)label+='/wheels'
   if(!label&&(o.geometry?.attributes.bed||o.material===ground.stoneMaterial))label='stones'
   if(!label&&o===ground.earth)label='earth'
   if(!label&&top)label=top.name||top.type+'#'+world.children.indexOf(top)
   cache.set(o,label??'unclassified')
   return cache.get(o)
  }
  models.car.traverseVisible(o=>{
   if(o.geometry)proxy.set(o.userData.cabCaster||o.geometry,branch(o))
  })
  if(car)car.traverse(o=>{if(o.geometry)cache.set(o,proxy.get(o.geometry)??'car')})
  const graph={}
  if(aligned){
   const shown=new Set()
   world.traverseVisible(o=>shown.add(o))
   world.traverse(o=>{
    if(!o.isMesh&&!o.isGroup&&!o.isBone)return
    const bucket=graph[branch(o)]??=[0,0,0,0,0,0]
    bucket[0]++
    if(!shown.has(o))bucket[1]++
    if(o.matrixAutoUpdate)bucket[2]++
    if(o.matrixAutoUpdate&&!shown.has(o))bucket[3]++
    if(o.isMesh&&shown.has(o))bucket[4]++
    if(o.isBone)bucket[5]++
   })
  }
  const eyeset=new Map(eyes.map((c,i)=>[c,i?'R':'L']))
  if(cam)eyeset.set(cam,'cab')
  for(const o of world.children)if(o.isDirectionalLight&&o.castShadow)
    eyeset.set(o.shadow.camera,o.shadow.camera.right-o.shadow.camera.left<=32.001?'near':'far')
  // Actual GPU commands only, ignoring callbacks that clip to zero.
  const full=[],queries=[],depths=[]
  let record=false,query=null,cut=null,seq=0
  const direct=r.renderBufferDirect
  function inspect(c,s,g,m,o,z){
   const label=branch(o),type=eyeset.get(c)
   if(!type)return direct.call(r,c,s,g,m,o,z)
   const main=type==='L'||type==='R'
   if(cut?.(label))return
   const q=(main?query:record)?gl.createQuery():null
   const calls=info.calls,triangles=info.triangles,write=m.depthWrite
   if(q){
    gl.beginQuery(gl.ANY_SAMPLES_PASSED,q)
    if(main)m.depthWrite=false
   }
   try{direct.call(r,c,s,g,m,o,z)}finally{
    if(q){gl.endQuery(gl.ANY_SAMPLES_PASSED);m.depthWrite=write}
   }
   if(info.calls===calls){if(q)gl.deleteQuery(q);return}
   const index=seq++
   if(record){
    if(info.calls!==calls+1)throw Error('multiple draws')
    if(!all.has(label))all.set(label,new Set())
    all.get(label).add(o)
    const attrs=Object.entries(g.attributes).map(([k,v])=>k+v.itemSize+'/'+v.array.constructor.name+(v.normalized?'n':'')).sort().join(',')
    const signature=[m.id,m.side,o.renderOrder,+o.receiveShadow,+o.castShadow,
      +!!o.isInstancedMesh,m.transparent?o.id:'',o.isSkinnedMesh?o.id:'',g.index?1:0,o.type,
      Math.sign(o.matrixWorld.determinant())].join('/')
    full.push({type,label,mesh:o.name,id:o.id,index,mat:m.id,mName:m.name||m.type,
     shape:g.id,inst:o.isInstancedMesh?o.count:0,tri:info.triangles-triangles,colorWrite:m.colorWrite,
     culled:o.frustumCulled,geoGroup:o.parent?.name||'',
     exact:signature+'/'+g.id+'/'+g.drawRange.start+'/'+g.drawRange.count+'/'+(z?.start||0)+'/'+(z?.count||0),
     family:signature+'/'+layoutKey(attrs),skin:!!o.isSkinnedMesh,alpha:!!m.transparent,
     box:bounds(o,g,c,main),depthWrite:write})
   }
   if(q)queries.push([q,type,o.id,query||'passed',index])
  }
  const layouts=new Map()
  function layoutKey(k){if(!layouts.has(k))layouts.set(k,layouts.size);return layouts.get(k)}
  /*RECEIVERS*/
  let measuring=false,sunMs=0,sunDraws=0,keepShadow=[]
  function pair(){
   const start=now(),base=info.calls
   if(car){
    r.setRenderTarget(cabTarget)
    render(car,cam)
   }
   const carEnd=now(),carN=info.calls-base
   sunMs=0;sunDraws=0
   r.setRenderTarget(mainTarget)
   for(const eye of eyes)render(world,eye)
   const total=now()-start
   return [round(total),round(total-sunMs-(carEnd-start)),round(sunMs),round(carEnd-start),
    info.calls-base-carN-sunDraws,sunDraws,carN]
  }
  async function drain(){
   const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   gl.flush()
   await new Promise(ok=>{
    const c=new MessageChannel()
    c.port1.onmessage=()=>{
     if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return c.port2.postMessage(0)
     c.port1.close();c.port2.close();ok()
    }
    c.port2.postMessage(0)
   })
   gl.deleteSync(fence)
  }
  function matrixPairs(){
   // An isolated CPU measurement at the frozen pose, independent of
   // the rendered pass. Recompute all matrices once again before resume.
   const roots=[]
   function walk(o){
    if(!o.visible){if(o.children.length)roots.push([o,o.children]);return}
    for(const child of o.children)walk(child)
   }
   walk(world)
   const none=[]
   function one(hide){
    if(hide)for(const [o] of roots)o.children=none
    const start=now()
    try{
     for(let i=0;i<4;i++)world.updateMatrixWorld()
     return round((now()-start)/4)
    }finally{
     if(hide)for(const [o,children] of roots)o.children=children
    }
   }
   const rows=[]
   for(let i=0;i<n+2;i++){
    const order=i%2===0
    const a=one(!order),b=one(order)
    if(i>=2)rows.push(order?[a,b]:[b,a])
   }
   world.updateMatrixWorld()
   return {roots:roots.length,rows}
  }
  try{
   r.xr.enabled=false;world.matrixWorldAutoUpdate=false
   world.onBeforeRender=world.onAfterRender=()=>{}
   sm.autoUpdate=true
   sm.render=(lights,s,c)=>{
    if(s!==world||c!==eyes[0]||!measuring)return
    for(const [o,m] of keepShadow)o.layers.mask=m
    const start=now(),base=info.calls
    try{shadow(lights,s,c)}finally{
     sunMs+=now()-start;sunDraws+=info.calls-base
     for(const [o] of keepShadow)o.layers.mask=0
    }
   }
   r.renderBufferDirect=inspect
   measuring=record=true
   const fixed=pair()
   measuring=record=false
   r.renderBufferDirect=direct
   await drain()
   const profile=await coverage()
   const count=(label,main)=>full.filter(d=>d.label===label&&(['L','R'].includes(d.type)===main)).length
   const best=main=>[...all.keys()].filter(k=>count(k,main)>0).sort((a,b)=>count(b,main)-count(a,main)).slice(0,15)
   const top=[...new Set([...best(true),...best(false)])]
   if(aligned)for(const k of ['works/stageTender/wheels','train','signs','stones','excavators','lookoutRail','field/driver'])
    if(all.has(k)&&!top.includes(k))top.push(k)
   const timed={}
   measuring=true
   for(let i=0;i<6;i++){pair();await drain()}
   if(aligned){
    // In a separate upper-bound test remove an object from both
    // eye lists only if none of its commands passed either depth
    // test. Retain the original casts, even behind the viewer.
    const failed=new Set(),kept=new Set()
    for(const d of full)if(d.type==='L'||d.type==='R')
      (d.passed===false?failed:kept).add(d.id)
    const omit=new Set()
    world.traverse(o=>{if(failed.has(o.id)&&!kept.has(o.id))omit.add(o)})
    all.set('invisible',omit);top.unshift('invisible')
   }
   for(const k of top){
    const masks=[...all.get(k)].map(o=>[o,o.layers.mask])
    const sample=async skip=>{
     if(skip)for(const [o] of masks)o.layers.mask=0
     if(skip&&k==='invisible')keepShadow=masks
     let data
     try{data=pair()}finally{keepShadow=[];if(skip)for(const [o,m] of masks)o.layers.mask=m}
     await drain()
     return data
    }
    const rows=timed[k]=[]
    for(let i=0;i<n;i++){
     const order=i%2===0
     const a=await sample(!order),b=await sample(order)
     rows.push(order?[a,b]:[b,a])
    }
   }
   all.delete('invisible')
   measuring=false
   if(aligned)profile.matrix=matrixPairs()
   return {begin,end:status(),fixed,counts:{main:best(true),shadow:best(false)},timed,full,profile,graph}
  }finally{
   world.onBeforeRender=prior.before;world.onAfterRender=prior.after
   world.matrixWorldAutoUpdate=prior.matrices;world.background=prior.background
   r.autoClear=prior.clear;sm.autoUpdate=prior.map;sm.render=prior.shadow
   r.renderBufferDirect=direct;r.setRenderTarget(oldTarget);r.xr.enabled=xr
   S.manual=false
   const f=S.step;S.step=null;f()
  }
 }
 try{return await (operation==='live'?live():replay())}
 finally{
  J.follow();S.log=null
  for(const release of undo.reverse())release()
 }
}
