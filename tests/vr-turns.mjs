// Heading, steering and wheel paths must agree after seeking as well
// as while rolling through a curve. No camera, renderer or clock state.
import assert from 'node:assert/strict'
import {plan,rideAt} from '../src/future-plan.mjs'
import {rideCar,rideDuration} from '../src/future-ride.mjs'
import {drives} from '../src/trial-path.mjs'
import {localFrame} from '../src/future-suspension.mjs'
import {readFileSync} from 'node:fs'
import {vorbisSeconds} from '../tools/voice-length.mjs'

const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const approach={line:plan.route,car:rideCar,duration:rideDuration()}
let previous,rate=0
for(const {line,car,duration} of [approach,...drives]){
 const start=car(0)
 if(previous)for(const key of ['x','y','z','pitch','yaw','roll','s','left','right','steer'])near(previous[key],start[key])
 // Three closed-form checks per bend: tangent, signed curvature, and
 // outer and inner wheel travel about a common centre of rotation.
 const h=.001
 for(let i=1;i<line.length-1;i++){
  const p=line[i],a=rideAt(p.s-h,line),b=rideAt(p.s+h,line)
  near(Math.hypot(b.x-a.x,b.y-a.y)/(2*h),1,.002)
  near(Math.sin(Math.atan2(b.y-a.y,b.x-a.x)-p.yaw),0,.0001)
  near((b.yaw-a.yaw)/(2*h),p.curvature,.0002)
  near(b.curvature,a.curvature,.0005)
  for(const side of [-1,1]){
   const key=side>0?'left':'right'
   near((b[key]-a[key])/(2*h),Math.hypot(1-side*1.075*p.curvature,1.55*p.curvature),.002)
  }
 }
 const snapshot=car(duration*.47)
 let last=0
 for(let i=0;i<duration*4;i++){
  const p=car(i/4),yawRate=p.curvature*p.v
  rate=Math.max(rate,Math.abs(yawRate-last)*4)
  last=yawRate
  for(const [j,[x,y]] of plan.car.wheels.entries()){
   const w=p.wheels[j]
   near(w.steering,Math.atan2(x*p.curvature,1-y*p.curvature))
   near(w.offset+p.s,y>0?p.left:p.right)
  }
 }
 previous=car(duration)
 assert.deepEqual(car(duration*.47).wheels,snapshot.wheels)
}
assert.ok(rate<.75,rate)
const d=drives[0],cue=d.cues.find(c=>c.id==='tour-driver')
for(const lang of ['ja','en']){
 const seconds=vorbisSeconds(readFileSync('src/audio/trial/'+lang+'/tour-driver.ogg'))
 for(const t of [cue.t,cue.t+seconds]){
  const p=d.car(t),eye=localFrame(p)(...plan.car.seats[2])
  near(p.v,0)
  near(p.y,-1850,.26)
  // Survey points are 4 m apart. Half a step at 40 m spans 2.9 degrees.
  const rail=plan.driver.track.reduce((a,b)=>Math.abs(a.y-eye.y)<Math.abs(b.y-eye.y)?a:b)
  near(p.yaw-Math.atan2(rail.y-eye.y,rail.x-eye.x),Math.PI/2,3*Math.PI/180)
 }
}
console.log('PASS guided ride, peak yaw acceleration over 250 ms',rate)
