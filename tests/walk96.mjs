// While the hands lead the boots, the arms of the suit hang at its sides and
// swing against the legs, wherever the real hands are held.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {feetStep,feetVelocity} from '../src/vr-feet.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitFit} from '../src/suit-model.mjs'
import {handTargets} from '../src/suit-motion.mjs'
import {hangingPalm} from '../src/suit-rig.mjs'
const near=(a,b,e=.002)=>assert.ok(Math.abs(a-b)<e,a+' '+b)
{
 // By hand, arms at rest (raise 6, spread 22, flex 27, inward 18 degrees):
 // the shoulder is at y .018+.033 cos8+.3742 sin8 and the palm .31 before the hips.
 const pose={x:0,y:0,z:0,yaw:0,hip:.9,swing:0},p=hangingPalm(1,pose)
 near(p.x,.331);near(p.y,.313);near(p.z,.795)
 const l=hangingPalm(-1,pose);near(l.x,-p.x);near(l.y,p.y);near(l.z,p.z)
 // Turned left by 90 degrees and moved, forward is -x.
 const q=hangingPalm(1,{...pose,x:5,y:2,z:1,yaw:Math.PI/2})
 near(q.x,5-p.y);near(q.y,2+p.x);near(q.z,1+p.z)
}
for(const [x,y,z] of [[.34,1,-.31],[.1,1.35,-.45],[.3,.7,.05]]){
 const s={},g={},body={x:0,y:0,z:0},dt=1/90,rows=[]
 let last
 for(let i=0;i<12*90;i++){
  const time=i*dt,l={x:-x,y,z,yaw:0,pressed:time>.5&&time<10},r={...l,x}
  for(const [h,o] of [[r,0],[l,Math.PI]])h.z-=Math.min(1,time/.5)*.23*Math.sin(Math.PI*time+o)
  const m=feetStep(s,{time,body,left:l,right:r,yaw:0,az:0}),v=feetVelocity(s,body,m.target,dt)
  body.x+=v.x*dt;body.y+=v.y*dt
  const pose=suitGait(g,{...body,time,yaw:0,manual:m,ground:()=>0},suitFit)
  const hands=handTargets({viewer:{transform:{position:{x:0,y:1.57,z:0}}},feet:m,grips:{left:{position:l},right:{position:r}}},new Vector3(body.x,body.y,1.57),0,pose)
  const at=[hands.left,hands.right].map(p=>p.clone().sub(new Vector3(body.x,body.y,0)))
  rows.push({time,m,at,speed:last?Math.max(...at.map((p,j)=>p.distanceTo(last[j])))/dt:0})
  last=at
  if(i===0||time>10.5)near(at[1].distanceTo(new Vector3(r.x,-r.z,r.y)),0)
 }
 const walk=rows.filter(r=>r.time>3&&r.time<9.9),all=walk.flatMap(r=>r.at)
 for(const p of all)assert.ok(p.z<.98&&Math.abs(p.x)>.27&&p.y>-.05&&p.y<.56,'by the thigh: '+p.toArray())
 // Left boot in front, right hand in front.
 let agree=0
 for(const {m,at} of walk)agree+=Math.sign((m.feet[0].y-m.feet[1].y)*(at[1].y-at[0].y))
 assert.ok(agree/walk.length>.95)
 const reach=Math.max(...walk.map(r=>r.at[1].y))-Math.min(...walk.map(r=>r.at[1].y)),fast=Math.max(...rows.map(r=>r.speed))
 console.log('hands from',x,y,z,'swing',reach.toFixed(2),'fastest',fast.toFixed(2))
 assert.ok(reach>.12&&fast<5)
}
console.log('PASS 96 · the arms hang and swing while the hands lead the boots')
