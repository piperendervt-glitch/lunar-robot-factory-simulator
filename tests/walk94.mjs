// The body keeps up with the boots: no legs out in front of a wearer who
// stays behind, and no boot held out in the air at the end of an arm swing.
import assert from 'node:assert/strict'
import {feetStep,feetVelocity} from '../src/vr-feet.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitFit} from '../src/suit-model.mjs'
function walk(move,duration){
 const s={},g={},body={x:0,y:0,z:0},rows=[],dt=1/90
 for(let i=0;i<duration*90;i++){
  const time=i*dt,l={x:-.25,y:1.1,z:-.2,yaw:0,pressed:i>0},r={...l,x:.25}
  move(time,l,r)
  const m=feetStep(s,{time,body,left:l,right:r,yaw:0,az:0}),v=feetVelocity(s,body,m.target,dt)
  body.x+=v.x*dt;body.y+=v.y*dt
  const pose=suitGait(g,{...body,time,yaw:0,manual:m,ground:()=>0},suitFit)
  rows.push({time,m,pose,y:body.y,v:v.y})
 }
 return rows
}
// 0 is over the boot behind, 1 over the one in front.
const between=({m,y})=>{const [a,b]=m.feet.map(f=>f.y);return (y-Math.min(a,b))/Math.abs(a-b)}
{
 const rows=walk((t,l,r)=>{const q=Math.min(1,Math.max(0,(t-.5)/.4));r.z-=.3*q*q*(3-2*q)},5)
 const i=rows.findIndex(r=>r.m.landing),end=rows.at(-1).y
 assert.ok(between(rows[i])>.35,'one step: the body comes along '+between(rows[i]))
 assert.ok(rows.find(r=>r.y>.9*end).time-rows[i].time<.5,'and has settled soon after')
 assert.ok(Math.abs(end-.273)<.002&&Math.min(...rows.map(r=>r.v))>-.03)
}
for(const period of [3,2,1.4,1.1])for(const rise of [0,.05,.12]){
 // An arm swings on its shoulder and rises at both ends, by `rise`.
 const rows=walk((t,l,r)=>{for(const [h,o] of [[r,0],[l,Math.PI]]){
  const q=2*Math.PI*t/period+o,k=Math.min(1,t/.5);h.z-=k*.23*Math.sin(q);h.y+=k*rise*Math.sin(q)**2}},14).filter(r=>r.time>4)
 const land=rows.filter(r=>r.m.landing),mean=rows.reduce((a,r)=>a+r.v,0)/rows.length
 const at=land.filter(r=>Math.abs(r.m.feet[0].y-r.m.feet[1].y)>.1).map(between)
 const least=Math.min(...at),hip=Math.min(...rows.map(r=>r.pose.hip)),slow=Math.min(...rows.map(r=>r.v))
 const ahead=Math.max(...rows.map(r=>Math.max(...r.m.feet.map(f=>f.y))-r.y))
 console.log('swing',period,rise,'steps',land.length,'least',least.toFixed(2),'ahead',ahead.toFixed(2),'hip',hip.toFixed(3),'speed',mean.toFixed(2),'slowest',slow.toFixed(2))
 assert.ok(least>.25&&ahead<.38&&hip>.84&&slow>0&&mean>.18)
 land.forEach((r,i)=>i&&assert.notEqual(r.m.landing,land[i-1].m.landing))
}
{
 // The heel leads up behind the body, the toe in front of it.
 const rows=walk((t,l,r)=>{for(const [h,o] of [[r,0],[l,Math.PI]])h.z-=Math.min(1,t/.5)*.23*Math.sin(Math.PI*t+o)},10).filter(r=>r.time>4&&r.m.active)
 let up=0,down=0
 for(const {pose} of rows){
  const f=pose.feet.find(f=>!f.planted);if(!f)continue
  if(f.y-pose.y>.12){up=Math.max(up,f.pitch);assert.ok(f.pitch>-1e-9)}
  if(f.y-pose.y<-.12){down=Math.min(down,f.pitch);assert.ok(f.pitch<1e-9)}
 }
 assert.ok(up>.06&&down<-.06,up+' '+down)
}
console.log('PASS 94 · the body keeps up with the boots, landing at the end of a swing, heel first')
{
 // One foot ahead at the start: within a few steps both paces are the same.
 const rows=walk((t,l,r)=>{const e=Math.min(1,Math.max(0,(t-.5)/.4));r.z-=.3*e*e*(3-2*e)
  if(t>3)for(const [h,o] of [[r,Math.PI],[l,0]])h.z-=Math.min(1,(t-3)/.5)*.23*Math.sin(Math.PI*(t-3)+o)},14)
 const pace=rows.filter(r=>r.m.landing&&r.time>8).map(r=>Math.abs(r.m.feet[0].y-r.m.feet[1].y))
 console.log('paces',pace.map(p=>p.toFixed(2)).join(' '))
 assert.ok(pace.length>4&&Math.max(...pace)-Math.min(...pace)<.05)
}
console.log('PASS 94 · both paces become even')
