import assert from 'node:assert/strict'
import {plan as p,rideAt,futureGround as floor,cleared} from '../src/future-plan.mjs'
import {ground} from '../src/terrain.mjs'
import {natural} from '../src/future-relief.mjs'
import {surveyed} from '../src/lola.mjs'
import {lunarSky} from '../src/future-sky.mjs'

const {abs,cos,sin,atan,atan2,hypot,max,PI}=Math,deg=180/PI
const near=(a,b,tol=1e-6)=>assert.ok(abs(a-b)<=tol,[a,b,tol].join(' '))
const shells=[p.hall,...p.homes,...p.greenhouses]
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const {airlock,stop,route}=p
const street=p.roads[1],door=airlock.x+airlock.length/2
assert.equal(p.road.threshold,airlock.length/2)
assert.equal(p.road.width,9)
assert.equal(p.road.swath,4)
near(p.roads.slice(1).reduce((s,l)=>s+l.at(-1).s,0),10000)
near(rideAt(p.road.threshold).x,door)
near(rideAt(p.length).yaw,-PI/2)
near(distance(rideAt(p.length),stop),0)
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
assert.ok(p.length>=1000&&p.length<=1400)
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
for(let y=stop.y;y>=street[0].y;y--)near(floor(stop.x,y),stop.z,.005)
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
   else near(floor(x,y),b.z)
  }
 }
}
assert.ok(slopes.road<=10&&slopes.climb<=10)
// Four contact points at a quarter metre of forward travel. Compare
// the car to the fitted plane, not an artificially level carriageway.
let maxGap=0,roll=0,pitch=0,acceleration=0,trailCut=0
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
 if(first!==undefined)acceleration=max(acceleration,abs(z-2*second+first)*(15/3.6/.25)**2)
 first=second;second=z
 if(s<30)continue
 for(let offset=-3;offset<=3;offset+=.5){
  const x=q.x-d*offset,y=q.y+c*offset
  trailCut=max(trailCut,abs(floor(x,y)-natural(x,y)))
 }
}
assert.ok(roll<=8&&pitch<=10&&acceleration<1.2&&trailCut<=.5&&maxGap<.05,
 JSON.stringify({roll,pitch,acceleration,trailCut,maxGap}))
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
// Include both rounded caps. The centre alone can clear the field of
// view with the near edge still in shot on a change of heading.
const crowns=shells.flatMap(p=>{
 const points=[p]
 for(const sign of [-1,1])for(let i=0;i<8;i++)for(let j=0;j<=4;j++){
  const a=i*PI/4,r=p.radius*cos(j*PI/8)
  points.push({x:p.x+r*cos(a),y:p.y+sign*(p.length/2-p.radius)+r*sin(a),
   z:p.z,height:p.wall+p.radius*sin(j*PI/8)})
 }
 return points
})
const seen=[]
for(let s=10;s<p.length;s+=2){
 const eye=rideAt(s)
 for(const t of crowns){
  if(cos(atan2(t.y-eye.y,t.x-eye.x)-eye.yaw)<cos(30/deg))continue
  if(screened(eye,t))continue
  seen.push(s)
  break
 }
}
assert.deepEqual(seen,[])
assert.ok(!screened(stop,p.hall))
assert.ok(!screened(stop,p.homes.find(s=>s.building)))
const portal={...airlock,x:door}
for(const t of [...shells,p.factory,...p.stages,...p.towers,...p.pads,...p.driver.track]){
 if(t.x<=door)continue
 assert.ok(abs(atan2(t.y-portal.y,t.x-portal.x))*deg>60||screened(portal,{...t,height:t.height??12}))
}
assert.ok(screened(portal,{...p.stages[0],height:12}))
const sun=lunarSky(p.utc)
near(sun.el*deg,1.05485,.001)
assert.ok(sun.az*deg>=135&&sun.az*deg<=150)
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
  required=max(required,eye+(top-eye)/u-z)
  if(required>420)break
 }
 return required
}
const landing=p.pads.map(q=>Math.round(minimumHeight(q.x,q.y,2,true)))
assert.ok(landing.every((h,i)=>i===2?h<p.lander.height:h>p.lander.height))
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

// Signed midpoint volume includes the borrow cut, approach shoulders,
// graded pads and roads. The built shell walls and pad berms are separate.
let cut=0,fill=0
for(let x=-779.5;x<1250;x++)for(let y=-2549.5;y<810;y++){
 const raw=ground(x,y),dz=floor(x,y,raw)-natural(x,y,raw)
 if(dz>0)fill+=dz
 else cut-=dz
}
assert.ok(cut>0&&cut*1.5<=1500000)
near(cut,fill,1)
console.log('PASS future site survey',JSON.stringify({slopes,maxGap,cut,fill,roll,pitch,acceleration,trailCut,landing,seen}))
