import assert from 'node:assert/strict'
import './walk87-rig.mjs'
import './walk87-view.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {suitFit as fit,suitModel} from '../src/suit-model.mjs'
import {armStep} from '../src/vr-arms.mjs'

const {cos,sin,hypot,abs,PI,max,min}=Math
const rad=PI/180,flat=()=>0,grade=Math.tan(20*rad)
const hill=(x,y)=>grade*(x*.6+y*.8)
const stair=(x,y)=>y>1?.25:0
const down=(x,y)=>y>1?0:.25
const near=(a,b,tol=1e-9)=>assert.ok(abs(a-b)<=tol,a+' ≠ '+b+' ± '+tol)
const {hipHalf,hipY,thighLength,shinLength,ankleHeight,walkTrack}=fit
const paused={x:0,y:0,z:0,yaw:0,ground:flat}
let worstSlide=0,worstReach=0,worstContact=0,samples=0
function walker(){
 const state={}
 let prev,last
 return input=>{
  const {x,y,z,ground,ladder}=input
  const p=suitGait(state,input,fit)
  const c=cos(p.yaw),s=sin(p.yaw)
  samples++
  if(p.reset){prev=null;last=null}
  for(const f of p.landings){
   assert.notEqual(f.side,last,'touchdown must alternate at '+input.time)
   assert.ok(f.planted)
   last=f.side
  }
  for(const [i,f] of p.feet.entries()){
   const r=f.side*hipHalf*cos(p.roll)
   const d=hypot(x+c*r-s*hipY-f.ankle.x,y+s*r+c*hipY-f.ankle.y,
    z+p.hip-f.side*hipHalf*sin(p.roll)-f.ankle.z)
   worstReach=max(worstReach,d)
   assert.ok(d<=thighLength+shinLength+1e-10,'overreach '+d+' at '+input.time)
   near(hypot(f.x-f.ankle.x,f.y-f.ankle.y,f.z-f.ankle.z),ankleHeight)
   if(!ladder){
    assert.ok(f.z>=ground(f.x,f.y)-.005)
    for(const along of [.207,-.101]){
     const x=f.x-along*sin(f.yaw)*cos(f.pitch),y=f.y+along*cos(f.yaw)*cos(f.pitch)
     const clearance=f.z+along*sin(f.pitch)-ground(x,y)
     assert.ok(clearance>=-.005,'toe or heel through ground '+clearance)
     if(f.planted)near(clearance,0,.005)
    }
   }
   if(!f.planted)continue
   const a=prev?.feet[i]
   if(a?.planted){
    const slip=hypot(f.x-a.x,f.y-a.y,f.z-a.z)
    worstSlide=max(worstSlide,slip)
    assert.ok(slip<=.001,'sliding '+slip+' at '+input.time)
    near(f.yaw,a.yaw);near(f.pitch,a.pitch);near(f.roll,a.roll)
   }
   if(ladder){
    const rung=(f.z-ladder.z)*16/3
    near(rung,Math.round(rung))
   }else{
    const error=abs(ground(f.x,f.y)-f.z)
    worstContact=max(error,worstContact)
    assert.ok(error<=.005)
    if(ground===hill){
     // Compare the complete sole normal, not just heel-to-toe pitch.
     const unit=[-.6*grade,-.8*grade,1],length=hypot(...unit)
     for(const [i,key] of ['x','y','z'].entries())near((f.ankle[key]-f[key])/ankleHeight,unit[i]/length)
    }
   }
  }
  prev=p
  return p
 }
}

// The approach to the final stance must end at exactly the original
// (asymmetric) matrices. This includes both outward-pointing toes.
{
 const p=walker()({...paused,time:0})
 assert.ok(p.standing)
 const links=suitModel({far:true}).userData.links
 for(const f of p.feet){
  const m=links.find(l=>l.name==='boot'+f.side).matrix.elements
  near(f.ankle.x,m[12]);near(f.ankle.y,m[13]);near(f.ankle.z,m[14])
  near(f.yaw,Math.atan2(m[1],m[0]))
 }
}
for(const hz of [72,80,90,0]){
 const frame=i=>hz?1/hz:[1/72,1/93,1/65,1/90,1/37,1/85,1/24][i%7]
 for(const speed of [.1,.29,.399,.42,.9,1.25,1.8,2.7,5.4])for(const [dx,dy,ground] of
  [[0,1,flat],[1,0,hill],[-1,0,flat],[0,-1,hill],[0,1,hill],[0,1,stair],[0,1,down]]){
  const at=walker()
  let contacts=0,flight=false,last
  for(let i=0,time=0;time<4;time+=frame(i++)){
   const x=time*speed*dx,y=time*speed*dy
   const p=at({x,y,z:ground(x,y),yaw:0,ground,time})
   assert.ok(p.hip>.45,'pelvis dropped below the knee')
   if(dx)assert.ok(p.feet[1].x-p.feet[0].x>.17,'crossed boots in side step')
   if(!p.feet.some(f=>f.planted)){
    assert.ok(speed>=.4,'ordinary walk lost both contacts')
    flight=true
   }
   contacts+=p.landings.length
   last={x,y,ground,time}
  }
  assert.ok(contacts>=4)
  assert.equal(flight,speed>=.42)
  const {x,y,time}=last
  let steps=0,p
  for(let i=1;i<=60;i++){
   p=at({x,y,z:ground(x,y),yaw:0,ground,time:time+i/90})
   steps+=p.landings.length
  }
  assert.ok(steps<=2&&p.feet.every(f=>f.planted))
  if(ground===flat)assert.ok(p.standing)
 }
 // Follow a room-scale turn, accelerating into the bend and decelerating
 // while turning the torso independently of the direction of travel.
 {
  const at=walker()
  let x=0,y=0
  for(let i=0,time=0;time<7;i++){
   const dt=frame(i),v=max(0,min(5.4,time*2,(6-time)*2))
   x+=dt*v*sin(time);y+=dt*v*cos(time)
   const p=at({x,y,z:hill(x,y),yaw:time*.8,ground:hill,time:time+=dt,vx:v*sin(time),vy:v*cos(time)})
   if(v>0&&v<.4)assert.ok(p.feet.some(f=>f.planted),'slow transfer')
  }
 }
}

// Sample the reversal itself (not the following display frame) and measure
// heel spacing independently of the animator's prediction.
for(const [speed,period,length] of [[.42,.714,.3],[.9,.556,.5],[1.25,.5,.625],[1.8,.417,.75]]){
 const at=walker()
 let last,low=Infinity,high=-Infinity
 for(let i=0;i<720;i++){
  const time=i*period/100,y=speed*time,phase=(i%100)/100,foot=i%200<100?'left':'right'
  const p=at({...paused,time,y,vy:speed,gait:{period,phase,foot}})
  if(i<200)continue
  near(p.period,period)
  low=min(low,p.hip);high=max(high,p.hip)
  if(i%100===0){
   assert.equal(p.landings.length,1)
   const f=p.landings[0]
   assert.equal(f.side,foot==='left'?-1:1)
   near(f.x,f.side*walkTrack/2)
   near(f.y-y,length/2,.0005)
   near(p.swing,-f.side)
   if(last)near(f.y-last.y,length,.001)
   last=f
  }
 }
 if(speed===.9)near(high-low,.0307+.0168,.00012)
}
{
 const at=walker(),arms={}
 let count=0
 for(let i=0;i<650;i++){
  const time=i/80,k=.2*sin(2*PI*.9*time)
  const g=armStep(arms,{time,head:{x:0,y:1.57,z:0,yaw:0},
   left:{x:-.2,y:.8,z:-.2+k},right:{x:.2,y:.8,z:-.2-k}})
  const p=at({...paused,time,y:.9*time,gait:g})
  if(time>2&&p.landings.length){
   assert.equal(p.landings[0].side,k>0?-1:1)
   near(abs(k),.2,.004)
   count++
  }
 }
 assert.ok(count>=10)
}
// A vigorous swing can repeatedly cross the length limit. This must
// shorten the lead, never change cadence or switch the landing foot.
for(const triple of [false,true]){
 const at=walker(),arms={}
 let y=0,count=0
 for(let i=0;i<=560;i++){
  const time=i/80,k=.3*(1+.04*sin(2*time))*sin(2*PI*1.2*time)
  const gait=armStep(arms,{time,head:{x:0,y:1.57,z:0,yaw:0},
   left:{x:-.2,y:.8,z:-.2+k},right:{x:.2,y:.8,z:-.2-k}})
  const factor=triple?3:1
  y+=gait.speed*factor/80
  const p=at({...paused,time,y,gait,triple})
  if(time<2)continue
  near(p.period,gait.period/factor)
  if(gait.landing){
   assert.equal(p.landings[0]?.side,k>0?-1:1)
   count++
  }
 }
 assert.ok(count>=11)
}
{
 const at=walker()
 let lifts=0,turns=0,p
 for(let i=0;i<180;i++){
  const yaw=i<90?0:i<115?.57:1.2
  p=at({...paused,time:i/90,x:min(.12,i*.012),yaw})
  if(i<90&&p.feet.some(f=>f.z>.02))lifts++
  if(i>=90&&i<115)assert.equal(p.landings.length,0)
  if(i>=115)turns+=p.landings.length
 }
 assert.ok(lifts&&turns===4&&p.standing)
}
for(const turn of [36,90,-90,180,-180]){
 const at=walker()
 let p
 for(let i=0;i<=120;i++){
  p=at({...paused,time:i/90,yaw:i?turn*rad:0})
  const [l,r]=p.feet
  assert.ok(hypot(l.x-r.x,l.y-r.y)>.18,'crossed boots during turn')
 }
 assert.ok(p.standing)
 near(sin(p.yaw),sin(turn*rad));near(cos(p.yaw),cos(turn*rad))
}
// Reverse the stick and the requested facing together. Exercise both
// directions just before touchdown, during support and during flight.
{
 const rig=suitRig(suitModel({far:true}))
 let gap=Infinity
 for(const turn of [90,-90,120,-120,150,-150,180,-180])for(const start of [110,120,130]){
  const at=walker()
  let x=0,y=0,last=0
  for(let i=0;i<240;i++){
   const yaw=i<start?0:turn*rad
   x-=.01*sin(yaw);y+=.01*cos(yaw)
   const p=at({...paused,time:i/90,x,y,yaw})
   near(p.x,x);near(p.y,y)
   assert.ok(abs(p.yaw-last)<.05)
   if(i>=start+90)near(p.yaw,yaw)
   last=p.yaw
   if(i<start)continue
   rig.pose(p)
   const distance=name=>rig.joints[name+1].position.distanceTo(rig.joints[name+'-1'].position)
   gap=min(gap,distance('knee'))
   assert.ok(distance('boot')>.18)
  }
 }
 rig.dispose()
 assert.ok(gap>.21,'knees crossed during reversal')
 console.log('PASS 87 · closest knee centres during a moving turn (m)',gap)
}
{
 const at=walker()
 let time=0
 for(const event of [{reset:true},{fallen:true},{visible:false},{x:.31},{ladder:{z:0,yaw:0}}]){
  at({...paused,time:time+=.02})
  at({...paused,time:time+=.02,y:.03})
  const p=at({...paused,...event,time:time+=.02})
  assert.ok(p.reset&&p.feet.every(f=>f.planted)&&!p.landings.length)
 }
}
{
 const at=walker(),ladder={z:1,yaw:0}
 let count=0
 for(let i=0;i<=320;i++){
  const time=i/80,y=1.24*time/4,z=1+3*time/4
  const p=at({...paused,time,y,z,ladder})
  count+=p.landings.length
  assert.ok(p.feet.some(f=>f.planted))
 }
 assert.ok(count>=15)
}
console.log('PASS 87 · frames, worst slide (m), contact error (m), reach (m)',samples,worstSlide,worstContact,worstReach)
