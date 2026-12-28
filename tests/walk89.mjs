import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {feetStep,feetVelocity} from '../src/vr-feet.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitFit,suitModel} from '../src/suit-model.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {handTargets} from '../src/suit-motion.mjs'
import {helmetView} from '../src/helmet.mjs'
import {sampleWalk,finishWalk,walkOrder} from '../src/vr-walk.mjs'
import {gaitStep} from '../src/vr-gait.mjs'
import {vrOptions} from '../src/vr-options.mjs'
import {suitButtons,feetTrigger,debugTrigger} from '../src/vr-buttons.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {command,advanceTicks,SAVE_VERSION} from '../src/sim.mjs'
import {stepSite} from '../src/eva-walk.mjs'
import {bootSteps} from '../src/track-surface.mjs'
import {checkTurns} from './walk91-turn.mjs'

const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<=tol,x+' vs '+y)
const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const flat=()=>0,hand=x=>({x,y:1.1,z:-.2,yaw:0,pressed:false})
const root=suitModel({far:true}),rig=suitRig(root)
const peak={foot:0,body:0,accel:0,reach:0,drift:0,knee:0,ankle:0}
function legs(p){
 rig.pose(p)
 assert.ok(rig.joints.knee1.position.distanceTo(rig.joints['knee-1'].position)>.20)
 for(const f of p.feet){
  const at=name=>rig.joints[name+f.side].position
  const h=at('thigh'),k=at('knee'),a=at('boot')
  near(h.distanceTo(k),.402);near(k.distanceTo(a),.405)
  const reach=h.distanceTo(a)
  peak.reach=Math.max(peak.reach,reach)
  assert.ok(reach<=.80700001)
  const bend=k.clone().sub(h).angleTo(a.clone().sub(k))*180/Math.PI
  peak.knee=Math.max(peak.knee,bend)
  assert.ok(bend>0&&bend<125)
  assert.ok(k.y>h.y+(a.y-h.y)*.5,'knee points forwards')
  assert.ok(k.x*f.side>0,'knee stays on its side')
  const normal=new Vector3(0,0,1).applyQuaternion(rig.joints['boot'+f.side].quaternion)
  const ankle=k.clone().sub(a).angleTo(normal)*180/Math.PI
  peak.ankle=Math.max(peak.ankle,ankle)
  assert.ok(ankle<60,'ankle '+ankle)
  const sole=new Vector3(0,0,-suitFit.ankleHeight)
   .applyMatrix4(rig.joints['boot'+f.side].matrixWorld).applyMatrix4(root.matrix)
  near(delta(sole,f),0)
 }
}

// The pure driver uses the result of the last accepted displacement.
// Check limits on every display sample, including reversals and drops.
function trial(rates=[90],options={}){
 const {ground=flat}=options
 const s={},gait={},body={x:0,y:0,z:ground(0,0)}
 const input={left:hand(-.25),right:hand(.25),body,yaw:0,az:0,ground,...options}
 const land=[],pulses=[]
 let time=0,n=0,m,p,velocity={x:0,y:0}
 function next(dt=1/rates[n++%rates.length]){
  time+=dt
  const prev=m
  m=feetStep(s,{...input,time})
  if(m.landing)land.push(m.landing)
  if(m.limit)pulses.push(m.limit)
  const v=feetVelocity(s,body,m.target,dt)
  peak.accel=Math.max(peak.accel,Math.hypot(v.x-velocity.x,v.y-velocity.y)/dt)
  peak.body=Math.max(peak.body,Math.hypot(v.x,v.y))
  velocity=v
  body.x+=v.x*dt;body.y+=v.y*dt;body.z=ground(body.x,body.y)
  p=suitGait(gait,{...body,time,yaw:input.yaw,manual:m,ground},suitFit)
  assert.equal(p.landings.length,Number(!!m.landing))
  const [a,b]=m.feet
  assert.ok(a.planted||b.planted)
  if(!input.yaw){
   assert.ok(b.x-a.x>=.18-1e-10)
   assert.ok(Math.abs(b.y-a.y)<=.6000001)
  }
  for(const [i,f] of m.feet.entries()){
   const height=f.z-ground(f.x,f.y)
   assert.ok(height>=-1e-8&&height<=.3000001,'height '+height)
   if(f.planted)near(height,0)
   if(!prev)continue
   const old=prev.feet[i],d=delta(old,f)
   peak.foot=Math.max(peak.foot,d/dt)
   if(f.planted&&old.planted){
    peak.drift=Math.max(peak.drift,d)
    assert.deepEqual(f,old)
   }
  }
  legs(p)
  return m
 }
 function run(duration){
  const end=time+duration
  while(time<end-1e-10)next()
  return m
 }
 function step(name,forward=0,right=0,up=0){
  const h=input[name]
  h.pressed=true;next()
  h.z-=forward;h.x+=right;h.y+=up
  run(1.1)
  h.pressed=false;next();run(1.2)
 }
 function turn(yaw){
  // Exercise the suit's automatic transfers with the soles on either
  // side of a riser. A rotating toe can meet the lip mid-swing.
  for(let i=0;i<5*90;i++){
   const prev=p
   time+=1/90
   p=suitGait(gait,{...body,time,yaw,ground,parallel:true,manual:{turning:true}},suitFit)
   const [l,r]=p.feet
   assert.ok(l.planted||r.planted)
   assert.ok((r.x-l.x)*Math.cos(p.yaw)+(r.y-l.y)*Math.sin(p.yaw)>0)
   for(const [j,f] of p.feet.entries()){
    const old=prev.feet[j],d=delta(old,f)
    assert.ok(90*d<=1.200001)
    if(old.planted&&f.planted)assert.equal(d,0)
   }
   legs(p)
   if(l.planted&&r.planted&&Math.abs(p.yaw-yaw)<1e-8)return
  }
  assert.fail('turn did not finish')
 }
 next()
 return {input,body,land,pulses,next,step,turn,run,get pose(){return p},get sample(){return m}}
}
for(const rates of [[72],[80],[90],[120],[104,58,120,77,46,90,110]]){
 const a=trial(rates)
 a.step('right',.20)
 near(a.sample.feet[1].y,.26);near(a.body.y,.13)
 a.step('left',.30)
 near(a.sample.feet[0].y,.39);near(a.body.y,.325)
 assert.deepEqual(a.land,['right','left'])
 const b=trial(rates)
 b.step('right',.60)
 near(b.sample.feet[1].y,.45);near(b.body.y,.225)
 assert.deepEqual(b.pulses,['right'])
 const c=trial(rates),h=c.input.right
 h.pressed=true;c.next()
 h.z-=.20;c.run(.9)
 near(c.body.y,.065);near(c.sample.feet[1].z,.05)
 h.z+=.20;c.run(.7);h.pressed=false;c.run(1)
 near(c.sample.feet[1].y,0);near(c.body.y,0)
 const d=trial(rates)
 d.step('left',0,0,.22)
 near(d.body.y,0);near(d.body.x,0)
 const e=trial(rates)
 for(let i=0;i<12;i++){
  const r=e.input.right,l=e.input.left
  r.pressed=i%2===0;l.pressed=!r.pressed
  for(let j=0;j<35;j++){
   const t=e.pose.time
   for(const h of [l,r]){
    h.z=Math.sin(6*Math.PI*t)
    h.x=Math.cos(6*Math.PI*t);h.y=1+Math.sin(4*t)
    h.yaw=t
   }
   if(j%5===0)r.pressed=!r.pressed
   e.next()
  }
 }
}
{
 const t=trial(),{right,left}=t.input
 right.pressed=true;t.next()
 left.pressed=true;left.z=-.6;right.z=-.8;t.run(.65)
 near(t.sample.feet[0].y,0);near(t.sample.feet[1].y,.45)
 near(t.sample.locks.left.hand.z,-.6)
 right.pressed=false;t.next()
 while(t.sample.active!=='left'){
  assert.ok(t.pose.time<1.9)
  left.z-=.003;t.next()
 }
 assert.ok(Math.abs(.225-t.body.y)<=.05)
 near(t.sample.feet[0].y,0)
 const push=-.6-left.z
 assert.ok(push>.03)
 t.next()
 assert.ok(t.sample.feet[0].y>0&&t.sample.feet[0].y<=1.2/90)
 left.z-=.1;t.run(.6);near(t.sample.feet[0].y,1.3*(push+.1))
}
for(const push of [0,.2]){
 // A release during the other foot's descent cancels even a short tap.
 const t=trial(),{right,left}=t.input
 right.pressed=true;t.next();right.z-=.6;t.run(.6)
 right.pressed=false;t.next()
 left.pressed=true;t.next();left.z-=push;t.run(.06)
 left.pressed=false
 for(let i=0;i<100;i++){
  const m=t.next()
  assert.equal(m.tap,null)
  assert.ok(m.feet[0].planted&&m.feet[0].y===0)
 }
 assert.deepEqual(t.land,['right'])
 assert.deepEqual(t.sample.locks,{})
 near(t.body.y,.225)
}
{
 const t=trial()
 t.step('right',1);t.step('left',-1);t.step('right',1)
 t.step('left',-1);t.step('right',1)
 near(t.sample.feet[1].y-t.sample.feet[0].y,.60)
 // With time to settle and enough hand travel to saturate the soft
 // stop, the steady gap is .30 m and each shoe advances .60 m.
 const u=trial([90],{initial:[{side:-1,x:-.128,y:.15,z:0,yaw:0},{side:1,x:.128,y:-.15,z:0,yaw:0}]})
 for(let i=0;i<6;i++){
  u.step(i%2?'left':'right',.60)
  near(Math.abs(u.sample.feet[1].y-u.sample.feet[0].y),.30)
  near(u.body.y,(i+1)*.30)
 }
 near(.30/.45,2/3)
 const v=trial()
 v.step('left',-1,-1);near(v.sample.feet[0].x,-.35);near(v.sample.feet[0].y,-.38)
 const r=trial([80],{az:Math.PI/2,yaw:Math.PI/2,gain:2})
 r.step('right',.12);near(r.body.x,-.12);near(r.body.y,0)
}
{
 const t=trial(),h=t.input.right
 h.pressed=true;t.next();h.y+=.4;h.yaw=-1
 t.run(.6)
 near(t.sample.feet[1].z,.30);near(t.sample.feet[1].yaw,-Math.PI/9)
 h.pressed=false;t.next()
 const time=t.pose.time
 while(!t.land.length){t.next();assert.ok(t.pose.time-time<.264)}
 near(t.pose.time-time,.25,.012)
 h.pressed=true;t.next();h.yaw=-2;t.run(.6)
 near(t.sample.feet[1].yaw,-Math.PI/9)
}
for(const reason of ['blocked','tracking']){
 const t=trial()
 t.input.right.pressed=true;t.next();t.input.right.z-=.22;t.run(.4)
 assert.ok(!t.sample.feet[1].planted)
 if(reason==='blocked')t.input.blocked=true
 else t.input.right=null
 t.run(.4)
 assert.equal(t.sample.active,null)
 assert.ok(t.sample.feet[1].planted&&!t.sample.locks.right)
 assert.deepEqual(t.land,[])
}
{
 // Check the toe as well as the ankle when backing off a riser.
 for(const rise of [.26,.31]){
  const ground=(x,y)=>y>=.30?rise:0
  const t=trial([90],{ground})
  t.step('right',.5)
  const boot=t.sample.feet[1]
  if(rise===.26){near(boot.z,.26);near(boot.y,.45)}
  else assert.ok(boot.y<.10&&boot.z===0)
  const u=trial([90],{ground}),h=u.input.right
  h.pressed=true;u.next();h.z-=.28/1.3;u.run(.9)
  h.pressed=false
  for(let i=0;i<60;i++){
   u.next()
   const f=u.pose.feet[1]
   if(f.y+.208*Math.cos(f.pitch)>=.30)assert.ok(f.z+.208*Math.sin(f.pitch)>=rise-1e-7)
  }
  near(u.sample.feet[1].z,0)
 }
 for(const high of [0,.26])for(const angle of [30,-30,90,-90,180,-180]){
  const stair=trial([90],{ground:(x,y)=>y>.22?high:.26-high})
  stair.step('right',.4,0,.4);near(stair.sample.feet[1].z,high)
  stair.turn(angle*Math.PI/180)
 }
 const slope=trial([90],{ground:(x,y)=>.16*y-.04*x})
 slope.step('right',.2)
 near(slope.pose.feet[1].pitch,Math.atan(.16))
 const wall=trial([72],{canPlant:(x,y)=>y<=.19})
 wall.step('right',.3)
 assert.ok(wall.sample.feet[1].y<=.19&&wall.sample.feet[1].y>.16)
 let gate=true
 const machine=trial([80],{canPlant:(x,y)=>gate||y<.11})
 machine.input.right.pressed=true;machine.next()
 machine.input.right.z-=.2;machine.run(.55);gate=false
 machine.input.right.pressed=false;machine.run(.65)
 assert.ok(machine.sample.feet[1].y<.11)
}
assert.ok(peak.foot<=1.200001&&peak.body<=.450001&&peak.accel<=1.500001)
assert.equal(peak.drift,0)
rig.dispose()
console.log('PASS 89 · examples, transfer, 72/80/90/120 Hz and jitter, terrain, IK, maxima',peak)

const saved={...vrOptions}
const pad=()=>({buttons:Array.from({length:6},()=>({pressed:false})),axes:[0,0,0,0]})
// Four-second reference traces measured with the three pre-existing
// modes. The ordinary tools still respond on the down edge in all three.
for(const mode of ['stick','room','arms']){
 vrOptions.mode=mode
 const actions=[],v={tracking:{},action:k=>actions.push(k)},p=pad()
 p.buttons[0].pressed=true
 suitButtons(v,p,p,{})
 assert.deepEqual(actions,['inspect','calibrate'])
 const s={}
 let total=0,count=0
 for(let n=0;n<=360;n++){
  const time=n/90,q=.2*Math.sin(time*2*Math.PI*.9)
  const g=gaitStep(s,{time,mode,head:{x:0,y:1.6,z:mode==='arms'?0:-time*.15,yaw:0},
   left:{x:-.2,y:1.05,z:-.15+q},right:{x:.2,y:1.05,z:-.15-q}})
  total+=g.distance;count+=!!g.landing
 }
 near(total,mode==='arms'?3.4603154437762567:.6,1e-10)
 assert.equal(count,mode==='arms'?7:0)
}
vrOptions.mode='feet'
{
 const p=pad(),v={debug:{},tracking:{}}
 p.buttons[0].pressed=true
 assert.ok(feetTrigger(v,'right',p)&&!debugTrigger(p,false))
 p.buttons[1].pressed=true
 assert.ok(debugTrigger(p,false)&&!feetTrigger(v,'left',p))
 p.buttons[1].pressed=false;v.debug.blocked=true
 assert.ok(debugTrigger(p,true)&&!feetTrigger(v,'right',p))
}
for(const side of ['left','right']){
 for(const [duration,move,tool] of [[.25,.029,true],[.08,0,true],[.26,0,false],[.1,.03,false]]){
  const s={},h=hand(.25),body={x:0,y:0,z:0},actions=[]
  const v={tracking:{},action:k=>actions.push(k)},p=pad()
  let last={}
  for(let i=0;i<=10;i++){
   p.buttons[0].pressed=h.pressed=i<10
   const sample=feetStep(s,{time:i*duration/10,body,[side]:h})
   v.tracking.feetTap=sample.tap
   last=suitButtons(v,side==='left'?p:null,side==='right'?p:null,last)
   if(i<10)assert.deepEqual(actions,[])
   if(tool)assert.ok(sample.feet.every(f=>f.planted&&f.y===0))
   h.z=-.2-move
  }
  assert.deepEqual(actions,tool?[side==='right'?'inspect':'calibrate']:[])
 }
}
{
 const t=trial(),{left,right}=t.input
 const viewer={transform:{position:{x:0,y:1.57,z:0}}},grips={left:{position:left},right:{position:right}}
 const reach=()=>handTargets({viewer,grips,feet:t.sample},new Vector3(t.body.x,t.body.y,1.57),0,t.pose)
 const relative=()=>reach().right.sub(new Vector3(t.body.x+t.pose.sway,t.body.y,t.pose.hip))
 const initial=relative()
 right.pressed=true;t.next();near(relative().distanceTo(initial),0)
 right.z-=.25;left.x-=.18
 for(let i=0;i<45;i++){
  t.next();near(relative().distanceTo(initial),0)
  near(reach().left.x,t.body.x+left.x)
 }
 right.pressed=false;t.next()
 near(relative().distanceTo(initial),0)
 t.run(.12)
 const half=reach().right.y-t.body.y
 assert.ok(half>.28&&half<.38)
 t.run(.14);near(reach().right.y,t.body.y-right.z)
}

// Use the XR adapter, the real 30 Hz EVA command path and the suit
// display clock. Each sample feeds the same pose that the two eyes see.
assert.equal(SAVE_VERSION,40)
async function headset(){
 const w=await startWorld('moonwalk'),v={},u={az:0,helmet:v}
 const orientation={x:0,y:0,z:0,w:1},head={x:0,y:1.57,z:0}
 const left=pad(),right=pad(),l=hand(-.25),r=hand(.25)
 const source=(handedness,gamepad,gripSpace)=>({handedness,gamepad,gripSpace})
 const session={inputSources:[source('left',left,l),source('right',right,r)],updateRenderState(){}}
 const frame={session,getViewerPose:()=>({transform:{position:head,orientation}}),
  getPose:position=>position.lost?null:{transform:{position,orientation}}}
 const helmet=helmetView(new Scene(),{xr:{isPresenting:true,getFrame:()=>frame}})
 let n=0,last
 const tick=()=>{
  sampleWalk(u,w,frame,{},1000*++n/90)
  const s=v.tracking,e=w.crew.eva
  u.walkFraction=n%3/3
  if(n%3===0){
   const order=s.forward?['move',{x:0,y:s.forward}]:walkOrder(v,e,u.az)
   s.follow=order?.[0]==='walk'
   if(order)assert.equal(command(w,'eva',order),'')
   else if((e.move.kind||e.move.y)&&!e.task&&!e.auto)command(w,'eva',['move',{x:0,y:0}])
   advanceTicks(w,1)
  }
  finishWalk(u,w,u.walkFraction)
  last=helmet.step(w,u,1/90).pose
  return last
 }
 tick()
 return {w,v,u,frame,head,l,left,r,right,orientation,tick,get pose(){return last}}
}
{
 const {v,w,r,right,tick}=await headset(),start=w.crew.eva.y
 const eye=[]
 right.buttons[0].pressed=true;tick();r.z-=.20
 for(let i=0;i<190;i++){
  if(i===58)right.buttons[0].pressed=false
  const p=tick()
  near(p.y,v.tracking.eye.y)
  eye.push(p.y-start)
 }
 near(eye.at(-1),.13,1e-5)
 // No two frozen display frames between calculation ticks.
 for(let i=6;i<26;i++)assert.ok(eye[i]>eye[i-1]&&eye[i]-eye[i-1]<=.45/90+1e-8)
 assert.ok(w.crew.eva.distance>=.129)
 const print=bootSteps(w,w.crew.eva,2).at(-1)
 assert.equal(print.side,1)
 near(print.y,start+.26);near(print.x,v.tracking.feet.feet[1].x)
}
for(const event of ['turn','work','mode','lost','warp','stick','room']){
 vrOptions.mode='feet'
 const a=await headset(),{r,right,v,u,w,tick}=a
 const start=a.pose.feet[0]
 right.buttons[0].pressed=true;tick();r.z-=.20
 for(let i=0;i<38;i++)tick()
 const before=a.pose.feet[1]
 assert.ok(!before.planted)
 if(event==='turn')right.axes[2]=1
 if(event==='work')w.crew.eva.task={action:'inspect'}
 if(event==='mode')vrOptions.mode='stick'
 if(event==='lost')r.lost=true
 if(event==='warp')v.anchor={}
 if(event==='stick')a.frame.session.inputSources[0].gamepad.axes[3]=-1
 if(event==='room')a.head.x=.14
 if(event==='work'){
  // Inspect just the input side of the first work frame. The simulation
  // task would require a real machine and an assigned work order.
  sampleWalk(u,w,a.frame,{},1000*41/90)
  assert.equal(walkOrder(v,w.crew.eva,u.az),undefined)
  assert.ok(v.tracking.manual.move.quiet)
  continue
 }
 let p=tick()
 if(event==='turn'){
  near(u.az,-Math.PI/6)
  for(let i=0;i<24;i++){
   p=tick();assert.deepEqual(p.feet[0],start)
   near(delta(p.feet[1],before),0)
  }
  right.buttons[0].pressed=false
 }
 if(event==='stick'||event==='room'){
  assert.ok(!v.tracking.feet)
  near(delta(p.feet[1],before),0,.015)
  const original={...w.crew.eva}
  right.buttons[0].pressed=false
  for(let i=0;i<45;i++){
   if(event==='room')a.head.x+=.006
   tick()
  }
  if(event==='room')assert.ok(w.crew.eva.x>original.x+.25)
  else assert.ok(w.crew.eva.y>original.y+.30)
  a.frame.session.inputSources[0].gamepad.axes[3]=0
  for(let i=0;i<85;i++)p=tick()
  assert.ok(v.tracking.feet&&p.feet.every(f=>f.planted),event)
  continue
 }
 // The automatic turn also observes the 1.2 m/s boot limit.
 for(let i=0;i<(event==='turn'?115:85);i++)p=tick()
 if(event==='turn'){
  near(p.yaw,u.az)
  assert.ok(v.tracking.feet&&!v.tracking.feet.turning)
 }
 assert.ok(!v.tracking.feet?.active&&p.feet.every(f=>f.planted),event)
}
{
 const {w,r,right,tick}=await headset(),e={...w.crew.eva}
 w.buildings.push({kind:'wall',level:0,rot:0,x:e.x,y:e.y+1.48,z:e.z})
 assert.ok(!stepSite(w,e,e.x,e.y+.36))
 right.buttons[0].pressed=true;tick();r.z-=.6
 for(let i=0;i<60;i++)tick()
 right.buttons[0].pressed=false
 let p
 for(let i=0;i<100;i++)p=tick()
 const f=p.feet[1]
 assert.ok(f.planted&&stepSite(w,w.crew.eva,f.x,f.y))
 assert.ok(f.y-e.y<.32)
}
{
 // A trigger pressed during replanting keeps the original hand, while
 // the foot departs from its new contact in the turned stance.
 const {l,left,right,v,u,tick}=await headset()
 right.axes[2]=1;tick();right.axes[2]=0
 left.buttons[0].pressed=true;tick()
 assert.ok(v.tracking.feet.turning)
 l.z-=.20
 let from
 for(let i=0;i<90;i++){
  const p=tick()
  if(v.tracking.feet.turning)from=p.feet[0]
 }
 const f=v.tracking.feet.feet[0]
 assert.ok(from.planted&&!f.planted)
 near(f.x-from.x,-.26*Math.sin(u.az))
 near(f.y-from.y,.26*Math.cos(u.az))
}
// Alternate the hands half a cycle apart. Include the first step and
// the unfinished last step in elapsed time, with no extra settling time.
for(const period of [3,2,1.4]){
 const a=await headset(),{l,r,left,right,tick,w}=a
 const start=w.crew.eva.y
 let previous=a.pose,landings=0
 for(let i=0;i<20*90;i++){
  for(const [h,pad,offset] of [[r,right,0],[l,left,.5]]){
   const q=(i/(90*period)+offset)%1
   pad.buttons[0].pressed=q<.46
   h.z=-.2-.46*(q<.5?Math.sin(Math.PI*q):Math.max(0,1-(q-.5)*4))
  }
  const p=tick()
  assert.ok(90*Math.hypot(p.x-previous.x,p.y-previous.y)<=.450001)
  assert.ok(p.feet.some(f=>f.planted))
  landings+=p.landings.length
  for(const [j,f] of p.feet.entries()){
   const old=previous.feet[j],d=delta(old,f)
   assert.ok(90*d<=1.200001)
   if(f.planted&&old.planted)assert.equal(d,0)
  }
  previous=p
 }
 const distance=w.crew.eva.y-start
 assert.ok(landings>=Math.floor(40/period)-1)
 if(period===2)assert.ok(distance/20>=.2)
 console.log('PASS 91 · 20 s alternating hands, 90 Hz XR, 30 Hz EVA',{period,landings,distance,mean:distance/20})
}
await checkTurns(headset)
Object.assign(vrOptions,saved)
console.log('PASS 89 · short taps, grip, arm lock, previous modes, command, wall, handoff, resets and snap turn')
