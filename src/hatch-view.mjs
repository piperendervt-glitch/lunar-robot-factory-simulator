import {box as B,cyl as C,rod as R} from './mesh.mjs'
import * as H from './hardware.mjs'
import {OPEN,RADIUS,HINGE} from './hatch.mjs'

// Two folding links and a telescopic post carry each end of a hinge.
// The links fold along the spine in flight. Once aft, they move the two
// axes apart so the concave faces can turn skyward without crossing.
const link=1.37,travel=2.65,pivot=HINGE.y,stub=.21
const dark='586574',light='a3acb8',metal='b77943'
const side=s=>s>0?'port':'starboard'
function arm(make,spine,parent,x,dir,s){
 // The short root link swings out before aft travel so the folded pair
 // runs alongside the lifting track instead of through the track.
 const root=make(spine,()=>{
  B(-stub/2,0,0,stub,.048,.032,light)
  C(0,0,0,.032,.04,dark,10)
 },x+stub,s*pivot,0)
 const bar=pin=>make(parent,()=>{
  B(link/2,0,0,link,.055,.056,dark)
  R([0,0,.03],[link,0,.03],.012,metal,6)
  C(0,0,0,.038,pin,light,10)
 })
 const inner=bar(.186),outer=bar(.142)
 inner.position.set(x,s*pivot,-.104)
 const stages=Array.from({length:4},(_,i)=>make(parent,()=>C(0,0,0,.047-.007*i,.185,i%2?light:dark,10)))
 const seat=make(parent,()=>B(0,0,0,.16,.104,.061,metal,.018))
 seat.name='hinge-'+side(s)+(x===HINGE.aft?'-aft':'-fore')
 return (swing,y,h)=>{
  root.rotation.z=-s*swing
  const a=Math.asin(y/(2*link))
  inner.rotation.z=(dir===1?0:Math.PI)+s*dir*a
  outer.rotation.z=(dir===1?Math.PI:0)-s*dir*a
  outer.position.set(x+dir*link*Math.cos(a),s*(pivot+y/2),-.19)
  stages.forEach((o,i)=>o.position.set(x,s*(pivot+y),-.113+i*h/3))
  seat.position.set(x,s*(pivot+y),h-.026)
 }
}

export function mountHatches(base,make,group3,loc){
 const track=make(base,H.hingeTrack)
 const spine=make(base,()=>B(-1.677,0,0,5.07,.127,.114,dark))
 const doors=[-1,1].map(s=>{
  const carriage=group3(spine),d=group3(carriage)
  const door=make(d,()=>{H.hatch(s);H.nose(s)},0,-s*pivot,-HINGE.z)
  door.name='hatch-'+side(s)
  const rear=arm(make,spine,carriage,HINGE.aft,1,s),front=arm(make,spine,carriage,HINGE.fore,-1,s)
  return (angle,swing,shift,y,h)=>{
   loc(carriage,shift,s*stub*Math.sin(swing),0)
   loc(d,0,s*(pivot+y),h+.009)
   d.rotation.x=s*angle
   rear(swing,y,h);front(swing,y,h)
  }
 })
 return t=>{
  const ramp=(a,b)=>{
   const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
   return u*u*(3-2*u)
  }
  track.position.z=3.09+.42*ramp(4.81,5.47)
  const swing=Math.PI/2*ramp(4.62,5.45),shift=stub*(1-Math.cos(swing))
  loc(spine,-shift-5.57*ramp(5.45,7.25),0,track.position.z)
  const angle=Math.PI/2*ramp(4.01,5.47)+(OPEN-Math.PI/2)*ramp(7.25,9)
  const y=(travel-pivot-stub)*ramp(7.25,8.8),h=angle>Math.PI?RADIUS*(1+Math.cos(angle)):0
  for(const set of doors)set(angle,swing,shift,y,h)
 }
}
