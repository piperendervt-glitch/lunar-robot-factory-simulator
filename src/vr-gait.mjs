// No world, renderer, device or clock. One state object per wearer.
import {armStep} from './vr-arms.mjs'
import {steerRoom,wrap} from './vr-room.mjs'
export const LEAN={side:.35,down:.6,up:.25}

export function horizontal(az,x,forward){
 const c=Math.cos(az),s=Math.sin(az)
 return {x:c*x-s*forward,y:s*x+c*forward}
}
export function gaitStep(s,input){
 const {head,time,mode,room,redirect,blocked}=input
 const p=s.head,dt=time-s.time
 const reset=!p||input.reset||dt>.25||dt<0||Math.hypot(head.x-p.x,head.y-p.y,head.z-p.z)>.3
 if(reset||s.mode!==mode){
  s.arms={};s.steering={}
 }
 const dx=reset?0:head.x-p.x,dz=reset?0:head.z-p.z
 const distance=Math.hypot(dx,dz),speed=dt>0?distance/dt:0
 const dyaw=reset?0:wrap(head.yaw-p.yaw)
 const v=dt>0?{x:dx/dt,z:dz/dt}:{x:0,z:0}
 const steer=steerRoom(s.steering,{room:mode==='room'&&redirect&&!blocked?room:null,head,v,speed,distance,dyaw})
 const arms=mode==='arms'?armStep(s.arms,input):null
 const result={reset,dx,dz,up:reset?0:head.y-p.y,dt:reset?0:dt,
  rotation:steer.rotation,turn:steer.turn,freeze:!!steer.freeze,cancel:steer.cancel,
  speed,armSpeed:arms?.speed||0,yaw:distance?Math.atan2(-dx,-dz):head.yaw,distance,phase:0,period:0,foot:null,
  landing:null,lift:0,physicalSpeed:speed,dyaw,...(arms?.speed?arms:null)}
 if(arms?.speed)result.distance=(result.speed+(reset?0:s.armSpeed||0))*.5*result.dt
 s.armSpeed=result.armSpeed
 s.head={...head};s.mode=mode;s.time=time
 return result
}

// The eye transform has its own translation. Following feet never enter
// this calculation. Change basis around the tracked head, not the floor.
export function anchor(s,head,eye,az){
 const q=horizontal(az,head.x,-head.z)
 s.origin={x:eye.x-q.x,y:eye.y-q.y,z:eye.z-head.y}
 s.az=az
 s.eye={...eye}
}
export function placeHead(s,head,gait,az){
 if(gait.reset){
  s.prior=null
  anchor(s,head,s.eye,az)
  return s.eye
 }
 const p={x:head.x-gait.dx,y:head.y-gait.up,z:head.z-gait.dz}
 if(az!==s.az)anchor(s,p,s.eye,az)
 if(gait.cancel&&s.prior){
  // Backing out of the cue also restores the translation that would
  // have been seen had there been no pause at the edge.
  s.origin=s.prior
  az+=gait.rotation
  s.az=az
 }
 if(gait.freeze)s.prior??=s.origin
 if(!gait.turn)s.prior=null
 const q=horizontal(az,head.x,-head.z)
 const eye={x:s.origin.x+q.x,y:s.origin.y+q.y,z:s.origin.z+head.y}
 if(gait.freeze){
  eye.x=s.eye.x;eye.y=s.eye.y
 }
 if(!gait.cancel&&(gait.rotation||gait.freeze))anchor(s,head,eye,az+gait.rotation)
 else s.eye=eye
 return s.eye
}
export function shiftRoom(s,x,y,z){
 s.origin.x+=x;s.origin.y+=y;s.origin.z+=z
 s.eye.x+=x;s.eye.y+=y;s.eye.z+=z
}
// Only interpolate motion carried by the simulation. At a tick replace
// the undisplayed tail of the last stride with that of the new stride.
export function transport(s,from,to,ticks,fraction,following,automatic=false){
 const tail=s.tail??={x:0,y:0,z:0}
 const step=s.step??={x:0,y:0,z:0}
 // Automatic routes may commit once every 0.1 s in a quiet world.
 // Distribute each such displacement evenly over three display ticks.
 if(automatic&&!following)s.route??={x:[0,0],y:[0,0],z:[0,0]}
 for(const axis of ['x','y','z']){
  let delta=following?0:to[axis]-from[axis]
  if(ticks&&s.route){
   const held=s.route[axis],raw=delta/ticks
   delta=0
   for(let i=0;i<ticks;i++){
    const next=automatic?raw/3:0
    step[axis]=held[0]+(automatic?next:raw)
    held[0]=held[1]+next;held[1]=next
    delta+=step[axis]
   }
  }else if(ticks)step[axis]=delta/ticks
  const left=(1-fraction)*step[axis]
  const d=delta+tail[axis]-left
  s.origin[axis]+=d;s.eye[axis]+=d
  tail[axis]=left
 }
 if(s.route&&!automatic&&Object.values(s.route).every(([a,b])=>!a&&!b))s.route=null
}
// Integrate across the display samples between commands. Leave the
// fraction of a tick not yet simulated in the accumulator.
export function paceSample(s,ticks,fraction){
 const speed=Math.min(1.8,Math.max(0,(s.metres*30-s.speed*fraction)/ticks))
 s.metres-=speed*ticks/30
 return speed
}
// The threshold pair is wider than a standing sway. Hysteresis lets
// short final steps finish without restarting at every little movement.
// `free` is how far the head may lean before the feet go after it.
export function followFoot(s,body,gait,tail,free=.12){
 let {x,y}=s.eye
 if(tail){x+=tail.x;y+=tail.y}
 const d=Math.hypot(x-body.x,y-body.y)
 if(d<=.03||gait.freeze)s.following=false
 else if(d>=free)s.following=true
 if(s.following)return {x,y,speed:Math.min(2.5,gait.physicalSpeed)}
}
