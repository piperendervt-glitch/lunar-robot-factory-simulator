import * as T from 'three'
import {wearArm} from './suit-wear.mjs'
import {box as B,cyl as C,rod as R,group} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {forearmLength,forearmParts,gloveParts,gloveDust} from './suit-glove.mjs'
import {suitMeshes,tapes,applyGrit} from './suit-material.mjs'
import {stick,yaw} from './xr-controls.mjs'
import {LEAN} from './vr-gait.mjs'
import {xrPicture} from './xr-frames.mjs'
import {walkOverlay,walkEye,eyeRig} from './vr-walk-view.mjs'
import {evaStatus} from './eva.mjs'
import {SUIT} from './eva-physics.mjs'
import {propagation} from './remote-clock.mjs'
import {SENSOR} from './exposure.mjs'
import {helmetAirView} from './helmet-air-view.mjs'
import {suitMotion,handTargets,usingTool} from './suit-motion.mjs'
import {suitButtons} from './vr-buttons.mjs'
import {visorHud,nextPage} from './visor-hud.mjs'
import {suitJob} from './visor-suit.mjs'

const white='f2f0e6',metal='bdc4c8',seal='242d38',trim='586574'
const radians=Math.PI/180
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const up=new T.Vector3(0,0,1)
// How far the head may lean out of the walking position, in metres. Further
// steps in the room are not followed, so nobody can lean through a wall.
export {LEAN}
// The anchor is the point of the room that lies at the walking position. It
// trails a head that leaves the range, and returns the offset inside it.
export function lean(anchor,{x,y,z}){
 const dx=x-anchor.x,dz=z-anchor.z,d=Math.hypot(dx,dz)
 if(d>LEAN.side){anchor.x+=dx*(1-LEAN.side/d);anchor.z+=dz*(1-LEAN.side/d)}
 anchor.y=Math.min(y+LEAN.down,Math.max(y-LEAN.up,anchor.y))
 return new T.Vector3(x-anchor.x,y-anchor.y,z-anchor.z)
}
// The arms belong to the body. It follows a head turned beyond a comfortable angle.
export function bodyYaw(body,head,limit=65*radians){
 const d=wrap(head-body)
 return Math.abs(d)>limit?wrap(head-Math.sign(d)*limit):body
}
function cuff(){
 // A raised forearm supports the display. The rear case, fasteners,
 // arm, cuff, palm and articulated finger pads share its local basis.
 B(0,0,-.024,.345,.162,.045,white,.019,.01)
 B(0,0,-.006,.335,.155,.024,trim,.016,.006)
 B(0,0,.004,.311,.134,.009,seal,.008)
 for(const i of [-1,1]){
  for(const j of [-1,1])C(i*.155,j*.059,.008,.0045,.005,metal,8)
  B(i*.157,0,.006,.008,.034,.006,i<0?'de511b':'e8aa42')
 }
 for(const x of [-.045,.112])B(x,-.012,-.051,.032,.094,.032,trim,.008,.004)
}
// The powered service tool is part of the landed suit kit. Its optical
// head is active during the gauge, inspection and calibration steps.
function serviceTool(){
 C(.293,.468,-.35,.025,.245,seal,20,.004)
 for(const z of [-.295,-.463])C(.293,.468,z,.031,.013,trim,20,.003)
 group([.293,.49,-.198],0,()=>{
  B(0,0,0,.147,.251,.145,trim,.023,.017)
  B(0,.004,.001,.157,.14,.154,'e8aa42',.021,.013)
  B(0,-.13,0,.12,.027,.095,seal,.009,.006)
  B(0,-.146,.012,.081,.01,.034,'479887',.005)
  for(const side of [-1,1])R([.035*side,.107,-.003],[.035*side,.174,-.003],.03,metal,12)
 },.76)
}
function raisedArm(side,tape,person){
 const right=side===1,m=new T.Matrix4()
 const joint=right?new T.Vector3(.337,.384,-.39):new T.Vector3(.158,-.02,-.117)
 const forearm=forearmParts(false,side,tape,true),hand=gloveParts(false,side,right)
 if(!right){
  // The old sleeve ended at the lower edge of the raised instrument
  // view. Follow its last courses back over the shoulder, beyond both
  // eyes' downward field. Only the upper sleeve reaches x < -120 mm.
  // Transport normals by the inverse transpose of the same extension.
  const n=new T.Vector3()
  for(const [,g] of forearm){
   const {position:p,normal}=g.attributes
   for(let i=0;i<p.count;i++){
    const x=p.getX(i)
    if(x>=-.12)continue
    const t=Math.min(1,(-x-.12)/.41),f=t*t*(3-2*t),d=6*t*(1-t)/.41
    p.setXYZ(i,x-.46*f,p.getY(i),p.getZ(i)+.056*f)
    n.fromBufferAttribute(normal,i)
    n.x=(n.x+.056*d*n.z)/(1+.46*d)
    n.normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
   }
  }
 }
 const count=list=>list.reduce((sum,[,g])=>sum+g.attributes.position.count,0)
 const mask=new Float32Array(count(hand))
 let next=0
 for(const [kind,g] of hand){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)mask[next++]=gloveDust(p.getX(i),p.getY(i),p.getZ(i),side,kind==='resin')
 }
 // Keep the display basis fixed. The right palm curls around the handle,
 // whose axis lies 44 mm inwards and 84 mm beyond the wrist bearing.
 if(right)m.makeRotationX(Math.PI/2+.55)
 else m.makeBasis(new T.Vector3(0,0,-1),new T.Vector3(0,-1,0),new T.Vector3(-1,0,0))
 for(const [,g] of forearm)g.translate(0,0,forearmLength).applyMatrix4(m).translate(...joint)
 const sleeve=m.clone()
 if(right)m.makeRotationX(Math.PI/2)
 else m.premultiply(new T.Matrix4().makeRotationZ(-.34))
 for(const [,g] of hand)g.applyMatrix4(m).translate(...joint)
 if(right)for(const [,g] of [...forearm,...hand])
  g.translate(-.293,-.468,0).rotateZ(.36).translate(.293,.468,0)
 const arm=suitMeshes([...forearm,...hand,['shell',pack(right?serviceTool:cuff)]],true)
 const sections=[{first:count(forearm),mask}]
 wearArm(arm,person,side,count(forearm),mask.length,joint,sleeve,m)
 let previous
 arm.soil=grit=>{
  if(grit===previous)return
  previous=grit
  applyGrit(arm,sections,grit)
 }
 if(right)arm.position.set(.008,.012,0)
 arm.children[0].castShadow=false
 return arm
}
const hhmm=t=>{
 const s=Math.max(0,Math.floor(t))
 return Math.floor(s/3600)+':'+[Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function wrist(scene){
 const canvas=document.createElement('canvas')
 canvas.width=840;canvas.height=340
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 texture.anisotropy=4
 texture.generateMipmaps=false
 texture.minFilter=T.LinearFilter
 const box=new T.Group(),tool=new T.Group(),left=new T.Group()
 box.userData.debugArm=tool.userData.debugArm=true
 const screen=new T.Mesh(new T.PlaneGeometry(.295,.1194),new T.MeshBasicMaterial({map:texture,color:new T.Color().setScalar(SENSOR/5)}))
 screen.position.z=.01;box.add(left,screen);scene.add(box,tool)
 const tracked=new T.Mesh(pack(cuff),new T.MeshStandardMaterial({vertexColors:true,roughness:.58}))
 tracked.receiveShadow=true
 tracked.userData.debugGuide=true
 box.add(tracked)
 // A low reserve stays visible even if the instrument is by the hip. In a
 // headset the line on the visor tells it.
 const warning=new T.Mesh(screen.geometry,screen.material)
 warning.userData.debugGuide=true
 scene.add(warning)
 let last='',tape,person
 const print=(x,y,text,n=34,color='#b3cdcf')=>{
  ctx.font='bold '+n+'px Consolas,monospace';ctx.fillStyle=color;ctx.fillText(text,x,y)
 }
 return (w,eye,u,q,body,dt=0)=>{
  if(!q){box.visible=tool.visible=warning.visible=false;return}
  // Made to be read in the sun, the instrument is turned down indoors.
  const room=scene.userData.room
  screen.material.color.setScalar(room?SENSOR*4*room.key/136000:SENSOR/5)
  box.visible=!u.helmet.debug?.aiming
  tool.visible=usingTool(w.crew.eva)
  warning.visible=false
  const e=w.crew.eva,s=e.suit,v=u.helmet,endless=e.unlimited&&!w.status
  const assignment=tapes[(e.person-1)%tapes.length]
  if(e.person!==person){
   person=e.person
   tape=assignment
   for(const [group,side] of [[left,-1],[tool,1]]){
    group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
    group.clear().add(raisedArm(side,tape,person))
   }
  }
  left.children[0].soil(s.grit??0)
  if(tool.visible)tool.children[0].soil(s.grit??0)
  const scale=v.stereo?.84:1
  const a=u.az
  tool.position.copy(eye);tool.rotation.z=a;tool.scale.setScalar(scale)
  tracked.visible=!!body?.display
  left.visible=!tracked.visible
  if(body?.left){
   box.visible&&=tracked.visible
   if(tracked.visible)body.display.decompose(box.position,box.quaternion,box.scale)
   if(!e.unlimited&&(q.remaining-q.back<600||['oxygen','kwh','water'].some(k=>s[k]<.2*SUIT[k]))){
    warning.visible=!v.tracking
    warning.position.copy(eye)
    warning.rotation.set(Math.PI/2,0,u.az+v.yaw,'ZXY')
    warning.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(body.headPitch,0,0)))
    warning.translateZ(-.82);warning.translateY(-.32)
   }
  }else{
   // On a flat screen the forearm hangs until the wearer looks down.
   if(v.lowered!==undefined){v.lowered+=((u.alt<-.24?0:1)-v.lowered)*(1-Math.exp(-dt/.12));box.visible&&=v.lowered<.98}
   const offset=new T.Vector3(-.055,.51,-.234-.5*(v.lowered||0)).applyAxisAngle(up,a)
   box.position.copy(eye).add(offset)
   box.rotation.set(Math.PI/2-.45,0,a+.045,'ZXY')
   box.scale.setScalar(scale)
  }
  const label=suitJob(e,q)
  const delay=propagation(w.teleop,w.radio?.mbps===4)
  // No finer than the display can show, or it is painted in every frame.
  const state=[delay.toFixed(2),...['oxygen','kwh','water'].flatMap(k=>[s[k].toFixed(2),Math.floor(100*s[k]/SUIT[k])]),q.remaining|0,q.back|0,q.remaining-q.back<600,Math.round(q.grip),q.pressure.toFixed(1),Math.round(10*e.x),Math.round(10*e.y),e.visor,v.off,label,w.radio?.mbps].join()
  if(state===last)return
  last=state
  ctx.fillStyle='#050e14';ctx.fillRect(0,0,840,340)
  print(16,38,label.toUpperCase(),34,'#ffc374')
  print(288,38,q.pressure.toFixed(1)+' kPa',34)
  print(567,38,(w.radio&&!w.radio.mbps?'LOS':delay.toFixed(2)+'s')+' / 0s',31)
  for(const [i,k,title,unit] of [[0,'oxygen','O₂','kg'],[1,'kwh','BAT','kWh'],[2,'water','H₂O','kg']]){
   const x=19+276*i,f=s[k]/SUIT[k],color=f<.2?'#ffac57':'#6ae7cb'
   print(x,100,title,38);print(x+104,100,endless?'∞':Math.floor(f*100)+'%',47,color)
   ctx.fillStyle='#233943';ctx.fillRect(x,117,234,15);ctx.fillStyle=color;ctx.fillRect(x,117,f*234,15)
   print(x,181,endless?'∞':s[k].toFixed(2)+' '+unit,36,'#edf3ec')
  }
  print(18,240,'LEFT '+(endless?'∞':hhmm(q.remaining)),41,q.remaining-q.back<600?'#ffc374':'#6ae7cb')
  print(435,240,'HOME '+(endless?'∞':hhmm(q.back)),41,'#edf3ec')
  print(18,312,Math.round(q.grip)+' N',36)
  print(234,312,(v.off?'HELMET OFF':e.visor?'VISOR':'CLEAR'),34,'#ffc374')
  const home=q.entrance
  if(home)print(471,312,'LOCK '+Math.hypot(e.x-home.x,e.y-home.y).toFixed(1)+' m',38)
  texture.needsUpdate=true
 }
}
// The buttons in developer mode, on a board to the right of the first view.
// It stays where it was put. debug-view.mjs draws it over the scene.
function guideBoard(scene){
 const canvas=document.createElement('canvas')
 canvas.width=1200;canvas.height=640
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const board=new T.Mesh(new T.PlaneGeometry(1.2,.64),new T.MeshBasicMaterial({map:texture,color:new T.Color().setScalar(SENSOR/5)}))
 board.visible=false
 board.userData.debugGuide=true
 scene.add(board)
 let shown
 return (eye,u,xr)=>{
  const v=u.helmet
  if(!xr||!v?.guide||!v.debug)return
  if(!v.guide.at){
   const a=u.az+(v.yaw||0)-.32
   v.guide.at=eye.clone()
   board.position.copy(eye).add(new T.Vector3(0,1.7,-.12).applyAxisAngle(up,a))
   board.rotation.set(Math.PI/2,0,a,'ZXY')
  }
  if(v.guide.at.distanceTo(eye)>1){v.guide=null;return}
  v.debug.placeGuide(board)
  const language=v.ja?'ja':'en'
  const guide=v.debug.guide[language]
  if(shown===guide)return
  shown=guide
  ctx.fillStyle='#07131a';ctx.fillRect(0,0,1200,640)
  ctx.fillStyle='#ffc374';ctx.fillRect(0,0,1200,10)
  ctx.font='bold 58px sans-serif';ctx.fillText(v.ja?'操作':'Controls',56,96)
  ctx.font='36px sans-serif';ctx.fillText(v.ja?'左スティックを押すと歩き方を変更':'Press left stick to change how you walk',365,94,781)
  ctx.font='46px sans-serif';ctx.fillStyle='#edf3ec'
  for(const [i,line] of guide.entries())ctx.fillText(line,56,184+80*i,1090)
  texture.needsUpdate=true
 }
}
// The outdoor scene and all rooms use the same helmet. Retain the visor
// sheets prepared on entry as the wearer moves between these scenes.
const overlays=new WeakMap()
function visorLayers(v){
 let layers=overlays.get(v)
 if(!layers)overlays.set(v,layers={cues:walkOverlay(),menus:visorHud()})
 return layers
}
export function helmetView(scene,renderer){
 const motion=suitMotion()
 let body
 let hud,board,air,last={},stepped
 const hideGuide=u=>board?.(null,u,false)
 const camera=new T.PerspectiveCamera(),pair=new T.StereoCamera()
 pair.aspect=.5
 const xr=renderer.xr,gaze=new T.Vector3()
 function face(u,right){
  const v=u.helmet
  v.body=bodyYaw(v.body,v.yaw)
  const turn=v.debug?.blocked||v.gait?.freeze?0:stick(right?.axes.at(-2))
  if(Math.abs(turn)>.75&&!last.turn)u.az-=Math.sign(turn)*Math.PI/6
  last.turn=Math.abs(turn)>.45
 }
 function step(w,u,dt){
  // A snap turn must reach both the grip targets and the pointing rays
  // in this frame, before fitting the shoulders or drawing either eye.
  const v=u.helmet
  if(xr.isPresenting&&v?.gait&&v.tracking?.frame===xr.getFrame())face(u,v.tracking.right)
  body=motion(w,u,dt,xr.isPresenting)
  if(v?.visit&&u.graphics?.cinematic&&!xr.isPresenting)v.touchdown=!!body?.pose.landings.length
  if(body)body.bare=!!v?.off
  if(typeof __QA__!=='undefined'&&__QA__)globalThis.walkBody=body
  return body
 }
 function position(w,u){
  const v=u.helmet,e=w.crew.eva,q=w.status?.()??evaStatus(w)
  if(v.debug?.replay)return new T.Vector3().fromArray(v.debug.replay)
  if(xr.isPresenting&&v.tracking&&v.gait){
   const eye=walkEye(v,q)
   if(body)Object.assign(body,{eye},handTargets(v.tracking,eye,u.az,body.pose))
   return eye
  }
  const p=body?.pose??e
  const point=new T.Vector3(p.x,p.y,p.z+(e.fallen?.65:1.57)+(v.stable||v.step||p.carry?0:q.bob))
  // No rotation or FOV change. On the visit the reduced motion option
  // is fixed on. Keep only millimetres of the walking suit's motion.
  if(p.carry&&!v.step&&(v.visit||!v.stable)){
   const side=.005*p.carry.support
   point.x+=side*Math.cos(p.yaw)
   point.y+=side*Math.sin(p.yaw)
   point.z+=T.MathUtils.clamp(p.carry.height,-.01,.01)
  }
  if(!v.step||!stepped||stepped.distanceTo(point)>.65||!v.moving&&!e.auto)stepped=point
  if(body)body.eye=stepped
  return stepped.clone()
 }
 function update(w,u,cam,dt=0,light){
  // The flat view owns both raised arms. Hide an existing pair on entry to
  // XR and skip the entire instrument update, including its canvas.
  const instruments=u.helmet&&!xr.isPresenting&&!(u.graphics?.cinematic&&u.helmet.visit)
  if(instruments)hud??=wrist(scene)
  const seated=w.crew.eva?.phase==='seat',state=u.helmet?w.status?.()??evaStatus(w):null
  hud?.(w,cam.position,u,seated||!instruments?null:state,body,dt)
  if(u.helmet?.guide&&u.helmet.debug)board??=guideBoard(scene)
  board?.(cam.position,u,xr.isPresenting)
  if(!u.helmet){stepped=null;air?.hide();return}
  const eva=w.crew.eva
  if(xr.isPresenting){
   // During a ride the walking origin stays at the boarding point.
   const pos=seated?cam.position:eva,home=state.entrance
   const info=seated&&home&&state.speed>0?{...state,back:Math.hypot(pos.x-home.x,pos.y-home.y)/state.speed}:state
   visorLayers(u.helmet).menus.tell({eva,pos,suit:eva.suit,person:eva.person,endless:eva.unlimited&&!w.status,
    state:info,seated,inside:!!w.room,radio:w.radio,teleop:w.teleop,marks:u.helmet.marks})
  }
  if(u.helmet.off||u.graphics?.cinematic&&!xr.isPresenting&&!u.helmet.visor){air?.hide();return}
  air??=helmetAirView(scene)
  const {flow=0,active=true}=u.helmet.breath||{}
  air.update(dt,{light,flow,active})
  if(typeof __QA__!=='undefined'&&__QA__)globalThis.helmetAir=air
 }
 function draw(u,cam,render){
  const v=u.helmet
  if(!xr.isPresenting)air?.place(cam.position,u.az,u.az,Math.asin(Math.max(-1,Math.min(1,cam.getWorldDirection(gaze).z))))
  if(!xr.isPresenting&&!v.stereo)return render(cam)
  cam.updateMatrixWorld()
  if(!xr.isPresenting){
   cam.focus=2.5
   pair.update(cam)
   const {width,height}=renderer.domElement
   for(const [i,eye] of [pair.cameraL,pair.cameraR].entries()){
    // StereoCamera writes matrixWorld directly. Copy it into a normal
    // perspective camera so the star and terrain passes use the same eye.
    camera.fov=cam.fov;camera.near=cam.near;camera.far=cam.far
    eye.matrixWorld.decompose(camera.position,camera.quaternion,camera.scale)
    camera.projectionMatrix.copy(eye.projectionMatrix)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const x=Math.floor(i*width/2)
    render(camera,{x,y:0,width:Math.floor((i+1)*width/2)-x,height,target:null,eye:i})
   }
   return
  }
  const frame=xr.getFrame(),sample=frame&&v.tracking?.frame===frame&&v.gait?v.tracking:null
  // The walker rejected this sample (lost tracking or a system menu).
  // Don't read the same buttons and pose again through the fallback.
  if(!sample&&(v.pendingTracking||v.tracking?.interrupted))return
  const pose=sample?sample.viewer:frame?.getViewerPose(xr.getReferenceSpace())
  if(!pose)return
  if(!sample)v.yaw=yaw(pose.transform.orientation)
  if(v.session!==frame.session){
   v.session=frame.session
   // Whichever way the wearer faces in the room, begin with the view that
   // was on the monitor, with the head at the walking position.
   const {x,y,z}=pose.transform.position
   v.anchor={x,y,z}
   v.body=v.yaw
   u.az-=v.yaw
   if(v.guide)delete v.guide.at
   frame.session.updateRenderState({depthNear:.047,depthFar:13000})
  }
  if(!sample)v.debug?.align(v,pose.transform)
  const pads=sample?null:Array.from(frame.session.inputSources)
  const hand=side=>sample?sample[side]:pads.find(p=>p.handedness===side)?.gamepad
  const left=hand('left'),right=hand('right')
  v.across=sample?.across??stick(left?.axes.at(-2));v.forward=sample?.forward??stick(-(left?.axes.at(-1)||0))
  if(!sample)face(u,right)
  const active=suitButtons(v,left,right,last)
  const board=!v.debug?.blocked&&right?.buttons[3]?.pressed
  if(board&&!last.board)v.guide=nextPage(v)
  last={...active,board,turn:last.turn}
  const eyes=xr.getCamera().cameras,target=renderer.getRenderTarget()
  const origin=pose.transform.position,offset=v.tracking?new T.Vector3():lean(v.anchor,origin)
  const rig=eyeRig(u.az,cam.position,pose,offset,!!v.tracking&&!v.replayView?.legacy)
  v.debug?.frame(v,frame,xr.getReferenceSpace(),rig,pose)
  if(v.debug&&!v.guide)hideGuide(u)
  gaze.set(0,0,-1).applyQuaternion(pose.transform.orientation)
  air?.place(new T.Vector3(origin.x,origin.y,origin.z).applyMatrix4(rig),u.az+v.body,u.az+v.yaw,Math.asin(Math.max(-1,Math.min(1,gaze.y))))
  // Retain the WebXR framebuffer across the HDR, metering and star passes.
  // Render each asymmetric projection once, with its own depth map.
  // The Sun's shadow maps do not depend on the eye, so draw them once.
  const shadows=renderer.shadowMap,every=shadows.autoUpdate
  xr.enabled=false
  try{
   for(const [i,view] of pose.views.entries()){
    if(i)shadows.autoUpdate=false
    const {x,y,z:width,w:height}=eyes[i].viewport
    const transform=new T.Matrix4().fromArray(view.transform.matrix).premultiply(rig)
    transform.decompose(camera.position,camera.quaternion,camera.scale)
    camera.projectionMatrix.fromArray(view.projectionMatrix)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const m=view.projectionMatrix
    camera.fov=2*Math.atan(1/m[5])/radians
    camera.near=m[14]/(m[10]-1);camera.far=m[14]/(m[10]+1)
    const p=view.transform.matrix,r=pose.transform.matrix
    const pupil=(p[12]-origin.x)*r[0]+(p[13]-origin.y)*r[1]+(p[14]-origin.z)*r[2]
    render(camera,{x,y,width,height,target,eye:i,pupil})
    xrPicture(renderer,pose,view.eye)
    // Only an actual loading delay may put ink on the closed shutter.
    // The wearer may still be turning, recentering or close to a wall.
    const closed=camera.userData.shutterFade>=1
    if(v.tracking&&(!closed||u.frame?.blackNotice)){
     const {menus,cues}=visorLayers(v)
     if(!closed)menus.draw(renderer,camera,v,rig,pose,{first:!i,fade:u.frame?.fade||0,eye:cam.position})
     const start=typeof __QA__!=='undefined'&&__QA__&&performance.now()
     cues(renderer,camera,v,rig,pose,closed?u.frame.blackNotice:null)
     if(start)v.tracking.cpu+=performance.now()-start
    }
   }
  }finally{renderer.setRenderTarget(target);xr.enabled=true;shadows.autoUpdate=every}
 }
 return {step,draw,position,update}
}
