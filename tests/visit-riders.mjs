// CPU only. The vehicle can stop indefinitely. The occupants and their
// controls must remain in contact and continue moving on the recorded clock.
import assert from 'node:assert/strict'
import {trialState} from '../src/trial.mjs'
import {drives} from '../src/trial-path.mjs'
import {rideDuration,rideState} from '../src/future-ride.mjs'
import {boardSeconds} from '../src/future-board.mjs'
import {plan} from '../src/future-plan.mjs'

const trial=trialState()
trial.skip('lock')
const anchor=car=>[car.s,car.x,car.y,car.z,car.yaw,car.v]
function parked(frame,advance,seconds){
 const location=anchor(frame.car)
 const crew=[[],[]]
 let left=false,right=false
 for(let j=0;j<seconds*12;j++){
  const car=advance(1/12).car
  assert.deepEqual(anchor(car),location)
  for(const [i,p] of car.crew.entries()){
   assert.ok(Object.values(p).every(Number.isFinite))
   crew[i].push(p)
   if(!i)continue
   if(p.leftGrip>.95)left=true
   if(p.rightGrip>.95)right=true
   assert.ok(!p.leftGrip||!p.rightGrip,'release on only one side at a time')
  }
 }
 for(const poses of crew){
  const span=k=>Math.max(...poses.map(p=>p[k]))-Math.min(...poses.map(p=>p[k]))
  assert.ok(span('yaw')>1.2&&span('twist')>.12&&span('lean')>.02&&span('breath')>.002)
 }
 assert.ok(left&&right)
}
parked(trial.frame,trial.advance,24)
const sought=trialState()
sought.skip('lock')
sought.advance(24)
for(const [i,p] of trial.frame.car.crew.entries()){
 for(const k in p)assert.ok(Math.abs(p[k]-sought.frame.car.crew[i][k])<1e-7,k)
}
assert.ok(trial.board())
const seat=trial.advance(2)
assert.ok(seat.car.crew[0].yaw<-1&&seat.car.crew[1].yaw<-.7)
trial.advance(rideDuration()+9)
parked(trial.frame,trial.advance,24)
assert.ok(trial.leave())
trial.advance(5)
parked(trial.frame,trial.advance,24)
assert.ok(trial.board())
for(let leg=1;leg<=3;leg++){
 const frame=trial.advance(7)
 assert.equal(frame.leg,leg)
 trial.advance(drives[leg-1].duration-frame.run-.1)
 // Include the arrival, the whole waiting interval, the next belt check
 // and resumption of travel. There is no black visor at this handover.
 let prev=frame.car.crew
 for(let i=0;i<50*48;i++){
  const crew=trial.advance(1/48).car.crew
  for(const [j,q] of crew.entries()){
   for(const k of ['yaw','pitch','twist','roll','lean','breath','regrip','signal','stickSide']){
    const velocity=Math.abs(q[k]-prev[j][k])*48
    assert.ok(velocity<(k==='yaw'?3.4:k==='twist'?1:3.6),[leg,j,i,k,velocity])
   }
  }
  prev=crew
 }
 assert.equal(frame.leg,Math.min(3,leg+1))
}
const ride=rideState(plan.car)
parked(ride.frame,ride.advance,24)
const before=ride.frame.car.crew
ride.board()
for(const [i,q] of ride.frame.car.crew.entries()){
 for(const k in q)assert.ok(Math.abs(q[k]-before[i][k])<1e-7,k)
}
const step=ride.advance(boardSeconds-1.5)
assert.ok(step.car.crew[0].signal>.95&&step.car.crew[0].yaw<-1.2)
console.log('PASS seated crew before boarding, after stop, disembarkation, dwell handover and seek')
