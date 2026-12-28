// XR input before the game tick, room translation after it. Only the
// command adapter writes to the simulation, never the camera.
import {yaw,stick} from './xr-controls.mjs'
import {padDown} from './vr-buttons.mjs'
import {vrOptions,cycleWalk} from './vr-options.mjs'
import {anchor,gaitStep,placeHead,shiftRoom,transport,horizontal,followFoot,paceSample,LEAN} from './vr-gait.mjs'
import {floorRoom,squareRoom,wrap} from './vr-room.mjs'
import {supportBelow} from './eva-walk.mjs'
import {buildingBlocked} from './building-space.mjs'

function start(v,frame,local,head,u){
 v.session=frame.session
 v.anchor={x:head.x,y:head.y,z:head.z}
 v.body=head.yaw
 u.az-=head.yaw
 if(v.guide)delete v.guide.at
 frame.session.updateRenderState({depthNear:.047,depthFar:13000})
 const s=v.tracking={center:head,reset:false,dim:0}
 const reset=()=>{s.reset=true}
 local.addEventListener?.('reset',reset)
 frame.session.addEventListener?.('end',()=>local.removeEventListener?.('reset',reset),{once:true})
 // Some runtimes offer local only, even when the optional feature was
 // accepted. The floor is never the render reference space.
 try{
  frame.session.requestReferenceSpace('bounded-floor').then(space=>{s.floor=space}).catch(()=>{})
 }catch{}
}
function bounds(s,frame,space){
 if(s.floor){
  try{
   const m=frame.getPose(s.floor,space)?.transform.matrix
   const room=floorRoom(s.floor.boundsGeometry,m)
   if(room)return room
  }catch{}
 }
 return squareRoom(s.center,vrOptions.size)
}
function switchMode(s,v,button,head,time){
 if(button&&s.down==null)s.down=time
 if(s.down==null)return
 if(button&&time-s.down>=1&&!s.held){
  s.held=true;s.center=head;s.input.steering={}
  s.notice=v.ja?'中央を取り直しました':'Room centre reset'
  s.until=time+2
 }
 if(!button){
  if(!s.held){s.notice=cycleWalk(v.ja);s.until=time+2}
  s.held=false;s.down=null
 }
}
const height=e=>e.fallen?.65:1.57
function grip(frame,p,space){
 const pose=p?.gripSpace&&frame.getPose(p.gripSpace,space)
 return pose&&!pose.emulatedPosition?pose.transform:null
}
function vibrate(pad){
 try{pad?.hapticActuators?.[0]?.pulse(.13,28)?.catch(()=>{})}catch{}
}
function rebase(s,v,e,head,az){
 s.anchor=v.anchor
 s.input={};s.last=s.tail=s.step=s.route=null;s.following=false;s.metres=0
 s.dim=0
 s.height=height(e)
 anchor(s,head,{x:e.x,y:e.y,z:e.z+s.height},az)
 s.ground=e.z
}
const profile=typeof __QA__!=='undefined'&&__QA__
export function sampleWalk(u,w,frame,local,now){
 const started=profile&&performance.now()
 const v=u.helmet,e=w.crew.eva,time=now/1000
 const viewer=frame?.getViewerPose(local),pose=viewer?.transform
 if(!pose){v.gait=null;return}
 const head={x:pose.position.x,y:pose.position.y,z:pose.position.z,yaw:yaw(pose.orientation)}
 if(v.session!==frame.session||!v.tracking)start(v,frame,local,head,u)
 const s=v.tracking
 v.yaw=head.yaw
 v.debug?.align(v,pose)
 if(s.anchor!==v.anchor)rebase(s,v,e,head,u.az)
 // Share this frame's native pose and controls with the two eye passes.
 // Leave the stick command on its original sampling schedule.
 let l,r
 for(const p of frame.session.inputSources){
  if(p.handedness==='left')l??=p
  if(p.handedness==='right')r??=p
 }
 s.frame=frame;s.viewer=viewer
 const left=s.left=l?.gamepad,right=s.right=r?.gamepad
 s.across=stick(left?.axes.at(-2));s.forward=stick(-(left?.axes.at(-1)||0))
 switchMode(s,v,!!left?.buttons[3]?.pressed,head,time)
 const {mode,redirect,look,gain,haptics}=vrOptions
 const arms=mode==='arms',blocked=!!(v.debug?.blocked||e.task||e.fallen||e.auto||e.drop!=null)
 const grips=s.grips={left:grip(frame,l,local),right:grip(frame,r,local)}
 const g=v.gait=gaitStep(s.input,{time,head,mode,redirect,look,gain,
  room:redirect&&mode==='room'?bounds(s,frame,local):null,
  left:arms&&grips.left?.position,right:arms&&grips.right?.position,
  blocked:blocked||arms&&!!(s.across||s.forward||padDown(left)||padDown(right)),reset:s.reset})
 // A press can itself stop the swing on this very frame.
 if(g.armSpeed||s.speed)s.armUntil=time+.3
 s.armBusy=time<s.armUntil
 if(g.reset){
  if(s.last){
   u.az+=wrap(s.last.yaw-head.yaw)
   s.center={x:s.center.x+head.x-s.last.x,z:s.center.z+head.z-s.last.z}
   v.body=head.yaw
  }
  s.reset=false
 }
 s.last=head;s.time=time
 placeHead(s,head,g,u.az)
 u.az=s.az
 if(g.turn){
  s.bearing??=u.az+g.turn.heading
  v.guide=null
 }else s.bearing=null
 if(g.landing&&haptics&&!e.move.blocked)vibrate(g.landing==='left'?left:right)
 s.speed=g.armSpeed
 s.metres=g.armSpeed?Math.min(.5,s.metres+g.distance):0
 s.from={x:e.x,y:e.y,z:e.z,auto:!!e.auto}
 s.t=w.t;s.follow=e.move.kind==='walk'
 if(g.freeze||blocked||mode==='stick')s.following=false
 s.blocked=blocked
 if(profile)s.cpu=performance.now()-started
}

export function walkOrder(v,e,az,ticks=1,fraction=0){
 const s=v.tracking,g=v.gait
 if(!g||s.blocked||g.freeze||vrOptions.mode==='stick')return
 if(g.armSpeed){
  s.following=false
  return ['pace',{...horizontal(az+g.yaw,0,1),speed:paceSample(s,ticks,fraction)}]
 }
 const target=followFoot(s,e,g)
 if(target)return ['walk',target]
}
// A thin partition can be closer than the lean limit. Sweep a small
// binocular envelope from the body, leaving room for both eyes.
function partition(w,e,x,y,d){
 if(w.partition)return d<.09?Infinity:w.partition(e,x,y,d)
 if(!w.buildings.length||d<.09)return Infinity
 const floor=w.buildings.find(p=>p.kind==='floor'&&p.level&&Math.abs(p.z-e.z)<.02&&
  Math.abs(e.x-p.x)<=1&&Math.abs(e.y-p.y)<=1)
 const level=floor?.level||0
 const n=Math.ceil(Math.min(d,LEAN.side)/.05)
 for(let i=1;i<=n;i++){
  const r=i/n*Math.min(d,LEAN.side)
  if(buildingBlocked(w,e.x+x*r/d,e.y+y*r/d,.085,level,true))return r-r/i
 }
 return Infinity
}
export function finishWalk(u,w,fraction,lean=LEAN){
 const started=profile&&performance.now()
 const v=u.helmet,s=v.tracking,g=v.gait,e=w.crew.eva
 if(!g)return
 const ticks=Math.max(0,Math.round((w.t-s.t)*30))
 const before=s.eye.z
 transport(s,s.from,e,ticks,fraction,s.follow,s.from.auto)
 s.ground+=s.eye.z-before
 const stick=vrOptions.mode==='stick',hit=!!e.move.blocked
 const x=s.eye.x-e.x,y=s.eye.y-e.y,d=Math.hypot(x,y)
 const wall=partition(w,e,x,y,d)
 if(wall<Infinity)s.contact=true
 else if(!hit||d<.09)s.contact=false
 const limit=Math.min(wall,stick||hit||s.blocked?lean.side:Infinity)
 if(d>limit){
  const k=limit/d-1
  shiftRoom(s,x*k,y*k,0)
 }
 if(!stick&&!g.freeze&&(g.dx||g.dz)){
  // Sample the support under the head, including ramps. Using the
  // following feet's altitude here would move a stationary head twice.
  const z=supportBelow(w,{x:s.eye.x,y:s.eye.y,z:s.ground})
  if(Math.abs(z-s.ground)<=.26){
   shiftRoom(s,0,0,z-s.ground)
   s.ground=z
  }
 }
 if(stick){
  const dz=s.eye.z-s.ground-s.height
  shiftRoom(s,0,0,Math.min(lean.up,Math.max(-lean.down,dz))-dz)
 }
 if(s.height!==height(e)){
  shiftRoom(s,0,0,height(e)-s.height)
  s.height=height(e)
 }
 const shade=s.contact||hit&&(e.move.kind==='pace'||d>=lean.side-.01)
 s.dim+=((shade?1:0)-s.dim)*(1-Math.exp(-g.dt/.11))
 g.worldYaw=u.az+g.yaw
 if(profile)s.cpu+=performance.now()-started
}
