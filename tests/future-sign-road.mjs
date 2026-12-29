import assert from 'node:assert/strict'
import {roadside} from '../src/future-sign-road.mjs'
import {plan,rideAt,futureGround} from '../src/future-plan.mjs'

const {abs,min,max,sin,cos,hypot}=Math
const near=(a,b)=>assert.ok(abs(a-b)<1e-7,a+' vs '+b)
const boards=roadside(plan,rideAt,futureGround)
const posts=boards.filter(b=>b.key.startsWith('post')),paved=plan.track.at(-1).s
// Mileposts on both sides of the soil road, then named boards.
assert.deepEqual(boards.filter(b=>!posts.includes(b)).map(b=>b.key),
 ['road70','road230',...plan.stages.map(p=>'site'+p.stage),'lookout'])
for(const side of [-1,1])assert.deepEqual(posts.filter(b=>b.side===side).map(q=>q.metres),[100,200,300])
assert.ok(posts.every(b=>b.s<paved))
function gap({x,y},line){
 let nearest=Infinity
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],u=b.x-a.x,v=b.y-a.y
  const k=max(0,min(1,((x-a.x)*u+(y-a.y)*v)/(u*u+v*v)))
  nearest=min(nearest,hypot(x-a.x-k*u,y-a.y-k*v))
 }
 return nearest
}
for(const b of boards){
 const {x,y,z,s,w,h,metres,side,yaw,feet}=b,u=cos(yaw),v=sin(yaw)
 const post=posts.includes(b),site=b.key.startsWith('site')
 // The plate faces a passenger who is still on the way to it.
 let near0=Infinity,at
 for(let k=0;k<=plan.length;k+=.5){const q=rideAt(k),d=hypot(q.x-x,q.y-y);if(d<near0){near0=d;at=k}}
 const approach=rideAt(max(0,at-(site?14:10))),dx=approach.x-x,dy=approach.y-y
 assert.ok((dx*u+dy*v)/hypot(dx,dy)>(site?.5:.8),b.key+' '+(dx*u+dy*v)/hypot(dx,dy))
 assert.ok(near0<21,b.key+' at '+near0)
 if(s!==undefined){
  const p=rideAt(s)
  assert.equal(feet.length,post?1:4)
  near((y-p.y)*cos(p.yaw)-(x-p.x)*sin(p.yaw),side*(post?4.15:5))
  near((x-p.x)*cos(p.yaw)+(y-p.y)*sin(p.yaw),0)
  near(metres,post?s-plan.road.threshold:paved+plan.track.at(-1).x-plan.stop.x-s)
  near(z+(post?h/2:-h/2),futureGround(x,y)+(post?1.1:1))
 }else assert.equal(feet.length,2)
 // Lit at any hour and on any date: a strip under the hood of each.
 if(!post)assert.ok(b.cd>=1000&&b.duty>0)
 for(const foot of feet){
  assert.ok(abs(foot.z-futureGround(foot.x,foot.y))<.03,b.key+' foot')
  near(foot.x,x-v*foot.u+u*foot.v)
  near(foot.y,y+u*foot.u+v*foot.v)
  assert.ok(foot.z+.2<z-h/2)
 }
 // A site's board stands on the edge of its own platform.
 if(site){
  const p=plan.stages[+b.key.slice(4)-1]
  assert.ok(abs(x-p.x)<p.width/2&&abs(y-p.y)<p.length/2)
  continue
 }
 for(const edge of [-w/2,w/2]){
  const a=x-v*edge,c=y+u*edge
  // A 40 cm allowance fore and aft includes both triangular braces.
  for(const r of [-.4,.4]){
   const corner={x:a+u*r,y:c+v*r}
   assert.ok(gap(corner,plan.route)>plan.car.width/2+1.5)
   assert.ok(gap(corner,plan.rail.points)>4)
   assert.ok(gap(corner,plan.roads[1])>5)
  }
 }
}
console.log('PASS roadside bearings, setbacks, distances and light paths',boards.length)
