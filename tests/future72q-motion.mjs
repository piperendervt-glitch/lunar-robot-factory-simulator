import assert from 'node:assert/strict'
import {plan} from '../src/future-plan.mjs'
import {rideState,rideDuration,rideCar} from '../src/future-ride.mjs'

// Evaluate all four people, including the handoff between clocks and
// braking at both ends. Radians, seconds and metres in vehicle axes.
const bounds={yaw:[1.31,2.6,19],pitch:[.52,1.8,11],twist:[.32,.65,3],
 roll:[.08,.14,1.2],lean:[.08,.19,1.1],stickSide:[.27,.42,2.6],stickForward:[.11,.58,3.3]}
const stats=Object.fromEntries(Object.keys(bounds).map(key=>[key,[0,0,0]]))
function trip(){
 const r=rideState(plan.car)
 r.sit()
 return r
}
const ride=trip(),end=rideDuration()
let previous,velocity,adjustments=0,anticipation=0,plain=0
let wave=0,outside=0,grip=0
for(let i=0;i<96*(end+10);i++){
 const frame=ride.advance(1/96)
 const q=[...frame.car.crew,...frame.lead.crew],pilot=q[0]
 const rates=q.map((pose,j)=>{
  const next={}
  assert.ok(Math.abs(pose.lift)<=.024&&Math.abs(pose.breath)<=.002)
  for(const key in bounds){
   const [p,v,a]=stats[key],d=previous?(pose[key]-previous[j][key])*96:0
   stats[key]=[Math.max(p,Math.abs(pose[key])),Math.max(v,Math.abs(d)),
    Math.max(a,i>1?Math.abs(d-velocity[j][key])*96:0)]
   next[key]=d
  }
  return next
 })
 if(previous&&previous[0].reach<=.5&&pilot.reach>.5)adjustments++
 wave=Math.max(wave,pilot.signal)
 outside=Math.max(outside,Math.abs(q[1].yaw))
 grip=Math.max(grip,q[1].regrip)
 if(i%337===0){
  const cut=trip().advance((i+1)/96)
  const fresh=[...cut.car.crew,...cut.lead.crew]
  for(const [j,p] of q.entries())for(const k in p)assert.ok(Math.abs(p[k]-fresh[j][k])<1e-8,[k,i])
 }
 if(i%24===0&&frame.elapsed>5&&frame.elapsed<end-5){
  const expected=p=>.265*Math.tanh(p.steer/.27)
  plain+=(pilot.stickSide-expected(frame.car))**2
  anticipation+=(pilot.stickSide-expected(rideCar(frame.elapsed+.42)))**2
 }
 previous=q;velocity=rates
}
for(const key in bounds)stats[key].forEach((v,i)=>assert.ok(v>0&&v<bounds[key][i],[key,i,v]))
assert.ok(anticipation<.1*plain)
assert.ok(wave>.99&&outside>1&&grip>.99)
assert.equal(adjustments,3)
assert.ok(trip().advance(8.7).car.crew[0].lean<-.015)
assert.ok(trip().advance(end+6.5).car.crew[0].lean>.015)
console.log('PASS seated motion, absolute angle, rate and acceleration, steering MSE ratio',stats,anticipation/plain)