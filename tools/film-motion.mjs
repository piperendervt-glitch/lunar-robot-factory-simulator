// The take is authoritative for the simulation, the eye and grip inputs.
// These corrections are applied only to disposable copies for one movie.
// Run the hand history on input ticks (including skipped ones when resuming),
// and the support solve on the actual output pose, once before subpixel AA.
import {Vector3,Quaternion,MathUtils} from 'three'
import {suitFit} from '../src/suit-model.mjs'
import {hangingPalm} from '../src/suit-rig.mjs'
import {cut} from './film-sample.mjs'

const {clamp,smoothstep}=MathUtils
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const z=new Vector3(0,0,1),sides=['left','right']
const point=a=>new Vector3().fromArray(a)
const turn=a=>new Quaternion().setFromAxisAngle(z,a)

// The driver's lap and boots travel with the car. A grip just inside
// the padded thigh should rest on it, not pass through the femur.
function lap(s,f,p){
 const yaw=f.car.yaw-Math.PI/2
 const seat=point(f.rear)
 const q=p?p.clone().sub(seat).applyAxisAngle(z,-yaw):new Vector3(.19*s,.21,-.58)
 const above=(1-smoothstep(Math.abs(q.x)-.11,.10,.21))*
   (1-smoothstep(Math.abs(q.y-.09),.19,.31))
 q.z+=Math.max(0,-.56-q.z)*above
 return q.applyAxisAngle(z,yaw).add(seat)
}

export function filmMotion(){
 const last={}
 let prev
 return live=>{
  const {body,point:f,hands,az}=live
  const seat=!body&&hands
  if(!body&&!seat){prev=null;return}
  const reset=!prev||!!body!==prev.walk||cut(prev.point,f)||
   f.now<prev.point.now||live.f.arrival?.inside!==prev.inside
  const eye=point(live.f.eye||live.f.rear)
  const dt=reset?0:(f.now-prev.point.now)/1000
  const delta=reset?null:turn(az-prev.az)
  if(seat)live.hands={...hands,controllers:{...hands.controllers}}
  for(const [i,k] of sides.entries()){
   const side=i?1:-1,old=reset?null:last[k]
   delete last[k]
   const grip=body?body[k]:hands[k]&&point(hands[k])
   const control=body?grip:hands.controllers?.[k]
   const lost=grip?0:old?old.lost+dt:.42
   // Short dropouts keep the last hand in the travel frame. Longer
   // losses relax the fingers and release the arm into its idle pose.
   const fade=smoothstep(lost,.10,.42)
   const prior=old&&old.p.clone().sub(prev.eye).applyQuaternion(delta).add(eye)
   const p=body?(grip?.clone()??hangingPalm(side,body.pose)):lap(side,live.f,grip)
   if(!grip&&prior)p.lerp(prior,1-fade)
   let hang=grip?.hang??fade
   let q=control?.orientation?.clone()
   let fingers=control?.fingers?.slice()
   if(old){
    p.sub(prior).clampLength(0,3.6*dt).add(prior)
    const before=old.q?.clone().premultiply(delta)
    if(before)q=q?before.rotateTowards(q,11*dt):before
    if(old.fingers)fingers=old.fingers.map((v,j)=>v+clamp(
     (fingers?.[j]??MathUtils.lerp(v,.36,fade))-v,-11*dt,11*dt))
    hang=old.hang+clamp(hang-old.hang,-4*dt,4*dt)
   }
   if(!fingers&&!grip)fingers=Array(5).fill(.36)
   last[k]={p,q,fingers,lost,hang}
   if(body)live.body[k]=Object.assign(p,{orientation:q,fingers,hang})
   else{
    live.hands[k]=p.toArray()
    live.hands.controllers[k]={orientation:q,fingers}
   }
  }
  prev={point:f,az,eye,walk:!!body,inside:live.f.arrival?.inside}
 }
}

// Fit the waist above the recorded feet before running two-bone IK.
// In VR the liner can recede to keep the visor clear in both eyes. Doing
// that to the whole suit after skinning folds shins on a deep crouch.
export function filmStance(shot){
 const {body,eye,q,pitch}=shot
 if(!body)return
 const p=body.pose,{yaw}=p,c=Math.cos(yaw),s=Math.sin(yaw)
 // Near the vertical the projected look direction can reverse across
 // a single sample. The headset's lateral axis stays well conditioned.
 const b=new Vector3(1,0,0).applyQuaternion(q)
 const side=Math.atan2(b.y,b.x)
 body.headYaw=wrap(body.headYaw+wrap(side-shot.bearing)*smoothstep(Math.abs(pitch),1.04,1.48))
 const {hipHalf,hipY,hipHeight,thighLength,shinLength}=suitFit
 const feet=p.feet.map(f=>{
  const twist=wrap(f.yaw-yaw)
  // A planted boot stays fixed through an ordinary turn. Beyond the
  // hip's useful twist let the boot pivot about its own ankle.
  const toe=clamp(twist,-.91,.91)*(1-smoothstep(Math.abs(twist),1.7,Math.PI))
  if(toe===twist)return f
  return {...f,yaw:yaw+toe}
 })
 const lean=new Vector3(eye.x-p.x+s*.145,eye.y-p.y-c*.145,0).clampLength(0,.19)
 const x=p.x+lean.x,y=p.y+lean.y
 const reach=thighLength+shinLength-.004
 let hip=Math.min(p.hip,Math.max(.48,eye.z-p.z-1.57+hipHeight))
 for(const f of feet){
  const across=f.side*hipHalf*Math.cos(p.roll)+(p.sway??0)
  const dx=f.ankle.x-x-c*across+s*hipY,dy=f.ankle.y-y-s*across-c*hipY
  const above=Math.sqrt(Math.max(0,reach**2-dx*dx-dy*dy))
  hip=Math.min(hip,f.ankle.z-p.z+above+f.side*hipHalf*Math.sin(p.roll))
 }
 // The relaxed standing rig favours one leg. In a crouch use the
 // forward/outward poles on both sides so the knees stay over the boots.
 const weight=Math.max(p.weight,smoothstep(hipHeight-hip,.018,.085))
 body.pose={...p,feet,x,y,hip,weight}
 body.film=true
}
