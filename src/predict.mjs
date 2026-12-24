// Earth side. No world, terrain sampler, random seed, time source or callbacks.
// The only environmental inputs are packets that have already arrived.
import {MOON,blade,clamp,cruise,overturn,wheel} from './physics.mjs'
import {roverSpec,vehicle} from './rover.mjs'
import {PLANT} from './power.mjs'
import {ARM_SPEED} from './realism.mjs'

const rad=Math.PI/180
// Coarse pre-flight prior. Never read the simulator's soil table, even
// on an ungraded patch. Pass this prior explicitly to every soil law.
const prior=Object.freeze({n:1,kc:1500,kphi:800000,c:160,phi:34*rad,K:.020,rho:1500})
export const defaultCamera=Object.freeze({width:640,height:360,fov:60,pitch:-38*rad,forward:.243,left:.35,up:1.125})
const combine=(a,u,b,v)=>[a[0]*u+b[0]*v,a[1]*u+b[1]*v,a[2]*u+b[2]*v]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
// World xyz = east, north, up. Vehicle axes = nose, left, up.
export function cameraPose(s){
 const c=s.camera?{...defaultCamera,...s.camera}:defaultCamera
 const a=s.a||0,p=s.pitch||0,b=s.roll||0
 const x=[Math.cos(a),Math.sin(a),0],y=[-x[1],x[0],0],z=[0,0,1]
 const nose=combine(x,Math.cos(p),z,Math.sin(p)),normal=combine(z,Math.cos(p),x,-Math.sin(p))
 const left=combine(y,Math.cos(b),normal,Math.sin(b)),top=combine(normal,Math.cos(b),y,-Math.sin(b))
 const eye=[s.x,s.y,s.z].map((v,i)=>(v||0)+c.forward*nose[i]+c.left*left[i]+c.up*top[i])
 return {eye,right:left.map(v=>-v),forward:combine(nose,Math.cos(c.pitch),top,Math.sin(c.pitch)),
  up:combine(top,Math.cos(c.pitch),nose,-Math.sin(c.pitch))}
}
export function projectPixel(s,point){
 const {width,height,fov}={...defaultCamera,...s.camera}
 const {eye,forward,right,up}=cameraPose(s),ray=point.map((v,i)=>v-eye[i]),depth=dot(forward,ray)
 if(depth<=0)return null
 const scale=height/(2*Math.tan(fov*rad/2)*depth)
 return [width/2+scale*dot(right,ray),height/2-scale*dot(up,ray)]
}

// Keep the interchange format closed, including the returned state. A stray
// property added to a packet cannot serve as a back channel to the simulator.
const fields='t kind x y z a axis pitch roll v w arm wrist force current load sink slip drive turn tool grip armTarget wristTarget remaining phase powered stopped fps contactTime'.split(' ')
const itemFields='id type x y z h r width depth vx vy vz a pitch omega landed'.split(' ')
function primitive(source,keys){
 const result={}
 for(const k of keys){
  const v=source[k]
  if(v===null||Number.isFinite(v)||typeof v==='boolean'||typeof v==='string')result[k]=v
 }
 return result
}
function packet(o){
 const s=primitive(o,fields)
 if(o.spec)s.spec=roverSpec(o.spec)
 if(o.camera)s.camera=primitive(o.camera,Object.keys(defaultCamera))
 if(o.reflexes)s.reflexes=primitive(o.reflexes,['force','tilt','loss','link'])
 if(o.points)s.points=o.points.map(p=>[+p[0],+p[1],+p[2]])
 if(o.indices)s.indices=o.indices.map(Number)
 if(o.objects)s.objects=o.objects.map(v=>primitive(v,itemFields))
 return s
}
const wrapped=x=>Math.atan2(Math.sin(x),Math.cos(x))
const pos=s=>[s.x,s.y,s.z]
export function probe(s){
 let x=.67+.09*clamp((s.arm-.025)/.15)+.12*Math.cos(s.wrist),y=-.11+.12*Math.sin(s.wrist),z=.45-s.arm
 if(s.kind==='builder'){
  const park=s.phase==='parked'
  x=park?-.014+s.arm*Math.cos(s.wrist):.86
  y=park?s.arm*Math.sin(s.wrist):0
  z=park?.59:.74-s.arm
 }
 return [s.x+x*Math.cos(s.a)-y*Math.sin(s.a),s.y+x*Math.sin(s.a)+y*Math.cos(s.a),
  s.z+z+x*Math.tan(s.pitch)+y*Math.tan(s.roll)]
}
// A builder keeps its heading at a crossing and only the driven wheels change.
const travel=s=>s.a+(s.kind==='builder'?s.axis||0:0)
// Index the measured point cloud once. No default ground if a ray or
// neighbourhood is missing. Near the blind spot retain the last IMU grade.
function scan(points=[]){
 const buckets=new Map(),key=(i,j)=>i+65536*j
 for(const p of points){
  const k=key(Math.floor(p[0]*4),Math.floor(p[1]*4))
  if(!buckets.has(k))buckets.set(k,[])
  buckets.get(k).push(p)
 }
 return (x,y)=>{
  const i=Math.floor(x*4),j=Math.floor(y*4)
  let weights=0,height=0
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
   const list=buckets.get(key(a,b))
   if(!list)continue
   for(const p of list){
    const r2=(p[0]-x)**2+(p[1]-y)**2
    if(r2>=.25**2)continue
    const wt=.25**2-r2
    height+=wt*p[2];weights+=wt
   }
  }
  return weights?height/weights:null
 }
}

const {g}=MOON
const weight=(s,pitch=s.pitch)=>(vehicle(s).mass+s.load)*g*Math.cos(pitch)/vehicle(s).wheels
const tyre=(s,W,slip,soil)=>wheel(W,slip,vehicle(s).D,vehicle(s).b,soil)
const slip=(w,v)=>clamp((w-v)/Math.max(Math.abs(w),Math.abs(v),.15),-1,1)
// Scalar information-form recursive least squares. Fit gain on tractive
// impulse against dv after removing grade and compaction. Rebuild from the
// available measurements to avoid hidden state across replay/save/load.
export function learnTraction(history){
 let sum=.0001,moment=sum
 for(let i=1;i<history.length;i++){
  const p=history[i-1],q=history[i],dt=q.t-p.t
  if(q.kind!=='rover'||p.kind!==q.kind||dt<=0||dt>.5||p.force>1||q.force>1||
    Math.abs(p.v)<.02||p.v*q.v<=0||Math.abs(q.w-p.w)>.01)continue
  const grade=(p.pitch+q.pitch)/2,W=weight(p,grade)
  const wheel=tyre(p,W,slip(p.w,(p.v+q.v)/2),prior)
  const factor=dt*vehicle(p).wheels/(vehicle(p).mass+p.load)
  const x=wheel.H*factor,y=q.v-p.v+dt*g*Math.sin(grade)+Math.sign(p.v)*wheel.Rc*factor
  sum+=x*x;moment+=x*y
 }
 return clamp(moment/sum,.2,1.8)
}

function touch(s,t,xyz,force,kind='body'){
 if(!s.contactPoint){s.contactTime=t;s.contactPoint=xyz;s.contactKind=kind}
 s.force=force
}
function moveItem(item,dt,physical,height,s,t){
 if(item.landed)return
 if(item.type==='fall'){
  item.x+=(item.vx||0)*dt;item.y+=(item.vy||0)*dt
  item.z+=(item.vz||0)*dt-(physical?g*dt*dt/2:0)
  item.vz=(item.vz||0)-(physical?g*dt:0)
  const level=height(item.x,item.y)
  if(level!=null&&item.z<=level){
   item.landed=true;item.z=level;item.vx=item.vy=item.vz=0
   touch(s,t,pos(item),s.force,item.type)
  }
 }else if(item.type==='tip'){
  // Uniform member pivoting about one end. The observed point is its base.
  if(physical)[item.pitch,item.omega]=overturn(0,item.h/2,item.h**2/3,item.pitch||0,item.omega||0,dt)
  else item.pitch=(item.pitch||0)+(item.omega||0)*dt
  const x=item.x+item.h*Math.sin(item.pitch),level=height(x,item.y)
  if(level!=null&&item.z+item.h*Math.cos(item.pitch)<=level){
   item.landed=true;item.pitch=Math.acos(clamp((level-item.z)/item.h,-1,1));item.omega=0
   touch(s,t,[x,item.y,level],s.force,item.type)
  }
 }
}

function apply(s,u){
 const tool=s.kind==='builder'||s.spec?.width!==0
 s.drive=u.drive||0;s.turn=u.turn||0;s.tool=tool?u.tool||0:0;s.grip=tool&&!!u.grip
 s.armTarget=tool?u.armTarget:null;s.wristTarget=tool?u.wristTarget:null;s.remaining=u.waypoint||0
 if(u.resume)s.stopped=''
 if(u.reflex)s.reflex=primitive(u.reflex,['force','tilt','loss'])
}
function servo(value,target,speed,dt){
 return value+clamp(target-value,-speed*dt,speed*dt)
}
function armStep(s,dt,height,t,soil){
 if(s.kind==='rover'&&s.spec?.width===0)return
 const down=s.grip||s.tool>0
 const target=s.armTarget??(s.tool?s.arm+dt*s.tool*ARM_SPEED:s.grip&&s.phase!=='parked'?.6:s.arm)
 s.arm=clamp(servo(s.arm,target,ARM_SPEED,dt),0,.6)
 s.wrist=clamp(servo(s.wrist,s.wristTarget??s.wrist,.1,dt),-Math.PI/2,Math.PI/2)
 s.force=0
 if(s.kind==='builder'){
  if(s.phase==='lock'&&down&&s.arm>=.6-1e-9)touch(s,t,probe(s),s.load*g)
  return
 }
 const p=probe(s),level=height(p[0],p[1])
 if(level!=null&&p[2]<level){
  const depth=Math.min(vehicle(s).scoop.d,level-p[2])
  touch(s,t,[p[0],p[1],level],blade(depth,vehicle(s).scoop.w,soil))
 }
}
function driveStep(s,dt,soil,gain,height,t){
 const startX=s.x,startY=s.y,waypoint=s.remaining>0
 const drive=waypoint?1:s.drive
 if(s.kind==='builder'){
  const goal=waypoint?s.remaining:Math.sign(drive)*100
  const [distance,v]=cruise(0,s.v,goal,.09*Math.abs(drive),
   Math.min(PLANT.adhesion*g,PLANT.motor/(PLANT.carriage+s.load)),dt)
  s.v=v;s.x+=distance*Math.cos(travel(s));s.y+=distance*Math.sin(travel(s))
 }else{
  const ROVER=vehicle(s)
  s.a+=s.turn*.3*ROVER.scale*dt
  const hx=Math.cos(s.a),hy=Math.sin(s.a)
  const f=height(s.x+.3*hx,s.y+.3*hy),b=height(s.x-.3*hx,s.y-.3*hy)
  if(f!=null&&b!=null)s.pitch=Math.atan((f-b)/.6)
  const mass=ROVER.mass+s.load,n=ROVER.wheels
  s.w+=clamp(.18*ROVER.scale*drive-s.w,-3*dt,2*dt)
  const c=tyre(s,weight(s),slip(s.w,s.v),soil)
  let F=n*gain*c.H-mass*g*Math.sin(s.pitch)
  if(s.force)F-=s.v>0?s.force:clamp(F,0,s.force)
  const drag=n*c.Rc
  if(Math.abs(s.v)<.02&&Math.abs(F)<=drag&&Math.abs(s.w)<.02)s.v=0
  else{
   const before=s.v
   s.v+=(F-Math.sign(before||F)*drag)/mass*dt
   if(before*s.v<0&&Math.abs(s.w)<.02)s.v=0
  }
  s.x+=hx*s.v*dt;s.y+=hy*s.v*dt
  const level=height(s.x,s.y)
  if(level!=null)s.z=level-c.z
  else s.z+=Math.tan(s.pitch)*s.v*dt+(s.sink??tyre(s,weight(s),0,prior).z)-c.z
  s.sink=c.z
  for(const obj of s.objects||[]){
   if(obj.type==='site'||obj.z>s.z+1||obj.z+obj.h<s.z)continue
   const gap=(x,y)=>Math.hypot(Math.max(0,Math.abs(x-obj.x)-(obj.width||0)/2),
    Math.max(0,Math.abs(y-obj.y)-(obj.depth||0)/2))
   const next=gap(s.x,s.y)
   if(next>=.53+(obj.width?0:obj.r||0)||next>=gap(startX,startY))continue
   s.x=startX;s.y=startY
   touch(s,t,[obj.x,obj.y,obj.z],mass*Math.abs(s.v)/dt);s.v=0
  }
 }
 if(waypoint){
  s.remaining=Math.max(0,s.remaining-Math.hypot(s.x-startX,s.y-startY))
  if(!s.remaining)s.drive=0
 }
}


function rollout(last,previous,commands,horizon,model,gain,delta,height){
 const s={...last}
 if(last.objects)s.objects=last.objects.map(o=>({...o}))
 if(!horizon)return s
 for(const k of ['a','pitch','roll','v','w','drive','turn','tool','arm','wrist','load'])s[k]??=0
 const end=s.t+horizon
 s.predictedFrom=last.t
 if(s.contactTime!=null&&s.force>0)s.contactPoint=probe(s)
 s.x+=delta*.003;s.y-=delta*.003;s.a+=delta*.002;s.arm=clamp(s.arm+delta*.002,0,.6)
 if(model==='hold'){s.t=end;return s}
 const physical=model!=='linear',slope=1+.35*delta
 const soil={...prior,kc:prior.kc*slope,kphi:prior.kphi*slope,K:prior.K*(1-.25*delta),phi:prior.phi+4*rad*delta}
 const da=previous&&last.t>previous.t?(s.arm-(previous.arm??s.arm))/(last.t-previous.t):0
 const moving=s.objects?.filter(o=>['tip','fall'].includes(o.type))||[]
 let next=0
 // The last acknowledged command carries the operator's reflex settings.
 // The measured actuator state supersedes its joystick and target fields.
 while(next<commands.length&&commands[next].t<last.t-1e-8){
  const c=commands[next++]
  if(c.reflex&&(!c.kind||c.kind===s.kind))s.reflex=primitive(c.reflex,['force','tilt','loss'])
 }
 for(let i=0;s.t<end-1e-8;){
  if(physical)while(next<commands.length&&commands[next].t<=s.t+1e-8){
   const c=commands[next++]
   if(!c.kind||c.kind===s.kind)apply(s,c)
  }
  // On interplanetary links the entire measured patch may be crossed.
  // Bound CPU cost after 10 s by dead reckoning between changes of input.
  // The resulting trajectory is marked as outside the wheel solve.
  const coarse=s.t>=last.t+10-1e-8
  const limit=physical?commands[next]?.t??end:end
  const t=(!physical&&!moving.length)?end:Math.min(end,coarse?limit:last.t+(++i)/30),dt=t-s.t
  if(coarse&&physical)s.coarse=true
  if(physical&&!s.stopped){
   armStep(s,dt,height,t,soil)
   const ref=s.reflex
   if(ref?.force&&s.reflexes?.force&&s.force>=ref.force)s.stopped='force'
   if(ref?.tilt&&s.reflexes?.tilt&&Math.cos(s.pitch)*Math.cos(s.roll)<=Math.cos(ref.tilt*rad))s.stopped='tilt'
   if(s.stopped)s.v=s.w=0
   else if(coarse){
    const ROVER=vehicle(s)
  s.a+=s.turn*.3*ROVER.scale*dt
    if(!s.drive&&!s.remaining)s.v=0
    else if(!s.v)s.v=(s.remaining?1:s.drive)*(s.kind==='builder'?.09:.18)
    const d=s.remaining?Math.min(s.remaining,Math.abs(s.v)*dt):s.v*dt
    s.x+=d*Math.cos(travel(s));s.y+=d*Math.sin(travel(s))
    if(s.remaining){s.remaining-=d;if(!s.remaining)s.drive=0}
   }else if(s.v||s.drive||s.turn||s.w||s.remaining||s.pitch)driveStep(s,dt,soil,gain,height,t)
  }else if(!physical){
   s.x+=s.v*dt*Math.cos(travel(s));s.y+=s.v*dt*Math.sin(travel(s))
   s.z+=s.v*dt*Math.tan(s.pitch)
   s.arm=clamp(s.arm+da*dt,0,.6)
  }
  for(const item of moving)moveItem(item,dt,physical,height,s,t)
  s.t=t
 }
 return s
}

// Absolute timestamps are seconds on the same clock. An uplink packet
// timestamp is its EXPECTED reception time, never a world acknowledgement.
export function predict(observations,commands,horizonSeconds,model='twin'){
 if(!['hold','linear','twin','learn'].includes(model))throw new RangeError('predictor')
 if(!Number.isFinite(horizonSeconds)||horizonSeconds<0)throw new RangeError('horizon')
 if(!observations.length)return {state:null,samples:[],contact:null}
 const last=packet(observations.at(-1)),prev=observations.at(-2)
 const gain=model==='learn'?learnTraction(observations):1
 const height=scan(last.points)
 const hypotheses=horizonSeconds>0?[0,-1,1]:[0]
 const samples=hypotheses.map(delta=>rollout(last,prev,commands,horizonSeconds,model,gain,delta,height))
 const events=samples.map(s=>s.contactTime).filter(t=>t!=null&&t>last.t)
 return {state:samples[0],samples,gain,contact:events.length?[Math.min(...events),Math.max(...events)]:null}
}

function subject(s,key){
 if(key==='probe')return {point:probe(s),angles:[s.a,s.pitch,s.wrist]}
 if(key==='fall'||key==='tip'){
  const obj=s.objects.find(o=>o.type===key),angle=obj.pitch||0
  return {point:[obj.x+obj.h*Math.sin(angle),obj.y,obj.z+obj.h*Math.cos(angle)],angles:[0,angle,0]}
 }
 return {point:pos(s),angles:[s.a,s.pitch,s.roll]}
}
// Geometric reprojection residual, in pixels on the sensor. Measure against
// received features only. A missing correspondence is never a zero error.
export function predictionError(predicted,observed,key='platform'){
 const p=subject(predicted,key),q=subject(observed,key)
 const cm=100*Math.hypot(...q.point.map((v,i)=>v-p.point[i]))
 const deg=Math.hypot(...q.angles.map((v,i)=>wrapped((v||0)-(p.angles[i]||0))))/rad
 const type=key==='tip'||key==='fall'?key:'body'
 const seconds=(predicted.contactKind!=null&&predicted.contactKind!==type)||
  observed.contactTime==null||predicted.contactTime==null||
  observed.contactTime<=predicted.predictedFrom||predicted.contactTime<=predicted.predictedFrom?null:
  Math.abs(observed.contactTime-predicted.contactTime)
 const {width,height}={...defaultCamera,...observed.camera}
 let total=0,count=0
 function pair(a,b){
  const u=projectPixel(predicted,a),v=projectPixel(observed,b)
  if(!u||!v||v[0]<0||v[0]>=width||v[1]<0||v[1]>=height)return
  total+=Math.hypot(u[0]-v[0],u[1]-v[1]);count++
 }
 if(key==='platform'){
  const points=observed.points||[],step=Math.max(1,Math.ceil(points.length/24))
  for(let i=0;i<points.length;i+=step)pair(points[i],points[i])
 }else pair(p.point,q.point)
 return {cm,deg,seconds,px:count?total/count:null}
}

