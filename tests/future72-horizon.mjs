// During the approach the passenger can also look to the side. Test the
// terrain alone as a screen, without relying on vehicles or other buildings.
import assert from 'node:assert/strict'
import {plan as p,rideAt,futureGround} from '../src/future-plan.mjs'
import {suspension,localFrame} from '../src/future-suspension.mjs'
import {seatedEye} from '../src/future-car.mjs'
import {solarSteps} from '../src/future-terraces.mjs'
const {atan,cos,hypot,max,sin,tan,PI}=Math
const az=cos(100*PI/180),limit=.5*PI/180
const objects=[...p.terraces,...p.galleries,...p.terraceCranes,p.terraceTower,
 ...p.terraceDishes,...solarSteps(p.terraceSolar),...p.terraceTanks,...p.terraceRacks]
const top=[]
for(const q of objects){
 const z=q.z+q.height+(q.extra||0)
 const south=q.y-q.length/2,north=q.y+q.length/2
 for(const x of [q.x-q.width/2,q.x,q.x+q.width/2]){
  for(const y of [south,north])top.push({x,y,z,q})
  if(q.hangar)top.push({x:q.x+Math.sign(x-q.x)*(q.width/2+2),y:south-10,z,q})
  if(q.tier===2&&q.height>=35)top.push({x,y:south-8.5,z:z-12,q})
 }
}
// Four-metre spans including both valve actuators. Check the shoulder
// over the same route interval and viewing angles as the rooftops.
for(const q of p.feed)for(const dy of [-.75,.75]){
 for(const dx of [-.36,.36])top.push({x:q.x+dx,y:q.y+dy,z:q.h+(q.valve?.9:.36),q,feed:true})
}
let checked=0,largest=-Infinity,where
function test(eye,s){
 const a=cos(eye.yaw),b=sin(eye.yaw)
 for(const point of top){
  const dx=point.x-eye.x,dy=point.y-eye.y,d=hypot(dx,dy)
  if(a*dx+b*dy<az*d)continue
  checked++
  const angle=atan((point.z-eye.z)/d)
  // Once a ray is fully occulted, a taller intervening ridge could
  // only decrease the elevation difference. Keep scanning partials.
  const slope=tan(angle)
  const x=dx/d,y=dy/d
  let horizon=-Infinity
  for(let r=3;r<d-3;r+=3){
   horizon=max(horizon,(futureGround(eye.x+x*r,eye.y+y*r)-eye.z)/r)
   if(horizon>=slope)break
  }
  const up=angle-atan(horizon)
  if(point.feed&&a*dx+b*dy>=cos(PI/6)*d)assert.ok(up<0)
  if(up>largest){largest=up;where={s,eye,point}}
 }
}
for(let s=40;s<=690;s+=.5){
 const car=suspension(s,false),seat=localFrame(car)(...seatedEye(p.car,car,2))
 test({...seat,yaw:car.yaw},s)
 const centre=rideAt(s)
 test({...centre,z:centre.z+2.47},s)
}
assert.ok(checked>10000)
assert.ok(largest<=limit,JSON.stringify({degrees:largest*180/PI,...where}))
console.log('PASS 100 degree side view', {checked,degrees:max(0,largest)*180/PI,s:where.s,x:where.point.x,y:where.point.y})
