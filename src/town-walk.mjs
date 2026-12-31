import * as T from 'three'
import {xrPicture} from './xr-frames.mjs'
import {quarter,buildingBlocked} from './building-space.mjs'
import {stick,yaw} from './xr-controls.mjs'
import {ports} from './habitat-hardware.mjs'
import {photoFinish} from './photo-finish.mjs'
import {machineOptics} from './cinematic-machines.mjs'
import {townView} from './town-view.mjs'
import {shaft,outerFace,rise} from './underground-view.mjs'

const live=h=>h.inflate>=1&&!h.broken&&!h.home
const floor=p=>!p.broken&&(p.kind==='floor'||p.kind==='base')
const inside=(p,x,y)=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<=1
const cos=Math.cos,sin=Math.sin
const seat=(walk,h)=>Object.assign(walk,{id:h.id,x:h.x,y:h.y,z:h.z,room:live(h)})

// Unroll the ladder to a path between the lower and upper landings.
// Crossing a sill or changing direction mid-climb keeps the same path.
function shaftStep(w,h,walk,x,y){
 const face=outerFace(h,w.habitats),H=rise(h)
 const [a]=quarter(walk.x-h.x,walk.y-h.y,(4-face)%4)
 const [u,v]=quarter(x-h.x,y-h.y,(4-face)%4)
 const s=u+walk.z-h.z
 if(Math.abs(v)>.216)return
 if(s< -1){
  const d=h.doors.find(d=>d.open),next=d&&w.habitats.find(p=>p.id===d.to&&live(p)&&inside(p,x,y))
  if(next)Object.assign(walk,{x,y,id:next.id,z:next.z})
  return
 }
 if(s<-.625&&!h.doors.some(d=>d.open)&&u<=a||s>H+(h.outer?.932:.625))return
 const height=Math.min(H,Math.max(0,s))
 const [dx,dy]=quarter(s-height,v,face)
 Object.assign(walk,{x:h.x+dx,y:h.y+dy,z:h.z+height})
}

function roomStep(w,walk,x,y){
 const h=w.habitats.find(p=>p.id===walk.id)
 if(!h||!live(h))return
 if(shaft(h))return shaftStep(w,h,walk,x,y)
 const sides=ports(h,w.habitats)
 const u=x-h.x,v=y-h.y
 for(let i=0;i<4;i++){
  if(!sides[i])continue
  const [a,b]=quarter(u,v,(4-i)%4)
  if(a<0||Math.abs(b)>.216)continue
  if(a>1){
   const next=w.habitats.find(p=>inside(p,x,y)&&live(p))
   if(!next||!h.doors.some(d=>d.to===next.id&&d.open))return
   walk.id=next.id
   walk.z=next.z
  }
  Object.assign(walk,{x,y})
  return
 }
 const [a,b]=quarter(u,v,(4-h.rot)%4)
 const inward=Math.hypot(u,v)<Math.hypot(walk.x-h.x,walk.y-h.y)
 if(inward||(h.kind==='pod'?Math.hypot(a,b)<=.566:Math.abs(a)<=.63&&Math.abs(b)<=.243))
  Object.assign(walk,{x,y})
}

function buildingStep(w,walk,x,y){
 let z,delta=.26,level
 const c=w.chipStore
 if(c?.vault?.length&&Math.abs(c.x+.61-x)<.385&&Math.abs(c.y+.42-y)<.46)return
 for(const p of w.buildings){
  if(p.broken||!inside(p,x,y))continue
  let height=p.z
  const [u,v]=quarter(x-p.x,y-p.y,(4-p.rot)%4)
  if(p.kind==='stairs'||p.kind==='ramp'){
   if(Math.abs(u+.4)>.352||Math.abs(v)>.62)continue
   height+=3*(v+.62)/1.24
   if(Math.abs(height-walk.z)<.26){z=height;level=p.level;break}
   if(height>walk.z&&height-walk.z<1.7)return
  }else if(floor(p)){
   if(p.hole&&Math.abs(u)<.75&&(p.level===1?v<.61:v>-.61&&u>0))continue
  }else continue
  const d=Math.abs(height-walk.z)
  if(d<delta){delta=d;z=height;level=p.level}
 }
 if(z==null||buildingBlocked(w,x,y,.16,level,true))return
 if(w.habitats?.some(p=>inside(p,x,y)))return
 Object.assign(walk,{x,y,z})
}

// View-only tour. No actor, gas exchange, command or maintenance event.
// Accept only short substeps so a slow display cannot skip a jamb or hatch.
export function walkStep(w,walk,az,dt,across=0,forward=0){
 if(!w)return
 const h=w.habitats?.find(p=>p.id===walk.id&&live(p))
 if(walk.x==null||walk.room&&!h){
  const f=w.buildings?.find(p=>p.id===walk.id&&floor(p))||w.buildings?.find(floor)
  const start=h||f||w.habitats?.find(live)
  if(!start)return
  seat(walk,start)
  if(shaft(start)){
   const [dx,dy]=quarter(walk.surface?.583:-.317,0,outerFace(start,w.habitats))
   walk.x+=dx;walk.y+=dy
   if(walk.surface)walk.z+=rise(start)
  }
  if(start.kind==='pod'&&w.crew?.people.some(p=>p.room===start.id&&p.health!=='dead'))walk.y-=.55
  if(!walk.room&&start.hole){
   const [dx,dy]=quarter(0,start.level===1?.73:-.73,start.rot)
   walk.x+=dx;walk.y+=dy
  }
 }
 const keys=walk.keys||{}
 const key=(a,b)=>Number(!!(keys[a]||keys[b]))
 const a=across+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
 const b=forward+key('KeyW','ArrowUp')-key('KeyS','ArrowDown')
 const d=1.14*Math.min(.22,dt)/Math.max(1,Math.hypot(a,b))
 const n=Math.ceil(Math.hypot(a,b)*d/.043)
 for(let k=0;k<n;k++){
  const dx=(cos(az)*a-sin(az)*b)*d/n,dy=(sin(az)*a+cos(az)*b)*d/n
  const step=walk.room?roomStep:buildingStep
  step(w,walk,walk.x+dx,walk.y)
  step(w,walk,walk.x,walk.y+dy)
 }
 return walk
}

// The inspection image is a reconstruction with a virtual examination
// light. A remote tour can see only the last received station geometry.
export function townTour(renderer){
 const scene=new T.Scene(),rig=new T.Group(),camera=new T.PerspectiveCamera(76,1,.024,160)
 const key=new T.DirectionalLight(0xfff2df,.88),fill=new T.HemisphereLight(0xe2f3ff,0xe1d7c1,.81)
 const lamp=new T.PointLight(0xfff6ec,1.18,3.6,2)
 const overhead=new T.PointLight(0xbee1ff,1.25,4.75,2)
 const lining=new T.MeshStandardMaterial({vertexColors:true,roughness:.57,metalness:.11,side:T.DoubleSide})
 const draw=townView(scene,lining)
 scene.background=new T.Color(0x0c1420)
 rig.add(camera)
 scene.add(rig,key,fill,lamp,overhead)
 key.position.set(1,-2,4);fill.position.set(0,0,1)
 const canvas=renderer.domElement
 return (w,u,dt)=>{
  const xr=renderer.xr.isPresenting,frame=xr&&renderer.xr.getFrame()
  let x=0,y=0,az=u.az,pose,viewer
  if(frame){
   const left=Array.from(frame.session.inputSources).find(s=>s.handedness==='left')?.gamepad
   x=stick(left?.axes.at(-2));y=stick(-(left?.axes.at(-1)||0))
   viewer=frame.getViewerPose(renderer.xr.getReferenceSpace())
   pose=viewer?.transform
   if(pose)az+=yaw(pose.orientation)
  }
  const walk=walkStep(w,u.walk,az,dt,x,y)
  if(!walk){renderer.clear();return}
  const film=!xr&&u.graphics?.cinematic
  lining.roughness=film?.39:.57
  lining.metalness=film?.27:.11
  if(!xr){
   const scale=(u.renderScale??u.graphics?.scale??100)/100
   const width=Math.round(innerWidth*scale),height=Math.round(innerHeight*scale)
   if(renderer.getPixelRatio()!==1)renderer.setPixelRatio(1)
   if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
   camera.position.set(0,0,0)
   camera.rotation.set(0,0,0)
   camera.aspect=innerWidth/innerHeight
   camera.fov=u.fov||76
   camera.updateProjectionMatrix()
  }
  rig.position.set(walk.x,walk.y,walk.z+(walk.room?1.477:1.55))
  rig.rotation.set(Math.PI/2-(xr?0:u.alt),0,u.az,'ZXY')
  lamp.position.copy(rig.position)
  lamp.position.z+=.125
  overhead.position.copy(rig.position)
  overhead.position.x-=1.5*sin(az)
  overhead.position.y+=1.5*cos(az)
  overhead.position.z+=.34
  // Use head orientation in local seated mode. Remove displacement of
  // the pose origin so leaning never places the rig beyond a bulkhead.
  if(pose)rig.position.sub(new T.Vector3().copy(pose.position).applyQuaternion(rig.quaternion))
  // Only local tours have the full building state. Respect downlinked geometry in remote views.
  const local=film&&!u.remote&&u.graphics.density>=2
  photoFinish(lining,local?u.graphics:null)
  draw(w,null,rig.position,undefined,false,null,local?u.graphics:null,undefined,local?machineOptics(camera.fov):0)
  renderer.render(scene,camera)
  if(viewer)xrPicture(renderer,viewer)
 }
}
