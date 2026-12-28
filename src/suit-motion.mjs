// One display sample feeds the colour pass, shadows, both eyes and the
// print map. Never attach presentation state to an EVA or its saved trail.
import * as T from 'three'
import {transport} from './vr-gait.mjs'
import {supportBelow} from './eva-walk.mjs'
import {bootArchive} from './track-surface.mjs'
import {suitFit} from './suit-model.mjs'
import {suitGait} from './suit-gait.mjs'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const toolActions=['inspect','calibrate','replace']
export const usingTool=e=>toolActions.includes(e.task?.action)

export function handTargets(s,eye,az,pose){
 const hands={left:null,right:null}
 if(!s?.grips)return hands
 // Same local reference space and same cyclopean origin as helmet.draw.
 const p=s.viewer.transform.position,c=Math.cos(az),d=Math.sin(az)
 for(const side of ['left','right']){
  const g=s.grips[side]?.position
  const at=g=>new T.Vector3(eye.x+c*(g.x-p.x)-d*(p.z-g.z),eye.y+d*(g.x-p.x)+c*(p.z-g.z),eye.z+g.y-p.y)
  const actual=g&&at(g),lock=s.feet?.locks[side]??s.releasing?.[side]
  if(!lock||!pose){hands[side]=actual||null;continue}
  // Store the displayed target relative to the moving jacket, so that
  // lowering the hips, leaning the head or turning cannot pump the arm.
  const a=Math.cos(pose.yaw),b=Math.sin(pose.yaw),r=pose.sway||0
  const origin=new T.Vector3(pose.x+a*r,pose.y+b*r,pose.z+pose.hip)
  const held=l=>{
   if(!l.relative){
    const q=at(l.hand)
    if(l.previous)q.lerp(held(l.previous),l.previous.weight)
    q.sub(origin)
    l.relative={x:a*q.x+b*q.y,y:a*q.y-b*q.x,z:q.z}
    delete l.previous
   }
   const {x,y,z}=l.relative
   return new T.Vector3(a*x-b*y,b*x+a*y,z).add(origin)
  }
  hands[side]=actual?actual.lerp(held(lock),lock.weight):held(lock)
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
  const tick=Math.round(w.t*30),ticks=prev?tick-prev.tick:0
  const fresh=!prev||prev.person!==person||source!==w.terrain.pressure||ticks<0||prev.distance>distance
  if(fresh){
   remember=bootArchive(e)
   source=w.terrain.pressure
   yaw=Math.atan2(-e.move.x,e.move.y)
  }
  const reset=fresh||prev.hidden||g?.reset||ticks>8||dt>.25||prev.fallen!==fallen||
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
  const ground=(x,y)=>supportBelow(w,{x,y,z:p.z})
  time+=dt
  const pose=suitGait(state,{...p,time,yaw,fallen,ladder,ground,reset,triple:e.speed===3,
   manual:g&&s.feet,parallel:s?.input?.mode==='feet',
   gait:g?.armSpeed&&e.move.kind==='pace'?g:null},suitFit)
  if(s){
   s.lastPose=pose;s.stepping=!!(state.moving||state.stopping)
   // Follow the displayed boots, including partial ticks. A speed change
   // can change the height of the arc midway through a step.
   const lift=v.stickWalking?pose.lift:0,prior=s.stickLift||0
   s.stickLift=reset?0:prior+T.MathUtils.clamp(lift-prior,-.5*dt,.5*dt)
  }
  remember(e,ladder||fallen||e.drop!=null?[]:pose.landings)
  prev={x,y,z,person,tick,distance,fallen,replay:v?.debug?.replay}
  return {pose,firstPerson:!!v,hidden:!!v?.debug?.replay,tool:usingTool(e),
   headYaw:wrap(head-pose.yaw),headPitch:gaze?Math.asin(T.MathUtils.clamp(gaze.y,-1,1)):v?-u.alt:0}
 }
}
