import assert from 'node:assert/strict'
import {armStep,lope} from '../src/vr-arms.mjs'
import {sampleWalk} from '../src/vr-walk.mjs'
import {vrOptions} from '../src/vr-options.mjs'
import {canStartAim,suitButtons} from '../src/vr-buttons.mjs'

const pi=Math.PI,tau=2*pi
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol,a+' ≠ '+b+' ± '+tol)
const head={x:0,y:1.45,z:0,yaw:0}
function pose(time,z,body=0,gaze=body){
 const hand=side=>{
  const x=side*.22,f=-.24+side*z,c=Math.cos(body),s=Math.sin(body)
  return {x:c*x+s*f,y:.88,z:c*f-s*x}
 }
 return {time,head:{...head,yaw:gaze},left:hand(-1),right:hand(1)}
}
const swing=t=>pose(t,.2*Math.sin(tau*.9*t))

// Both the height and its first derivative agree at takeoff and touchdown.
for(const [period,flight,v,up,down,total] of [
 [.417,.292,.2370,1.73,.94,2.67],[.556,.389,.3160,3.07,1.68,4.75],
 [.800,.560,.4547,6.37,3.47,9.84],[1,.700,.5684,9.95,5.43,15.37]
]){
 near(period*.7,flight,.0005)
 const h=f=>lope(f,period)
 near(h(.65)*100,up,.006);near(-h(.15)*100,down,.006)
 near((h(.65)-h(.15))*100,total,.006)
 for(const p of [0,.3]){
  const epsilon=1e-7
  near(h(p),0,1e-12)
  near(h(p+epsilon)/(period*epsilon),p?v:-v,6e-5)
  near(-h((p||1)-epsilon)/(period*epsilon),p?v:-v,6e-5)
 }
}

let spread=0,onset=0,stop=0,wave=0
for(const [amp,hz,hand,speed,period,length] of [
 [.12,.7,.336,.42,.714,.30],[.20,.9,.720,.90,.556,.50],
 [.25,1,1,1.25,.500,.625],[.30,1.2,1.440,1.80,.417,.75]
]){
 near(4*amp*hz,hand,1e-10)
 const distances=[]
 for(const fps of [72,80,90,0]){
  let t=0,dist=0,start,last,foot,contact,steps=0
  const s={}
  for(let i=0;t<8;i++){
   const dt=fps?1/fps:(1+.35*Math.sin(.7*i))/81
   const z=amp*Math.sin(tau*hz*Math.min(7,t))
   const g=armStep(s,pose(t,z))
   if(g.speed){start??=t;last=t}
   if(t>2&&t<7){
    wave=Math.max(wave,Math.abs(g.speed/speed-1))
    near(g.speed,speed,.10*speed)
    near(g.speed/1.25,hand,.002)
    near(g.period,period,.004)
    near(g.speed*g.period,length,.005)
    if(g.landing){
     near(Math.abs(z),amp,.003)
     assert.equal(g.landing,z>0?'right':'left')
     if(foot){
      assert.notEqual(g.landing,foot)
      near(t-contact,period,.03)
     }
     foot=g.landing;contact=t;steps++
    }
    if(foot)assert.equal(g.foot,foot)
   }
   if(t>=7.45)assert.equal(g.speed,0)
   dist+=g.speed*dt;t+=dt
  }
  assert.ok(steps>=Math.floor(5/period)-1)
  assert.ok(start<=.35&&last<=7.45)
  onset=Math.max(onset,start);stop=Math.max(stop,last-7)
  distances.push(dist)
 }
 spread=Math.max(spread,Math.max(...distances)-Math.min(...distances))
 assert.ok(spread<.01,distances.join(' '))
 // Include starting near a reversal, with a short first swing.
 for(let j=0;j<24;j++){
  const s={}
  let start
  for(let i=0;i<=31;i++){
   const t=i/90,g=armStep(s,pose(t,amp*Math.sin(tau*hz*t+j*pi/12)))
   if(g.speed>0){start=t;break}
  }
  assert.ok(start<=.35)
  onset=Math.max(onset,start)
 }
}
for(const [half,limit] of [[.3,.4],[1.35,1.1]]){
 const s={}
 for(let i=0;i<480;i++){
  const t=i/80,g=armStep(s,pose(t,.25*Math.sin(pi*t/half)))
  if(t>4){
   near(g.period,limit,.002)
   near(g.speed,Math.min(1.8,1.25*.5/half),.002)
  }
 }
}
for(const [gain,amp,v] of [[.8,.2,.576],[2,.2,1.44],[2,.4,1.8],[.8,.12,.3456]]){
 const s={}
 for(let i=0;i<400;i++){
  const t=i/90,g=armStep(s,{...pose(t,amp*Math.sin(tau*.9*t)),gain})
  if(t>2){
   near(g.speed,v,.001)
   if(v<.4)near(g.lift,0,1e-12)
  }
 }
}

// Start either at the centre or at an extremum after holding still.
// No pop as speed crosses 0.4 m/s, even if it happens near the apex.
for(const phase of [0,pi/2])for(const [a,f] of [[.12,.7],[.2,.9],[.30,1.2]]){
 const s={}
 let prev=0,contacts=0
 for(let i=-40;i<300;i++){
  const time=i/80,z=a*Math.sin(Math.max(0,Math.min(3,time))*tau*f+phase)
  const g=armStep(s,pose(time,z))
  assert.ok(Math.abs(g.lift-prev)<.009,'abrupt change in lope height')
  if(time>.35&&time<3)assert.ok(g.speed>.4*a*f*5)
  if(g.landing&&time<3){
   assert.ok(Math.acos(Math.abs(z/a))/(tau*f)<.06,'first landing out of phase')
   contacts++
  }
  if(time>3.45)near(g.lift,0,1e-12)
  prev=g.lift
 }
 assert.ok(contacts>=3)
}

// A bent arm follows an arc. Counting only its horizontal projection
// would lose a significant part of the path at large amplitudes.
for(const varying of [false,true]){
 let seed=18416,last
 const jitter=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**31-1)*.001
 const state={},radius=.32,amplitude=.25
 for(let i=0;i<1000;i++){
  const time=i/80
  const bent=(t,side)=>{
   const a=amplitude*(side===1?.70:1)*Math.sin(tau*.9*(t+(varying?.1*Math.sin(2*t)/2:0)))/radius
   return {x:side*.22+jitter(),y:1.23-radius*Math.cos(a)+jitter(),z:-.18+side*radius*Math.sin(a)+jitter()}
  }
  const g=armStep(state,{time,head,left:bent(time,-1),right:bent(time-1/80,1)})
  if(time>2){
   const v=amplitude*4*.9*.85*1.25
   near(g.speed,v,v*(varying?.14:.10))
   near(g.yaw,0,5*pi/180)
   if(last!=null)assert.ok((1+g.phase-last)%1<.05,'phase jumped')
   last=g.phase
  }
 }
}

// A held glance and a physically turned pair of arms are distinguishable.
for(const look of [false,true]){
 const state={}
 for(let i=0;i<850;i++){
  const t=i/80,body=pi/2*Math.max(0,Math.min(1,2*(t-7.5)))
  const gaze=t<7.5?80*pi/180*Math.min(1,Math.max(0,2*(t-1))):body
  const g=armStep(state,{...pose(t,.2*Math.sin(tau*t),body,gaze),look})
  if(t>=1.5&&t<7.5||t>=8.5){
   assert.ok(g.speed>.7)
   near(g.yaw,look?gaze:body,5*pi/180)
  }
 }
}

// Distinct motion exclusions. The detector receives no hardware button
// names. The caller folds the interaction locks into the blocked bit.
const gestures={
 'one hand':p=>p.left.z=-.24,
 'raise both':(p,t,k)=>{p.left.z=p.right.z=-.24;p.left.y=p.right.y=1+k},
 'both forward':p=>p.right.z=p.left.z,
 point:(p,t,k)=>{p.right.x+=k;p.left.z=-.24},
 typing:(p,t)=>{p.left.z=p.right.z=-.45;p.left.y=1+.025*Math.sin(24*t);p.right.y=1+.025*Math.cos(24*t)},
 visor:(p,t,k)=>{p.left.z=-.24;p.right.y=1.3+k},
 clap:(p,t,k)=>{p.left.z=p.right.z=-.3;p.left.x=-.22+k;p.right.x=.22-k},
 nod:(p,t,k)=>{p.left.z=p.right.z=-.24;p.head.z=k;p.head.y+=.1*k},
 squat:(p,t,k)=>{p.left.z=p.right.z=-.24;p.head.y+=k},
 'turn in place':(p,t)=>Object.assign(p,pose(t,0,2*t)),
 'turn, arms down':(p,t)=>Object.assign(p,pose(t,.15,pi*Math.sin(t))),
 tremor:(p,t)=>Object.assign(p,pose(t,.007*Math.sin(69*t))),
 'lost left':p=>p.left=null,'lost right':p=>p.right=null,'lost both':p=>p.left=p.right=null
}
for(const [name,change] of Object.entries(gestures)){
 const state={}
 for(let i=0;i<320;i++){
  const t=i/80,p=swing(t)
  change(p,t,p.right.z+.24)
  assert.equal(armStep(state,p).speed,0,name)
 }
}
for(const lock of ['button','trigger','warp','board','task','fall','lost left','lost right','lost both']){
 const state={}
 for(let i=0;i<240;i++){
  const p=swing(i/80)
  if(i>=160){
   if(gestures[lock])gestures[lock](p)
   else p.blocked=true
  }
  const g=armStep(state,p)
  if(i===159)assert.ok(g.speed>.85)
  if(i>=160){assert.equal(g.speed,0,lock);assert.equal(g.landing,null)}
 }
 // Clearing a task or recovering a grip must not replay an old step.
 for(let i=240;i<320;i++){
  const g=armStep(state,pose(i/80,.18))
  assert.equal(g.speed,0);assert.equal(g.landing,null);assert.equal(g.lift,0)
 }
}

// Real motion is additive only below the 0.5 s rolling speed threshold.
for(const v of [.24,.25,.9]){
 const s={}
 for(let i=0;i<500;i++){
  const t=i/80,p=swing(t)
  for(const point of [p.head,p.left,p.right])point.z-=v*Math.min(t,3)
  const g=armStep(s,p)
  if(t>1&&t<3){
   if(v>=.25)assert.equal(g.speed,0)
   else assert.ok(g.speed>.8)
  }
  if(t>4.5)assert.ok(g.speed>.8)
 }
}
// At 90 Hz alternating 1 mm errors on two axes alone have a path length
// of 0.255 m/s if every pair of adjacent frames is summed.
for(const v of [0,.24,.25,.9]){
 const s={}
 for(let i=0;i<540;i++){
  const t=i/90,p=swing(t),noise=i%2?.001:-.001
  for(const point of [p.head,p.left,p.right])point.z-=t*v
  p.head.x+=noise;p.head.z+=noise;p.head.yaw=80*pi/180
  const g=armStep(s,p)
  if(t>1){
   near(g.speed,v>=.25?0:.90,.01)
   if(g.speed)near(g.yaw,0,5*pi/180)
  }
 }
}
console.log('PASS 86 arms · worst onset/last motion (s), steady ripple, distance spread (m)',
 ...[onset,stop,wave,spread].map(x=>x.toFixed(5)))

// Apply a common body transform to the three trackers, independently
// of their local gesture. Both hands follow a bent-elbow arc.
function sway(p,angle,width,bob,twist,depth=.3*width){
 const yaw=twist*pi/180*Math.sin(angle+.35),c=Math.cos(yaw),s=Math.sin(yaw)
 const side=width*Math.sin(angle),up=bob*Math.sin(2*angle-.4),along=depth*Math.sin(2*angle)
 for(const q of [p.head,p.left,p.right])if(q){
  const {x,z}=q
  q.x=x*c+z*s+side
  q.z=z*c-x*s+along
  q.y+=up
 }
 p.head.yaw+=yaw
 return p
}
function trial(amp,freq,hz,width=0,bob=0,twist=0,ratio=1,lag=0){
 const speeds=[],state={}
 for(let i=-hz;i<6*hz;i++){
  const t=i/hz,a=tau*freq*Math.max(0,t)
  const p=pose(t,0)
  for(const [hand,sign] of [[p.left,-1],[p.right,1]]){
   const elbow=amp/.41*(sign<0?Math.sin(a):ratio*Math.sin(a-lag*pi/180))
   hand.z+=sign*.41*Math.sin(elbow)
   hand.y+=.41*(1-Math.cos(elbow))
  }
  const g=armStep(state,sway(p,a,width,bob,twist))
  if(t>2){
   speeds.push(g.speed)
   if(g.landing)assert.equal(g.landing,Math.sin(a)>0?'right':'left')
  }
 }
 const mean=speeds.reduce((a,b)=>a+b)/speeds.length
 const ripple=Math.max(...speeds.map(v=>Math.abs(v/mean-1)))
 assert.ok(mean>0&&ripple<=.10,JSON.stringify({amp,freq,hz,width,twist,ratio,mean,ripple}))
 return {mean,ripple}
}
let swayError=0,lagRipple=0
for(const [amp,freq] of [[.12,.7],[.2,.9],[.25,1],[.3,1.2],[.12,1.4]])for(const hz of [72,80,90]){
 const plain=trial(amp,freq,hz)
 for(let cm=1;cm<=8;cm++){
  const args=[amp,freq,hz,cm/100,.02+.01*(cm%3),cm%2?8:20]
  const moving=trial(...args),uneven=trial(...args,.6,25)
  swayError=Math.max(swayError,Math.abs(moving.mean/plain.mean-1))
  lagRipple=Math.max(lagRipple,uneven.ripple)
  near(moving.mean,plain.mean,.1*plain.mean)
 }
}
for(const [name,change] of Object.entries(gestures))for(const cm of [1,5,8])for(const together of [true,false]){
 const s={}
 for(let i=0;i<450;i++){
  const t=i/90,p=swing(t)
  change(p,t,p.right.z+.24)
  if(together)sway(p,t*tau*.8,cm/100,.04,20)
  else{
   p.head.x+=cm*.01*Math.sin(t*tau*.8)
   p.head.y+=.04*Math.cos(t*tau*1.6)
  }
  assert.equal(armStep(s,p).speed,0,name+' with sway at '+t)
 }
}
let handoff=0
for(const hz of [72,80,90])for(const v of [.4,.8])for(const width of [0,.02,.05,.08]){
 const s={}
 for(let i=-hz*3;i<hz*2;i++){
  const t=i/hz,p=sway(swing(t),tau*t*.9,width,.03,12)
  for(const q of [p.head,p.left,p.right])q.z-=v*Math.max(0,t)
  const g=armStep(s,p)
  if(!i)assert.ok(g.speed>.8)
  if(g.speed)handoff=Math.max(handoff,t+1/hz)
  if(t>=.3)assert.equal(g.speed,0,'arm speed added to physical walking')
 }
}
console.log('PASS 87 arms · max sway error and peak uneven swing ripple (%), handoff (s)',
 ...[swayError,lagRipple].map(x=>(100*x).toFixed(4)),handoff.toFixed(4))

// Walk before the first full swing has been observed. The person has
// been standing still for a second before beginning the arm motion.
let early=0
for(const hz of [72,80,90])for(const freq of [.7,.9,1.2,1.4]){
 for(const lead of [.2,.6,1.2])for(const v of [0,.4,.8])for(const depth of [0,.032]){
  const s={}
  for(let i=-hz*3;i<=hz;i++){
   const t=i/hz,a=tau*freq*Math.max(0,t+lead)
   const p=sway(pose(t,.2*Math.sin(a)),a,.08,.04,20,depth)
   for(const q of [p.head,p.left,p.right])q.z-=v*Math.max(0,t)
   const g=armStep(s,p)
   if(!i||!v&&t>0)assert.ok(g.speed>0,'lateral sway stopped the first swing')
   if(v&&g.speed)early=Math.max(early,t+1/hz)
   if(v&&t>=.3)assert.equal(g.speed,0,'first physical step during a partial swing')
  }
 }
 // Also acquire tracking at arbitrary phases, including the two peaks.
 // No stationary head position is available to the detector here.
 for(let start=0;start<24;start++){
  const s={}
  for(let i=0;i<2*hz;i++){
   const t=i/hz,a=tau*(freq*t+start/24)
   const g=armStep(s,sway(pose(t,.2*Math.sin(a)),a,.08,.04,20,0))
   if(t>=.35)assert.ok(g.speed>0,'mistook a sway peak for the room centre')
  }
 }
}
console.log('PASS 87 arms · partial swings, arbitrary initial sway phase, max handoff (s)',early.toFixed(4))

// The same sample can end locomotion and start an action. Exercise the
// frame adapter together with the edge latch used for the two eye passes.
{
 const mode=vrOptions.mode
 vrOptions.mode='arms'
 const pad=()=>({buttons:Array.from({length:6},()=>({value:0,pressed:false})),axes:[]})
 const left=pad(),right=pad(),actions=[]
 const source=(handedness,gamepad)=>({handedness,gamepad,gripSpace:handedness})
 const session={inputSources:[source('left',left),source('right',right)],updateRenderState(){}}
 const w={crew:{eva:{x:0,y:0,z:0,move:{}}}},v={action:key=>actions.push(key)},u={helmet:v,az:0}
 let p,last={}
 const frame={session,getViewerPose:()=>({transform:{position:p.head,orientation:{x:0,y:0,z:0,w:1}}}),
  getPose:side=>({transform:{position:p[side]}})}
 function read(ms){
  p=swing(ms/1000)
  sampleWalk(u,w,frame,{},ms)
  last=suitButtons(v,left,right,last)
  assert.equal(v.tracking.grips.left.position,p.left)
 }
 Object.assign(left.buttons[1],{value:.4})
 Object.assign(right.buttons[1],{value:.599,pressed:true})
 for(let i=0;i<200;i++)read(i*10)
 assert.ok(v.gait.armSpeed>.89)
 assert.equal(canStartAim(v),false)
 assert.deepEqual(actions,[])
 right.buttons[1].value=.6
 read(2000)
 assert.equal(v.gait.armSpeed,0)
 assert.equal(canStartAim(v),false)
 left.buttons[1].value=1
 right.buttons[0].pressed=left.buttons[0].pressed=true
 for(const pad of [left,right])pad.buttons[4].pressed=pad.buttons[5].pressed=true
 read(2100);read(2299)
 assert.deepEqual(actions.splice(0),['visor','return','rise','sample'])
 assert.equal(canStartAim(v),false)
 read(2301)
 assert.equal(canStartAim(v),true)
 assert.deepEqual(actions,[])
 for(const pad of [left,right])for(const key of pad.buttons){key.pressed=false;key.value=0}
 read(2310)
 for(const pad of [left,right])for(const key of pad.buttons.slice(0,2)){key.pressed=true;key.value=1}
 read(2320)
 assert.deepEqual(actions,['inspect','part','patch','calibrate'])
 for(const moving of ['pace','walk','stick'])assert.equal(canStartAim({moving}),false)
 vrOptions.mode=mode
}
console.log('PASS 87 arms · grip pressure, inhibited trigger and squeeze edges, fresh presses, developer aim')
