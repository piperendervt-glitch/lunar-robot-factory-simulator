// Repeatable bench trials. Each hidden fixture is private to the test rig.
// The estimator receives exactly the measured stream and timed input list.
import {SOIL,MOON,blade,clamp,overturn,wheel} from './physics.mjs'
import {ROVER} from './power.mjs'
import {ARM_SPEED} from './realism.mjs'
import {JOINT,fitting} from './masonry.mjs'
import {draw} from './incidents.mjs'
import {frameTicks,propagation} from './remote-clock.mjs'
import {predict,predictionError,projectPixel,defaultCamera} from './predict.mjs'

export const scenes=['flat','slope','soft','dig','tenon','tip','fall']
export const models=['hold','linear','twin','learn']
const dt=1/30,{g}=MOON
const d=propagation({delay:true,path:'moon',processing:0})
const ticks=Math.ceil(2*d/dt)
const initial=()=>({kind:'rover',x:0,y:0,z:0,a:0,pitch:0,roll:0,v:0,w:0,arm:.025,wrist:0,load:0,
 t:0,drive:0,turn:0,tool:0,grip:false,force:0,current:0,objects:[]})

// Independent wheel stand: motor ramp, Bekker wheel, grade and resistance.
// Soil varies by trial. No field from this fixture is a packet parameter.
function stand(scene,seed){
 const rand=k=>2*draw(seed,scene+k,0)-1
 const scale=scene==='soft'?.55+.1*rand('k'):1
 const soil={...SOIL,kphi:scale*SOIL.kphi,kc:scale*SOIL.kc,
  K:SOIL.K*(scene==='soft'?1.4+.2*rand('K'):1)}
 const grade=scene==='slope'?.105+.025*rand('grade'):0
 const gain=.78+.17*rand('traction')
 return {soil,grade,gain}
}
function roll(s,rig){
 const {soil,grade,gain}=rig
 const {wheels,D,b}=ROVER
 const mass=ROVER.mass+s.load
 s.a+=s.turn*.30*dt
 s.pitch=Math.atan(grade*Math.cos(s.a))
 s.roll=Math.atan(-grade*Math.sin(s.a))
 s.w+=clamp(.18*s.drive-s.w,-3*dt,2*dt)
 const slip=clamp((s.w-s.v)/Math.max(.15,Math.abs(s.w),Math.abs(s.v)),-1,1)
 const contact=wheel(mass*g*Math.cos(s.pitch)/wheels,slip,D,b,soil)
 const thrust=wheels*gain*contact.H-mass*g*Math.sin(s.pitch),drag=wheels*contact.Rc
 const next=s.v+dt*(thrust-drag*Math.sign(s.v||thrust))/mass
 s.v=s.w<.02&&(s.v*next<0||Math.abs(s.v)<.02&&Math.abs(thrust)<=drag)?0:next
 s.x+=dt*s.v*Math.cos(s.a);s.y+=dt*s.v*Math.sin(s.a)
 s.z=grade*s.x-contact.z
 s.current=(60+Math.max(0,wheels*gain*contact.H*s.w)/.8)/48
}

// Instrumented test strip: targets on the visible ground and one tracked
// member at most. Quantization with counter-based independent dither.
function readout(s,rig,seed,index,points){
 const measure=(v,key,q)=>q*Math.round(v/q+2*draw(seed,'bench/'+key,index)-1)
 const o=initial()
 for(const k of ['kind','phase','drive','tool','grip','turn','contactTime'])if(s[k]!=null)o[k]=s[k]
 if(s.camera)o.camera={...s.camera}
 for(const k of ['x','y','z','arm','v','w','pitch','roll','a','wrist','load','current','force'])
  o[k]=measure(s[k],k,(['x','y','z','arm'].includes(k)?.002:k==='current'?.1:k==='force'?1:.001))
 o.t=s.t;o.points=[]
 for(const item of s.objects){
  const b={type:item.type}
  for(const k of ['x','y','z','pitch','h','omega','vz'])if(item[k]!=null)b[k]=measure(item[k],k,.005)
  o.objects.push(b)
 }
 if(points)for(let i=0;i<=24;i++)for(const y of [-.1,.35]){
  const x=s.x+.8+.2*i,z=rig.grade*x
  const uv=projectPixel(s,[x,y,z])
  if(uv&&uv[0]>=0&&uv[0]<defaultCamera.width&&uv[1]>=0&&uv[1]<defaultCamera.height)
   o.points.push([x,y,z].map((n,j)=>measure(n,'mark'+i+'_'+y+'_'+j,.005)))
 }
 return o
}

// Sensor history ends at t=0. The two future changes have already left
// Earth by the time t=0 arrives there. No future measurement is replayed.
function trial(scene,seed){
 const rig=stand(scene,seed),s=initial(),history=[]
 const driving=['flat','slope','soft'].includes(scene)
 const lifting=scene==='tenon'||scene==='dig'
 const variation=k=>2*draw(seed,scene+k,1)-1
 let target='platform'
 if(driving)s.drive=1
 if(lifting){
  target='probe'
  if(scene==='tenon'){
   s.kind='builder';s.phase='lock';s.load=30
   s.camera={...defaultCamera,forward:-.48,left:.24,up:.86,pitch:-23*Math.PI/180}
   s.arm=.6-JOINT.stroke
  }else s.arm=.408+.006*variation('stroke')
 }else if(!driving){
  target=scene
  const item=scene==='tip'?
   {type:scene,x:1.6,y:.35,z:0,h:.7,pitch:.14+.08*variation('lean'),omega:.05}:
   {type:scene,x:1.6,y:.35,z:.65+.08*variation('height'),h:.25,vz:-.06}
  s.objects=[item]
 }
 for(let i=-60;i<=0;i++){
  if(driving)roll(s,rig)
  s.t=i*dt
  if(!(i%3)&&(driving||lifting||i===0))history.push(readout(s,rig,seed,i,!i))
 }
 const commands=driving?[{t:.3,drive:1,turn:.5},{t:1.7,drive:.65,turn:0}]:
  lifting?[{t:.2,grip:true,tool:1,wristTarget:.14}]:[]
 const estimates=models.map(model=>predict(history,commands,ticks*dt,model).state)
 const fit=fitting(30,1,false,.0015*variation('gap'))
 const seat=fit.jam?.6-JOINT.stroke/2:.6
 const inertia=(1+.18*variation('inertia'))/3
 for(let i=1;i<=ticks;i++){
  for(const c of commands)if(Math.round(c.t/dt)===i-1)Object.assign(s,c)
  s.t=i*dt
  if(driving)roll(s,rig)
  else if(lifting&&s.grip){
   s.wrist=Math.min(s.wristTarget,s.wrist+.1*dt)
   s.arm=Math.min(s.arm+ARM_SPEED*dt,scene==='tenon'?seat:.6)
   if(scene==='tenon'&&s.arm>=seat-1e-9)s.force=fit.insert
   if(scene==='dig'&&s.arm>.45)s.force=blade(s.arm-.45,ROVER.scoop.w,rig.soil)
   if(s.force>0)s.contactTime??=s.t
  }else if(s.objects.length&&!s.contactTime){
   const o=s.objects[0]
   if(scene==='tip'){
    ;[o.pitch,o.omega]=overturn(0,o.h/2,inertia*o.h**2,o.pitch,o.omega,dt)
    if(o.pitch>=Math.PI/2){o.pitch=Math.PI/2;o.omega=0;s.contactTime=s.t}
   }else{
    o.z+=o.vz*dt-g*dt*dt/2;o.vz-=g*dt
    if(o.z<=0){o.z=0;o.vz=0;s.contactTime=s.t}
   }
  }
 }
 const observed=readout(s,rig,seed,ticks,true)
 return estimates.map(estimate=>{
  const error=predictionError(estimate,observed,target)
  return {...error,miss:(estimate.contactTime==null)!==(observed.contactTime==null)}
 })
}
export function summarize(values){
 const a=values.filter(Number.isFinite).sort((a,b)=>a-b)
 if(!a.length)return null
 return [a.reduce((sum,x)=>sum+x,0)/a.length,a[Math.ceil(a.length*.95)-1]]
}


// Shared non-human script: depart at t=0, request braking when the display
// reaches 4.5 m. D uploads the same distance as a local odometry waypoint.
// Index k is the Earth decision epoch, also the time after first actuation
// on the Moon when that decision will apply (both uplinks have delay d).
export function driveTask(seed,mode,delay){
 const rig=stand('flat',seed),s=initial(),goal=4.5
 const flight=Math.ceil(delay/dt),period=frameTicks(10,delay)
 const actions=[mode==='D'?{t:0,waypoint:goal}:{t:0,drive:1}]
 const queue=[]
 s.drive=1
 const parked=initial()
 parked.t=-2*flight*dt
 let seen=readout(parked,rig,seed,-2*flight,false)
 let accident=false,k=0
 for(;k<60*30;k++){
  s.t=k*dt
  if(k%period===0)queue.push(readout(s,rig,seed,k,false))
  while(queue.length&&Math.round(queue[0].t/dt)<=k-2*flight)seen=queue.shift()
  if(mode==='D'){
   if(s.x>=goal)s.drive=0
  }else if(s.drive&&k>=23*30&&k%6===0){
   let distance=seen.x
   if(mode!=='A'){
    const estimate=predict([seen],actions,s.t-seen.t)
    distance=mode==='B'?estimate.state.x:Math.max(...estimate.samples.map(p=>p.x))
   }
   if(distance>=goal){
    actions.push({t:s.t,drive:0})
    s.drive=0
   }
  }
  if(!s.drive&&!s.v)break
  roll(s,rig)
  if(s.x>=goal+.25){
   s.x=goal+.25;s.v=0;accident=true;k++
   break
  }
 }
 const time=(2*flight+Math.ceil(k/period)*period)*dt
 return {time,failed:Math.abs(s.x-goal)>.10,accident,x:s.x,actions}
}
export function benchmark(seed=554){
 const errors=[],tasks=[]
 for(const scene of scenes){
  const trials=Array.from({length:24},(_,i)=>trial(scene,seed+i))
  for(const [j,model] of models.entries()){
   const results=trials.map(a=>a[j]),n=results.length
   const row={scene,model,n,misses:results.filter(v=>v.miss).length}
   for(const k of ['cm','deg','seconds','px'])row[k]=summarize(results.map(r=>r[k]))
   errors.push(row)
  }
 }
 for(const delay of [0,d,180,1320])for(const mode of delay?['A','B','C','D']:['A']){
  const n=4,results=Array.from({length:n},(_,i)=>driveTask(seed+i,mode,delay))
  const time=results.reduce((a,b)=>a+b.time,0)/n
  tasks.push({delay,mode,n,time,failures:results.filter(v=>v.failed).length,accidents:results.filter(v=>v.accident).length})
 }
 return {errors,tasks}
}
