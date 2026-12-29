// Static site clearances. Coordinates are metres. A rounded box consists
// of a core and a sphere of radius r. Crop its bottom and top to make a
// flat-ended cylinder, or just its bottom for a semicircular roof.
import assert from 'node:assert/strict'
import {plan as p,futureGround} from '../src/future-plan.mjs'
import {hoist} from '../src/future-machines.mjs'
import {armAt} from '../src/future-weld.mjs'
const {abs,max,min,sqrt,sin,cos,hypot,ceil,PI}=Math
const solids=[],errors=new Set()
function add(owner,q,w,l,h,r=0,low=q.z,high=q.z+h){
 const part={owner,x:q.x,y:q.y,w,l,r,z:q.z,top:q.z+h,low,high,left:q.x-w-r,right:q.x+w+r}
 assert.ok([part.left,part.low,part.high].every(Number.isFinite),owner.name)
 solids.push(part)
}
const sphere=(o,q,r)=>add(o,q,0,0,0,r,q.z-r,q.z+r)
const post=(o,q,r,h)=>add(o,q,0,0,h,r)
const at=(p,z)=>({x:p.x,y:p.y,z})
const item=(name,q,kind='solid')=>({name,q,kind})
function boxes(name,items,width,length,height){
 for(const [i,q] of items.entries())add(item(name+i,q),q,width??q.width/2,length??q.length/2,height??q.height)
}
const buildings=[p.hall,...p.homes,...p.greenhouses]
for(const [i,q] of buildings.entries()){
 const r=q.radius
 add(item('shell'+i,q,'shell'),q,0,q.length/2-r,q.wall,r,q.z,q.z+q.height)
}
boxes('factory',[p.factory])
boxes('terrace',p.terraces)
boxes('gantry',p.terraceCranes)
boxes('solar', [p.terraceSolar])
const feed=item('roadside supply',p.feed)
for(const [i,q] of p.feed.entries()){
 add(feed,q,.36,.75,q.h-q.z+.9)
 if(!i)continue
 const a=p.feed[i-1],x=(a.x+q.x)/2,z=min(a.z,q.z)
 add(feed,{x,y:q.y,z},(q.x-a.x)/2,.62,max(a.h,q.h)-z+.36)
 for(let k=0;k<=16;k++)for(const dy of [-.54,0,.54]){
  const f=k/16,bed=futureGround(a.x+f*(q.x-a.x),q.y+dy)
  assert.ok(a.h+f*(q.h-a.h)-bed>.2)
 }
}
boxes('tank row',p.terraceTanks)
boxes('dish',p.terraceDishes)
for(const [i,q] of p.terraceRacks.entries()){
 const o=item('rack'+i,q)
 add(o,q,q.width/2,q.length/2,q.height)
 for(const s of [-1,1]){
  const x=q.x+s*(q.width/2-1),z=futureGround(x,q.y)
  assert.ok(q.z>z)
  post(o,{x,y:q.y,z},.72,q.z-z)
 }
}
for(const [i,g] of p.galleries.entries()){
 assert.ok(g.span>=30&&g.span<=60)
 const o=item('gallery'+i,g),n=ceil(g.span*2)
 for(let j=0;j<=n;j++)post(o,{x:g.a.x+(g.b.x-g.a.x)*j/n,y:g.a.y+(g.b.y-g.a.y)*j/n,z:g.z},2.4,g.height)
 for(const a of [g.a,g.b]){
  add(o,{x:a.x,y:a.y+g.reach/2,z:g.z},2,g.reach/2,g.height)
 }
}
boxes('stage',p.stages,undefined,undefined,12)
boxes('tank yard',[p.tanks],16,12,16)
boxes('comms',[p.comms],5,5,45)
boxes('airlock',[p.airlock],p.airlock.length/2,p.airlock.diameter/2,p.airlock.diameter)
for(const [i,q] of p.lamps.entries()){
 const o=item('lamp'+i,q)
 post(o,q,1.04,.45)
 post(o,q,.67,q.height)
 post(o,at(q,q.z+q.height-6.3),2.49,6.4)
}
for(const [i,q] of p.hubs.entries()){
 const o=item('hub'+i,q,'hub'),z=futureGround(q.x,q.y)
 post(o,at(q,z),1.712,q.z-z)
 post(o,at(q,q.z-2.19),2.64,.4)
 post(o,at(q,q.z-1.79),3.17,3.9)
 post(o,at(q,q.z+2.11),2.23,.51)
 // The door and access platform must be on a free side of the junction.
 const lock=item('lock'+i,q,'lock')
 // Begin just outside the 3.17 m wall. The 1.389 m bore widens
 // at the door flange, followed by the 2.49 m wide landing.
 for(let d=3.25;d<=6;d+=.25){
  const a={x:q.x+d*sin(q.lockYaw),y:q.y-d*cos(q.lockYaw),z:q.z-1.74}
  post(lock,a,d<4.25?1.4:d<4.75?1.45:1.26,3.1)
  if(d===6)post(lock,at(a,z),.54,q.z-z)
 }
}
for(const [i,q] of p.supports.entries()){
 assert.ok(q.z-q.base>1.39)
 post(item('support'+i,q,'post'),at(q,q.base),.98,q.z-q.base-1.16)
}
// The tubes include the flanges, sill and window hoods in the radius.
// Sample every 25 cm and enlarge the spheres to bridge adjacent samples.
let cover=Infinity
for(const [i,q] of p.links.entries()){
 const o=item('tube'+i,q,'tube'),n=ceil(q.length*4)
 const dx=(q.b.x-q.a.x)/q.length,dy=(q.b.y-q.a.y)/q.length,dz=(q.b.z-q.a.z)/q.length
 const w=hypot(dx,dy),r=1.72
 for(let j=0;j<=n;j++){
  const v=q.at(j/n)
  sphere(o,v,hypot(r,.125))
  // Check below and on both sides, including the uphill side of slopes.
  for(let k=0;k<=16;k++){
   const x=r*cos(k*PI/16),y=r*sin(k*PI/16)
   const g=futureGround(v.x+(dx*dz*y-dy*x)/w,v.y+(dy*dz*y+dx*x)/w)
   cover=min(cover,v.z-w*y-g)
  }
 }
}
assert.ok(cover>0,'tube buried by '+(-cover)+' m')
// Include vehicle loads, the crane counterweight and the working boom.
// The moving excavators and tanker are checked against each other in
// future72b. Their lane is kept clear over the full width below.
boxes('parked car',p.cars.slice(2),p.car.length/2,p.car.width/2,p.car.height)
boxes('digger',p.excavators.filter(q=>!q.moving&&!q.service),3.4,5,5)
// Both kinds stand across the X axis of the plan.
assert.ok([...p.carriers,...p.pavers].every(q=>abs(cos(q.yaw))<1e-9))
boxes('carrier',p.carriers,6.03,4.65,9.06)
boxes('paver',p.pavers,2.65,5.22,4.5)
boxes('tool',p.heads.filter(q=>q.onArm==null),1.5,1.5,1.6)
for(const [i,q] of p.rovers.entries()){
 const s=i?0:3.6
 add(item('rover'+i,q),{...q,y:q.y-s/2},q.width/2,q.length/2+s/2,q.height)
}
for(const [i,q] of p.cranes.entries()){
 const o=item('crane'+i,q)
 add(o,q,4.2,3.2,8.2)
 const a=q.target?Math.atan2(q.target.y-q.y,q.target.x-q.x):q.yaw
 const reach=q.target?hoist(q,0).reach:q.arm*cos(q.parkAngle)
 const rise=sqrt(q.arm**2-reach**2)
 for(let j=0;j<=100;j++){
  const u=j/100
  sphere(o,{x:q.x+reach*u*cos(a),y:q.y+reach*u*sin(a),z:q.z+q.pin+rise*u},1.01)
 }
 for(let j=0;j<=8;j++){
  const d=2+j*.5
  post(o,{x:q.x-d*cos(a),y:q.y-d*sin(a),z:q.z+2.5},1.7,3)
 }
}
const w=p.welder,cart=item('welder',w)
add(cart,w,1.65,2.42,2.61)
for(const t of [0,PI/.74,3*PI/.74]){
 const {shoulder,elbow}=armAt(w,t)
 let y=w.y+1.75,z=w.z+1.934
 for(const a of [shoulder,elbow]){
  for(let i=0;i<20;i++){
   y+=3.95*cos(a)/20
   z+=3.95*sin(a)/20
   sphere(cart,{x:w.x,y,z},.39)
  }
 }
}
for(const [i,line] of p.roads.entries()){
 const o=item('road'+i,line,'road')
 for(let j=1;j<line.length;j++){
  const a=line[j-1],b=line[j]
  if(!i){
   // On soil a passing place, on the paving half the car and 0.9 m.
   post(o,b,hypot(b.s>p.track.at(-1).s?2.22:3.2,(b.s-a.s)/2),3)
   continue
  }
  // Straight surveyed roads. Keep at least four metres of headroom.
  const dx=abs(a.x-b.x)/2,dy=abs(a.y-b.y)/2
  if(p.street.includes(line)&&min(dx,dy)>1e-6){
   post(o,{...b,z:min(a.z,b.z)},hypot(p.road.width/2,(b.s-a.s)/2),4)
   continue
  }
  assert.ok(min(dx,dy)<1e-6)
  const half=p.road.width/2
  add(o,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:min(a.z,b.z)},dx||half,dy||half,4+abs(a.z-b.z))
 }
}
const train=item('track',p.rail,'rail')
for(const a of p.rail.points)post(train,at(a,a.z-a.rise),1.73,4+a.rise)
// Intended contacts are local. A connection to one shell does not
// exempt any other part of the same pipe or any other shell.
function touches(a,b){
 const q=a.owner.q,r=b.owner.q,k=a.owner.kind,j=b.owner.kind
 if(k==='tube'){
  const end=[q.a,q.b]
  if(j==='shell')return end.some(v=>abs(abs(v.x-r.x)-r.radius)<.31&&abs(v.y-r.y)<=r.length/2-r.radius&&abs(v.x-a.x)<2.1)
  if(j==='hub')return end.includes(r)
  if(j==='tube')return end.some(v=>(v===r.a||v===r.b)&&hypot(v.x-a.x,v.y-a.y)<3.2)
  if(j==='post'){
   const s=hypot(q.a.x-r.x,q.a.y-r.y,q.a.z-r.z)
   const v=q.at(s/q.length)
   return s<=q.length&&hypot(v.x-r.x,v.y-r.y,v.z-r.z)<1e-5
  }
  if(r===w)return hypot(w.seam.x-b.x,w.seam.y-b.y,w.seam.z-b.z)<2.3
 }
 if(k==='lock'&&j==='hub')return q===r
 if(k==='road'){
  if(j==='road')return true
  if(r.transit&&q===p.roads[3])return abs(r.x-a.x)<.01&&r.width+2<=p.road.width
  if(r===p.airlock)return q===p.route&&abs(a.y-r.y)<.35
  if(j==='rail'){
   const c=p.rail.crossing,g=p.rail.gate
   if(abs(b.y-g.y)<p.road.width/2+1.74&&abs(b.x-g.x)<.1&&abs(b.z-g.z)<.3)return true
   return abs(b.x-c.x)<c.width/2&&abs(b.y-c.y)<.01&&abs(b.z-(p.stop.z-.034*min(4,max(0,b.x-643))))<.01
  }
 }
 if(k==='rail'&&r===p.factory)return abs(a.y-(r.y+r.length/2))<1.74
 return false
}
solids.sort((a,b)=>a.left-b.left)
for(const [i,a] of solids.entries())for(let j=i+1;j<solids.length&&solids[j].left<a.right;j++){
 const b=solids[j]
 if(a.owner===b.owner||a.high<=b.low||b.high<=a.low)continue
 const y=max(0,abs(a.y-b.y)-a.l-b.l),r=a.r+b.r
 if(y>r)continue
 const x=max(0,abs(a.x-b.x)-a.w-b.w),z=max(0,a.z-b.top,b.z-a.top)
 if(r?x*x+y*y+z*z>=r*r:abs(a.y-b.y)>=a.l+b.l)continue
 if(touches(a,b)||touches(b,a))continue
 if(process.env.WHERE)console.log(a.owner.name,b.owner.name,a.x,a.y,a.z,b.x,b.y,b.z)
 errors.add([a.owner.name,b.owner.name].sort().join(' / '))
}
assert.deepEqual([...errors],[])
console.log('PASS exterior clearances across shelters, passages, lamp posts, parked machinery and traffic corridors')

