import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {feetStep,feetVelocity} from '../src/vr-feet.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitFit,suitModel} from '../src/suit-model.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {handTargets} from '../src/suit-motion.mjs'
import {hangingPalm} from '../src/suit-rig.mjs'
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
const peak={foot:0,body:0,accel:0,reach:0,drift:0,knee:0,ankle:0,jerk:0,share:0}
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
  assert.ok(ankle<61,'ankle '+ankle)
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
 let time=0,n=0,m,p,velocity={x:0,y:0},accel={x:0,y:0}
 function next(dt=1/rates[n++%rates.length]){
  time+=dt
  const prev=m
  m=feetStep(s,{...input,time})
  if(m.landing)land.push(m.landing)
  if(m.limit)pulses.push(m.limit)
  const v=feetVelocity(s,body,m.target,dt)
  peak.accel=Math.max(peak.accel,Math.hypot(v.x-velocity.x,v.y-velocity.y)/dt)
  peak.body=Math.max(peak.body,Math.hypot(v.x,v.y))
  const rate={x:(v.x-velocity.x)/dt,y:(v.y-velocity.y)/dt}
  peak.jerk=Math.max(peak.jerk,Math.hypot(rate.x-accel.x,rate.y-accel.y)/dt)
  accel=rate;velocity=v
  body.x+=v.x*dt;body.y+=v.y*dt;body.z=ground(body.x,body.y)
  p=suitGait(gait,{...body,time,yaw:input.yaw,manual:m,ground},suitFit)
  assert.equal(p.landings.length,Number(!!m.landing))
  near(m.share[0]+m.share[1],1,1e-12)
  m.feet.forEach((f,i)=>assert.ok(f.planted||m.share[i]===0,'an airborne boot carries no weight'))
  if(prev)peak.share=Math.max(peak.share,Math.abs(m.share[1]-prev.share[1])/dt)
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
  h.pressed=false;next();run(3.2)
 }
 function turn(yaw){
  // Exercise the suit's automatic transfers with the soles on either
  // side of a riser. A rotating toe can meet the lip mid-swing.
  for(let i=0;i<6*90;i++){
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
const rates=[[72],[80],[90],[120],[104,58,120,77,46,90,110]]
for(const rate of rates){
 const a=trial(rate)
 a.step('right',.20)
 near(a.sample.feet[1].y,.26);near(a.body.y,.182,.002)
 near(a.sample.share[1],.7,.002)
 a.step('left',.30)
 near(a.sample.feet[0].y,.39);near(a.body.y,.351,.002)
 assert.deepEqual(a.land,['right','left'])
 const b=trial(rate)
 b.step('right',.60)
 near(b.sample.feet[1].y,.45);near(b.body.y,.315,.002)
 assert.deepEqual(b.pulses,['right'])
 const d=trial(rate)
 d.step('left',0,0,.22)
 near(d.body.y,0);near(d.body.x,0);assert.deepEqual(d.land,['left'])
 const e=trial(rate)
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
const ease=(t,from,length)=>{const q=Math.min(1,Math.max(0,(t-from)/length));return q*q*(3-2*q)}
function script(t,duration,move){
 const {left,right}=t.input,start=t.pose.time,l={...left},r={...right}
 left.pressed=right.pressed=true
 while(t.pose.time-start<duration){
  Object.assign(left,l);Object.assign(right,r,{pressed:true});left.pressed=true
  move(t.pose.time-start,left,right);t.next()
 }
}
for(const rate of rates){
 // Both triggers stay down. Worked by hand at 1.3 times: a boot 0.39 m
 // ahead with 70 % of the weight, 85 % by pressing down 6 cm, the other boot
 // unloaded, then the other boot 0.598 m ahead.
 for(const [stage,duration,foot,body] of [[1,4,.39,.273],[2,7,.39,.3315],[3,9.5,.39,.39],[4,13.5,.598,.5356]]){
  const t=trial(rate)
  script(t,duration,(q,l,r)=>{
   r.y+=.08*(ease(q,.5,.3)-ease(q,1.1,.3));r.z-=.30*ease(q,.8,.4)
   if(stage>1)r.y-=.06*ease(q,3,.4)
   if(stage>2){r.y+=.06*ease(q,6,.3);l.y+=.08*(ease(q,6.3,.3)-(stage>3?ease(q,9.6,.3):0))}
   if(stage>3)l.z-=.46*ease(q,9,.5)
  })
  near(t.sample.feet[stage>3?0:1].y,foot,.002)
  near(t.body.y,body,.004);near(t.body.x,0,1e-9)
  assert.deepEqual(t.land,stage>3?['right','left']:['right'])
  if(stage===2)near(t.sample.share[1],.85,.002)
  if(stage===3)assert.ok(t.sample.active==='left'&&t.sample.share[1]===1)
 }
 // Tremor of 1 cm at 8 Hz, and a slow drift, never lift a boot.
 const t=trial(rate)
 script(t,6,(q,l,r)=>{for(const h of [l,r]){h.y+=.01*Math.sin(16*Math.PI*q);h.z+=.01*Math.cos(16*Math.PI*q+h.x)-.01*q}})
 assert.deepEqual(t.land,[]);near(t.body.y,0)
}
// Walk without letting go. One hand comes back while the other goes out.
// `level` pushes only forwards, otherwise the hand rises 8 cm on the way.
function stride(rate,period,level,back=1){
 const t=trial(rate),speeds=[]
 let last=0
 script(t,22,(q,l,r)=>{
  for(const [h,offset] of [[r,0],[l,.5]]){
   const n=q/period+offset,p=n%1
   if(offset&&q<period/2)continue
   h.z-=back*.46*(p<.5?Math.sin(Math.PI*p):Math.cos(Math.PI*(p-.5)))
   if(!level&&p<.5)h.y+=.08*Math.sin(2*Math.PI*p)
  }
  if(q>4)speeds.push(back*(t.body.y-last)*90)
  last=t.body.y
 })
 near(t.body.x,0,1e-9)
 const mean=speeds.reduce((a,b)=>a+b,0)/speeds.length
 return {t,mean,smooth:Math.min(...speeds)/mean}
}
for(const [period,level,back] of [[3,true,1],[2,true,1],[2,false,1],[1.4,true,1],[1.4,false,1],[2,true,-1]]){
 const {t,mean,smooth}=stride([90],period,level,back)
 assert.ok(mean>(period===3?.19:.28),period+' '+mean)
 if(period<3)assert.ok(smooth>=(back<0?.4:.45),'the body keeps moving '+smooth)
 t.land.forEach((side,i)=>i&&assert.notEqual(side,t.land[i-1]))
 console.log('PASS 92 · both triggers held',{period,level,back,mean,smooth,steps:t.land.length})
}
{
 // Letting go in the air: no jump, down gently, then the weight follows.
 const t=trial(),h=t.input.right
 h.pressed=true;t.next();h.y+=.12;h.z-=.1;t.run(.6)
 near(t.sample.feet[1].z,.156)
 const at=t.pose.time
 h.pressed=false;let z=t.sample.feet[1].z
 while(!t.land.length){t.next();assert.ok(t.sample.feet[1].z<=z&&(z-t.sample.feet[1].z)*90<.8);z=t.sample.feet[1].z}
 assert.ok(t.pose.time-at>.4&&t.pose.time-at<.65)
 near(t.sample.feet[1].y,.13);t.run(3);near(t.body.y,.091,.002)
}
for(const rate of rates){
 // The loaded boot stays, however its hand moves. The free one steps.
 const t=trial(rate),{left:l,right:r}=t.input
 l.pressed=r.pressed=true;t.next();r.z-=.2;t.run(2)
 const print=t.sample.feet[1];near(t.sample.share[1],.7,.002)
 r.y+=.15;r.z-=.3;t.run(1.5)
 assert.deepEqual(t.sample.feet[1],print);assert.deepEqual(t.land,['right'])
 assert.deepEqual(t.pulses,['right'],'one pulse says that the boot is loaded')
 // Press the other hand down: the weight goes over, and that boot is free.
 l.y-=.06;t.run(2);near(t.sample.share[0],.85,.002)
 assert.deepEqual(t.sample.feet[1],print)
 r.y+=.1;t.run(.5);assert.equal(t.sample.active,'right')
 // Now the left one carries everything and cannot leave.
 l.y+=.2;l.z-=.3;t.run(.5);assert.ok(t.sample.feet[0].planted&&t.sample.feet[0].y===0)
}
{
 // Letting go of a loaded boot on the ground moves nothing.
 const t=trial(),h=t.input.right
 h.pressed=true;t.next();h.z-=.2;t.run(1);h.y-=.06;t.run(3)
 const y=t.body.y;near(y,.221,.002)
 h.pressed=false;t.run(1);near(t.body.y,y,.002);assert.deepEqual(t.land,['right'])
}
for(const push of [0,.2]){
 // A release while the other boot is in the air cancels the next push.
 const t=trial(),{right,left}=t.input
 right.pressed=true;t.next();right.y+=.1;right.z-=.6;t.run(.6)
 left.pressed=true;t.next();left.z-=push;t.run(.06)
 left.pressed=false
 t.next();right.pressed=false
 for(let i=0;i<360;i++){
  const m=t.next()
  assert.equal(m.tap,null)
  assert.ok(m.feet[0].planted&&m.feet[0].y===0)
 }
 assert.deepEqual(t.land,['right'])
 assert.deepEqual(t.sample.locks,{})
 near(t.body.y,.315,.002)
}
{
 const v=trial()
 v.step('left',-1,-1);near(v.sample.feet[0].x,-.35);near(v.sample.feet[0].y,-.38)
 const r=trial([80],{az:Math.PI/2,yaw:Math.PI/2,gain:2})
 r.step('right',.12);near(r.body.x,-.168,.002);near(r.body.y,0)
 // The view goes sideways with a step to the side, and only then.
 const a=trial();a.step('right',0,.12);near(a.body.x,.078,.002)
}
{
 const t=trial(),h=t.input.right
 h.pressed=true;t.next();h.y+=.4;h.yaw=-1
 t.run(.9)
 near(t.sample.feet[1].z,.30);near(t.sample.feet[1].yaw,-Math.PI/9)
}
for(const reason of ['blocked','tracking']){
 const t=trial()
 t.input.right.pressed=true;t.next();t.input.right.z-=.22;t.run(.3)
 assert.ok(!t.sample.feet[1].planted)
 if(reason==='blocked')t.input.blocked=true
 else t.input.right=null
 const y=t.body.y
 t.run(.6)
 assert.equal(t.sample.active,null)
 assert.ok(t.sample.feet[1].planted&&!t.sample.locks.right)
 assert.deepEqual(t.land,[])
 near(t.body.y,y,.05)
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
  h.pressed=true;u.next();h.z-=.28/1.3
  for(let i=0;i<150;i++){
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
 machine.input.right.z-=.2
 while(machine.sample.feet[1].y<.2)machine.next()
 gate=false
 machine.input.right.pressed=false;machine.run(.8)
 assert.ok(machine.sample.feet[1].y<.11)
}
assert.ok(peak.foot<=1.600001&&peak.body<=.800001&&peak.accel<=6.000001&&peak.jerk<=90.001&&peak.share<=6.001,JSON.stringify(peak))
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
 const hang=()=>reach().right.distanceTo(hangingPalm(1,t.pose))
 const real=()=>reach().right.distanceTo(new Vector3(t.body.x+right.x,t.body.y-right.z,right.y))
 near(real(),0)
 // Too short for a boot, a press leaves the glove on the real hand.
 right.pressed=true;t.next();near(real(),0);t.run(.2);near(real(),0)
 right.y+=.1;right.z-=.25;left.x-=.18
 let last=reach().right,most=0
 for(let i=0;i<90;i++){
  t.next()
  const now=reach().right
  most=Math.max(most,now.distanceTo(last));last=now
  near(reach().left.x,t.body.x+left.x)
 }
 near(hang(),0);assert.ok(most<.05,'no jump on the way down: '+most)
 right.pressed=false;t.next()
 assert.ok(hang()<.02)
 t.run(.17);assert.ok(hang()>.05&&real()>.05)
 t.run(.2);near(real(),0,1e-6)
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
 // Leaning in the room shifts the weight. It neither walks nor turns the
 // view, and looking about does nothing. A real step still walks.
 const a=await headset(),{v,w,head,orientation,tick}=a,e=w.crew.eva
 const run=n=>{for(let i=0;i<n;i++)tick()}
 const at={x:e.x,y:e.y},share=()=>v.tracking.feet.share[1]
 run(30);near(share(),.5)
 for(let i=0;i<30;i++){head.x+=.15/30;tick()}
 run(60);near(share(),.85,.01);near(Math.hypot(w.crew.eva.x-at.x,w.crew.eva.y-at.y),0)
 near(v.tracking.eye.x-at.x,.15,1e-6)
 for(let i=0;i<30;i++){head.x-=.15/30;tick()}
 run(30);near(share(),.7,.01)
 orientation.z=.2;orientation.w=Math.sqrt(1-.04)
 run(60);near(share(),.15,.01)
 orientation.z=0;orientation.w=1;run(30);near(share(),.3,.01)
 vrOptions.lean=false
 head.x+=.1;run(60);near(share(),.3,.01)
 head.x-=.1;run(60);vrOptions.lean=true
 for(let i=0;i<60;i++){head.x+=.5/60;tick()}
 run(120);assert.ok(w.crew.eva.x>at.x+.4)
}
{
 const {v,w,r,right,tick}=await headset(),start=w.crew.eva.y
 const eye=[]
 right.buttons[0].pressed=true;tick();r.z-=.20
 for(let i=0;i<400;i++){
  if(i===58)right.buttons[0].pressed=false
  const p=tick()
  near(p.y,v.tracking.eye.y)
  eye.push(p.y-start)
 }
 near(eye.at(-1),.182,1e-3)
 // No two frozen display frames between calculation ticks.
 for(let i=70;i<110;i++)assert.ok(eye[i]>eye[i-1]&&eye[i]-eye[i-1]<=.45/90+1e-8)
 assert.ok(w.crew.eva.distance>=.18)
 const print=bootSteps(w,w.crew.eva,2).at(-1)
 assert.equal(print.side,1)
 near(print.y,start+.26);near(print.x,v.tracking.feet.feet[1].x)
}
for(const event of ['turn','work','mode','lost','warp','stick','room']){
 vrOptions.mode='feet'
 const a=await headset(),{r,right,v,u,w,tick}=a
 const start=a.pose.feet[0]
 right.buttons[0].pressed=true;tick();r.z-=.20
 for(let i=0;i<30;i++)tick()
 const before=a.pose.feet[1]
 assert.ok(!before.planted)
 if(event==='turn')right.axes[2]=1
 if(event==='work')w.crew.eva.task={action:'inspect'}
 if(event==='mode')vrOptions.mode='stick'
 if(event==='lost')r.lost=true
 if(event==='warp')v.anchor={}
 if(event==='stick')a.frame.session.inputSources[0].gamepad.axes[3]=-1
 if(event==='room')a.head.x=.22
 if(event==='work'){
  // Inspect just the input side of the first work frame. The simulation
  // task would require a real machine and an assigned work order.
  sampleWalk(u,w,a.frame,{},1000*33/90)
  assert.equal(walkOrder(v,w.crew.eva,u.az),undefined)
  assert.ok(v.tracking.manual.move.quiet)
  continue
 }
 let p=tick()
 if(event==='turn'){
  near(u.az,-Math.PI/6)
  // The boot in the air finishes its step before the stance turns.
  for(let i=0;i<30&&!p.feet[1].planted;i++){
   p=tick();assert.deepEqual(p.feet[0],start)
   near(p.feet[1].x,before.x)
  }
  assert.ok(p.feet[1].planted);near(p.feet[1].y,start.y+.26)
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
 for(let i=0;i<(event==='turn'?400:85);i++)p=tick()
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
 for(let i=0;i<200;i++)p=tick()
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
 for(let i=0;i<160;i++){
  const p=tick()
  if(v.tracking.feet.turning)from=p.feet[0]
 }
 const f=v.tracking.feet.feet[0]
 assert.ok(from.planted&&f.planted)
 near(f.x-from.x,-.26*Math.sin(u.az))
 near(f.y-from.y,.26*Math.cos(u.az))
}
// Alternate the hands half a cycle apart. Include the first step and
// the unfinished last step in elapsed time, with no extra settling time.
for(const held of [false,true])for(const period of [3,2,1.4]){
 const a=await headset(),{l,r,left,right,tick,w}=a
 const start=w.crew.eva.y
 let previous=a.pose,landings=0
 for(let i=0;i<20*90;i++){
  for(const [h,pad,offset] of [[r,right,0],[l,left,.5]]){
   const q=(i/(90*period)+offset)%1
   pad.buttons[0].pressed=held||q<.46
   h.z=-.2-.46*(q<.5?Math.sin(Math.PI*q):Math.max(0,1-(q-.5)*4))
  }
  const p=tick()
  assert.ok(90*Math.hypot(p.x-previous.x,p.y-previous.y)<=.800001)
  assert.ok(p.feet.some(f=>f.planted))
  landings+=p.landings.length
  for(const [j,f] of p.feet.entries()){
   const old=previous.feet[j],d=delta(old,f)
   assert.ok(90*d<=1.600001)
   if(f.planted&&old.planted)assert.equal(d,0)
  }
  previous=p
 }
 const distance=w.crew.eva.y-start
 assert.ok(landings>=Math.floor((held?28:20)/Math.max(period,1.6)))
 assert.ok(distance/20>=(period===2?.26:.17),period+' '+distance/20)
 console.log('PASS 91 · 20 s alternating hands, 90 Hz XR, 30 Hz EVA',{held,period,landings,distance,mean:distance/20})
}
await checkTurns(headset)
Object.assign(vrOptions,saved)
console.log('PASS 89 · short taps, grip, arm lock, previous modes, command, wall, handoff, resets and snap turn')
