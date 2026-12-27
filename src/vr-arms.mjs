// WebXR local coordinates (metres, +y up, -z forward). Only caller-owned
// tracking history lives here. No reference to a scene, clock or avatar.
const pi=Math.PI,clip=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const smooth=u=>u*u*(3-2*u)

// Touchdown is phase 0. A half sine takes the vertical velocity from -v
// to +v in contact, then a free trajectory brings it back to -v.
export function lope(phase,period){
 const contact=.3*period,t=phase*period,g=1.624,v=.35*g*period
 if(t<contact)return -v*contact/pi*Math.sin(pi*t/contact)
 const f=t-contact
 return f*(v-.5*g*f)
}

function walking(s,time,head){
 const path=s.path??=[]
 path.push({time,x:head.x,z:head.z})
 if(path.length<2)return false
 // The 20 cm chord is longer than a full excursion of ±8 cm sway.
 // Interpolate the old end to keep the 0.25 m/s boundary independent
 // of frame rate. Do not integrate the distance around the sway loop.
 while(path[1].time<=time-1.8)path.shift()
 let i=path.length-2
 while(i&&time-path[i].time<.8)i--
 const a=path[i],b=path[i+1],d=time-a.time
 const f=Math.max(0,(d-.8)/(b.time-a.time))
 const dx=head.x-a.x-f*(b.x-a.x),dz=head.z-a.z-f*(b.z-a.z)
 if(Math.hypot(dx,dz)>=.2-1e-10||time<s.walkUntil)return true
 // Catch a fast first step before the long window fills. Compare the
 // last 280 ms with the preceding 1.5 s of rest or a complete sway
 // cycle. Starting at a sway peak alone cannot trigger this branch.
 i=path.length-1
 while(i&&time-path[i].time<.28)i--
 const from=path[i]
 if(Math.hypot(head.x-from.x,head.z-from.z)<.09)return false
 let left=from.x,right=left,near=from.z,far=near
 for(let j=0;j<i;j++){
  const p=path[j]
  left=Math.min(left,p.x);right=Math.max(right,p.x)
  near=Math.min(near,p.z);far=Math.max(far,p.z)
 }
 const first=path[0]
 if(from.time-first.time<.30){
  // Tracking can begin at the very edge of a sway. With no earlier
  // reference, only take the shortcut for a straight, even translation.
  const span=time-first.time
  if(span<.27)return false
  const vx=(head.x-first.x)/span,vz=(head.z-first.z)/span
  for(const p of path){
   const t=p.time-first.time
   if(Math.hypot(p.x-first.x-vx*t,p.z-first.z-vz*t)>.001)return false
  }
 }else if(Math.max(right-left,far-near)>.008&&!(time-s.swing?.onset>1.8)){
  // During the very first swing a partial arc biases the midpoint.
  // Require displacement from the known resting position as well.
  const rest=s.swing?.rest
  if(!rest||Math.hypot(head.x-rest.hx,head.z-rest.hz)<.09)return false
 }
 if(Math.hypot(head.x-(left+right)/2,head.z-(near+far)/2)<.09)return false
 s.walkUntil=time+.5
 return true
}

// The principal direction of changes in hand separation is the horizontal
// swing axis. Looking sideways cannot rotate it. Use gaze to resolve its sign.
function plane(history,time,yaw){
 let xx=0,xz=0,zz=0,x=0,z=0,n=0,min=Infinity,max=0
 for(let i=history.length-1;i>=0;i--){
  const p=history[i]
  if(time-p.time>.38)break
  x+=p.x;z+=p.z;xx+=p.x*p.x;zz+=p.z*p.z;xz+=p.x*p.z;n++
  min=Math.min(min,p.width);max=Math.max(max,p.width)
 }
 const angle=.5*Math.atan2(2*(xz-x*z/n),zz-xx+(x*x-z*z)/n)
 const heading=wrap(Math.cos(angle-yaw)<0?angle+pi:angle)
 // Claps are along the line joining the hands. Rigid turns in place
 // preserve the distance between them even with arms outstretched.
 const across=(z*Math.sin(heading)-x*Math.cos(heading))/n
 return {heading,valid:max-min>.004&&across>.09}
}

// Integrate the two fore-aft/vertical paths independently. Sampling a
// completed half swing at equal intervals avoids integrating tracker jitter
// at the display rate. The horizontal component across the body is discarded.
function handSpeed(history,start,end,x,z){
 let i=1,metres=0,left,upL,right,upR
 const steps=Math.max(6,Math.round((end-start)/.05))
 for(let k=0;k<=steps;k++){
  const t=start+(end-start)*k/steps
  while(history[i].time<t&&i<history.length-1)i++
  const a=history[i-1],b=history[i],c=history[i+1]??history[i-2]
  // A linear chord clips the maxima by a different amount at each frame
  // rate. A local parabola retains the extrema even between two samples.
  const f=(t-a.time)/(b.time-a.time),u=(c.time-a.time)/(b.time-a.time)
  const curve=(t-a.time)*(t-b.time)/((c.time-a.time)*(c.time-b.time))
  const at=(a,b,c)=>a+(b-a)*f+curve*(c-a-(b-a)*u)
  const l=at(a.lx,b.lx,c.lx)*x+at(a.lz,b.lz,c.lz)*z,ly=at(a.ly,b.ly,c.ly)
  const r=at(a.rx,b.rx,c.rx)*x+at(a.rz,b.rz,c.rz)*z,ry=at(a.ry,b.ry,c.ry)
  if(k)metres+=Math.hypot(l-left,ly-upL)+Math.hypot(r-right,ry-upR)
  left=l;upL=ly;right=r;upR=ry
 }
 return metres/(2*(end-start))
}

// Velocity over a short chord has its zero at the midpoint of that chord.
// Interpolate the crossing, but wait for a clear reversal before accepting it.
function cadence(s,history,p,a,x,z){
 const dt=p.time-a.time,t=p.time-dt/2
 const v=((p.x-a.x)*x+(p.z-a.z)*z)/dt
 // Before we have two reversals, estimate phase at the centre of the
 // chord from the position and velocity of a sinusoid. This also covers
 // starting with one hand forward, instead of both at the midpoint.
 const offset=((p.x+a.x)*x+(p.z+a.z)*z)/2
 s.signal=(.5+Math.atan2(pi*offset/s.period,v)/pi+dt/(2*s.period))%1
 if(s.v*v<=0&&s.v!==v)s.cross=s.t-s.v*(t-s.t)/(v-s.v)
 s.v=v;s.t=t
 if(Math.abs(v)<.075)return
 const sign=Math.sign(v)
 s.peak=Math.max(s.peak,Math.abs(v)/pi) // sinusoid mean |v| until a full step
 if(s.sign&&sign!==s.sign){
  const end=s.cross,len=end-s.last
  // The animation has a narrower cadence range than the real arms.
  // Use the measured duration for speed even outside the animation limits.
  if(len>.20&&history[0].time<=s.last){
   s.estimate=clip(len,.4,1.1)
   s.mean=handSpeed(history,s.last,end,x,z)
  }
  s.last=end
 }
 s.sign=sign
}

function track(s,time,head,left,right){
 const lx=left.x-head.x,ly=left.y-head.y,lz=left.z-head.z
 const rx=right.x-head.x,ry=right.y-head.y,rz=right.z-head.z
 const width=Math.hypot(lx-rx,ly-ry,lz-rz)
 const prev=s.history.at(-1)?.yaw??head.yaw,yaw=prev+wrap(head.yaw-prev)
 // The shoulders and head often twist together at the arm cadence.
 // Measure that movement in the turning frame. Keep the room history
 // for looking to the side, so a glance does not steer the wearer.
 const c=Math.cos(yaw),sn=Math.sin(yaw)
 const add=(h,lx,lz,rx,rz)=>{
  h.push({time,lx,ly,lz,rx,ry,rz,x:lx-rx,z:lz-rz,width,yaw,hx:head.x,hz:head.z})
  while(time-h[0].time>2)h.shift()
 }
 add(s.history,lx,lz,rx,rz)
 add(s.local,c*lx-sn*lz,sn*lx+c*lz,c*rx-sn*rz,sn*rx+c*rz)
 let turn=true,total=0,n=0
 for(let i=s.history.length-1;i>=0;i--){
  const p=s.history[i]
  if(Math.abs(yaw-p.yaw)>pi/4){turn=false;break}
  if(time-p.time<2*s.estimate){total+=p.yaw;n++}
 }
 const h=turn?s.local:s.history,p=h.at(-1)
 let j=h.length-1
 while(j&&time-h[j].time<.085)j--
 if(time-h[j].time<.065)return
 const {heading,valid}=plane(h,time,turn?0:yaw)
 const x=Math.sin(heading),z=Math.cos(heading),chord=h[j]
 while(j&&time-h[j].time<.15)j--
 // Require both arms to travel in opposition. Keep the threshold low
 // through a reversal after a confident start, particularly for a short arm.
 const a=h[j],b=h[j+1],f=clip((time-.15-a.time)/(b.time-a.time),0,1)
 const l=(p.lx-a.lx-f*(b.lx-a.lx))*x+(p.lz-a.lz-f*(b.lz-a.lz))*z
 const r=(p.rx-a.rx-f*(b.rx-a.rx))*x+(p.rz-a.rz-f*(b.rz-a.rz))*z
 const small=Math.min(Math.abs(l),Math.abs(r)),large=Math.max(Math.abs(l),Math.abs(r))
 const threshold=s.active==null?.024:clip(.02*(s.mean??.5),.006,.010)
 // A lateral nod while pointing can put an unmoving hand in apparent
 // opposition. Both grips must also have moved in room coordinates.
 const old=s.history[j],min=s.active==null?.01:.002
 const moving=Math.hypot(left.x-old.hx-old.lx,left.z-old.hz-old.lz)>min&&
  Math.hypot(right.x-old.hx-old.rx,right.z-old.hz-old.rz)>min
 const evidence=valid&&moving&&l*r<0&&small>(s.active==null?.32:.14)*large?small:0
 if(evidence>threshold){
  s.active=time
  if(s.onset==null){
   const first=h[0]
   s.onset=Math.max(first.time+.065,time-(time-h.at(-2).time)*(1-threshold/evidence))
   // A quiet 200 ms establishes the pre-swing reference. A reversal
   // of the head without a preceding rest does not qualify.
   if(time-first.time>.2&&h.every(q=>q.time-first.time>.2||Math.hypot(q.hx-first.hx,q.hz-first.hz)<.005))s.rest=first
  }
  // One cycle's mean rejects the alternating twist in the direction
  // of travel. A wider look or deliberate turn uses the room axis.
  s.yaw=turn?wrap(heading+total/n):heading
  s.foot??=l<0?'left':'right'
 }else if(s.evidence>threshold)s.active+=Math.min(time-s.active,(time-h.at(-2).time)*(s.evidence-threshold)/(s.evidence-evidence))
 s.evidence=evidence
 if(s.active!=null)cadence(s,h,p,chord,x,z)
}

// time in seconds, head.yaw in radians positive to the left. Pass a new {}
// for each session or tracking reset. A missing grip or blocked input stops
// immediately. Keep measuring real walking even while the arms are blocked.
export function armStep(state,{time,head,left,right,gain=1.25,look=false,blocked=false}){
 const dt=time-state.time
 if(!(dt>0&&dt<=.25))state.path=state.swing=state.walkUntil=undefined
 state.time=time
 const still={speed:0,yaw:head.yaw,phase:0,period:.556,foot:null,landing:null,lift:0}
 if(walking(state,time,head)||blocked||!left||!right){
  state.swing=null
  return still
 }
 const s=state.swing??={history:[],local:[],peak:0,period:.556,estimate:.556,speed:0,weight:0}
 track(s,time,head,left,right)
 if(s.active==null)return still
 const idle=time-s.active
 if(idle>.24){
  state.swing=null
  return still
 }
 const target=Math.min(1.8,(s.mean??s.peak)*clip(gain,.8,2))
 s.speed+=(target-s.speed)*(1-Math.exp(-Math.min(dt,time-s.onset)/.075))
 s.period+=(s.estimate-s.period)*(1-Math.exp(-dt/.09))
 const speed=s.speed*clip((.24-idle)/.07,0,1)
 // A phase-locked clock can accelerate or slow to meet the next reversal.
 // Never snap the phase to an observed reversal or emit the same step twice.
 const observed=s.mean==null?s.signal:(time-s.last)/s.estimate
 s.phase??=(1+observed-dt/s.period)%1
 const error=observed-s.phase-dt/s.period
 s.phase+=dt/s.period*(1+clip((s.mean==null?8:4)*(error-Math.round(error)),-.4,.4))
 let landing=null
 if(s.phase>=1){
  s.phase--
  landing=s.foot=s.foot==='left'?'right':'left'
 }
 // A hard switch at 0.4 m/s would snap the view several centimetres at
 // the start of a stride. Ease in and settle before the final stop.
 s.weight+=clip(clip((s.speed-.4)/.015,0,1)-s.weight,-dt/.18,dt/.22)
 const lift=smooth(s.weight)*smooth(clip((.24-idle)/.12,0,1))*lope(s.phase,s.period)
 return {speed,yaw:look?head.yaw:s.yaw,phase:s.phase,period:s.period,foot:s.foot,landing,lift}
}
