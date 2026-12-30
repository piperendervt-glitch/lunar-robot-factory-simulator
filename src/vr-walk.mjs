// XR input before the game tick, room translation after it. Only the
// command adapter writes to the simulation, never the camera.
import {yaw,stick} from './xr-controls.mjs'
import {padDown,feetTrigger} from './vr-buttons.mjs'
import {feetStep,feetVelocity,armEase} from './vr-feet.mjs'
import {neck,headLean} from './vr-lean.mjs'
import {listenForRecenter,lostPose,headSample,recenterRequest} from './vr-recenter.mjs'
import {vrOptions,stickMetresPerSecond} from './vr-options.mjs'
import {anchor,gaitStep,placeHead,shiftRoom,transport,horizontal,followFoot,paceSample,LEAN} from './vr-gait.mjs'
import {floorRoom,squareRoom,wrap} from './vr-room.mjs'
import {supportBelow,stepSite} from './eva-walk.mjs'
import {buildingBlocked} from './building-space.mjs'

function start(v,frame,local,head,u){
 v.session=frame.session
 v.anchor={x:head.x,y:head.y,z:head.z}
 v.body=head.yaw
 u.az-=head.yaw
 if(v.guide)delete v.guide.at
 frame.session.updateRenderState({depthNear:.047,depthFar:13000})
 const s=v.tracking=v.pendingTracking
 delete v.pendingTracking
 s.center=head;s.dim=0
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
// A lean that shifts the weight must not set off the automatic walk.
const leeway=s=>s.manual&&vrOptions.mode==='feet'&&vrOptions.lean?.20:.12
const height=e=>e.fallen?.65:1.57
function grip(frame,p,space){
 const pose=p?.gripSpace&&frame.getPose(p.gripSpace,space)
 return pose&&!pose.emulatedPosition?pose.transform:null
}
function vibrate(pad,weak=false){
 try{pad?.hapticActuators?.[0]?.pulse(weak?.07:.13,weak?18:28)?.catch(()=>{})}catch{}
}
function rebase(s,v,e,head,az){
 s.anchor=v.anchor
 if(s.manual)s.footTriggers={left:false,right:false}
 s.feet=s.manual=s.lastPose=s.releasing=null;s.stepping=false
 s.input={};s.last=s.tail=s.step=s.route=null;s.following=false;s.metres=0
 s.dim=s.stickLift=s.speed=s.armUntil=s.clearance=0
 s.contact=false;s.prior=s.lean=s.bearing=null
 s.height=height(e)
 anchor(s,head,{x:e.x,y:e.y,z:e.z+s.height},az)
 s.ground=e.z
}

function sampleFeet(s,v,w,e,g,az){
 const enabled=vrOptions.mode==='feet'
 s.feetTap=null
 if(s.releasing)for(const [name,lock] of Object.entries(s.releasing)){
  if(!armEase(lock,s.time))delete s.releasing[name]
 }
 if(!enabled&&!s.manual)return
 const hand=side=>{
  const grip=s.grips[side],pressed=enabled&&feetTrigger(v,side,s[side])
  if(!grip){
   if(pressed)s.footTriggers[side]=false
   return null
  }
  const {x,y,z}=grip.position
  return {x,y,z,yaw:grip.orientation?yaw(grip.orientation):0,pressed}
 }
 const left=hand('left'),right=hand('right')
 const walking=s.across||s.forward||s.following||Math.hypot(s.eye.x-e.x,s.eye.y-e.y)>=leeway(s)
 const automatic=walking||e.auto||e.ladder||e.fallen||e.drop!=null
 const blocked=!enabled||s.blocked||!!automatic||g.reset&&!!s.manual
 if(blocked||!vrOptions.lean)s.lean=null
 if(enabled&&blocked)for(const side of ['left','right']){
  if(s.footTriggers[side])s.footTriggers[side]=false
 }
 if(automatic||!s.manual&&(s.stepping||blocked)){
  // The automatic gait takes its first swing from the last drawn soles.
  if(s.feet){
   s.releasing=s.feet.locks
   for(const lock of Object.values(s.releasing))lock.release??=s.time
  }
  s.manual=s.feet=null
  return
 }
 const initial=s.lastPose?.feet
 const state=s.manual??={}
 // A change of hands must not rotate the pelvis over planted soles.
 // Finish each pair of automatic steps before accepting another push.
 // Keep sampling triggers throughout, including a turn back mid-pair.
 const replant=s.feet?.turning&&!s.stepping
 const heading=replant?s.lastPose.yaw:state.heading??(az+v.body)
 if(replant)state.turned=true
 if(s.feet?.landing)state.turned=false
 // While the view keeps turning, a foot that wants to go gets its step
 // between two changes of stance.
 const turn=Math.abs(wrap(heading-az-v.body))>Math.PI/8&&!(state.turned&&s.feet?.wanted)
 const underway=s.feet?.turning&&s.stepping
 const turning=underway||turn&&s.feet&&!s.feet.active&&!blocked&&
  Math.hypot(e.x-s.feet.target.x,e.y-s.feet.target.y)<.03
 const lean=vrOptions.lean&&!blocked?headLean(s.lean??={},s.neck,{az,yaw:heading,dt:g.dt}):null
 const feet=s.feet=feetStep(state,{time:s.time,body:e,az,yaw:heading,
  left,right,lean,initial,replant,wait:turn||underway,hold:underway,gain:vrOptions.feetGain,blocked,
  ground:(x,y)=>supportBelow(w,{x,y,z:e.z}),
  canPlant:(x,y)=>{
   const site=stepSite(w,e,x,y)
   return !!site&&!site.ladder&&!site.machine
  }})
 feet.turning=!!turning
 if(blocked&&!feet.active&&!Object.keys(feet.locks).length){
  s.manual=s.feet=null
  return
 }
 s.feetTap=feet.tap
 g.landing=feet.landing
 if(vrOptions.haptics&&feet.limit)vibrate(s[feet.limit],true)
}
const profile=typeof __QA__!=='undefined'&&__QA__
export function sampleWalk(u,w,frame,local,now){
 const started=profile&&performance.now()
 const v=u.helmet,e=w.crew.eva,time=now/1000
 // Link the button and reset listener even if tracking starts late.
 const entering=frame&&(v.session!==frame.session||!v.tracking)
 if(entering&&v.pendingTracking?.session!==frame.session)
  v.pendingTracking=listenForRecenter(v,frame.session,local)
 const visible=!frame?.session.visibilityState||frame.session.visibilityState==='visible'
 const viewer=visible&&frame?.getViewerPose(local),pose=viewer?.transform
 const head=pose&&!viewer.emulatedPosition&&headSample(pose,v.yaw)
 if(!head){
  v.gait=null;v.across=v.forward=0
  lostPose(v.pendingTracking??v.tracking)
  return
 }
 if(entering)start(v,frame,local,head,u)
 const s=v.tracking
 v.yaw=head.yaw
 v.debug?.align(v,pose)
 const seated=e.phase==='seat'
 const changed=s.anchor!==v.anchor||s.seated!==seated||
  s.manual&&(s.source!==w.terrain?.pressure||s.distance>e.distance||s.t>w.t)
 if(changed){
  v.seat=null
  s.seated=seated
  rebase(s,v,e,head,u.az)
 }
 s.source=w.terrain?.pressure;s.distance=e.distance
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
 if(!s.hintUntil||s.preview)s.hintUntil=time+5
 s.preview=!!v.preview
 const applied=!v.preview&&recenterRequest(s,v,left,head,pose.orientation,now)
 if(applied){
  // An XR reset may replace the entire local basis in a single frame.
  // A normal press instead uses the current gaze in the unchanged basis.
  if(s.last&&(s.reference||applied==='reset'||s.interrupted))
   u.az+=wrap(s.last.yaw-head.yaw)
  s.center=head;v.body=head.yaw
  v.anchor={x:head.x,y:head.y,z:head.z}
  v.seat=seated?{...v.anchor}:null
  v.stickWalking=false
  rebase(s,v,e,head,u.az)
  s.footTriggers={left:false,right:false}
 }

 const {mode,redirect,look,gain,haptics}=vrOptions
 const arms=mode==='arms',blocked=!!(seated||v.debug?.blocked||e.task||e.fallen||e.auto||e.drop!=null)
 const grips=s.grips={left:grip(frame,l,local),right:grip(frame,r,local)}
 const g=v.gait=gaitStep(s.input,{time,head,mode,redirect,look,gain,
  room:redirect&&mode==='room'?bounds(s,frame,local):null,
  left:arms&&grips.left?.position,right:arms&&grips.right?.position,
  blocked:blocked||arms&&!!(s.across||s.forward||padDown(left)||padDown(right)),reset:s.reference||s.interrupted})
 s.resumed=!!s.interrupted
 s.reference=s.interrupted=false
 // A press can itself stop the swing on this very frame.
 if(g.armSpeed||s.speed)s.armUntil=time+.3
 s.armBusy=time<s.armUntil
 if(g.reset){
  if(s.last){
   u.az+=wrap(s.last.yaw-head.yaw)
   s.center={x:s.center.x+head.x-s.last.x,z:s.center.z+head.z-s.last.z}
   // Preserve the passenger's lean across a tracking interruption.
   if(seated&&v.seat){
    for(const k of ['x','y','z'])v.seat[k]+=head[k]-s.last[k]
   }
   v.body=head.yaw
  }
 }
 s.last=head;s.time=time
 s.neck=neck(head,pose.orientation)
 if(s.clearance&&!g.reset)shiftRoom(s,0,0,-s.clearance)
 s.clearance=0
 placeHead(s,head,g,u.az)
 u.az=s.az
 if(g.turn){
  s.bearing??=u.az+g.turn.heading
  v.guide=null
 }else s.bearing=null
 s.speed=g.armSpeed
 s.metres=g.armSpeed?Math.min(.5,s.metres+g.distance):0
 s.from={x:e.x,y:e.y,z:e.z,auto:!!e.auto}
 s.t=w.t;s.follow=e.move.kind==='walk'
 if(g.freeze||blocked||mode==='stick')s.following=false
 s.blocked=blocked
 if(!seated)sampleFeet(s,v,w,e,g,u.az)
 if(g.landing&&haptics&&!e.move.blocked)vibrate(g.landing==='left'?left:right)
 if(profile)s.cpu=performance.now()-started
}

// Preserve the original arithmetic and move payload at 1× and whenever
// steering with keys. A pace normalizes its direction, losing the tilt.
export function directionOrder(angle,keyX,keyY,pad){
 const x=keyX+(pad?.across||0),y=keyY+(pad?.forward||0)
 if(!x&&!y)return
 const tilt=Math.hypot(x,y),norm=Math.max(1,tilt)
 const a=Math.cos(angle)/norm,b=Math.sin(angle)/norm
 const dir={x:x*a-y*b,y:x*b+y*a}
 if(keyX||keyY||vrOptions.stickSpeed===1)return ['move',dir]
 return ['pace',{...dir,speed:stickMetresPerSecond()*Math.min(1,tilt)}]
}

export function walkOrder(v,e,az,ticks=1,fraction=0){
 const s=v.tracking,g=v.gait
 if(!g||s.blocked||g.freeze||vrOptions.mode==='stick')return
 if(g.armSpeed){
  s.following=false
  return ['pace',{...horizontal(az+g.yaw,0,1),speed:paceSample(s,ticks,fraction)}]
 }
 // At 2× with developer 3× a tick can carry the suit 18 cm. The part
 // still awaiting display isn't a physical step back when releasing.
 const target=followFoot(s,e,g,v.stickWalking&&e.move?.kind==='pace'?s.tail:null,leeway(s))
 if(target)return ['walk',target]
 if(vrOptions.mode==='feet'&&s.feet&&!e.ladder){
  const {x,y}=feetVelocity(s.manual,e,s.feet.target,ticks/30)
  // A debug pace is applied three times at ×3. The foot controller
  // always requests the same physical travel, including in that mode.
  const speed=Math.hypot(x,y)/(e.unlimited&&e.speed===3?3:1)
  if(speed>1e-8)return ['pace',{x,y,speed}]
 }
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
 // On this frame suitMotion discards its carry and draws the boots at
 // the post-tick position. Start both interpolators from that same point.
 if(s.applied)anchor(s,s.last,{x:e.x,y:e.y,z:e.z+s.height},u.az)
 else transport(s,s.from,e,ticks,fraction,s.follow,s.from.auto)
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
 // Re-evaluate even when only the feet have moved. The support test
 // starts from the actual feet, never yesterday's height under the head.
 if(!stick&&!g.freeze&&!v.replayView?.legacy){
  const p={x:s.eye.x,y:s.eye.y,z:e.z}
  const z=d>1e-8?(w.support?w.support(p):supportBelow(w,p)):e.z
  const floor=Number.isFinite(z)&&Math.abs(z-e.z)<=.26?z:e.z
  shiftRoom(s,0,0,floor-s.ground)
  s.ground=floor
 }else if(!stick&&!g.freeze&&(g.dx||g.dz)){
  // Original support rule for recordings made before view calibration.
  const z=supportBelow(w,{x:s.eye.x,y:s.eye.y,z:s.ground})
  if(Math.abs(z-s.ground)<=.26){shiftRoom(s,0,0,z-s.ground);s.ground=z}
 }
 const enteredStick=stick&&s.mode!==undefined&&s.mode!=='stick'
 s.mode=vrOptions.mode
 if(stick){
  // A relocation or a change from room walking can leave the previous
  // support behind. Keep only the current stride's interpolation.
  if(!v.replayView?.legacy&&(enteredStick||Math.abs(s.ground-e.z)>.26)){
   shiftRoom(s,0,0,e.z-s.ground);s.ground=e.z
  }
  const dz=s.eye.z-s.ground-s.height
  shiftRoom(s,0,0,Math.min(lean.up,Math.max(-lean.down,dz))-dz)
 }
 if(s.height!==height(e)){
  shiftRoom(s,0,0,height(e)-s.height)
  s.height=height(e)
 }
 // This is a display limit, not a permanent change of standing height.
 if(!v.replayView?.legacy){
  s.clearance=Math.max(0,Math.max(e.z,s.ground)+.31-s.eye.z)
  if(s.clearance)shiftRoom(s,0,0,s.clearance)
 }
 const shade=s.contact||hit&&(e.move.kind==='pace'||d>=lean.side-.01)
 s.dim+=((shade?1:0)-s.dim)*(1-Math.exp(-g.dt/.11))
 g.worldYaw=u.az+g.yaw
 if(profile)s.cpu+=performance.now()-started
}
