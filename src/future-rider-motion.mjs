// All angles in radians. The ride clock is the only independent variable.
// A film cut and either eye read the same curves, including the suspension
// history, without advancing a second simulation clock.
import {clamp} from './physics.mjs'
import {plan} from './future-plan.mjs'
import {chassis} from './future-suspension.mjs'

const {sin,cos,exp,sqrt,abs,tanh,atan2,floor,PI}=Math
const smooth=x=>(x=clamp(x),x*x*x*(10+x*(6*x-15)))
const pulse=(t,start,rise,hold)=>smooth((t-start)/rise)*smooth((start+2*rise+hold-t)/rise)
const angle=a=>atan2(sin(a),cos(a))
const Hz=24
// Causal response of x''+2*z*w*x'+w²*x = w²*u to a series of
// piecewise constant demands. A seat belt resists travel more firmly
// than the rear backrest. Convolve rather than integrate from a seek.
function spring(hz,z){
 const w=2*PI*hz,b=w*sqrt(1-z*z)
 const rest=t=>exp(-z*w*t)*(cos(b*t)+z*w*sin(b*t)/b)
 return Array.from({length:Hz*3},(_,i)=>rest(i/Hz)-rest((i+1)/Hz))
}
const support=[spring(1.26,.68),spring(.93,.58)]
const belt=[.059,.079],nod=.20
function glances(seed,rear,end){
 const events=[]
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // A cue has a separate turn, dwell and return. Keep a clear interval
 // between cues for following the road.
 for(let start=2+rand()*2,j=0;start<end;start+=1.4+rand()*3.5,j++){
  const targets=rear?[[.97,.09],[-.75,-.13],[.51,-.37],[1.13,-.04]]:
   [[-.11,-.46],[.51,-.26],[-.28,.035],[-1.09,-.13],[.21,-.37],[-.56,-.22]]
  const [yaw,pitch]=targets[j%targets.length]
  const rise=.46+.43*abs(yaw)+.14*rand(),hold=.4+1.6*rand()
  // The heavier trunk begins to lean before a deep glance. Its slower
  // stroke shares the dwell, leaving the original eye and hand cues.
  const prepare=Math.max(0,1.1-rise)
  events.push({start,rise,hold,yaw,pitch,prepare})
  start+=2*rise+hold
 }
 return events
}
function gaze(events,t){
 let lo=0,hi=events.length
 while(lo<hi){
  const i=(lo+hi)>>1
  if(events[i].start-events[i].prepare<=t)lo=i+1
  else hi=i
 }
 const q=events[lo-1]
 return q?{...q,w:pulse(t,q.start,q.rise,q.hold),
  bow:pulse(t,q.start-q.prepare,q.rise+q.prepare,q.hold)}:{yaw:0,pitch:0,w:0,bow:0}
}

// At the curb, the driver checks the right-hand step and the gauges. The
// rear rider can turn toward the neighbouring (right rear) saddle. Distinct
// periods and dwell times prevent a coordinated turn by the two occupants.
// Negative times are normal when walking up to the tender in the airlock.
function waiting(t,rear,lead){
 const period=rear?17.4:20.6
 const local=t+(lead?5.36:0)+(rear?2.26:0)
 const phase=local-period*floor(local/period)
 const step=pulse(phase,1.1,1.04,rear?2.3:1.7)
 const check=pulse(phase,8.4,.82,rear?1.4:.9)
 const glance=pulse(phase,rear?13.3:15.7,.76,1.1)
 return {yaw:-(rear?1.17:1.04)*step+(rear?.74:.31)*check+.51*glance,
  pitch:(rear?.04:-.13)*step-(rear?.08:.19)*check-.043*glance,
  twist:-(rear?.19:.135)*pulse(phase,1.27,1.15,rear?2:1.4)+.054*check,
  lean:.028*step+.039*check,roll:.025*step-.012*check}
}

// 'distance' includes the lead vehicle's delayed departure and braking.
// On another surveyed line, pass that line and its own chassis.
export function riderMotion(distance,end,departure=0,lead=false,line=plan.route,body=chassis){
 const first=-4*Hz,last=Math.ceil((end+4)*Hz)
 const checks=[[lead?187:11,false],[lead?678:205,true]].map(q=>glances(...q,Math.max(320,end)))
 const knots=[],samples=[]
 function input(k){
  k=clamp(k,first,last)
  const id=k-first
  if(samples[id])return samples[id]
  const t=k/Hz,s=distance(t),p=body(s)
  const v=(distance(t+.12)-distance(t-.12))/.24
  const accel=(distance(t+.28)+distance(t-.28)-2*s)/(.28**2)
  const turn=Math.atan(3.1*(p.curvature||0))
  return samples[id]={yaw:p.yaw,turn,v,accel,roll:p.roll,pitch:p.pitch,
   heave:p.accel*(v/(15/3.6))**2,side:v*v*(p.curvature||0)}
 }
 function knot(k){
  k=clamp(k,first,last)
  const id=k-first
  if(knots[id])return knots[id]
  const here=input(k)
  // Divide the 0.42 s steering preview across a 0.25 s wide window.
  // The head follows the tangent just over a second ahead.
  let turn=0,look=0,drive=0
  for(let i=-3;i<=3;i++){
   const hand=input(k+10+i),w=(4-abs(i))/16
   turn+=hand.turn*w
   drive+=hand.accel*w
   look+=angle(input(k+27+2*i).yaw-here.yaw)*w
  }
  const bank=support.map((weights,i)=>{
   let roll=0,lean=0,lift=0
   for(let j=0;j<weights.length;j++){
    const p=input(k-j),w=weights[j]
    roll+=w*(p.roll+.025*p.side)
    lean-=w*(p.pitch+.041*p.accel)
    lift-=w*p.heave
   }
   // Relative motion in the car frame, bounded by straps and cushion.
   const reach=belt[i]
   return [reach*tanh((roll-here.roll)/.072),reach*tanh((lean+here.pitch)/.072),
    .023*tanh(lift/(i?1.1:1.65))]
  })
  return knots[id]=[.265*tanh(turn/.27),.106*tanh(drive/.77),look,...bank.flat()]
 }
 return (t,personalClock=t)=>{
  // Cubic B-splines keep steering velocity and acceleration continuous.
  const u=t*Hz,k=floor(u),a=u-k,b=1-a
  const weights=[b**3,4-6*a*a+3*a**3,4-6*b*b+3*b**3,a**3]
  const v=Array(9).fill(0)
  for(let i=0;i<4;i++){
   const q=knot(k+i-1)
   for(let j=0;j<v.length;j++)v[j]+=weights[i]*q[j]/6
  }
  const local=t-departure
  const confirm=pulse(local,-3.34,.99,1.06)
  const follow=pulse(local,-3.18,1.01,.86)
  const signal=pulse(local,-2.66,.74,.57)
  const reach=[57,133,217].reduce((s,t0)=>s+(t0+2.4+departure<end?pulse(local,t0,.88,.64):0),0)
  const parked=smooth((-local-3.34)/1.9)+smooth((t-end)/2.2)
  return checks.map((events,i)=>{
   const phase=personalClock+(lead?4.23:0)+i*2.51
   const cue=gaze(events,local),turn=v[2]
   // Keep attention on the line through a tight turn. Centre the
   // helmet on the chest controls during a deliberate adjustment.
   const idle=parked?waiting(personalClock,i,lead):null
   const attention=(1-parked)*(i?1:(1-smooth(abs(turn)/.48))*(1-reach))
   const w=cue.w*attention
   // The visitor sits to the right of both seats. Look across and back,
   // then follow with the shoulder girdle while the visitor fastens the belt.
   const glance=cue.yaw*w,behind=i?pulse(local,-3.05,1.03,1.22):confirm
   const yaw=clamp((i?.35:.89)*turn+glance-behind*(i?1.13:1.28)+
    parked*(idle?.yaw||0),-1.31,1.31)
   // Transfer the part below the neck stop to the remaining belt
   // travel. At -0.20 rad the nape retains 13.28 mm of overlap.
   const sway=v[4+3*i]+parked*(idle?.lean||0),adjust=i?0:reach
   const bow=clamp((-cue.pitch-nod)/belt[i])*cue.bow*attention+adjust
   const lean=sway+bow*(belt[i]-sway)
   const target=cue.pitch*w-.41*adjust+(i?.092:-.073)*behind+.027*sin(phase*1.71)+lean-sway+
    parked*(idle?.pitch||0)
   const pitch=target<0?nod*tanh(target/nod):target
   const shoulder=cue.yaw?cue.yaw*pulse(local,cue.start+.14,cue.rise,cue.hold)*attention:0
   const twist=-(i?.16:.26)*follow+.14*shoulder+.14*turn+parked*(idle?.twist||0)
   const cycle=phase+4-13.8*floor((phase+4)/13.8)
   const left=i?pulse(cycle,6.4,.62,.45):0,right=i?pulse(cycle,9.1,.76,.62):0
   return {yaw,pitch,twist,roll:v[3+3*i]+parked*(idle?.roll||0),lean,lift:v[5+3*i],
    breath:.0017*sin(2*PI*phase/4.82+.11*sin(.41*phase)),
    stickSide:i?0:v[0],stickForward:i?0:v[1],signal:i?0:signal,reach:i?0:reach,
    regrip:Math.max(left,right),leftGrip:left,rightGrip:right}
  })
 }
}
