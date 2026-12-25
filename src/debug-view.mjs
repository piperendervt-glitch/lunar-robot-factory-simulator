// An unlit overlay submitted after the camera/visor pass. It is separate
// from the pickable world, both shadow maps and the pixels saved on a tag.
import * as T from 'three'
import {debugKeyboard} from './debug-keyboard.mjs'
import {pickTarget,pickSky,debugPlot} from './debug-target.mjs'

export const debugGuide={
 ja:['左スティック　歩く　／　右スティック　向きを変える','右の引き金　タグを付ける・札を開く','左右の引き金　板のキーを押す','左 X　タグ一覧　／　右 B　速さ 1 倍・3 倍','右 A　日よけを上げる・下ろす','右スティックを押す　この案内を出す・消す'],
 en:['Left stick to walk, right stick to turn','Right trigger to add or open a tag','Either trigger to type on the board','Left X for tags, right B for 1× / 3× speed','Right A to raise or lower the visor','Press the right stick for this guide']
}
const forward=new T.Vector3(0,0,-1)
const material=options=>new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,...options})
function pointer(scene,color){
 const line=new T.Mesh(new T.CylinderGeometry(.0013,.0013,1,6).rotateX(-Math.PI/2).translate(0,0,-.5),material({color,opacity:.85}))
 const dot=new T.Mesh(new T.SphereGeometry(1,12,8),material({color}))
 const grip=new T.Mesh(new T.CapsuleGeometry(.014,.048,4,10),material({color:0x152533,opacity:.86}))
 const collar=new T.Mesh(new T.TorusGeometry(.0145,.0015,5,18).rotateX(Math.PI/2),material({color}))
 collar.position.y=.018;collar.renderOrder=105
 grip.add(collar)
 line.renderOrder=grip.renderOrder=104;dot.renderOrder=105
 scene.add(grip,line,dot)
 return {line,dot,grip,ray:new T.Ray(),last:new T.Ray()}
}
function flag(scene,tag){
 const c=document.createElement('canvas')
 c.width=256;c.height=144
 const ctx=c.getContext('2d')
 ctx.fillStyle=tag.status==='done'?'#90b5c1':'#ffbf54'
 ctx.fillRect(0,0,c.width,c.height)
 ctx.lineWidth=10;ctx.strokeStyle=ctx.fillStyle='#07131a';ctx.strokeRect(4,4,248,136)
 ctx.font='bold 96px sans-serif';ctx.textAlign='center'
 ctx.fillText('#'+tag.id,128,106,232)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 const sign=new T.Mesh(new T.PlaneGeometry(1,.5625),material({map}))
 const pole=new T.Mesh(new T.CylinderGeometry(.005,.005,1,6).rotateX(Math.PI/2).translate(0,0,.5),material({color:0xffc05d}))
 sign.renderOrder=2
 scene.add(sign,pole)
 return {sign,pole,tag}
}
function dispose(o){
 o.removeFromParent()
 o.geometry.dispose()
 o.material.map?.dispose()
 o.material.dispose()
}
export function debugView(actions){
 const overlay=new T.Scene(),board=debugKeyboard(overlay,actions)
 const hands={left:pointer(overlay,0x54ffef),right:pointer(overlay,0xffbb39)}
 const eye=new T.Vector3(),head=new T.Quaternion(),rig=new T.Matrix4()
 const transform=new T.Matrix4(),cast=new T.Raycaster()
 const flags=new Map()
 let click,pressX=false,pressB=false,pressA=false,tick=0
 function setFlags(tags){
  const active=new Set(tags.map(t=>t.uid))
  for(const [uid,f] of flags)if(!active.has(uid)||!tags.includes(f.tag)){
   dispose(f.pole);dispose(f.sign);flags.delete(uid)
  }
  for(const tag of tags)if(!flags.has(tag.uid))flags.set(tag.uid,flag(overlay,tag))
 }
 function placeFlags(){
  for(const {tag,sign,pole} of flags.values()){
   pole.position.fromArray(tag.position)
   const size=Math.max(.12,pole.position.distanceTo(eye)*.06)
   pole.scale.set(size*5,size*5,size*1.15)
   sign.scale.setScalar(size)
   sign.position.copy(pole.position);sign.position.z+=size*1.15
   sign.quaternion.copy(head)
   sign.updateMatrixWorld()
  }
 }
 function frame(v,frame,space,basis,pose){
  rig.copy(basis)
  transform.fromArray(pose.transform.matrix).premultiply(rig).decompose(eye,head,transformScale)
  const sources=Array.from(frame.session.inputSources)
  const left=sources.find(s=>s.handedness==='left')?.gamepad
  const right=sources.find(s=>s.handedness==='right')?.gamepad
  const x=!!left?.buttons[4]?.pressed,b=!!right?.buttons[5]?.pressed,a=!!right?.buttons[4]?.pressed
  if(!board.visible){
   if(x&&!pressX){v.guide=null;actions.list()}
   else if(b&&!pressB)actions.speed()
   else if(a&&!pressA)actions.visor()
  }
  pressX=x;pressB=b;pressA=a
  for(const side of ['left','right']){
   const h=hands[side],source=sources.find(s=>s.handedness===side)
   const get=s=>s&&frame.getPose(s,space)?.transform.matrix
   const rayPose=get(source?.targetRaySpace),gripPose=get(source?.gripSpace)
   h.pad=source?.gamepad
   const down=!!h.pad?.buttons[0]?.pressed
   h.line.visible=!!rayPose
   h.grip.visible=!!gripPose
   h.pressed=down&&!h.down;h.down=down
   if(gripPose)transform.fromArray(gripPose).premultiply(rig).decompose(h.grip.position,h.grip.quaternion,h.grip.scale)
   if(!rayPose){h.range=null;continue}
   transform.fromArray(rayPose).premultiply(rig).decompose(h.line.position,h.line.quaternion,transformScale)
   h.ray.origin.copy(h.line.position)
   h.ray.direction.copy(forward).applyQuaternion(h.line.quaternion)
   if(h.pressed)v.guide=null
  }
  board.place(eye,head)
 }
 const transformScale=new T.Vector3()
 function hitFlag(ray){
  cast.ray.copy(ray)
  let best=Infinity,tag
  for(const f of flags.values()){
   const d=cast.intersectObject(f.sign,false)[0]?.distance
   if(d<best){best=d;tag=f.tag}
  }
  return tag&&{tag,distance:best}
 }
 function camera(vr){
  return {vr,position:eye.toArray(),direction:forward.clone().applyQuaternion(head).toArray()}
 }
 function select(ray,scene,w,vr){
  const found=hitFlag(ray)
  if(found){actions.edit(found.tag);return found.tag.position}
  const hit=pickTarget(scene,w,ray,true)||pickSky(ray,w)
  actions.tag(hit,camera(vr))
  return hit.position
 }
 function point(scene,w){
  tick++
  const typing=board.visible
  for(const [side,h] of Object.entries(hands)){
   const {line,ray,dot,pad,pressed}=h
   dot.visible=false
   if(!line.visible)continue
   let d
   if(typing){
    const p=board.point(side,ray,pressed&&!actions.busy(),pad)
    d=p?.distanceTo(ray.origin)
   }else if(pressed&&side==='right'){
    const p=select(ray,scene,w,true)
    if(p)d=ray.origin.distanceTo(dot.position.fromArray(p))
   }else{
    // Alternate previews. Still hands only need to check for moving
    // objects. The rendered ray and trigger pose always use this frame.
    const moved=h.last.origin.distanceToSquared(ray.origin)>1e-6||h.last.direction.dot(ray.direction)<.999999
    if(h.range==null||tick%2===Number(side==='left')&&(moved||tick-h.sample>=6)){
     h.range=hitFlag(ray)?.distance??pickTarget(scene,w,ray)
     h.last.copy(ray);h.sample=tick
    }
    d=h.range
   }
   line.scale.z=Number.isFinite(d)?d:typing?1:12
   if(Number.isFinite(d)){
    ray.at(d,dot.position)
    dot.scale.setScalar(Math.max(.005,d*.005))
    dot.visible=true
   }
  }
  board.place(eye,head)
 }
 function draw(renderer,scene,w,cam,viewport){
  if(!viewport?.eye){
   const vr=!!viewport
   if(!vr){
    eye.copy(cam.position);head.copy(cam.quaternion)
    for(const {line,grip,dot} of Object.values(hands))line.visible=grip.visible=dot.visible=false
   }
   placeFlags()
   if(vr)point(scene,w)
   else if(click){
    cast.setFromCamera(click,cam)
    click=null
    select(cast.ray,scene,w,false)
   }
  }
  actions.capture(renderer,cam,viewport)
  if(!viewport&&!flags.size)return
  const clear=renderer.autoClear
  renderer.autoClear=false
  try{renderer.render(overlay,cam)}finally{renderer.autoClear=clear}
 }
 return {draw,frame,board,plot:debugPlot,setFlags,guide:debugGuide,
  get clicking(){return !!click},
  tap({x,y,button}){if(!button)click=new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight)},
  qa(){return {keys:board.qa(),rig:rig.toArray(),eye:eye.toArray(),hands:Object.fromEntries(Object.entries(hands).map(([side,h])=>[side,h.line.position.toArray()]))}},
  dispose(){
   board.dispose()
   for(const {grip} of Object.values(hands))dispose(grip.children[0])
   for(const o of [...overlay.children])dispose(o)
  }}
}

// Read one already exposed eye before adding the overlay. WebXR can use
// either a framebuffer or a projection layer texture. Both are bound here.
export function screenshot(renderer,cam,viewport,position){
 const gl=renderer.getContext()
 const {x=0,y=0,width=gl.drawingBufferWidth,height=gl.drawingBufferHeight}=viewport||{}
 const pixels=new Uint8Array(4*width*height)
 gl.readPixels(x,y,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 const source=document.createElement('canvas'),c=document.createElement('canvas')
 source.width=width;source.height=height
 const raw=source.getContext('2d',{alpha:false})
 raw.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),width,height),0,0)
 const k=Math.min(1,1280/Math.max(width,height))
 c.width=Math.round(width*k);c.height=Math.round(height*k)
 const ctx=c.getContext('2d')
 ctx.translate(0,c.height);ctx.scale(1,-1)
 ctx.drawImage(source,0,0,c.width,c.height)
 ctx.resetTransform()
 const p=new T.Vector3().fromArray(position).project(cam)
 const a=Math.max(16,Math.min(c.width-16,(1+p.x)*c.width/2))
 const b=Math.max(16,Math.min(c.height-16,(1-p.y)*c.height/2))
 ctx.beginPath();ctx.arc(a,b,12,0,2*Math.PI)
 for(const d of [-1,1]){
  ctx.moveTo(a+d*6,b);ctx.lineTo(a+d*20,b)
  ctx.moveTo(a,b+d*6);ctx.lineTo(a,b+d*20)
 }
 ctx.strokeStyle='#101820';ctx.lineWidth=6;ctx.stroke()
 ctx.strokeStyle='#ffba30';ctx.lineWidth=3;ctx.stroke()
 return c.toDataURL('image/jpeg',.9).split(',')[1]
}
