// The headset measures the head and its grips in the room. Only the head
// gets a small, symmetric filter, in these axes. Vehicle motion, the
// walking origin, snap turns and changes of room are never low-passed.
import {Euler,Quaternion,Vector3} from 'three'

const vector=a=>new Vector3().fromArray(a)
const rotation=a=>new Quaternion().fromArray(a,3).normalize()
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
const mix=(a,b,k)=>a+(b-a)*k
const angle=(a,b,k)=>a+k*wrap(b-a)
const basis=az=>new Quaternion().setFromEuler(new Euler(Math.PI/2,0,az,'ZXY'))

export const vertical=degrees=>360/Math.PI*Math.atan(Math.tan(degrees*Math.PI/360)*9/16)
export function cut(a,b){
 return b.now-a.now>250||Math.abs(wrap(b.world[3]-a.world[3]))>.25||
  b.events.some(e=>['reset','recenter','tracking-resumed','day','room','test-put'].includes(e.name))||
  Math.hypot(...[0,1,2].map(i=>b.head[i]-a.head[i]))>.30
}

export function filtered(frames,i,{position,rotation:turn}){
 const f=frames[i],p=vector(f.head),q=rotation(f.head),d=new Vector3(),sum=[0,0,0,0]
 let sp=1,sq=1
 // Quaternion signs are immaterial. Align to the centre before taking
 // the weighted mean, even for logs that switch signs at a half turn.
 for(const step of [-1,1]){
  for(let j=i+step;frames[j];j+=step){
   const b=frames[j],t=b.now-f.now
   if(Math.abs(t)>3*Math.max(position,turn)||cut(...(step>0?[frames[j-1],b]:[b,frames[j+1]])))break
   if(position){
    const w=Math.exp(-.5*(t/position)**2)
    d.addScaledVector(vector(b.head).sub(p),w);sp+=w
   }
   if(turn){
    const w=Math.exp(-.5*(t/turn)**2),s=q.dot(rotation(b.head))<0?-w:w
    for(let k=0;k<4;k++)sum[k]+=s*b.head[k+3]
    sq+=w
   }
  }
 }
 d.divideScalar(sp).clampLength(0,.020)
 const mean=new Quaternion().fromArray(q.toArray().map((n,k)=>(n+sum[k])/sq)).normalize()
 return {d,q:q.rotateTowards(mean,Math.PI/60)}
}

function tween(a,b,k,key=''){
 if(a===b||key==='at'||key==='line')return a
 if(typeof a==='number'&&Number.isFinite(a)&&Number.isFinite(b))
  return key==='yaw'||key==='heading'?angle(a,b,k):mix(a,b,k)
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||a.constructor!==b.constructor)return k<1?a:b
 // Seated controls have a separate quaternion, while walking controls
 // keep their wrist and five digit values on the grip vector itself.
 if(a.isQuaternion)return a.clone().slerp(b,k)
 if(a.isVector3){
  const p=a.clone().lerp(b,k)
  if(a.orientation||b.orientation)p.orientation=tween(a.orientation,b.orientation,k)
  if(a.fingers||b.fingers)p.fingers=tween(a.fingers,b.fingers,k)
  if(a.hang||b.hang)p.hang=mix(a.hang||0,b.hang||0,k)
  return p
 }
 if(Array.isArray(a))return a.length===b.length?a.map((v,i)=>tween(v,b[i],k)):k<1?a:b
 if(a.constructor!==Object)return k<1?a:b
 const out={...(k<1?a:b)}
 for(const id in out)out[id]=tween(a[id],b[id],k,id)
 return out
}

// Keep references to immutable road functions and survey data. The game
// overwrites frame and arrival in place, and the skinned mesh is live.
export function snapshot(u,body,point,head,offset){
 const {frame,az,hands}=u
 const {arrival}=frame
 const f={...frame,arrival:arrival&&{...arrival}}
 const p=body&&{pose:body.pose,left:body.left,right:body.right,headset:true,firstPerson:true,bare:body.bare}
 return {f,az,hands,body:p,point,head,offset}
}

export function sample(a,b,k){
 if(a.f.stage!==b.f.stage||a.f.leg!==b.f.leg||a.f.arrival?.inside!==b.f.arrival?.inside||
   Math.abs(a.f.elapsed-b.f.elapsed)>1||cut(a.point,b.point)){
  a=b=k<1?a:b;k=0
 }
 const az=angle(a.az,b.az,k),root=basis(az),local=a.head.q.clone().slerp(b.head.q,k)
 const q=root.clone().multiply(local)
 const f={...tween(a.f,b.f,k)}
 const correction=a.head.d.clone().lerp(b.head.d,k).applyQuaternion(root)
 const eye=vector(f.eye||f.rear).add(correction)
 // Usually exactly zero. Some runtimes report a centre slightly behind
 // both pupils, or asymmetric offsets after an IPD adjustment.
 eye.add(vector(a.offset).lerp(vector(b.offset),k).applyQuaternion(q))
 f.eye=eye.toArray()
 const gaze=new Vector3(0,0,-1).applyQuaternion(q)
 const bearing=Math.atan2(-gaze.x,gaze.y),pitch=Math.asin(Math.max(-1,Math.min(1,gaze.z)))
 const body=tween(a.body,b.body,k)
 // Keep planted boots and grip targets in the world. Fit the yoke to
 // the filmed eye and solve both arms again with the normal rig.
 const worn=body&&{...body,eye,headYaw:wrap(bearing-body.pose.yaw),headPitch:pitch}
 return {frame:f,eye,q,az,local,pitch,bearing,body:worn,hands:tween(a.hands,b.hands,k)}
}

export function* offsets(n){
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)yield {x:(i+.5)/n-.5,y:(j+.5)/n-.5,hold:i+j>0}
}
