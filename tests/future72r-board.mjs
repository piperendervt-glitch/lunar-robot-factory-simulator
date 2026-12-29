import assert from 'node:assert/strict'
import {boarding,boardSeconds,fadeSeconds} from '../src/future-board.mjs'
import {rideState} from '../src/future-ride.mjs'
import {plan} from '../src/future-plan.mjs'
const target=plan.car.seats[2],initial=[-5,1.65,1.64]
const norm=a=>Math.hypot(...a)
const delta=(a,b)=>a.map((x,i)=>x-b[i])
const r=rideState(plan.car)
r.advance(4.5)
r.board()
const original=r.frame
assert.ok(norm(delta(original.eye,[810,-1928.35,-191.11]))<1e-3,original.eye.join())
assert.equal(original.boarding.grip,0)
r.advance(6)
r.board(true)
assert.ok(r.frame.boarding.hip)
r.advance(boardSeconds-6-.01)
assert.equal(r.frame.car.s,0)
assert.ok(norm(delta(r.frame.eye,r.frame.rear))<1e-8)
assert.equal(r.frame.boarding.belt,1)
assert.equal(r.advance(.02).boarding,null)
assert.ok(r.advance(.21).car.s>0)
let speed=0,accel=0,last=initial,velocity=[0,0,0],grip=0
const contact=[0,0,0],worst=[0,0,0]
for(let i=0;i<=(boardSeconds+.01)*1000;i++){
 const t=i/1000,b=boarding(t,target)
 const v=delta(b.eye,last).map(x=>x*1000)
 speed=Math.max(speed,norm(v))
 accel=Math.max(accel,norm(delta(v,velocity))*1000)
 velocity=v;last=b.eye
 if(b.grip===1){
  const [x,y,z]=b.hands[0]
  const d=Math.hypot(x+.869,y+1.015)-.026-.029
  assert.ok(z>1.492&&z<1.723&&d>=-.005&&d<=.01)
  grip++
 }
 for(const [foot,[x,y,z]] of b.soles.entries()){
  const a=b.toes[foot],s=foot?-.104:.104
  const span=Math.hypot(b.hip[0]-s*Math.sin(b.yaw)-x+.052*Math.cos(a),
   b.hip[1]+s*Math.cos(b.yaw)-y+.052*Math.sin(a),b.hip[2]-z-.104)
  assert.ok(span<=.402+.405,`leg ${foot} at ${t} s spans ${span} m`)
  if(t<7.7)continue
  const yaw=b.toes[foot],depth=.157*Math.abs(Math.sin(yaw))+.084*Math.abs(Math.cos(yaw))
  for(let k=0;k<3;k++){
   const front=-1.174+.115*k-.101,top=.92*(k+1)/3+.004
   if(y+depth<front||y-depth>front+.202||Math.abs(x+.403)>.255)continue
   const gap=z-top
   if(gap>=-.005&&gap<=.01)contact[k]++
   worst[k]=Math.min(worst[k],gap)
  }
 }
}
assert.ok(norm(delta(last,target))<1e-9)
assert.ok(speed<=1.2&&accel<=1.5)
assert.ok(grip>=1000)
assert.ok(contact.every(n=>n>250))
assert.ok(worst.every(d=>d>=-.005),JSON.stringify(worst))
const fade=rideState(plan.car)
fade.board(true)
assert.deepEqual(fade.frame.boarding.eye,initial)
assert.equal(fade.advance(.4).boarding.fade,1)
assert.equal(fade.advance(.08).boarding.fade,1)
assert.deepEqual(fade.frame.boarding.eye,target)
assert.equal(fade.advance(fadeSeconds).boarding,null)
console.log('PASS boarding', {speed,accel,grip,contact,worst})
