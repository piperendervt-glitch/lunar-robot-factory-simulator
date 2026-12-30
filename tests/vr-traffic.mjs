// Full guided round, including both automatic departures. Use the poses
// and clocks sent to the scene, independently of the dispatch calculation.
import assert from 'node:assert/strict'
import {trialState} from '../src/trial.mjs'
import {plan} from '../src/future-plan.mjs'
import {rideDuration,yardZero} from '../src/future-ride.mjs'
import {drives} from '../src/trial-path.mjs'
import {truckAt,truckService} from '../src/future-haul.mjs'
import {trainAt} from '../src/future-rail.mjs'
import {roverAt,roverSpec,haulSpec} from '../src/future-machine-spec.mjs'
import {errandAt} from '../src/future-stages.mjs'

const {abs,cos,sin,min,max}=Math
const {length,width}=plan.car
const near=(a,b)=>assert.ok(abs(a-b)<1e-6,a+' vs '+b)
// Conservative horizontal clearance on the four separating axes.
function gap(a,b,l,w){
 const x=b.x-a.x,y=b.y-a.y,c=abs(cos(a.yaw-b.yaw)),s=abs(sin(a.yaw-b.yaw))
 const axes=(u,L,W,p,q)=>max(abs(x*cos(u)+y*sin(u))-(L+c*p+s*q)/2,
  abs(y*cos(u)-x*sin(u))-(W+s*p+c*q)/2)
 return max(axes(a.yaw,length,width,l,w),axes(b.yaw,l,w,length,width))
}
const trip=trialState(),f=trip.frame,starts=[],gaps={}
function board(){
 assert.ok(trip.board())
 trip.advance(4)
}
function dismount(){
 assert.ok(trip.leave())
 trip.advance(5)
}
function check(){
 const t=f.elapsed-yardZero,p=f.car
 function clear(kind,q,l,w){
  const d=gap(p,q,l,w)
  if(!(d>.6))assert.fail(kind+' on leg '+f.leg+' at '+f.run+' s: '+d+' m')
  gaps[kind]=min(gaps[kind]??Infinity,d)
 }
 clear('escort',f.lead,length,width)
 for(const q of plan.cars.slice(2))clear('parked',q,length,width)
 for(const q of f.column)clear('excavator',q,11,4.4)
 for(const q of trainAt(plan,t))clear('train',q,6.7,2.7)
 clear('rover',roverAt(plan,t),roverSpec.length,roverSpec.width)
 for(let i=0;i<4;i++)clear('courier',errandAt(i,f.time),2.4,2)
 clear('tanker',truckAt(plan,t),haulSpec.length,haulSpec.width)
}
const {period}=truckService(plan)
trip.skip('lock')
for(const [leg,duration] of [rideDuration(),...drives.map(d=>d.duration)].entries()){
 if(leg===0)board()
 else if(leg===1){dismount();board()}
 else{
  const now=f.elapsed
  trip.advance(48.3)
  near(f.elapsed,now+48.3)
  near(f.elapsed-f.run,starts[leg-1]+drives[leg-2].duration+45+3.2)
 }
 assert.equal(f.leg,leg)
 starts.push(f.elapsed-f.run)
 // Half a 100 ms step closes at most (4.17 + 3.5) * .05 = .384 m.
 while(f.run<duration){
  check()
  trip.advance(.1)
 }
 check()
 if(leg===1){
  // On foot the visitor may stay as long as desired. Even at the
  // turnaround there are 8 - (4.4 + 6.4)/2 = 2.6 m between bumpers.
  let closest=Infinity
  for(let s=0;s<period;s+=.25)closest=min(closest,gap(f.car,truckAt(plan,s),haulSpec.length,haulSpec.width))
  near(closest,2.6)
 }
}
// Centre lines 3.72 m apart, minus half the combined beam, 3.02 m.
near(gaps.tanker,.7)

// A delayed reboarding can line a freight train up with the return
// street. Find such a cycle, then check the next slot was reserved.
dismount()
const d=drives[1],c=plan.rail.crossing,at=d.passing(c.x,c.y),p=d.sample(at)
let cycle=1
while(trainAt(plan,starts[2]+cycle*period+at-yardZero).every(q=>gap(p,q,6.7,2.7)>.6)){
 assert.ok(++cycle<2000)
}
trip.advance(starts[1]+cycle*period-15-f.elapsed)
board()
near(f.elapsed-f.run,starts[1]+(cycle+1)*period)
trip.skip('drive')
trip.advance(.6)
dismount()
trip.advance(period)
// The return train is approaching in the slot after that stop as well.
assert.ok(trainAt(plan,starts[2]+(cycle+2)*period+at-yardZero).some(q=>
 q.v<0&&Math.hypot(q.x-c.x,q.y-c.y)<c.width))
board()
assert.equal(f.leg,2)
near(f.elapsed-f.run,starts[2]+(cycle+3)*period)
trip.advance(d.passing(350,plan.tanks.y)-f.run)
const tanker=truckAt(plan,f.elapsed-yardZero)
near(tanker.v,0)
near(tanker.service,1)
near(gap(f.car,tanker,haulSpec.length,haulSpec.width),.7)
console.log('PASS guided return traffic, minimum clearance in metres',gaps)
