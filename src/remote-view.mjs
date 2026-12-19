// Earth-side range camera. The render graph is disjoint from the surface
// scene, its raycaster, event history, lighting and terrain caches.
import * as T from 'three'
import {cameraPose,defaultCamera,probe} from './predict.mjs'
import {controllerInput} from './xr-controls.mjs'
import {model} from './assemblies.mjs'
import {arm} from './hardware.mjs'
import {roverWrist} from './actuation.mjs'

const V=(...p)=>new T.Vector3(...p)
const cyan=0x5efdeb,gold=0xffbe4f
const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,toneMapped:false,transparent:opacity<1,
 opacity,depthWrite:opacity===1,side:T.DoubleSide})
const add=(parent,o)=>{parent.add(o);return o}
const mesh=(p,g,m)=>add(p,new T.Mesh(g,m))
const pos=s=>V(s.x,s.y,s.z)
const turn=(o,s)=>o.rotation.set(s.roll||0,-(s.pitch||0),s.a||0,'ZYX')
const layout=(g,v)=>g.setAttribute('position',new T.Float32BufferAttribute(v,3))
const radians=Math.PI/180

// Never bridge a missing bin, a column wrap or an old and new exposure.
export function triangulate(frames){
 const vertices=[],faces=[]
 for(const {points=[],indices=[]} of frames){
  const bins=[]
  points.forEach((p,i)=>{
   bins[indices[i]??i]=vertices.length/3
   vertices.push(...p)
  })
  for(let i=0;i<bins.length-33;i++){
   if(i%33===32)continue
   const a=bins[i],b=bins[i+1],c=bins[i+33],d=bins[i+34]
   if(a!=null&&b!=null&&c!=null&&d!=null)faces.push(a,c,b,b,c,d)
  }
 }
 return {vertices,faces}
}

function rangeImage(scene,old){
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,depthWrite:!old,
  uniforms:{tint:{value:0},memory:{value:old?1:0}},
  vertexShader:`varying vec3 p;
   void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 p;
   uniform float tint,memory;
   float grid(vec2 xy){
    vec2 d=abs(fract(xy-.5)-.5)/max(fwidth(xy),vec2(.0001));
    return 1.-smoothstep(.15,.95,min(d.x,d.y));
   }
   void main(){
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    float relief=clamp(.62+1.2*dot(n,vec3(.63,.46,.0)),.24,.97);
    vec3 tone=mix(vec3(.80,.79,.76),vec3(.49,.76,.81),tint);
    vec3 c=tone*relief;
    float contour=abs(fract(p.z*10.-.5)-.5)/max(fwidth(p.z*10.),.0001);
    c+=.035*(1.-smoothstep(.3,1.,contour));
    c*=1.-.18*grid(p.xy*4.);
    c=mix(c,vec3(.74,.89,.90),.38*grid(p.xy));
    gl_FragColor=vec4(mix(c,c*vec3(.42,.65,.76),memory),1.);
   }`
 })
 const ground=mesh(scene,new T.BufferGeometry(),material)
 const dots=add(scene,new T.Points(new T.BufferGeometry(),new T.PointsMaterial({
  color:0xd2ffff,size:1.6,sizeAttenuation:false,transparent:true,opacity:.6,toneMapped:false})))
 // Draw old scans behind current ranges. Sensor noise alone can reverse
 // the depth order of nearly coincident observations.
 if(old)ground.renderOrder=-.5
 let time
 return (frames,key,tint)=>{
  ground.visible=!!frames.length
  dots.visible=!old&&ground.visible
  material.uniforms.tint.value=tint
  if(!frames.length){time=undefined;return}
  if(time===key)return
  time=key
  const {vertices,faces}=triangulate(frames)
  ground.geometry.dispose()
  ground.geometry=layout(new T.BufferGeometry(),vertices).setIndex(faces)
  if(!old){
   dots.geometry.dispose()
   dots.geometry=layout(new T.BufferGeometry(),vertices)
  }
 }
}

function vehicle(scene,articulate,ghost){
 const normal=new T.MeshLambertMaterial({vertexColors:true})
 const paint=ghost?flat(cyan,.27):normal
 const robot={rover:model('rover',paint),builder:model('builder',paint)}
 for(const item of Object.values(robot))scene.add(item)
 const estimate=new T.MeshLambertMaterial({color:cyan,toneMapped:false})
 return (s,full,forecast)=>{
  for(const [type,item] of Object.entries(robot))item.visible=type===s?.kind
  const item=robot[s?.kind]
  if(!item)return
  item.position.copy(pos(s));turn(item,s)
  const {body,tool,arm:boom,wheels=[]}=item.parts,moving=tool||boom
  body.visible=full
  for(const wheel of wheels)wheel.visible=full
  moving.material=ghost?paint:forecast?estimate:normal
  const extension=s.arm||0,yaw=s.wrist||0
  const key=extension+':'+yaw+':'+s.phase
  if(key===moving.userData.key)return
  moving.userData.key=key
  if(tool)articulate(tool,()=>arm([.29,-.13,.635],roverWrist(extension),'de511b',.4,0,yaw))
  else{
   const target=s.phase==='parked'?[-.014+extension*Math.cos(yaw),extension*Math.sin(yaw),.59]:[.86,0,.74-extension]
   articulate(boom,()=>arm([0,0,.37],target,'de511b',1.2,.413,yaw))
  }
 }
}

// Only the envelope and class reported by the feature detector are available.
function landmarks(scene){
 const markers=[],box=new T.BoxGeometry(1,1,1),frame=new T.EdgesGeometry(box)
 const line=new T.LineBasicMaterial({color:0xe5f0fa,toneMapped:false})
 const solid=new T.MeshLambertMaterial({color:0x9cacc1}),loose=flat(0xc17c43)
 const site=flat(gold,.85),disc=new T.RingGeometry(.29,.33,32)
 const base=add(scene,new T.Group()),paint=new T.MeshLambertMaterial({vertexColors:true})
 const cells=[],grid=add(scene,new T.GridHelper(80,80,0x57d5ca,0x57758e))
 grid.rotation.x=Math.PI/2
 grid.material.transparent=true;grid.material.opacity=.36;grid.material.depthWrite=false
 let ship,cell
 return (list,report)=>{
  base.visible=grid.visible=!!report?.equipment
  if(base.visible){
   ship??=add(base,model('lander-open',paint))
   ship.equip(report.equipment)
   base.rotation.set(report.roll||0,report.pitch||0,0)
   base.position.z=-(report.sink||0)
   const {x,y}=report.obs
   grid.position.set(Math.round(x),Math.round(y),0)
  }
  let count=0
  for(const m of cells)m.visible=false
  markers.forEach(m=>m.visible=false)
  list.forEach((s,i)=>{
   if(base.visible&&s.type==='base')return
   if(base.visible&&s.type==='cell'&&s.h<=1&&(!s.shape||s.shape==='frame')){
    cell??=model('frame',paint)
    const m=cells[count++]??=add(base,cell.clone())
    m.position.set(s.x,s.y,s.z+s.h);m.scale.z=s.h;m.visible=true
    return
   }
   if(!markers[i]){
    const group=add(scene,new T.Group())
    markers[i]=group
    mesh(group,box,solid)
    add(group,new T.LineSegments(frame,line))
    mesh(group,disc,site)
   }
   const m=markers[i],spot=s.type==='site',hull=s.type==='base',h=s.h||.5
   const [block,outline,discMark]=m.children
   m.visible=true;m.position.set(s.x,s.y,(s.z||0)+(spot?.02:0))
   m.rotation.set(0,s.pitch||0,s.a||0,'ZYX')
   m.scale.set(s.width||(s.r?2*s.r:hull?7.3:1),s.depth||(s.r?2*s.r:hull?2.96:1),h)
   block.visible=outline.visible=!spot;discMark.visible=spot
   block.position.z=outline.position.z=.5
   block.material=['debris','fall','tip'].includes(s.type)?loose:solid
  })
 }
}

// Vehicle position bands and possible tool contact patches are drawn in
// world coordinates. The front edge is visible even from inside the cab.
function bands(scene){
 const material=new T.LineBasicMaterial({color:gold,toneMapped:false,transparent:true,opacity:.75,depthTest:false})
 const lines=add(scene,new T.LineSegments(new T.BufferGeometry(),material))
 const patch=mesh(scene,new T.BufferGeometry(),flat(gold,.29))
 patch.material.depthTest=false
 lines.renderOrder=3;patch.renderOrder=2
 const hit=mesh(scene,new T.RingGeometry(.85,1,48),flat(0xff6541,.95))
 hit.renderOrder=4;hit.material.depthTest=false
 return (samples,contact)=>{
  lines.visible=patch.visible=!!samples?.length
  hit.visible=!!(contact&&samples?.length)
  if(!lines.visible)return
  const edges=[],strip=[]
  const lo=V(Infinity,Infinity,Infinity),hi=V(-Infinity,-Infinity,-Infinity)
  let last
  for(const s of samples){
   const p=pos(s),a=s.a||0,right=V(Math.sin(a),-Math.cos(a),0)
   const tip=V(...(s.contactPoint||probe(s)))
   lo.min(tip);hi.max(tip)
   const f=p.add(V(.94*Math.cos(a),.94*Math.sin(a),.025))
   const i=f.clone().addScaledVector(right,-.51),j=f.clone().addScaledVector(right,.51)
   const d=V(-1.5*Math.cos(a),-1.5*Math.sin(a),0)
   edges.push(...i,...j,...i,...i.clone().add(d),...j,...j.clone().add(d))
   if(last)strip.push(...last.i,...last.j,...i,...last.j,...i,...j)
   last={i,j}
  }
  for(const [obj,data] of [[lines,edges],[patch,strip]]){
   const g=obj.geometry
   if(g.attributes.position?.array.length===data.length){
    g.attributes.position.array.set(data);g.attributes.position.needsUpdate=true
    g.computeBoundingSphere()
   }else{g.dispose();obj.geometry=layout(new T.BufferGeometry(),data)}
  }
  hit.position.lerpVectors(lo,hi,.5)
  hit.scale.setScalar(.06+.5*lo.distanceTo(hi))
 }
}

function panel(rig){
 const c=document.createElement('canvas')
 c.width=1024;c.height=224
 const g=c.getContext('2d'),map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 const m=flat(0xffffff,.97);m.map=map;m.depthTest=false
 const plane=mesh(rig,new T.PlaneGeometry(1.28,.28),m)
 plane.position.set(0,.01,-1.5);plane.renderOrder=10
 let updated=-Infinity,previous
 return (r,visible,time,fps)=>{
  plane.visible=!!visible
  const labelKey=r.mode+' '+r.obs?.kind+' '+r.obs?.stopped
  if(!visible||previous===labelKey&&time-updated<100)return
  updated=time
  previous=labelKey
  const o=r.obs,err=r.error,contact=r.prediction?.contact
  const raw=r.mode==='A'||r.mode==='D'
  const D=(en,ja)=>r.ja?ja:en
  const label=raw?D('RECEIVED','受信映像'):D('PREDICTION','予測表示')
  const n=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—'
  g.clearRect(0,0,c.width,c.height)
  g.fillStyle='#091723';g.fillRect(0,0,c.width,c.height)
  g.fillStyle=o?.stopped?'#ff7450':raw?'#e0e8ed':'#61f3e1'
  g.fillRect(0,0,7,c.height)
  g.font='bold 32px Arial'
  g.fillText(r.mode+'   '+label+'    '+(o?.kind==='builder'?D('BUILDER','結合機'):D('ROVER','回収車'))+
   '    '+(!o?D('AWAITING DATA','受信待ち'):o.stopped?D('STOP','停止')+'  '+o.stopped:!r.online?D('OFFLINE','途絶'):n(r.age,2)+' s '+D('old','前'))+
   '     '+n(fps,0)+' fps',29,44)
  g.fillStyle='#eff7ff';g.font='27px monospace'
  g.fillText('v '+n(o?.v,3)+' m/s    '+n(o?.force)+' N    Δ '+n(err?.cm)+' cm   '+n(err?.deg)+'°   '+n(err?.px)+' px',29,85)
  g.fillStyle='#f6c16d'
  const hint=r.mode==='C'&&contact&&o?D('Contact','接触')+' +'+n(contact[0]-o.t,2)+'–'+n(contact[1]-o.t,2)+'s':
   r.mode==='D'?D('X  waypoint','X  経由地')+' +'+n(r.spacing??4.5,1)+' m':D('Stick  drive','スティック  走行')
  g.fillText(hint+'    '+D('Hatch = unseen','斜線は未観測'),29,126)
  g.fillStyle='#bfe9e7';g.font='25px Arial'
  g.fillText(D('A  display      B  resume       Right trigger  dig / grip','A  表示切替    B  再開     右トリガー  掘削・把持'),29,166)
  g.fillText(D('Hold right squeeze   ·   raise, lower or turn your hand to aim','右グリップを握り、手を上下・回転してアームを操作'),29,204)
  map.needsUpdate=true
 }
}

// At the nominal camera resolution a few millimetres of disagreement may
// be smaller than one pixel. Show the 2-D residuals at their own scale.
function spreadPanel(rig){
 const c=document.createElement('canvas')
 c.width=400;c.height=168
 const g=c.getContext('2d'),map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 const paint=flat(0xffffff,.94);paint.map=map;paint.depthTest=false
 const plane=mesh(rig,new T.PlaneGeometry(.62,.26),paint)
 plane.renderOrder=10
 let last=-Infinity
 return (r,spatial,now)=>{
  const p=r.prediction
  plane.visible=r.mode==='C'&&!!p?.samples?.length
  if(!plane.visible)return
  if(spatial)plane.position.set(-.44,-.32,-1.5)
  else plane.position.set(-.85,-.19,-1.5)
  if(now-last<90)return
  last=now
  const {x,y,a}=p.state
  const extent=Math.max(...p.samples.map(s=>Math.hypot(s.x-x,s.y-y)))
  const k=51/Math.max(.001,extent)
  g.fillStyle='#0d2030';g.fillRect(0,0,c.width,c.height)
  g.lineWidth=2;g.strokeStyle='#627380'
  g.beginPath();g.arc(90,84,58,0,2*Math.PI);g.stroke()
  g.fillStyle='#7c949c';g.fillRect(90,16,2,136);g.fillRect(22,84,136,2)
  const xy=s=>[90+k*((s.x-x)*Math.sin(a)-(s.y-y)*Math.cos(a)),84-k*((s.x-x)*Math.cos(a)+(s.y-y)*Math.sin(a))]
  g.strokeStyle='#e8a249';g.lineWidth=8;g.beginPath()
  for(const s of p.samples){g.moveTo(90,84);g.lineTo(...xy(s))}
  g.stroke()
  for(const s of p.samples){
   g.fillStyle='#ffbc5f';g.beginPath();g.arc(...xy(s),8,0,2*Math.PI);g.fill()
  }
  g.fillStyle='#66f8e0';g.beginPath();g.arc(90,84,9,0,2*Math.PI);g.fill()
  g.fillStyle='#ffcb86';g.font='bold 25px Arial'
  g.fillText(r.ja?'予測位置の分布':'POSITION SPREAD',166,47)
  g.fillStyle='#edf7ff';g.font='bold 34px Arial'
  g.fillText('± '+(100*extent).toFixed(2)+' cm',166,96)
  g.font='23px Arial';g.fillStyle='#c1d2da'
  g.fillText(r.ja?'機首 ↑　自動縮尺':'Forward ↑  ·  Auto',166,133)
  map.needsUpdate=true
 }
}

function comfortMask(scene){
 const mask=mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 p; void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
  fragmentShader:'varying vec2 p; void main(){gl_FragColor=vec4(.0,.02,.04,smoothstep(.57,.98,length(p)));}'
 }))
 mask.frustumCulled=false;mask.renderOrder=9
 return mask
}

function backdrop(scene){
 const sky=mesh(scene,new T.SphereGeometry(1200,20,12),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;void main(){
   vec3 p=normalize(d);
   float s=fract(24.*(atan(p.y,p.x)+p.z));
   gl_FragColor=vec4(mix(vec3(.036,.069,.115),vec3(.086,.15,.21),smoothstep(.78,.84,s)),1.);
  }`
 }))
 sky.renderOrder=-1
 return sky
}

// Ease the predicted rig only. Raw camera poses, residuals and XR head
// offsets never pass through this display filter.
export function smoothPose(last,s,dt){
 if(!last||last.kind!==s.kind)return s
 const out={...s},weight=1-Math.exp(-dt/.16)
 for(const k of ['x','y','z','arm','wrist','roll','pitch','a']){
  let distance=s[k]-last[k]
  if(!Number.isFinite(distance))continue
  if(k==='a')distance=Math.atan2(Math.sin(distance),Math.cos(distance))
  out[k]=last[k]+weight*distance
 }
 return out
}

function instrumentScene(renderer,articulate){
 const scene=new T.Scene(),rig=add(scene,new T.Group()),stereo=new T.StereoCamera()
 const camera=add(rig,new T.PerspectiveCamera(60,16/9,.04,1800))
 const sky=backdrop(scene),mask=comfortMask(scene),hud=panel(rig),spread=spreadPanel(rig)
 const current=rangeImage(scene,false),memory=rangeImage(scene,true)
 const objects=landmarks(scene),envelope=bands(scene)
 const observed=vehicle(scene,articulate,false),phantom=vehicle(scene,articulate,true)
 const hemi=add(scene,new T.HemisphereLight(0xe8f4ff,0x8ea9de,1.55))
 hemi.position.set(0,0,1)
 const key=add(scene,new T.DirectionalLight(0xfff2d8,2.2))
 key.position.set(3,-5,4)
 const canvas=renderer.domElement
 let last,fps,t0=0,n=0
 return (r,dt)=>{
  const xr=renderer.xr.isPresenting,side=!!r.stereo&&!xr,external=!!r.external&&!xr
  const now=performance.now()
  if(++n>=30){if(t0)fps=1000*n/(now-t0);n=0;t0=now}
  const o=r.obs,p=r.prediction
  const forecast=!!(o&&p?.state&&(external||r.mode==='B'||r.mode==='C'))
  const overlay=forecast&&(r.overlay||external)
  const future=forecast&&(r.smooth||r.smoothing)?smoothPose(last,p.state,dt):p?.state
  last=forecast?future:null
  const target=forecast&&!overlay?future:o
  const s=target||{x:0,y:0,z:0}
  const c={...defaultCamera,...s.camera}
  const prior=(r.frames||[]).filter(f=>f.t==null||f.t<o?.t)
  const keep=!!o&&(forecast||external||xr||side)
  const stamp=(o?.kind||'')+'_'+o?.t
  current(o?.points?.length?[o]:[],stamp,forecast&&!overlay?.85:0)
  const recent=prior.at(-1)
  memory(keep?prior:[],[prior.length,recent?.x,recent?.y,recent?.a].join('/'),0)
  objects(o?(external?r.objects||s.objects||[]:s.objects||[]):[],external&&o?r:null)
  observed(target,external,forecast&&!overlay)
  phantom(overlay?future:null,external)
  envelope(forecast&&r.mode==='C'?p.samples:null,p?.contact)
  hud(r,xr||side,now,fps)
  spread(r,xr||side,now)
  mask.visible=!!r.vignette&&(xr||side)
  if(!xr){
   const width=side||external?innerWidth:c.width,height=side||external?innerHeight:c.height
   if(renderer.getPixelRatio()!==1)renderer.setPixelRatio(1)
   if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
   canvas.style.objectFit='contain'
   camera.position.set(0,0,0)
   camera.quaternion.identity()
   camera.fov=external?42:side?82:c.fov
   camera.aspect=width/height
   camera.focus=1.5
   camera.updateProjectionMatrix()
  }
  const {eye,forward,up}=cameraPose(s)
  const centre=V(...eye)
  rig.position.copy(centre)
  let aim=centre.clone().add(V(...forward)),vertical=V(...up)
  if(xr||side){
   // Put the *head origin* at the camera. Users can look down at the work
   // or up at the console with the same real-world vertical when seated.
   vertical=V(0,0,1)
   aim=centre.clone().add(V(Math.cos(s.a||0),Math.sin(s.a||0),0))
   if(side)camera.rotation.x=-22*radians
  }else if(external){
   const a=r.az||0,b=r.alt??.6,d=r.dist||11
   vertical=V(0,0,1)
   aim=pos(o||s)
   rig.position.copy(aim).addScaledVector(V(Math.sin(a)*Math.cos(b),-Math.cos(a)*Math.cos(b),Math.sin(b)),d)
  }
  rig.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(rig.position,aim,vertical))
  sky.position.copy(rig.position)
  if(!side){renderer.render(scene,camera);return}
  rig.updateMatrixWorld(true)
  stereo.aspect=.5
  stereo.update(camera)
  const w=canvas.width,h=canvas.height
  renderer.setScissorTest(true)
  for(const [i,eyeCamera] of [stereo.cameraL,stereo.cameraR].entries()){
   renderer.setViewport(w*i/2,0,w/2,h)
   renderer.setScissor(w*i/2,0,w/2,h)
   renderer.render(scene,eyeCamera)
  }
  renderer.setScissorTest(false)
  renderer.setViewport(0,0,w,h)
 }
}

export function remoteView(renderer,articulate){
 let draw,input,starting=false
 const xr=renderer.xr
 xr.addEventListener('sessionend',()=>{xr.enabled=false;input=null})
 return {
  render(r,dt){
   draw??=instrumentScene(renderer,articulate)
   if(xr.isPresenting)input?.(xr.getFrame(),xr.getReferenceSpace(),r,performance.now())
   draw(r,dt)
  },
  setAnimationLoop:fn=>renderer.setAnimationLoop(fn),
  async startXR(){
   if(!isSecureContext||!navigator.xr)throw Error('WebXR unavailable')
   if(starting||xr.isPresenting)return
   starting=true
   let session
   try{
    session=await navigator.xr.requestSession('immersive-vr')
    xr.enabled=true
    xr.setReferenceSpaceType('local')
    xr.setFramebufferScaleFactor(.8)
    input=controllerInput()
    await xr.setSession(session)
    const rates=Array.from(session.supportedFrameRates||[]).filter(n=>n>=72)
    if(rates.length&&session.updateTargetFrameRate)
     session.updateTargetFrameRate(Math.min(...rates)).catch(()=>{})
   }catch(error){
    xr.enabled=false
    if(session)await session.end().catch(()=>{})
    throw error
   }finally{starting=false}
  },
  endXR:()=>xr.getSession()?.end()
 }
}
