import assert from 'node:assert/strict'
import {gaitStep,horizontal,anchor,placeHead,transport,followFoot,paceSample} from '../src/vr-gait.mjs'
import {roomPolygon,floorRoom,squareRoom,inside,steerRoom,turnAngle} from '../src/vr-room.mjs'
import {sampleWalk,finishWalk,walkOrder} from '../src/vr-walk.mjs'
import {vrOptions} from '../src/vr-options.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {debugWorld} from '../src/debug-suit.mjs'
import {deckGround} from '../src/building-space.mjs'
import {command,advanceTicks} from '../src/sim.mjs'
import './walk86-options.mjs'
import './walk86-arms.mjs'

const pi=Math.PI,rad=pi/180
const near=(x,y,eps=1e-9)=>assert.ok(Math.abs(x-y)<eps,x+' ≠ '+y)
const check=(a,b)=>{for(const k of ['x','y','z'])near(a[k],b[k])}
const head=(x=0,z=0,yaw=0,y=1.65)=>({x,y,z,yaw})
const base={x:4,y:-5,z:3.6}
for(const [az,x,y] of [[0,.5,1],[90,-1,.5],[-120,.6160254037844386,-.9330127018922192]]){
 const p=horizontal(az*rad,.5,1)
 near(p.x,x);near(p.y,y)
}
{
 const s={},inputs={}
 let time=0
 const feed=(h,dt=.02,reset=false)=>{
  const g=gaitStep(inputs,{head:h,time:time+=dt,reset,mode:'room'})
  return placeHead(s,h,g,s.az)
 }
 anchor(s,head(.4,.1),base,0)
 check(feed(head(.4,.1)),base)
 const lean={x:4.1,y:-5,z:3.5}
 check(feed(head(.5,.1,0,1.55)),lean)
 assert.equal(followFoot(s,base,{physicalSpeed:0}),undefined)
 for(const p of [feed(head(.81,.1)),feed(head(.9,.1),.251),feed(head(.95,.1),.02,true)])check(p,lean)
 const before=feed(head(1.15,.1))
 assert.ok(followFoot(s,base,{physicalSpeed:2}))
 for(let i=1;i<=5;i++){
  transport(s,base,{x:4+i*.06,y:-5,z:3.6+.03*i},1,.3,true)
  check(s.eye,before)
 }
 assert.equal(followFoot(s,{x:4.28,y:-5},{physicalSpeed:0}),undefined)
 const g={dx:0,dz:0,up:0,rotation:.21}
 for(let i=0;i<100;i++)check(placeHead(s,head(1.15,.1),g,s.az+pi/6),before)
 anchor(s,head(1.15,.1),base,pi/2)
 check(feed(head(1.15,.1)),base)
 check(feed(head(1.15,0)),{...base,x:3.9})
}
// Constant carried motion plus a high-frequency, completely unfiltered nod.
for(const hz of [72,80,90])for(const stride of [1,3]){
 const s={},steps=[]
 anchor(s,head(),base,0)
 let tick=0,prev
 for(let i=0;i<hz*4;i++){
  const now=i*30/hz,next=Math.floor(now),foot=n=>({...base,y:base.y+.03*stride*Math.floor(n/stride)})
  transport(s,foot(tick),foot(next),next-tick,now-next,false,stride===3)
  const dy=.04*Math.sin(i*.5)
  const p=placeHead(s,head(0,0,0,1.65+dy),{dx:0,dz:0,up:dy-.04*Math.sin((i-1)*.5)},0)
  near(p.z,base.z+dy)
  if(i>hz)steps.push(p.y-prev)
  prev=p.y;tick=next
 }
 const ripple=Math.max(...steps.map(n=>Math.abs(n*hz/.9-1)))
 assert.ok(ripple<.05)
 console.log(hz,'Hz · ticks per move',stride,'· max fractional step error',ripple)
}
// Carry arm velocity from the display clock onto the fixed 30 Hz clock.
for(const [amp,hz] of [[.12,.7],[.20,.9],[.25,1],[.30,1.2]]){
 const distances=[]
 for(const rates of [[72],[80],[90],[60,97,77,24,81,70,93,110]]){
  const s={},p={metres:0}
  let t=0,tick=0,d=0
  for(let i=0;t<8;i++){
   const v=amp*Math.sin(2*pi*hz*Math.min(7,t))
   const g=gaitStep(s,{mode:'arms',head:head(),time:t,left:head(-.22,-.2-v),right:head(.22,-.2+v)})
   const n=Math.floor(t*30)
   p.speed=g.armSpeed;p.metres=p.speed?p.metres+g.distance:0
   if(n>tick)d+=paceSample(p,n-tick,t*30-n)*(n-tick)/30
   tick=n;t+=1/rates[i%rates.length]
  }
  distances.push(d)
 }
 const spread=Math.max(...distances)-Math.min(...distances)
 assert.ok(spread<.01,distances.join(' '))
 console.log(amp,'m · integrated arm travel spread (mm)',spread*1000)
}
{
 const square=squareRoom(head(),2),p=square.points
 const m=[0,0,-1,0,0,1,0,0,1,0,0,0,2,0,3,1]
 for(const points of [null,[],p.slice(0,2),[p[0],p[0],p[1]]])assert.equal(floorRoom(points,m),null)
 const rotated=floorRoom(p,m)
 assert.deepEqual(rotated.center,{x:2,z:3})
 assert.deepEqual(rotated.points[0],{x:1,z:4})
 const u=roomPolygon([[-2,-2],[2,-2],[2,2],[1,2],[1,-1],[-1,-1],[-1,2],[-2,2]].map(([x,z])=>({x,z})))
 assert.ok(inside(u.center,u.points)&&!inside(head(),u.points))
 const s={},walk=(h,room=square,speed=.5,dyaw=0)=>steerRoom(s,{room,head:h,v:{x:0,z:-speed},speed,distance:speed/60,dyaw})
 assert.ok(!walk(head(0,-.29)).turn)
 assert.ok(walk(head(0,-.31)).turn)
 assert.equal(walk(head(0,-.2),square,-.5).rotation,0)
 assert.equal(s.turn,null)
 assert.ok(walk(head(0,-.31)).turn)
 assert.equal(walk(head(),null).rotation,0)
 assert.ok(!s.turn)
 for(const sign of [-1,1]){
  const t={},advance=(dyaw,speed=0)=>steerRoom(t,{room:square,head:head(0,-.6),v:{x:0,z:-speed},speed,distance:0,dyaw})
  assert.ok(advance(0,.4).turn)
  near(advance(.9*sign).rotation,.9*sign)
  near(advance(-.9*sign).rotation,-.9*sign)
  near(advance(0).rotation,0,1e-12)
  const done=advance(pi*sign)
  near(done.rotation,pi*sign)
  assert.ok(!done.turn&&done.freeze)
 }
 for(const [deg,ratio] of [[180,2],[150,2.4],[120,3],[240,1.5]]){
  const a=rad*deg
  for(const sign of [-1,1]){
   const r=turnAngle(sign*a/2,sign*a)
   near(r.progress,.5);near(1+r.extra/(sign*a/2),ratio)
  }
 }
 near(turnAngle(0,rad*70).target,120*rad)
 near(turnAngle(.1,-rad*70).target,240*rad)
 // Removing an edge or stepping away before turning restores the entire
 // unredirected translation, even over several suppressed samples.
 for(const resize of [true,false]){
  const input={},rig={}
  anchor(rig,head(0,-.25),base,0)
  let g
  for(const [i,z] of [-.25,-.32,-.33,-.26,resize?-.26:-.21].entries()){
   const h=head(0,z,i===2?.18:0)
   g=gaitStep(input,{mode:'room',room:i===4&&resize?squareRoom(head(),4):square,redirect:true,head:h,time:i*.08})
   placeHead(rig,h,g,rig.az)
   if(i===2)assert.ok(g.turn)
  }
  assert.ok(g.cancel&&!g.turn)
  near(rig.az,0);near(rig.eye.y,base.y+(resize?.01:-.04))
 }
}
for(const [d,degrees,offset] of [[.9,2.34,null],[3,7.81,.204],[5,13.02,.566]]){
 const s={},input={},room=squareRoom(head(2,0),32)
 anchor(s,head(),base,0)
 for(let i=0;i<=500;i++){
  const h=head(0,-i*d/500),g=gaitStep(input,{time:i*d/450,head:h,mode:'room',redirect:true,room})
  assert.ok(g.rotation>=0,'leftward visible bend to steer the wearer right')
  placeHead(s,h,g,s.az)
  const fixed={...s.eye}
  transport(s,base,{...base,x:4.5,z:4},1,.4,true)
  check(s.eye,fixed)
 }
 near(s.az/rad,degrees,.01)
 if(offset)near(base.x-s.eye.x,offset,.002)
 for(let i=1;i<=500;i++){
  const h=head(0,-d,.8*Math.sin(i*.05))
  const g=gaitStep(input,{head:h,time:d/.9+i/90,room,redirect:true,mode:'room'})
  near(g.rotation,0,1e-12)
 }
 for(const [dyaw,gain] of [[-.1,.67],[.1,1.24]]){
  const r=steerRoom({},{room,head:head(),v:{x:0,z:-.9},distance:.01,speed:.9,dyaw})
  near(1+(r.rotation-.01/22)/dyaw,gain)
 }
 near(90/1.24,72.6,.05);near(90/.67,134.3,.05)
}

// Feed the actual game adapter a local space that resets, loses bounds,
// changes orientation and is reacquired. The suit lags on uneven ground.
{
 const w=await startWorld('moonwalk'),v={},u={helmet:v,az:.35}
 const local=new EventTarget(),floor={boundsGeometry:[]}
 const session={inputSources:[],requestReferenceSpace:async()=>floor,updateRenderState(){}}
 const h=head(),pose={transform:{position:h,orientation:{x:0,y:0,z:0,w:1}}}
 const frame={session,getViewerPose:()=>pose,getPose:()=>({transform:{matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}})}
 const at={...w.crew.eva}
 let t=0
 function tick(){
  sampleWalk(u,w,frame,local,t+=1000/30)
  const order=walkOrder(v,w.crew.eva,u.az)
  v.tracking.follow=order?.[0]==='walk'
  if(order)assert.equal(command(w,'eva',order),'')
  else if(w.crew.eva.move.kind)command(w,'eva',['move',{x:0,y:0}])
  advanceTicks(w,1)
  finishWalk(u,w,0)
  return {...v.tracking.eye}
 }
 vrOptions.mode='room'
 const first=tick()
 await Promise.resolve()
 h.x=.1;tick()
 near(w.crew.eva.x,at.x)
 for(let i=1;i<=50;i++){
  h.x=.1+i*.025
  const p=tick()
  near(p.x-first.x,h.x*Math.cos(.35));near(p.y-first.y,h.x*Math.sin(.35))
  near(u.az,.35)
 }
 const end={...v.tracking.eye}
 for(let i=0;i<12;i++)check(tick(),end)
 assert.ok(Math.hypot(end.x-w.crew.eva.x,end.y-w.crew.eva.y)<=.03)
 local.dispatchEvent(new Event('reset'));h.x+=.15
 check(tick(),end)
 h.z=-.5;check(tick(),end)
 t+=300;h.x+=.12;check(tick(),end)
 u.az+=pi/6;check(tick(),end)
 floor.boundsGeometry=squareRoom(h,1.2).points
 vrOptions.redirect=true
 h.z-=.04;tick()
 assert.ok(v.gait.turn)
 floor.boundsGeometry=[];h.z+=.15;tick()
 assert.ok(!v.gait.turn)
 // The camera must not cross a partition thinner than the lean radius.
 vrOptions.redirect=false
 const b=w.crew.eva
 w.buildings.push({kind:'wall',level:0,rot:0,x:b.x,y:b.y+2,z:b.z})
 u.az=0
 for(let i=0;i<70;i++){
  h.z-=.03
  assert.ok(tick().y<b.y+1)
 }
 for(let i=0;i<10;i++)assert.ok(tick().y<b.y+1)
 assert.ok(v.tracking.dim>.7)
 vrOptions.mode='stick';vrOptions.redirect=false
}
{
 // Warp a real developer suit. As in debug-mode.align, the local anchor
 // changes even when the new world point is only one short step away.
 const w=await debugWorld('moonwalk'),e=w.crew.eva,local=new EventTarget()
 let reanchor=false,t=0
 const h=head(.32,.21),pose={position:h,orientation:{x:0,y:0,z:0,w:1}}
 const frame={session:{inputSources:[],updateRenderState(){}},getViewerPose:()=>({transform:pose})}
 const u={az:.3,helmet:{debug:{align(v){if(reanchor){v.anchor={...h};u.az=pi/2;reanchor=false}}}}}
 const sample=()=>{
  sampleWalk(u,w,frame,local,t+=1000/90)
  finishWalk(u,w,0)
  return {...u.helmet.tracking.eye}
 }
 vrOptions.mode='room'
 sample();h.x+=.08;sample()
 const x=e.x+.4,y=e.y
 assert.equal(command(w,'eva',['warp',{x,y,z:deckGround(x,y,w)}]),'')
 reanchor=true
 const from=sample()
 check(from,{x:e.x,y:e.y,z:e.z+1.57})
 h.z-=.1
 const after=sample()
 near(after.x,from.x-.1);near(after.y,from.y)
 assert.equal(walkOrder(u.helmet,e,u.az),undefined)
 vrOptions.mode='stick'
}
console.log('PASS 86 · room transform, transport, tracking, warp, limits and redirection')
await import('./walk86-sim.mjs')
