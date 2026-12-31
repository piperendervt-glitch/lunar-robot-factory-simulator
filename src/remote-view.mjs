// Earth-side range camera. The render graph is disjoint from the surface
// scene, its raycaster, event history, lighting and terrain caches.
import {LAMPS,lampAt} from './heavy-spec.mjs'
import * as T from 'three'
import {deckPoint} from './construction.mjs'
import {cameraPose,defaultCamera,probe} from './predict.mjs'
import {controllerInput} from './xr-controls.mjs'
import {watchFrames,xrPicture} from './xr-frames.mjs'
import {model,pack,scoopAt} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'
import {cinematicHardware} from './cinematic-hardware.mjs'
import {specimenPaint} from './surface.mjs'
import {photoFinish} from './photo-finish.mjs'
import {roverRig,trayWalls,trayGate,bedDepth} from './rover-view.mjs'
import {arm} from './hardware.mjs'
import {roverWrist} from './actuation.mjs'
import {tag,tagBase,inspect,builderPoint,envelope,sockets,metalSockets} from './selection.mjs'
import {winterBays,towerPose} from './winter-rig.mjs'
import {stationLines} from './line-view.mjs'
import {townView} from './town-view.mjs'
import {yardCells} from './yards.mjs'
import {routeAt} from './line-chart.mjs'
import {landedGuest,tileCentre,SERVICE} from './services.mjs'
import {heavyEye,heavyAreas} from './heavy-seat.mjs'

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

function vehicle(scene,articulate,ghost,film=false){
 const normal=film?new T.MeshStandardMaterial({vertexColors:true}):new T.MeshLambertMaterial({vertexColors:true})
 const paint=ghost?flat(cyan,.27):normal
 const robot={rover:model('rover',paint),builder:model('builder',paint)}
 const equip=roverRig(robot.rover,(o,draw)=>mesh(o,film?withDetail(()=>pack(draw)):pack(draw),paint))
 const tray=add(robot.rover,new T.Group())
 tray.position.set(-.53,0,.6)
 for(const draw of [trayWalls,trayGate])mesh(tray,pack(draw),paint)
 if(!ghost)tag(robot.rover,'rover',0)
 for(const item of Object.values(robot))scene.add(item)
 const estimate=new T.MeshLambertMaterial({color:cyan,toneMapped:false})
 let closeup
 return (s,full,forecast,report,graphics)=>{
  for(const [type,item] of Object.entries(robot))item.visible=type===s?.kind
  const item=robot[s?.kind]
  if(!item)return
  if(film)photoFinish(normal,graphics)
  item.position.copy(pos(s));turn(item,s)
  const {body,tool,arm:boom,wheels=[],cross,jack}=item.parts
  let moving=boom
  if(tool){
   const actual=report?.rovers[0]||s
   const {m,shell,wrist,pv,stand,bracket}=equip(actual,report?.sun,!report?.sun)
   body.visible=false
   for(const part of [shell,pv,stand,bracket,tray])if(part)part.visible=full
   tray.scale.z=bedDepth(m.cap)
   moving=wrist
  }else body.visible=full
  for(const part of [...wheels,cross,jack])if(part)part.visible=full
  if(!moving.visible)return
  // The instrument reconstructs a range image. Only the observed tool
  // is shaded as hardware. Keep the map, estimates and XR unchanged.
  moving.material=ghost?paint:forecast?estimate:film?normal:graphics?.photoFinish?
   photoFinish(closeup??=specimenPaint(),graphics,'paint'):normal
  const extension=s.arm||0,yaw=s.wrist||0
  const key=extension+':'+yaw+':'+s.phase+':'+moving.userData.width
  if(key===moving.userData.key)return
  moving.userData.key=key
  if(tool)articulate(moving,()=>scoopAt(roverWrist(extension),yaw,moving.userData.width))
  else{
   const target=s.phase==='parked'?[-.014+extension*Math.cos(yaw),extension*Math.sin(yaw),.59]:[.86,0,.74-extension]
   articulate(boom,()=>arm([0,0,.37],target,'de511b',1.2,.413,yaw))
  }
 }
}

// Forecast, stereo and XR keep their original topology. An independent
// articulated rig keeps the observed tool's vertex layout and pose cache
// consistent even on the frame in which the user switches presets.
export function observedVehicle(scene,articulate){
 const ordinary=vehicle(scene,articulate,false)
 let close
 return (target,external,forecast,report,graphics)=>{
  if(!forecast&&cinematicHardware(graphics)){
   close??=withDetail(()=>vehicle(scene,articulate,false,true))
   ordinary(null)
   close(target,external,false,report,graphics)
  }else{
   close?.(null)
   ordinary(target,external,forecast,report,external?null:graphics)
  }
 }
}

// The external chart can use station reports, unlike the range camera.
// Keep actual ids here; array order is not an identity for a cell or site.
export function reportSymbols(w){
 const result=[]
 const deck=(type,id,x,y,z,width,depth,h)=>result.push({type,id,x,y,z,width,depth,h,deck:true})
 for(const c of w.cells){
  result.push({type:'cell',id:c.id,x:c.x,y:c.y,z:c.z-c.h,h:c.h,shape:c.shape,deck:true,anchor:true})
  if(c.k){
   const b=envelope(c)
   deck('cell',c.id,b.x,b.y,b.z-b.h/2,b.width,b.depth,b.h)
  }
 }
 for(const c of yardCells(w)){
  result.push({type:'cell',id:c.id,x:c.x,y:c.y,z:c.z-c.h,h:c.h,shape:c.shape})
  if(!c.k)continue
  const b=envelope(c)
  result.push({type:'cell',id:c.id,x:b.x,y:b.y,z:b.z-b.h/2,width:b.width,depth:b.depth,h:b.h})
 }
 for(const {x,y,z,id} of w.sites)result.push({type:'site',x,y,z,id,h:.03})
 for(const [id,{x,y}] of w.landers.entries())result.push({type:'lander',id,x,y,z:0,h:1.5})
 for(const t of w.heavy||[])if(t.ready||t.installedKg){
  const {id,x,y,z,a}=t
  if(t.ring){
   for(let i=0;i<LAMPS;i++){
    const [u,v]=lampAt(t,i)
    result.push({type:'heavy',id,x:x+u,y:y+v,z,width:.9,depth:.9,h:1.4})
   }
   continue
  }
  for(const e of heavyAreas(t))result.push({type:'heavy',id,z,a,...e,h:t.ready?e.h:e.h*t.progress})
 }
 w.rovers.forEach(({x,y,z,a},id)=>{
  if(id)result.push({type:'rover',id,x,y,z,a,h:1.125})
 })
 for(let i=0;i<w.equipment.builder;i++){
  if(w.lost.includes(i))continue
  const truck=w.rovers.find(r=>r.lineBuilder===i)
  if(truck){
   result.push({type:'builder',id:i,x:truck.x,y:truck.y,z:truck.z+.8,a:truck.a,h:.3,width:.69,depth:.93})
   continue
  }
  const p=builderPoint(w,i)
  deck('builder',i,p.x,p.y,p.z,.69,.93,.3)
 }
 for(const l of w.lines||[])for(const c of l.carts||[]){
  const p=routeAt(l.points,c.s)
  result.push({type:'line',id:l.id,x:p.x,y:p.y,z:.08,a:p.az,width:.89,depth:.72,h:c.load?.54:.35})
 }
 for(const [key,x] of Object.entries(sockets))if(w.equipment[key])
  deck('equipment',key,x,-1.43,1.065,key==='parcel'?.18:.58,.38,.46)
 for(const [key,[x,width]] of Object.entries(metalSockets))if(w.equipment[key])
  deck('equipment',key,x,-1.92,1.61,width,.8,.92)
 for(const {id,index=0,x,y,z} of winterBays)if(w.equipment[id]>index)
  deck('equipment',id,x,y,z-.25,.8,.5,.5)
 for(const t of w.park?.units||[])if(t.installedKg||t.ready){
  const {x,y,id,baseZ:z}=t
  result.push({type:'tower',id,x,y,z,h:1,width:9,depth:9})
  if(t.fallen){
   const d=t.reach/2
   result.push({type:'tower',id,x:x+t.fallX*d,y:y+t.fallY*d,z,h:1.4,width:12,depth:2*d,a:-Math.atan2(t.fallX,t.fallY)})
  }else{
   result.push({type:'tower',id,x,y,z,h:t.builtHeight||1.4,width:1.2,depth:1.2})
   if(t.panels)result.push({type:'tower',id,x,y,z:z+30-t.panels/2,width:12,depth:.12,h:t.panels/2,a:-w.sun.az})
  }
 }
 for(const t of w.winter?.towers||[]){
  const pose=towerPose(t)
  if(!pose.placed)continue
  const {x,y,id,baseZ=0}=t,h=pose.height+(t.ready?1.94:.44)
  result.push({type:'tower',id,x,y,z:baseZ,h,width:.2,depth:.2})
  if(t.ready)result.push({type:'tower',id,x,y,z:baseZ+h-1,width:3,depth:.12,h:2,a:-w.sun.az})
 }
 if(w.equipment.mast)deck('equipment','radio',-.43,-2.7,1.75,.1,.1,4)
 if(w.equipment.science)deck('equipment','science',-1,-2.1,1.633,.2,.2,.522)
 if(w.equipment.cable)deck('cable','port',-1.83,-2.46,.57,.38,.47,.46)
 for(const [i,x] of [-1.93,-4.43,-7.55].entries()){
  if(i?w.equipment.solar<i:w.equipment.reactor&&!w.realism?.remote)continue
  deck('equipment','solar'+i,x,i?1.32:.86,i?1.91:1.13,i?1.7:1,.83,.16)
 }
 if(w.fission?.modules){
  const {x,y,ready}=w.fission
  result.push({type:'fission',x,y,z:0,h:1.6})
  // The report identifies the connected reel, but contains no HV route.
  if(ready)result.push({type:'cable',id:'fission',x:x+.36,y:y+.67,z:.21,width:.317,depth:.4,h:.4})
 }
 if(landedGuest(w))result.push({type:'port',x:w.port.x,y:w.port.y,z:0,h:1.5})
 for(const p of [w.port,...w.aprons||[]]){
  for(let i=0;i<p.tiles;i++)result.push({type:'port',id:p===w.port?'port':'supply',...tileCentre(p,i),
   z:0,width:SERVICE.tile,depth:SERVICE.tile,h:.03})
 }
 for(const {id,x,y,z,h} of w.debris)result.push({type:'debris',id,x,y,z:z-(h||0),h:h||.75})
 return result
}

// FPV only uses the detector's envelopes. External selection and preview
// nodes must remain invisible when the camera changes to the pilot's view.
function landmarks(scene){
 const drawLines=stationLines(scene)
 const drawTown=townView(scene)
 const markers=[],box=new T.BoxGeometry(1,1,1),frame=new T.EdgesGeometry(box)
 const line=new T.LineBasicMaterial({color:0xe5f0fa,toneMapped:false})
 const solid=new T.MeshLambertMaterial({color:0x9cacc1}),loose=flat(0xc17c43)
 const site=flat(gold,.85),disc=new T.RingGeometry(.29,.33,32)
 const base=add(scene,new T.Group()),paint=new T.MeshLambertMaterial({vertexColors:true})
 const ghost=mesh(base,box,flat(cyan,.27)),frameLine=add(ghost,new T.LineSegments(frame,line.clone()))
 const selection=add(base,new T.LineSegments(frame,line.clone()))
 selection.material.color.setHex(gold)
 const grade=add(scene,new T.LineSegments(frame,line.clone()))
 grade.material.color.setHex(cyan)
 const inactive=new T.MeshBasicMaterial({visible:false})
 const anchors=[],centres=[]
 const cable=tag(mesh(scene,new T.BufferGeometry(),flat(gold)),'cable','port')
 const floor=new T.Plane(V(0,0,1),0)
 const cells=[],grid=add(scene,new T.GridHelper(80,80,0x57d5ca,0x57758e))
 grid.rotation.x=Math.PI/2
 grid.material.transparent=true;grid.material.opacity=.36;grid.material.depthWrite=false
 let ship,cell,priorLine
 function draw(list,report){
  drawLines(report)
  drawTown(report?.report,report?.buildPreview,report?.inspectFocus)
  base.visible=grid.visible=!!report?.equipment
  selection.visible=ghost.visible=cable.visible=grade.visible=false
  for(const a of anchors)a.visible=false
  for(const a of centres)a.visible=false
  if(base.visible){
   ship??=tagBase(add(base,model('lander-open',paint)))
   ship.equip(report.equipment)
   base.rotation.set(report.roll||0,report.pitch||0,0)
   base.position.z=-(report.sink||0)
   const w=report.report,q=report.preview,d=q?.dest
   if(report.grade){
    const {x,y,width,height}=report.grade
    grade.visible=true
    grade.position.set(x,y,0)
    grade.scale.set(width,height,.03)
   }
   const {x,y}=report.inspectFocus||report.obs
   grid.position.set(Math.round(x+(report.pan?.x||0)),Math.round(y+(report.pan?.y||0)),0)
   if(w){
    list=reportSymbols(w)
    // The station chart shows machine envelopes. The cab is inside its
    // own envelope, so show the front drum in its place.
    if(report.cab!=null)for(const m of list)if(m.type==='heavy'&&m.id===report.cab){
     const t=w.heavy.find(t=>t.id===report.cab)
     m.width=1.8;m.depth=3.5;m.h=1.8
     m.x+=4.1*Math.cos(m.a);m.y+=4.1*Math.sin(m.a);m.z+=t.lift*.5
    }
    const c=q&&w.cells.find(a=>a.id===q.id)
    if(c){
     selection.visible=true
     selection.position.set(c.x,c.y,c.z-c.h/2)
     selection.scale.set(1,1,c.h)
     if(d&&(!q.k||q.k!==c.k)){
      const b=envelope(d)
      ghost.visible=true
      ghost.position.set(b.x,b.y,b.z)
      ghost.scale.set(b.width,b.depth,b.h)
      ghost.material.color.setHex(q.issue||q.err?0xff5641:0x38ff89)
      frameLine.material.color.copy(ghost.material.color)
     }
    }
    const line=w.port.line
    cable.visible=!!(line?.length>1)
    if(cable.visible&&line!==priorLine){
     priorLine=line
     cable.geometry.dispose()
     const points=line.map(p=>V(p.x,p.y,.037))
     cable.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,.033,8,false)
    }
   }
  }
  let count=0,anchorCount=0,siteCount=0
  for(const m of cells)m.visible=false
  markers.forEach(m=>m.visible=false)
  list.forEach((s,i)=>{
   if(base.visible&&s.type==='base')return
   if(base.visible&&s.anchor){
    const a=anchors[anchorCount++]??=mesh(base,box,inactive)
    a.visible=true;a.position.set(s.x,s.y,s.z+s.h/2);a.scale.set(.975,.975,s.h)
    a.userData.id=s.id
   }
   if(base.visible&&s.anchor&&s.h<=1&&(!s.shape||s.shape==='frame')){
    cell??=model('frame',paint)
    const m=cells[count++]??=add(base,cell.clone())
    m.position.set(s.x,s.y,s.z+s.h);m.scale.z=s.h;m.visible=true
    tag(m,'cell',s.id)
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
   const parent=s.deck?base:scene
   if(m.parent!==parent)parent.add(m)
   if(base.visible)tag(m,s.type,s.id)
   if(base.visible&&spot){
    const a=centres[siteCount++]??=mesh(scene,new T.CircleGeometry(.33,32),inactive)
    a.visible=true;a.position.set(s.x,s.y,s.z+.02)
    a.userData.id=s.id
   }
   const [block,outline,discMark]=m.children
   m.visible=true;m.position.set(s.x,s.y,(s.z||0)+(spot?.02:0))
   m.rotation.set(0,s.pitch||0,s.a||0,'ZYX')
   m.scale.set(s.width||(s.r?2*s.r:hull?7.3:1),s.depth||(s.r?2*s.r:hull?2.96:1),h)
   block.visible=outline.visible=!spot;discMark.visible=spot
   block.position.z=outline.position.z=.5
   block.material=['debris','fall','tip'].includes(s.type)?loose:solid
  })
 }
 draw.post=(x,y,z)=>base.localToWorld(V(x,y,z))
 draw.buildRay=ray=>{
  ray.applyMatrix4(base.matrixWorld.clone().invert())
  return z=>deckPoint(ray.origin,ray.direction,z)
 }
 draw.pick=(ray,build,groundOnly)=>{
  if(!groundOnly){
   if(build){
    const hit=ray.intersectObjects(anchors.filter(a=>a.visible),false)[0]
    if(hit)return {id:hit.object.userData.id}
    if(ghost.visible&&ray.intersectObject(ghost,false).length)return {place:true}
   }else{
    const hit=inspect(ray,scene)
    if(hit)return hit
    const frame=ray.intersectObjects(anchors.filter(a=>a.visible),false)[0]
    if(frame)return {kind:'cell',id:frame.object.userData.id,x:frame.point.x,y:frame.point.y}
    const point=ray.intersectObjects(centres.filter(a=>a.visible),false)[0]
    if(point)return {kind:'site',id:point.object.userData.id,x:point.point.x,y:point.point.y}
   }
  }
  // Coordinates on the planning grid. Never query the real height field.
  const point=ray.ray.intersectPlane(floor,V())
  return point?{x:point.x,y:point.y}:null
 }
 return draw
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
  g.fillText(r.mode+'   '+label+'    '+(o?.kind==='builder'?D('BUILDER','結合ロボット'):D('ROVER','採掘ローバー'))+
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
 const observed=observedVehicle(scene,articulate),phantom=vehicle(scene,articulate,true)
 const hemi=add(scene,new T.HemisphereLight(0xe8f4ff,0x8ea9de,1.55))
 hemi.position.set(0,0,1)
 const key=add(scene,new T.DirectionalLight(0xfff2d8,2.2))
 key.position.set(3,-5,4)
 const canvas=renderer.domElement
 let last,fps,t0=0,n=0,selectable=false
 function draw(r,dt,graphics,prepare){
  const xr=renderer.xr.isPresenting,side=!!r.stereo&&!xr,external=!!r.external&&!xr
  selectable=external&&!!r.report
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
  observed(target,external,forecast&&!overlay,r.report,xr||side||external&&!cinematicHardware(graphics)?null:graphics)
  phantom(overlay?future:null,external,false,r.report)
  envelope(forecast&&r.mode==='C'?p.samples:null,p?.contact)
  hud(r,xr||side,now,fps)
  spread(r,xr||side,now)
  mask.visible=!!r.vignette&&(xr||side)
  if(!xr){
   // Preserve the reported resolution of cameras and stereo pairs.
   const scale=external?(graphics?.scale??100)/100:1
   const width=side||external?Math.round(innerWidth*scale):c.width,height=side||external?Math.round(innerHeight*scale):c.height
   if(!prepare){
    if(renderer.getPixelRatio()!==1)renderer.setPixelRatio(1)
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
   }
   canvas.style.objectFit='contain'
   camera.position.set(0,0,0)
   camera.quaternion.identity()
   camera.fov=external?r.cab!=null?r.fov:42:side?82:c.fov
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
    if(r.inspectFocus)aim=V(r.inspectFocus.x,r.inspectFocus.y,r.inspectFocus.z??.75)
   if(r.pan)aim.add(V(r.pan.x,r.pan.y,r.pan.z||0))
   rig.position.copy(aim).addScaledVector(V(Math.sin(a)*Math.cos(b),-Math.cos(a)*Math.cos(b),Math.sin(b)),d)
   const unit=r.cab!=null&&r.report?.heavy?.find(t=>t.id===r.cab)
   if(unit){
    const p=heavyEye(unit),yaw=a+p.az
    rig.position.copy(pos(p))
    aim=rig.position.clone().add(V(-Math.sin(yaw)*Math.cos(b),Math.cos(yaw)*Math.cos(b),-Math.sin(b)))
   }
  }
  rig.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(rig.position,aim,vertical))
  sky.position.copy(rig.position)
  if(prepare)return prepare(scene,camera,null)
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
 draw.projection=()=>{
  const project=v=>{
   v.project(camera)
   return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2,v.z>=-1&&v.z<1]
  }
  const buildRay=(x,y,yard)=>{
   if(!selectable||yard!=null)return null
   const ray=new T.Raycaster()
   ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
   return objects.buildRay(ray.ray)
  }
  return {project,buildRay,post:(...p)=>project(objects.post(...p)),ground:(x,y,z)=>project(V(x,y,z))}
 }
 draw.pick=(x,y,build,groundOnly)=>{
  if(!selectable)return null
  const ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
  return objects.pick(ray,build,groundOnly)
 }
 return draw
}

export function remoteView(renderer,articulate){
 let draw,input,starting=false,close
 const xr=renderer.xr
 xr.addEventListener('sessionend',()=>{xr.enabled=false;input=null})
 return {
  render(r,dt,graphics,prepare){
   draw??=instrumentScene(renderer,articulate)
   if(xr.isPresenting)input?.(xr.getFrame(),xr.getReferenceSpace(),r,performance.now())
   draw(r,dt,graphics,prepare)
   if(!prepare&&xr.isPresenting)xrPicture(renderer,xr.getFrame()?.getViewerPose(xr.getReferenceSpace()))
   if(r.external&&!xr.isPresenting)return draw.projection()
  },
  pick:(...args)=>draw?.pick(...args)??null,
  setAnimationLoop:fn=>renderer.setAnimationLoop(fn),
  async startXR(options={}){
   if(!isSecureContext||!navigator.xr)throw Error('WebXR unavailable')
   if(starting||close||xr.isPresenting)throw Error('WebXR session already in progress')
   starting=true
   const {signal,beforeSetup,ready,ended,diagnostics}=options
   const watch=watchFrames(renderer,options)
   const optionalFeatures=typeof __XR_LAYERS__!=='undefined'&&__XR_LAYERS__?['layers','bounded-floor']:['bounded-floor']
   let session,settingUp=false,configured=false,finished=false,closing=false,resolveEnd
   const end=new Promise(resolve=>{resolveEnd=resolve})
   function check(){
    if(signal?.aborted||finished)throw new DOMException('WebXR cancelled','AbortError')
   }
   function finish(){
    if(finished)return
    finished=true;resolveEnd()
    watch.stop()
    signal?.removeEventListener('abort',stop)
    close=null
    if(configured)ended?.()
   }
   function stop(){
    // Three installs its end listener before its animation context
    // exists. Let setSession finish before cancelling our own request.
    if(finished||settingUp||closing)return end
    closing=true
    watch.stop()
    session.end().catch(error=>{
     if(finished)return
     closing=false
     watch.mark('end error',error.name)
     options.endFailed?.(error,stop)
    })
    return end
   }
   try{
    check()
    session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures})
    session.addEventListener('end',finish,{once:true})
    signal?.addEventListener('abort',stop,{once:true})
    watch.attach(session)
    check()
    if(beforeSetup)diagnostics?.mark('beforeSetup')
    if(beforeSetup)await Promise.race([beforeSetup(session),end])
    check()
    // Three 0.180 cannot stop a first session while waiting for its
    // reference space. Obtain it before Three changes the canvas or adds
    // its end listener. An end also releases a pending request.
    diagnostics?.mark('referenceSpace')
    const local=await Promise.race([session.requestReferenceSpace('local'),end])
    check()
    diagnostics?.mark('referenceReady')
    close=stop
    xr.enabled=true
    xr.setReferenceSpaceType('local')
    xr.setFramebufferScaleFactor(.8)
    input=controllerInput()
    const own=Object.getOwnPropertyDescriptor(session,'requestReferenceSpace')
    const request=session.requestReferenceSpace
    session.requestReferenceSpace=type=>type==='local'?Promise.resolve(local):request.call(session,type)
    diagnostics?.mark('setSession')
    settingUp=true
    try{await xr.setSession(session)}finally{
     settingUp=false
     if(own)Object.defineProperty(session,'requestReferenceSpace',own)
     else delete session.requestReferenceSpace
    }
    check()
    // End the UI only after Three has restored the PC render target.
    session.removeEventListener('end',finish)
    session.addEventListener('end',finish,{once:true})
    watch.ready()
    ready?.(session)
    configured=true
    const rates=Array.from(session.supportedFrameRates||[]).filter(n=>n>=72)
    if(rates.length&&session.updateTargetFrameRate){
     const rate=Math.min(...rates)
     diagnostics?.mark('rateRequested',rate)
     session.updateTargetFrameRate(rate).catch(()=>diagnostics?.mark('rateRejected'))
    }
   }catch(error){
    watch.mark('failed',error?.name)
    watch.stop()
    xr.enabled=false
    input=null
    if(session)await stop()
    throw error
   }finally{starting=false}
  },
  endXR:()=>close?.()
 }
}
