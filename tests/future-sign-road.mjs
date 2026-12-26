import assert from 'node:assert/strict'
import {roadside} from '../src/future-sign-road.mjs'
import {plan,rideAt,futureGround} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'

const {abs,min,max,sin,cos,hypot}=Math
const near=(a,b)=>assert.ok(abs(a-b)<1e-7,a+' vs '+b)
const boards=roadside(plan,rideAt,futureGround),sun=lunarSky(plan.utc)
assert.equal(boards.length,2+2*Math.floor((plan.length-plan.road.threshold)/100))
for(const side of [-1,1]){
 const marks=boards.filter(b=>b.side===side&&b.key.startsWith('post'))
 assert.deepEqual(marks.map(q=>q.metres),[100,200,300,400,500,600,700,800,900])
}
function gap({x,y},line){
 let nearest=Infinity
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],u=b.x-a.x,v=b.y-a.y
  const k=max(0,min(1,((x-a.x)*u+(y-a.y)*v)/(u*u+v*v)))
  nearest=min(nearest,hypot(x-a.x-k*u,y-a.y-k*v))
 }
 return nearest
}
function lit(x,y,z){
 // Include the Sun's lower limb. Sample the near bank every 12.5 cm,
 // then the surveyed ground out to the last visible terrain ring.
 const lower=sun.z-.00463
 for(let d=.125;d<=6400;d+=d<25?.125:d<140?.5:d<600?2:8){
  const a=x+d*sun.x,b=y+d*sun.y,beam=z+d*lower
  assert.ok(beam>futureGround(a,b))
  for(const q of [plan.factory,...plan.stages,...plan.homes,...plan.greenhouses,...plan.shops,plan.hall]){
   if(abs(a-q.x)<=q.width/2&&abs(b-q.y)<=q.length/2)assert.ok(beam>q.z+(q.height||14))
  }
 }
}
for(const b of boards){
 const {x,y,z,s,w,h,metres,side,yaw,feet}=b,p=rideAt(s),u=cos(yaw),v=sin(yaw)
 const post=b.key.startsWith('post')
 assert.equal(feet.length,post?1:4)
 near((y-p.y)*cos(p.yaw)-(x-p.x)*sin(p.yaw),side*(post?4.15:5))
 near((x-p.x)*cos(p.yaw)+(y-p.y)*sin(p.yaw),0)
 near(metres,post?s-plan.road.threshold:plan.length-s)
 near(z+(post?h/2:-h/2),futureGround(x,y)+(post?1.1:1))
 const approach=rideAt(s-10),dx=approach.x-x,dy=approach.y-y
 assert.ok((dx*u+dy*v)/hypot(dx,dy)>.95)
 if(!post)assert.ok(u*sun.x+v*sun.y>.55)
 for(const foot of feet){
  near(foot.z,futureGround(foot.x,foot.y))
  near(foot.x,x-v*foot.u+u*foot.v)
  near(foot.y,y+u*foot.u+v*foot.v)
  assert.ok(foot.z+.2<z-h/2)
 }
 for(const edge of [-w/2,w/2]){
  const a=x-v*edge,b=y+u*edge
  if(!post)lit(a,b,z-h/2)
  // A 40 cm allowance fore and aft includes both triangular braces.
  for(const r of [-.4,.4]){
   const corner={x:a+u*r,y:b+v*r}
   assert.ok(gap(corner,plan.route)>plan.car.width/2+1.5)
   assert.ok(gap(corner,plan.rail.points)>4)
   assert.ok(gap(corner,plan.roads[1])>5)
  }
 }
}
console.log('PASS roadside bearings, setbacks, distances and light paths',boards.length)
