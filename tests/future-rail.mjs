import assert from 'node:assert/strict'
import * as T from 'three'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideDuration,rideCar,rideState,traffic} from '../src/future-ride.mjs'
import {crewAt,crew} from '../src/future-crew.mjs'
import {trainAt,railway} from '../src/future-rail.mjs'
import {pack} from '../src/assemblies.mjs'

const {abs,hypot,sin,cos,min,max}=Math
const near=(a,b,eps=1e-6)=>assert.ok(abs(a-b)<eps,a+' vs '+b)
const {rail:r,car,hall,factory}=plan,c=r.crossing
const distance=(p,q)=>hypot(p.x-q.x,p.y-q.y)
const start=r.sample(0),end=r.sample(r.length)
assert.ok(start.x<c.x&&end.x>c.x)
near(end.y,factory.y+factory.length/2)
assert.ok(abs(end.x-factory.x)<factory.width/2)
let measured=0,grade=0
for(let i=1;i<r.points.length;i++){
 const p=r.points[i-1],q=r.points[i],d=distance(p,q)
 near(d,q.s-p.s,.0001)
 measured+=d
 grade=max(grade,abs(q.z-p.z)/d)
 near(q.z-futureGround(q.x,q.y),q.rise,.006)
}
near(measured,r.length,.003)
near(grade,.037)
assert.ok(grade<=.05)
assert.equal(r.piers.length,35)
for(const [i,p] of r.piers.entries()){
 const previous=r.piers[i-1]
 assert.ok(p.height>=.6&&p.height<=2)
 near(p.z-futureGround(p.x,p.y),p.height+.28)
 assert.ok(abs(p.x-c.x)>c.width/2)
 if(!previous)continue
 if(p.x>c.x&&previous.x<c.x)continue
 assert.ok(p.s-previous.s>=6&&p.s-previous.s<=10)
}
const gross=r.engine+(r.tonnes+4)*r.cars
assert.equal(r.tonnes*r.cars,120)
assert.ok(.25*r.engine*1.624>gross*((grade+.003)*1.624+.016))

// Check both approaches to the crossing and every axle on the return.
// The turn is tight enough that a car's centre follows an inner chord.
const departure=rideDuration(),intervals=new Map()
function occupies(id,p,l,w,t){
 const a=abs(cos(p.yaw)),b=abs(sin(p.yaw))
 if(abs(p.y-c.y)>2.27+.5*(a*w+b*l)||abs(p.x-c.x)>.5*(c.width+a*l+b*w))return false
 if(!intervals.has(id))intervals.set(id,[t,t])
 intervals.get(id)[1]=t
 return true
}
const stopped=traffic(departure+330),parked=rideCar(departure)
let previous,nearest=Infinity
for(let i=-Math.floor(departure*5);i<=2100*5;i++){
 const t=i/5
 if(t>330&&t<1800)continue
 const train=trainAt(plan,t),motor=train[0],moving=t<=330
 const {column,lead}=moving?traffic(t+departure):stopped
 assert.equal(train.length,7)
 if(previous&&t!==1800){
  near((motor.s-previous.s)*5,(motor.v+previous.v)/2,.0022)
  assert.ok(abs(motor.v-previous.v)<=.08/5+1e-7)
 }
 previous=motor
 let crossing=false
 for(const [j,q] of train.entries()){
  assert.ok(q.load>=0&&q.load<=1)
  if(j)near(train[j-1].s-q.s,6.6)
  for(const d of [-1.78,1.78]){
   const p=r.sample(q.s+d)
   near(hypot(p.x-q.x,p.y-q.y),abs(d),.002)
   near(p.z+.028,q.z+d*sin(q.pitch),.0014)
  }
  if(occupies(t<1800?'out':'back',q,6.2,2.68,t))crossing=true
 }
 const test=(name,p,l,w)=>{
  const gap=min(...train.map(q=>distance(q,p)))-hypot(l,w)/2-hypot(6.2,2.68)/2
  nearest=min(nearest,gap)
  // In a half-step the vehicles close by at most (4.17+2.2)*.1 m.
  assert.ok(gap>.64,name+' near train at '+t)
  if(occupies(name,p,l,w,t))assert.ok(!crossing,name+' on occupied crossing')
 }
 test('lead',lead,car.length,car.width)
 test('rear',moving?rideCar(t+departure):parked,car.length,car.width)
 for(const [k,q] of column.entries())test('excavator'+k,q,10,4)
 if(t>=0&&t<=90)for(const p of crewAt(plan,t))test(p.task,p,1,1)
}
for(const id of ['lead','rear','excavator0','excavator1','excavator2','out','back']){
 assert.ok(intervals.has(id),id+' never crossed')
}
// The last passenger car must leave before the loaded train enters.
// Check the complete occupation windows, sampled every 0.2 seconds.
assert.deepEqual(intervals.get('rear'),[-8,-6])
assert.deepEqual(intervals.get('out'),[-2.8,29.8])
assert.deepEqual(intervals.get('back'),[1913.4,1945.8])
assert.ok(intervals.get('out')[0]-intervals.get('rear')[1]>=3)
const pose=trainAt(plan,4)
near(pose[0].x,645)
near(pose[0].v,2.2)
assert.ok(pose.slice(1).every(q=>q.load===1))
assert.ok(trainAt(plan,1950).every(q=>q.load===0&&q.v<0))
assert.deepEqual(trainAt(plan,4+21600),pose)
// Eight seconds later the motor has begun the turn. At constant
// speed, the third hopper is still on the straight at 645 + 17.6 - 19.8.
const later=trainAt(plan,12)
near(later[0].s,pose[0].s+8*2.2)
near(later[3].x,642.8)
near(later[0].v,2.2)
assert.ok(later.slice(1).every(q=>q.load===1))
assert.deepEqual(trainAt(plan,12+21600),later)

// Use all four corners of the last vehicle, including the drawbar.
const [x,y]=rideState(car,4).frame.rear
function clear(t,slope){
 const p=trainAt(plan,t).at(-1)
 for(const i of [-3.36,3.36])for(const j of [-1.34,1.34]){
  const u=p.x+i*cos(p.yaw)-j*sin(p.yaw),v=p.y+i*sin(p.yaw)+j*cos(p.yaw)
  if(u-x<=slope*(v-y))return false
 }
 return true
}
const side=(hall.x+hall.radius-x)/(hall.y-hall.length/2-y)
// Repeat the original sight lines at the same chainages and at the
// original elapsed times. The wide rear-seat photograph is at 43 s.
for(const lead of [8,0])
 assert.ok(!clear(12-lead,side)&&clear(32-lead,side)&&clear(39-lead,Math.tan(Math.PI/6)*16/9))
assert.ok(clear(43,Math.tan(55*Math.PI/360)*16/9))
const kit={mesh:fn=>new T.Mesh(pack(fn))}
const line=railway(plan,kit),eye=new T.Vector3(x,y,plan.stop.z+2.47)
// The approach retaining curb ends outside the clear crossing. The
// inner edge must clear both the tractor and each loaded wagon.
let half=0
for(const o of line.root.children.slice(2))o.traverse(part=>{
 if(!part.isMesh)return
 const p=part.geometry.attributes.position
 for(let i=0;i<p.count;i++)half=max(half,abs(p.getY(i)+part.position.y))
})
for(const o of line.root.children.slice(0,2)){
 const p=o.geometry.attributes.position,west=c.x-c.width/2
 let inner=Infinity,end=-Infinity,toe=Infinity
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=abs(p.getY(i)-c.y)
  if(x<west-17||x>=west+.1)continue
  const q=r.sample(x-420+r.offset)
  if(p.getZ(i)<q.z+.045)continue
  inner=min(inner,y);end=max(end,x);toe=min(toe,x)
 }
 assert.ok(inner-half>=1.06&&end<west)
 near(r.sample(toe-420+r.offset).rise,.88,.001)
}
// The welded outer skins flex between ribs. The rim and sill remain
// on the original frustum and chips expose metal along both edges.
{
 const {position:p,normal:n,finish,surf}=line.root.children[3].geometry.attributes
 const dents=[0,0],bare=[0,0]
 for(let i=0;i<p.count;i++){
  const id=finish.getX(i)&31
  if(id!==22&&id!==23)continue
  const y=p.getY(i),z=p.getZ(i),side=+(y>0)
  near(hypot(n.getX(i),n.getY(i),n.getZ(i)),1,.00001)
  if(id===23){
   assert.ok(surf.getX(i)>.9)
   if(z>1.77||z<.82)bare[side]++
  }else if(n.getY(i)*Math.sign(y)>.83){
   const inset=.953+.339*(z-.724)/1.163-Math.abs(y)
   if(z>1.88||z<.73)near(inset,0,.00001)
   assert.ok(inset>-.007&&inset<.031)
   if(inset>.01)dents[side]++
  }
 }
 assert.ok(dents.every(count=>count>0)&&bare.every(count=>count>0))
}
// Seeking to the stop and riding the entire route must agree, regardless
// of how long the visitor spent looking around before taking the seat.
const team=crew(plan,kit),ride=rideState(car,1),mark=rideState(car,4)
ride.advance(48)
ride.sit()
for(const f of [ride.advance(.7+departure+12),mark.advance(12)]){
 team.update(eye,f,{density:3})
 for(const [i,p] of crewAt(plan,12).entries()){
  const {position}=team.root.children[i]
  near(position.x,p.x)
  near(position.y,p.y)
  near(position.z,p.z)
 }
}
for(const density of [3,1,2,3]){
 line.update(eye,{elapsed:departure+12},{density})
 line.root.updateMatrixWorld(true)
 line.root.traverseVisible(o=>{
  if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
  assert.ok(o.matrixWorld.elements.every(Number.isFinite))
 })
}
console.log('PASS freight route, axle contact, traffic windows and final view',{grade,nearest,intervals})
