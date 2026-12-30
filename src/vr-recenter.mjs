// Reacquiring a pose restarts the gait integrator. Only the requests here
// also move the eye to the feet or to the passenger's current seat.
import {cycleWalk} from './vr-options.mjs'

export function headSample({position:p,orientation:q},previous=0){
 if(!p||!q||![p.x,p.y,p.z,q.x,q.y,q.z,q.w].every(Number.isFinite))return null
 const {x,y,z,w}=q
 if(x*x+y*y+z*z+w*w<.5)return null
 // Projection of -Z; yaw is undefined when looking straight up or down.
 const a=2*(w*y+x*z),b=1-2*(x*x+y*y)
 return {x:p.x,y:p.y,z:p.z,yaw:a*a+b*b<1e-10?previous:Math.atan2(a,b)}
}
function cancelPress(s){
 s.down=null;s.ignorePress=true
}
export function lostPose(s){
 if(!s)return
 cancelPress(s)
 s.interrupted=true;s.feetTap=s.still=s.since=s.applied=null
 s.across=s.forward=0
}
const bindings=new WeakMap()
export function listenForRecenter(v,session,space){
 bindings.get(session)?.()
 const s={session}
 s.auto='start';s.recenters=0
 const reset=()=>{s.reference=true}
 const lost=()=>lostPose(s)
 const visibility=()=>{
  if(session.visibilityState!=='visible')lost()
  // WebXR cannot distinguish taking off the headset from all other
  // reasons for being hidden. A blurred view alone is just a menu.
  if(session.visibilityState==='hidden')s.auto='resume'
 }
 const changed=e=>{if(Array.from(e.removed||[]).some(p=>p.handedness==='left'))cancelPress(s)}
 const button=globalThis.document?.body&&document.createElement('button')
 if(button){
  button.id='vrRecenter';button.type='button'
  button.textContent=v.ja?'視点を合わせ直す':'Recenter view'
  button.onclick=()=>{s.pc=true}
  document.body.append(button)
 }
 space.addEventListener?.('reset',reset)
 session.addEventListener?.('visibilitychange',visibility)
 session.addEventListener?.('inputsourceschange',changed)
 session.addEventListener?.('trackinglost',lost)
 function detach(){
  bindings.delete(session)
  if(v.pendingTracking===s)delete v.pendingTracking
  session.removeEventListener?.('end',detach)
  space.removeEventListener?.('reset',reset)
  session.removeEventListener?.('visibilitychange',visibility)
  session.removeEventListener?.('inputsourceschange',changed)
  session.removeEventListener?.('trackinglost',lost)
  button?.remove()
  lost();s.pc=s.reference=false;s.auto=null
 }
 bindings.set(session,detach)
 session.addEventListener?.('end',detach,{once:true})
 return s
}
function press(s,v,left,now){
 if(!left||v.panel||v.debug?.blocked){cancelPress(s);return}
 const held=left.buttons[3]?.pressed
 if(!held){
  if(s.down!=null){s.notice=cycleWalk(v.ja);s.until=now/1000+2}
  s.down=null;s.ignorePress=false
 }else if(!s.ignorePress){
  s.down??=now
  if(now-s.down>=1000){cancelPress(s);return true}
 }
}
function automatic(s,h,q,now){
 if(!s.auto)return
 s.since??=now
 const p=s.still
 if(!p||Math.hypot(p.x-h.x,p.y-h.y,p.z-h.z)>.03||
    Math.abs(p.q.x*q.x+p.q.y*q.y+p.q.z*q.z+p.q.w*q.w)<Math.cos(Math.PI/72))
  s.still={...h,q:{x:q.x,y:q.y,z:q.z,w:q.w},now}
 if(now-s.since>=3000||now-s.still.now>=500&&s.down==null)return s.auto
}
export function recenterRequest(s,v,left,head,q,now){
 s.applied=null
 if(v.replayView?.resumed||s.sampleTime!=null&&(now-s.sampleTime>250||now<s.sampleTime))lostPose(s)
 s.sampleTime=now
 const held=press(s,v,left,now)
 // Playback owns the exact application frame, even for a raw space
 // reset plus a button in the same frame. Old logs have neither event
 // nor automatic calibration, and a long press just moved the room centre.
 const replay=v.replayView
 let kind
 if(replay){
  if(replay.legacy&&held){s.center=head;s.input.steering={}}
  kind=replay.kind
 }else{
  kind=s.reference?'reset':s.pc?'pc':held?'stick':
   v.session.visibilityState==='visible'&&automatic(s,head,q,now)
 }
 if(kind){
  if(s.down!=null)cancelPress(s)
  s.applied=kind;s.recenters++;s.auto=s.still=s.since=null
  s.confirmUntil=now/1000+2
 }
 s.pc=false
 return s.applied
}
