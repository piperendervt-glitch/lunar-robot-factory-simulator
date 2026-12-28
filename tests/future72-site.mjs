import assert from 'node:assert/strict'
import {plan as p,rideAt,futureGround as floor,cleared} from '../src/future-plan.mjs'
import {ground} from '../src/terrain.mjs'
import {natural} from '../src/future-relief.mjs'
import {surveyed} from '../src/lola.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {rideCar,reach} from '../src/future-ride.mjs'
import {lookout} from '../src/future-growth.mjs'
import {stationSeat} from './helpers/station.mjs'
import './future72-horizon.mjs'
import './future72g-links.mjs'

const {abs,cos,sin,atan,atan2,hypot,max,PI}=Math,deg=180/PI
const near=(a,b,tol=1e-6)=>assert.ok(abs(a-b)<=tol,[a,b,tol].join(' '))
const shells=[p.hall,...p.homes,...p.greenhouses]
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const {airlock,stop,route}=p
const street=p.roads[1],door=airlock.x+airlock.length/2
assert.equal(p.road.threshold,airlock.length/2)
assert.equal(p.road.width,9)
assert.equal(p.road.swath,4)
near(rideAt(p.road.threshold).x,door,.01)
near(rideAt(p.length).z,lookout.top,.02)
assert.ok(rideAt(p.length).z-p.stages[3].z>17)
near(stop.x,p.hall.x)
const range=p.hall.y-stop.y-p.hall.length/2
assert.ok(range>=90&&range<=120)
const eyeHeight=p.car.seats[2][2]
assert.ok(atan((p.hall.z+p.hall.height-stop.z-eyeHeight)/(range+p.hall.radius))*deg>=15)
assert.ok(stop.y-street[0].y>=60&&stop.y-street[0].y<=100)
near(street[0].y,p.factory.y+p.factory.length/2)
near(street[0].x,p.factory.x)
assert.ok(street[0].x-stop.x>p.road.width)
near(street.at(-1).z,p.transport[0][0].z)
assert.ok(p.length>=1000&&p.length<=1150)
const slopes={shells:0,pads:0,stages:0,factory:0,ungraded:0,road:0,climb:0}
function footprint(item,name){
 const w=(item.width||item.diameter)/2,l=(item.length||item.diameter)/2
 for(let i=-w;i<=w;i+=2)for(let j=-l;j<=l;j+=2){
  if(name==='pads'&&hypot(i,j)>w)continue
  const x=item.x+i,y=item.y+j
  assert.ok(surveyed(x,y))
  near(floor(x,y),item.z)
  const grade=hypot(ground(x+1,y)-ground(x-1,y),ground(x,y+1)-ground(x,y-1))/2
  slopes[name]=max(slopes[name],atan(grade)*deg)
 }
}
for(const [i,s] of shells.entries()){
 footprint(s,'shells')
 for(const t of shells.slice(i+1)){
  assert.ok(abs(s.x-t.x)>(s.width+t.width)/2||abs(s.y-t.y)>(s.length+t.length)/2)
 }
}
footprint(p.factory,'factory')
for(const q of p.stages)footprint(q,'stages')
for(const [i,s] of p.pads.entries()){
 footprint(s,'pads')
 if(i===1||i===3)near(distance(s,p.pads[i===3?1:0]),500)
 const r=distance(s,p.hall)
 assert.ok(i===2?r>=600&&r<=800:r>=2000&&r<=3000)
 for(let a=0;a<2*PI;a+=.05)near(floor(s.x+s.bermRadius*cos(a),s.y+s.bermRadius*sin(a)),s.z)
}
for(const list of [p.towers,p.stages,p.shops,p.cranes,p.carriers,p.pavers,p.excavators,p.rovers,p.heads.slice(1),p.cars.slice(1)]){
 for(const t of list){
  assert.ok(surveyed(t.x,t.y))
  near(floor(t.x,t.y),t.z,.002)
 }
}
for(const t of p.cranes.filter(t=>t.target)){
 const reach=distance(t,t.target)
 assert.ok(hypot(reach,t.target.z-t.z-t.pin)<t.arm)
 assert.ok(1.5*t.load*reach<(t.mass+t.ballast)*t.counter)
}
assert.equal(p.heads[0],p.cranes[p.heads[0].onArm].target)
for(let y=stop.y;y>=street[0].y;y--)near(floor(stop.x,y),stop.z,.012)
for(const line of p.roads){
 for(const [i,b] of line.entries()){
  if(i){
   const a=line[i-1],ds=b.s-a.s
   near(hypot(b.x-a.x,b.y-a.y),ds,line===route?.01:.0001)
   const grade=atan(abs(b.z-a.z)/ds)*deg
   slopes.road=max(slopes.road,grade)
   if(line===street)slopes.climb=max(slopes.climb,grade)
   slopes.ungraded=max(slopes.ungraded,atan(abs(ground(b.x,b.y)-ground(a.x,a.y))/ds)*deg)
  }
  for(const d of line===route?[0]:[-4.5,0,4.5]){
   const x=b.x-d*sin(b.yaw),y=b.y+d*cos(b.yaw)
   assert.ok(surveyed(x,y)&&cleared(x,y))
   if(line===route&&b.s<p.road.threshold)assert.ok(floor(x,y)<b.z)
   // Slabs of two streets overlap where they join, a kerb of 6 cm at most.
   else near(floor(x,y),b.z,.06)
  }
 }
}
assert.ok(slopes.road<=10&&slopes.climb<=10)
// Four contact points at a quarter metre of forward travel. Compare
// the car to the fitted plane, not an artificially level carriageway.
let maxGap=0,roll=0,pitch=0,acceleration=0,trailCut=0,lip=0
let first,second
for(let s=12;s<=p.length;s+=.25){
 const q=rideAt(s),c=cos(q.yaw),d=sin(q.yaw)
 const heights=[-1,1].flatMap(i=>[-1,1].map(j=>{
  const x=q.x+i*1.55*c-j*1.075*d,y=q.y+i*1.55*d+j*1.075*c
  return floor(x,y)
 }))
 const [a,b,e,f]=heights,z=(a+b+e+f)/4
 maxGap=max(maxGap,abs(a-b-e+f)/4)
 roll=max(roll,atan(abs(a-b+e-f)/4.3)*deg)
 pitch=max(pitch,atan(abs(a+b-e-f)/6.2)*deg)
 // At the speed of the tour. The slab begins 12 mm above the soil at
 // x = 696 m, a lip that the tyres take up.
 if(first!==undefined){
  const bump=z-2*second+first
  if(abs(q.x-695)<5)lip=max(lip,abs(bump)*2)
  else acceleration=max(acceleration,abs(bump)*(rideCar(reach(s-.25)).v/.25)**2)
 }
 first=second;second=z
 if(s<30||s>p.track.at(-1).s-30)continue
 for(let offset=-3;offset<=3;offset+=.5){
  const x=q.x-d*offset,y=q.y+c*offset
  trailCut=max(trailCut,abs(floor(x,y)-natural(x,y)))
 }
}
assert.ok(roll<=8&&pitch<=10&&acceleration<1.4&&lip<.018&&trailCut<=.5&&maxGap<.05,
 JSON.stringify({roll,pitch,acceleration,lip,trailCut,maxGap}))
near(p.driver.track.at(-1).s,3200)
for(const [i,t] of p.driver.track.entries()){
 assert.ok(surveyed(t.x,t.y)&&t.z>floor(t.x,t.y))
 if(i){
  const a=p.driver.track[i-1]
  near(hypot(t.x-a.x,t.y-a.y,t.z-a.z),t.s-a.s,.002)
 }
}

// Sight lines through the actual terrain. The 60 degree test is centred
// on the vehicle heading. No visibility switch depends on camera angles.
function screened(eye,target){
 const n=Math.ceil(distance(eye,target)/2)
 for(let i=1;i<n;i++){
  const t=i/n,x=eye.x+t*(target.x-eye.x),y=eye.y+t*(target.y-eye.y)
  if(floor(x,y)>(1-t)*(eye.z+eyeHeight)+t*(target.z+target.height))return true
 }
 return false
}
const views=[...p.terraces,p.terraceTower,...p.terraceDishes,p.terraceSolar,...p.terraceCranes,...p.galleries,...p.terraceTanks,...p.terraceRacks]
for(const q of p.terraces){
 assert.equal(q.width%6,0)
 for(let x=q.x-q.width/2+3;x<q.x+q.width/2;x+=6){
  for(const y of [q.y-q.length/2,q.y,q.y+q.length/2-1]){
   near(floor(x,y),q.z)
   assert.ok(cleared(x,y))
  }
 }
}
assert.ok(p.terraceSolar.rows*2<=p.terraceSolar.length)
assert.ok(p.terraceSolar.columns*2<=p.terraceSolar.width)
assert.ok(!screened(stop,p.hall))
assert.ok(!screened(stop,p.homes.find(s=>s.building)))
const sun=lunarSky(p.utc)
near(sun.el*deg,1.463645,.001)
near(sun.az*deg,98.522602,.001)
// Central plane between the boarding contour and rail transition.
const gx=(floor(633,-2200)-floor(631,-2200))/2
const gy=(floor(632,-2199)-floor(632,-2201))/2
near(atan(hypot(gx,gy))*deg,3)
near(atan2(-gx,-gy)*deg,sun.az*deg)
near(136000*(sun.z-gx*sun.x-gy*sun.y)/hypot(gx,gy,1),10584.407,.001)
near(1/Math.tan(sun.el+PI/60),12.810118,.000001)
near(136000*sun.z,3473.800,.001)
for(let d=1;d<=1000;d+=2){
 assert.ok(floor(door+sun.x*d,airlock.y+sun.y*d)<airlock.z+sun.z*d)
}
// Follow direct rays from 25 mm above the ground behind the stopped
// car. Check both geometric occluders at the old lay-by: the climbing
// road's bank and the north-east corner of the shed.
for(let j=0;j<=30;j++)for(let i=-4;i<=7;i++){
 const x=stop.x+i,y=stop.y+j,z=floor(x,y)+.025
 const along=(p.factory.y+p.factory.length/2-y)/sun.y
 assert.ok(x+along*sun.x>p.factory.x+p.factory.width/2)
 for(let d=.5;d<6000;d+=d>200?10:.5){
  assert.ok(floor(x+sun.x*d,y+sun.y*d)<z+sun.z*d)
 }
}

// How tall would a landed vehicle need to be for its tip to clear this
// horizon? Ignore anything within the new graded pad and ignore curvature.
function minimumHeight(x,y,step,withShells){
 const d=hypot(x-stop.x,y-stop.y),eye=stop.z+eyeHeight,z=ground(x,y)
 let required=0
 for(let r=step;r<d-100;r+=step){
  const u=r/d,a=stop.x+(x-stop.x)*u,b=stop.y+(y-stop.y)*u
  let top=floor(a,b)
  if(withShells&&abs(a-p.hall.x)<190&&abs(b-p.hall.y)<185){
   for(const o of shells){
    const end=max(0,abs(b-o.y)-o.length/2+o.radius)
    const h2=o.radius**2-(a-o.x)**2-end**2
    if(h2>0)top=max(top,o.z+o.wall+Math.sqrt(h2))
   }
  }
  if(withShells&&b> -2110&&b< -1850)for(const q of views){
   if(abs(a-q.x)<=q.width/2&&abs(b-q.y)<=q.length/2)top=max(top,q.z+q.height)
  }
  required=max(required,eye+(top-eye)/u-z)
  if(required>420)break
 }
 return required
}
const landing=p.pads.map(q=>Math.round(minimumHeight(q.x,q.y,2,true)))
assert.ok(landing.every((h,i)=>i===2?h<p.lander.height:h>p.lander.height))
// Preserve both original sight lines, even below the upper-storey
// roofs. Test the first intersection with each footprint analytically
// from the actual passenger seat, not only the 2 m horizon samples.
const [ox,oy,oz]=stationSeat,observer={x:ox,y:oy,z:oz}
let rayClearance=Infinity
for(const target of [p.pads[p.lander.pad],p.lander])for(const q of views){
 let lo=0,hi=1
 for(const [key,span] of [['x',q.width],['y',q.length]]){
  const d=target[key]-observer[key],r=q[key]-observer[key]
  lo=max(lo,r/d-span/(2*abs(d)))
  hi=Math.min(hi,r/d+span/(2*abs(d)))
 }
 if(lo>hi)continue
 const gap=observer.z+(target.z-observer.z)*lo-q.z-q.height
 assert.ok(gap>0,JSON.stringify({target,q,gap}))
 rayClearance=Math.min(rayClearance,gap)
}
console.log('PASS rear seat to approach and parking aprons',{rayClearance})
if(process.argv.includes('--pads')){
 // North of the hall, allow the candidate to be any of the four pads.
 // The coarse 40 m samples are a subset of the 2 m trial, hence a
 // lower bound, including if some of the shell centres are missed.
 const legal=(x,y)=>{
  const d=hypot(x-p.hall.x,y-p.hall.y)
  return d>=2000&&d<=3000
 }
 let candidates=0
 const indices=[0,1,2,3],best=[{h:Infinity},{h:Infinity}]
 for(let y=p.hall.y;y<=p.hall.y+3000;y+=5)for(let x=p.hall.x-3000;x<=p.hall.x+3000;x+=5){
  if(!legal(x,y)||!indices.some(i=>indices.every(j=>legal(x+(j-i)*500,y))))continue
  candidates++
  if(minimumHeight(x,y,40,false)>160)continue
  for(const [i,b] of best.entries()){
   const h=minimumHeight(x,y,2,!!i)
   if(h<b.h)best[i]={x,y,h}
  }
 }
 assert.ok(candidates>100000)
 assert.ok(best[0].h>p.lander.height&&best[1].h>p.lander.height)
 console.log('Landing sight lines',JSON.stringify({landing,candidates,best}))
}

// Signed midpoint volume includes the borrow cuts, the lookout, approach shoulders,
// graded pads and roads. The built shell walls and pad berms are separate.
let cut=0,fill=0
for(let x=-779.5;x<1250;x++)for(let y=-2549.5;y<810;y++){
 const raw=ground(x,y),dz=floor(x,y,raw)-natural(x,y,raw)
 if(dz>0)fill+=dz
 else cut-=dz
}
assert.ok(cut>0&&cut*1.5<=2100000)
near(cut,fill,1)
console.log('PASS future site survey',JSON.stringify({slopes,maxGap,cut,fill,roll,pitch,acceleration,trailCut,landing}))
