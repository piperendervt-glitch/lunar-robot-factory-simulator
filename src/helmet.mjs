import * as T from 'three'
import {wearArm} from './suit-wear.mjs'
import {box as B,cyl as C,rod as R,group} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {forearmLength,forearmParts,gloveParts,gloveDust} from './suit-glove.mjs'
import {suitMeshes,tapes,applyGrit} from './suit-material.mjs'
import {stick,yaw} from './xr-controls.mjs'
import {evaStatus} from './eva.mjs'
import {SUIT,stride} from './eva-physics.mjs'
import {propagation} from './remote-clock.mjs'
import {SENSOR} from './exposure.mjs'
import {helmetAirView} from './helmet-air-view.mjs'

const white='f2f0e6',metal='bdc4c8',seal='242d38',trim='586574'
const radians=Math.PI/180
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const up=new T.Vector3(0,0,1)
// How far the head may lean out of the walking position, in metres. Further
// steps in the room are not followed, so nobody can lean through a wall.
export const LEAN={side:.35,down:.6,up:.25}
// The anchor is the point of the room that lies at the walking position. It
// trails a head that leaves the range, and returns the offset inside it.
export function lean(anchor,{x,y,z}){
 const dx=x-anchor.x,dz=z-anchor.z,d=Math.hypot(dx,dz)
 if(d>LEAN.side){anchor.x+=dx*(1-LEAN.side/d);anchor.z+=dz*(1-LEAN.side/d)}
 anchor.y=Math.min(y+LEAN.down,Math.max(y-LEAN.up,anchor.y))
 return new T.Vector3(x-anchor.x,y-anchor.y,z-anchor.z)
}
// The arms belong to the body. It follows a head turned beyond a comfortable
// angle, so a wearer who turns round in the room keeps the wrist display.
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
 let last='',tape,person
 const print=(x,y,text,n=34,color='#b3cdcf')=>{
  ctx.font='bold '+n+'px Consolas,monospace';ctx.fillStyle=color;ctx.fillText(text,x,y)
 }
 return (w,eye,u,q,xr)=>{
  box.visible=!!q&&!u.helmet.debug?.aiming
  tool.visible=!!q&&['inspect','calibrate','replace'].includes(w.crew.eva.task?.action)
  if(!q)return
  const e=w.crew.eva,s=e.suit,v=u.helmet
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
  const scale=(v.stereo||xr)?.84:1
  const a=u.az+(xr?v.body||0:0)
  tool.position.copy(eye);tool.rotation.z=a;tool.scale.setScalar(scale)
  const offset=new T.Vector3(-.055,.51,-.234).applyAxisAngle(new T.Vector3(0,0,1),a)
  box.position.copy(eye).add(offset)
  box.rotation.set(Math.PI/2-.45,0,a+.045,'ZXY')
  box.scale.setScalar(scale)
  const target=q.target?.replace(/^rover(\d+)$/,(_,id)=>'ROVER '+String(Number(id)+1).padStart(2,'0')).replace('habitat','HAB ')
  const label=e.fallen?'RISE':e.task?.action==='replace'?'FIT '+(1+e.task.stage)+'/3':e.task?.action||e.auto||target||'EVA'
  const delay=propagation(w.teleop,w.radio?.mbps===4)
  const state=[delay,s.oxygen,s.kwh,s.water,q.remaining,q.back,q.grip,e.x,e.y,e.visor,label,w.radio?.mbps].join()
  if(state===last)return
  last=state
  ctx.fillStyle='#050e14';ctx.fillRect(0,0,840,340)
  print(16,38,label.toUpperCase(),34,'#ffc374')
  print(288,38,q.pressure.toFixed(1)+' kPa',34)
  print(567,38,(w.radio&&!w.radio.mbps?'LOS':delay.toFixed(2)+'s')+' / 0s',31)
  for(const [i,k,title,unit] of [[0,'oxygen','O₂','kg'],[1,'kwh','BAT','kWh'],[2,'water','H₂O','kg']]){
   const x=19+276*i,f=s[k]/SUIT[k],color=f<.2?'#ffac57':'#6ae7cb'
   print(x,100,title,38);print(x+104,100,e.unlimited?'∞':Math.floor(f*100)+'%',47,color)
   ctx.fillStyle='#233943';ctx.fillRect(x,117,234,15);ctx.fillStyle=color;ctx.fillRect(x,117,f*234,15)
   print(x,181,e.unlimited?'∞':s[k].toFixed(2)+' '+unit,36,'#edf3ec')
  }
  print(18,240,'LEFT '+(e.unlimited?'∞':hhmm(q.remaining)),41,q.remaining-q.back<600?'#ffc374':'#6ae7cb')
  print(435,240,'HOME '+(e.unlimited?'∞':hhmm(q.back)),41,'#edf3ec')
  print(18,312,Math.round(q.grip)+' N',36)
  print(234,312,(e.visor?'VISOR':'CLEAR'),34,'#ffc374')
  const home=q.entrance
  if(home)print(471,312,'LOCK '+Math.hypot(e.x-home.x,e.y-home.y).toFixed(1)+' m',38)
  texture.needsUpdate=true
 }
}
// The buttons, on a board to the right of the first view in VR. It stays
// where it was put, and goes when they walk off or press the right stick.
const lines={
 ja:['左スティック　歩く（見ている方向へ）','右スティック 左右　30 度ずつ向きを変える','右 A　日よけを上げる・下ろす','左 X　転んだ時に起き上がる','右 B　エアロックへ歩いて帰る','右スティックを押す　この案内を出す・消す'],
 en:['Left stick: walk where you look','Right stick, sideways: turn by 30 degrees','Right A: raise or lower the sun visor','Left X: get up after a fall','Right B: walk back to the airlock','Press the right stick: show or hide this']
}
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
  if(!xr||!v?.guide){board.visible=false;return}
  if(!v.guide.at){
   const a=u.az+(v.yaw||0)-.45
   v.guide.at=eye.clone()
   board.position.copy(eye).add(new T.Vector3(0,1.7,-.12).applyAxisAngle(up,a))
   board.rotation.set(Math.PI/2,0,a,'ZXY')
  }
  if(v.guide.at.distanceTo(eye)>1){v.guide=null;board.visible=false;return}
  board.visible=!v.debug
  v.debug?.placeGuide(board)
  const language=v.ja?'ja':'en'
  const guide=(v.debug?.guide||lines)[language]
  if(shown===guide)return
  shown=guide
  ctx.fillStyle='#07131a';ctx.fillRect(0,0,1200,640)
  ctx.fillStyle='#ffc374';ctx.fillRect(0,0,1200,10)
  ctx.font='bold 58px sans-serif';ctx.fillText(v.ja?'操作':'Controls',56,96)
  ctx.font='42px sans-serif';ctx.fillStyle='#edf3ec'
  for(const [i,line] of guide.entries())ctx.fillText(line,56,184+80*i,1090)
  texture.needsUpdate=true
 }
}
export function helmetView(scene,renderer){
 let hud,board,air,last={},stepped
 const hideGuide=u=>board?.(null,u,false)
 const camera=new T.PerspectiveCamera(),pair=new T.StereoCamera()
 pair.aspect=.5
 const xr=renderer.xr,gaze=new T.Vector3()
 function position(w,u){
  const v=u.helmet,e=w.crew.eva,q=evaStatus(w)
  if(v.debug?.replay)return new T.Vector3().fromArray(v.debug.replay)
  const point=new T.Vector3(e.x,e.y,e.z+(e.fallen?.65:1.57)+(v.stable||v.step?0:q.bob))
  if(!v.step||!stepped||stepped.distanceTo(point)>.65||!v.moving&&!e.auto)stepped=point
  return stepped.clone()
 }
 function update(w,u,cam,dt=0,light){
  if(u.helmet)hud??=wrist(scene)
  hud?.(w,cam.position,u,u.helmet?evaStatus(w):null,xr.isPresenting)
  if(u.helmet?.guide)board??=guideBoard(scene)
  board?.(cam.position,u,xr.isPresenting)
  if(!u.helmet){stepped=null;air?.hide();return}
  air??=helmetAirView(scene)
  const e=w.crew.eva,{flow=0,active=true}=u.helmet.breath||{}
  air.update(dt,{light,flow,active,eva:e,stride:stride(e.exertion,e.sample).length})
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
  const frame=xr.getFrame(),pose=frame?.getViewerPose(xr.getReferenceSpace())
  if(!pose)return
  v.yaw=yaw(pose.transform.orientation)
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
  v.debug?.align(v,pose.transform)
  const pads=Array.from(frame.session.inputSources)
  const hand=side=>pads.find(p=>p.handedness===side)?.gamepad
  const left=hand('left'),right=hand('right')
  v.across=stick(left?.axes.at(-2));v.forward=stick(-(left?.axes.at(-1)||0))
  v.body=bodyYaw(v.body,v.yaw)
  const turn=v.debug?.blocked?0:stick(right?.axes.at(-2))
  if(Math.abs(turn)>.75&&!last.turn)u.az-=Math.sign(turn)*Math.PI/6
  const active={visor:right?.buttons[4]?.pressed,return:right?.buttons[5]?.pressed,inspect:right?.buttons[0]?.pressed,
   rise:left?.buttons[4]?.pressed,sample:left?.buttons[5]?.pressed,
   part:right?.buttons[1]?.pressed,patch:left?.buttons[1]?.pressed,calibrate:left?.buttons[0]?.pressed}
  if(!v.debug)for(const [key,down] of Object.entries(active))if(down&&!last[key])v.action(key)
  const board=!v.debug?.blocked&&right?.buttons[3]?.pressed
  if(board&&!last.board)v.guide=v.guide?null:{}
  last={...active,board,turn:Math.abs(turn)>.45}
  const eyes=xr.getCamera().cameras,target=renderer.getRenderTarget()
  const rig=new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.PI/2,0,u.az,'ZXY'))
  const origin=pose.transform.position,offset=lean(v.anchor,origin)
  rig.setPosition(cam.position.clone().add(offset.sub(new T.Vector3(origin.x,origin.y,origin.z)).applyMatrix4(rig)))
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
    render(camera,{x,y,width,height,target,eye:i})
   }
  }finally{renderer.setRenderTarget(target);xr.enabled=true;shadows.autoUpdate=every}
 }
 return {draw,position,update}
}
