import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {moonWalk} from '../src/trial-walk.mjs'
import {helmetView} from '../src/helmet.mjs'
import {suitMotion} from '../src/suit-motion.mjs'
import {suitFit as fit,suitModel} from '../src/suit-model.mjs'
import {suitRig} from '../src/suit-rig.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const settings=()=>({az:0,alt:-.08,graphics:{cinematic:true},helmet:{visit:true,stable:true}})
const floor={support:()=>0,solid:()=>false}
const view=()=>helmetView(new Scene(),{xr:{isPresenting:false}})
const root=suitModel({far:true,head:true,firstPerson:true}),rig=suitRig(root,{firstPerson:true})
const mesh=root.children[0],g=mesh.geometry,[left,body,right]=g.userData.ranges
function pass(hz,x,y,room=false,fast=false){
 const walk=moonWalk(floor),h=view(),u=settings(),dt=1/hz
 walk.w.room=room
 let last,contacts=0,peak=0,lift=0,swing=0,shift=0
 for(let i=0;i<=7*hz;i++){
  walk.play(u,dt,{keys:i<6*hz?{x,y}:{x:0,y:0},fast})
  const frame=h.step(walk.w,u,dt),eye=h.position(walk.w,u),p=frame.pose
  assert.equal(u.helmet.touchdown,p.landings.length>0)
  assert.ok(Math.abs(eye.z-p.z-1.57)<=.010001&&Math.abs(eye.x-p.x)<=.005001)
  near(eye.y,p.y)
  peak=Math.max(peak,Math.abs(eye.z-p.z-1.57))
  lift=Math.max(lift,...p.feet.map(f=>f.z))
  swing=Math.max(swing,Math.abs(p.arms))
  shift=Math.max(shift,Math.abs(p.sway??0))
  for(const [j,f] of p.feet.entries()){
   const a=last?.feet[j]
   if(f.planted&&a?.planted){near(a.x,f.x);near(a.y,f.y);near(a.z,f.z)}
   const hip=fit.hipHalf*f.side
   const dx=f.ankle.x-p.x-hip*Math.cos(p.roll)-(p.sway??0),dy=f.ankle.y-p.y-fit.hipY
   assert.ok(Math.hypot(dx,dy,f.ankle.z-p.hip+hip*Math.sin(p.roll))<=fit.thighLength+fit.shinLength+1e-8)
  }
  if(i>hz&&i<6*hz)for(const f of p.landings){
   contacts++
   assert.ok(f.side*p.sway>0)
   assert.ok(y===0||y*p.lean>0&&y*f.side*p.arms<0)
   rig.pose(p,frame)
   assert.equal(g.drawRange.start,0)
   assert.equal(g.drawRange.count,left+body+right)
   const sole=new Vector3(0,0,-fit.ankleHeight).applyMatrix4(rig.joints['boot'+f.side].matrixWorld).applyMatrix4(root.matrix)
   near(sole.distanceTo(f),0)
   const hands=rig.joints.hand1.position.y-rig.joints['hand-1'].position.y
   if(y)assert.ok(-y*f.side*hands>.16)
  }
  last=p
 }
 assert.ok(last.standing&&last.feet.every(f=>f.planted))
 near(last.arms,0);near(last.carry.height,0);near(last.sway??0,0)
 assert.ok(peak>.003&&shift>.015&&contacts>6)
 assert.ok(x?swing<.13:swing>.55)
 return {contacts,lift}
}
for(const [x,y] of [[0,1],[0,-1],[1,0]])for(const fast of [false,true]){
 const base=pass(60,x,y,false,fast)
 const inside=pass(60,x,y,true,fast)
 assert.ok(inside.lift<base.lift&&inside.contacts>base.contacts)
 for(const fps of [24,120])assert.ok(Math.abs(pass(fps,x,y,false,fast).contacts-base.contacts)<=1)
}
// Held input at a wall makes no additional steps. A new anchor, a
// seat and an intervening motionless render must not replay a footfall.
{
 const walk=moonWalk({support:(x,y)=>y<2?0:null,solid:(x,y)=>y>=1.8})
 const h=view(),u=settings()
 walk.w.room=true
 let frame
 for(let i=0;i<240;i++){
  walk.play(u,1/60,{keys:{x:0,y:1}})
  frame=h.step(walk.w,u,1/60)
  h.position(walk.w,u)
  if(u.helmet.touchdown){
   assert.ok(i<180)
   h.step(walk.w,u,0)
   assert.ok(!u.helmet.touchdown)
  }
 }
 assert.ok(frame.pose.standing&&walk.e.move.blocked)
 walk.put(u,{x:45,y:0,z:0})
 assert.ok(h.step(walk.w,u,1/60).pose.reset)
 walk.sit()
 assert.equal(h.step(walk.w,u,1/60),null)
 assert.equal(u.helmet.touchdown,false)
}
{
 const {w,e}=moonWalk(floor),u=settings()
 for(const v of [{visit:true,stereo:true},{tracking:{}},{replayView:{}},{debug:{}}]){
  assert.ok(!suitMotion()(w,{...u,helmet:v},0).pose.carry)
 }
 for(const opt of [{camera:{}},{snapshot:{}},{filmSample:{}},{shot:{}},{graphics:{filmTone:true}}]){
  assert.ok(!suitMotion()(w,{...u,...opt},0).pose.carry)
 }
 assert.ok(!suitMotion()(w,u,0,true).pose.carry)
 const h=view()
 u.helmet={stable:true}
 for(let i=0;i<90;i++){
  e.distance=e.y=w.t=i/30
  const frame=h.step(w,u,1/30),p=frame.pose,eye=h.position(w,u)
  assert.ok(frame.wrist&&p.carry)
  near(eye.x,p.x);near(eye.y,p.y);near(eye.z,p.z+1.57)
  rig.pose(p,frame)
  assert.equal(g.drawRange.count,body+right)
  rig.pose(p,{...frame,tool:true})
  assert.equal(g.drawRange.count,body)
 }
}
rig.dispose()
console.log('PASS cinematic walking, contact, reach, sleeves, stop, rooms, comfort, XR and replay isolation')
