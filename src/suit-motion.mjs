// One display sample feeds the colour pass, shadows, both eyes and the
// print map. Never attach presentation state to an EVA or its saved trail.
import * as T from 'three'
import {transport} from './vr-gait.mjs'
import {supportBelow} from './eva-walk.mjs'
import {bootArchive} from './track-surface.mjs'
import {suitFit} from './suit-model.mjs'
import {suitGait} from './suit-gait.mjs'
import {controllerPose} from './suit-fingers.mjs'
import {hangingPalm} from './suit-rig.mjs'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const toolActions=['inspect','calibrate','replace']
export const usingTool=e=>toolActions.includes(e.task?.action)

export function handTargets(s,eye,az,pose){
 const hands={left:null,right:null}
 if(!s?.grips)return hands
 // Same local reference space and same cyclopean origin as helmet.draw.
 const p=s.viewer.transform.position,c=Math.cos(az),d=Math.sin(az)
 for(const side of ['left','right']){
  const grip=s.grips[side],g=grip?.position
  const at=g=>new T.Vector3(eye.x+c*(g.x-p.x)-d*(p.z-g.z),eye.y+d*(g.x-p.x)+c*(p.z-g.z),eye.z+g.y-p.y)
  const actual=g&&at(g),lock=s.feet?.locks[side]??s.releasing?.[side]
  // WebXR +Y is up and -Z forward. Rotate the grip into the same world
  // basis as its position, leaving the native pose for walking and picking.
  if(actual)Object.assign(actual,controllerPose(s,side,az))
  if(!lock||!pose){hands[side]=actual||null;continue}
  // The hand is busy as a boot. Its arm hangs at the side of the suit.
  const held=hangingPalm(side==='left'?-1:1,pose)
  hands[side]=actual?actual.lerp(held,lock.weight):held
  hands[side].hang=actual?lock.weight:1
 }
 return hands
}

function ladderAt(w,e){
 if(!e.ladder)return false
 const part=w.buildings.find(b=>!b.broken&&(b.kind==='stairs'||b.kind==='ramp')&&
  Math.abs(e.x-b.x)<=1&&Math.abs(e.y-b.y)<=1&&e.z>=b.z-.01&&e.z<=b.z+3.01)
 return part?{z:part.z,yaw:part.rot*Math.PI/2}:true
}

export function suitMotion(){
 let time=0,prev,state,carry,remember,source,yaw
 return (w,u,dt,headset=false)=>{
  const e=w?.crew?.eva
  // Another view can temporarily hide the entire base. Reset the pose
  // on return, but keep this outing's prints and their original sides.
  if(!w){if(prev)prev.hidden=true;return null}
  if(e?.phase!=='outside'){prev=null;return null}
  const v=u.helmet,s=headset&&v?.tracking,g=s&&v.gait
  const {x,y,z,person,distance,fallen}=e
  const cinematic=!!u.graphics?.cinematic&&!headset&&!v?.tracking&&!v?.stereo&&!v?.replayView&&
   !v?.debug&&!u.shot&&!u.filmSample&&!u.camera&&!u.snapshot&&!fallen&&e.drop==null
  const tick=Math.round(w.t*30),ticks=prev?tick-prev.tick:0
  const fresh=!prev||prev.person!==person||source!==w.terrain.pressure||ticks<0||prev.distance>distance
  if(fresh){
   remember=bootArchive(e)
   source=w.terrain.pressure
   yaw=Math.atan2(-e.move.x,e.move.y)
  }
  const reset=fresh||prev.hidden||g?.reset||ticks>8||dt>.25||prev.fallen!==fallen||prev.cinematic!==cinematic||
   Math.hypot(x-prev.x,y-prev.y,z-prev.z)>.3||prev.replay!==v?.debug?.replay
  if(reset){
   state={}
   carry={eye:{x,y,z},origin:{x:0,y:0,z:0}}
  }else{
   transport(carry,prev,e,ticks,u.walkFraction??1,false,!!e.auto)
  }
  const p=carry.eye,ladder=ladderAt(w,e)
  const dest=e.route?.[0]
  if(v)yaw=g?.armSpeed?g.worldYaw:u.az+(s?v.body||0:0)
  else if(dest)yaw=Math.atan2(x-dest.x,dest.y-y)
  else if(e.move.x||e.move.y)yaw=Math.atan2(-e.move.x,e.move.y)
  if(ladder&&ladder!==true)yaw=ladder.yaw
  const head=v?u.az+(s?v.yaw||0:0):yaw
  const gaze=s&&new T.Vector3(0,0,-1).applyQuaternion(s.viewer.transform.orientation)
  // Beyond a room wall a proposed landing can miss the floor map.
  // The visitor has no mission terrain there to fall back to.
  const ground=cinematic&&w.support?(x,y)=>w.support({x,y,z:p.z})??p.z:(x,y)=>supportBelow(w,{x,y,z:p.z})
  time+=dt
  const pose=suitGait(state,{...p,time,yaw,fallen,ladder,ground,reset,triple:e.speed===3,
   cinematic,indoor:!!w.room,
   manual:g&&s.feet,parallel:s?.input?.mode==='feet',
   gait:g?.armSpeed&&e.move.kind==='pace'?g:null},suitFit)
  // Without a jump between boots led by the hands and the automatic gait.
  const swing=pose.swing*T.MathUtils.smoothstep(pose.weight,0,1)
  pose.arms=state.arms=pose.carry?.drive??(reset?swing:T.MathUtils.lerp(state.arms??swing,swing,1-Math.exp(-dt/.12)))
  if(s){
   s.lastPose=pose;s.stepping=!!(state.moving||state.stopping)
   // Follow the displayed boots, including partial ticks. A speed change
   // can change the height of the arc midway through a step.
   const lift=v.stickWalking?pose.lift:0,prior=s.stickLift||0
   s.stickLift=reset?0:prior+T.MathUtils.clamp(lift-prior,-.5*dt,.5*dt)
  }
  remember(e,ladder||fallen||e.drop!=null?[]:pose.landings)
  prev={x,y,z,person,tick,distance,fallen,cinematic,replay:v?.debug?.replay}
  return {pose,firstPerson:!!v,headset,hidden:!!v?.debug?.replay,tool:!headset&&usingTool(e),
   wrist:cinematic&&v&&!v.visit,
   headYaw:wrap(head-pose.yaw),headPitch:gaze?Math.asin(T.MathUtils.clamp(gaze.y,-1,1)):v?-u.alt:0}
 }
}
