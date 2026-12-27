import assert from 'node:assert/strict'
import {plan as p,futureGround as floor} from '../src/future-plan.mjs'
import {suspension,localFrame} from '../src/future-suspension.mjs'
import {seatedEye} from '../src/future-car.mjs'
import {domeSpec} from '../src/future-dome-spec.mjs'
import {spillLux,lintel,lintelLux} from '../src/future-spill.mjs'
import {roverAt} from '../src/future-machine-spec.mjs'
import {bays} from '../src/future-retaining.mjs'

const {abs,cos,sin,max,min,PI,hypot,sqrt,asin,atan2}=Math
const near=(a,b,e=.00001)=>assert.ok(abs(a-b)<e,JSON.stringify([a,b,e]))
const seat=s=>{
 const car=suspension(s,false)
 return {...localFrame(car)(...seatedEye(p.car,car,2)),yaw:car.yaw}
}
const eye=seat(p.length),cap=[],az=[]
const roof=(q,r)=>q.z+sqrt(domeSpec.radius**2-r*r)-domeSpec.radius+q.height+.32
for(const q of p.domes){
 const d=hypot(q.x-eye.x,q.y-eye.y),a=atan2(q.y-eye.y,q.x-eye.x),w=asin(q.radius/d)
 assert.ok(d>=60&&d<=110&&2*w>=12*PI/180)
 az.push([a-w,a+w])
 for(let r=0;r<=q.radius;r++)for(let j=0;j<(r?72:1);j++){
  const t=j*PI/36,x=q.x+r*cos(t),y=q.y+r*sin(t)
  near(floor(x,y),q.z)
  cap.push({x,y,z:roof(q,r)})
 }
 for(const x of [-6,0,6])near(floor(q.x+x,q.y-16.5),q.z)
 for(const l of p.roads)for(const a of l)assert.ok(hypot(q.x-a.x,q.y-a.y)>q.radius+4.5)
}
assert.ok(az[0][0]<az[1][0]&&az[0][1]>az[1][0]&&az[0][1]<az[1][1])
// 2 pi R h = 769.69 m². Hand integral for one square metre of
// transmitting skin at normal emission, received normally at 10 m.
near(domeSpec.leakLumens/domeSpec.skin/PI/100,2.67342,.002)
for(const d of [15,16,20,28,42])near(spillLux(d)/spillLux(d,128),1,.008)
near(spillLux(20),18.40,.05)
// The entire aperture must lie underneath the dark support channel.
assert.ok(lintel.z+.037<2.32-.055&&Math.abs(lintel.y+16.54)+lintel.depth/2<.34)
near(lintelLux(0,-16.74),4500*1.7*.16/2.22**2)
near(lintelLux(1,-18.74),4500*.272*2.22**2/(5+2.22**2)**2)
near(lintelLux(1,-18.74,2.5),0)
const wall=p.store
const storeRoof=(x,y)=>{
 const u=x-wall.x,v=max(0,abs(y-wall.y)-wall.length/2+wall.radius)
 const h=wall.radius**2-u*u-v*v
 return h<0?-Infinity:wall.z+wall.wall+sqrt(h)
}
for(let i=-2.5;i<=2.5;i++)for(let j=-19.5;j<=19.5;j++)near(floor(wall.x+i,wall.y+j),wall.z)
let rays=0,visible=Infinity
for(const t of [p.pads[p.lander.pad],p.lander]){
 for(let y=eye.y;y< -2110;y+=.05){
  const f=(y-eye.y)/(t.y-eye.y),x=eye.x+f*(t.x-eye.x),z=eye.z+f*(t.z-eye.z)
  let h=max(floor(x,y),storeRoof(x,y)+.2)
  for(const q of p.domes){
   const r=hypot(x-q.x,y-q.y)
   if(r<=q.radius)h=max(h,roof(q,r))
  }
  visible=min(visible,z-h)
 }
}
assert.ok(visible>.25,visible)
// One half-metre travel interval, one metre radial spacing and five
// degrees around the dome. Include the frame outside the glass.
for(let s=0;s<p.length;s+=.5){
 const a=seat(s),c=cos(a.yaw),v=sin(a.yaw)
 for(const q of cap){
  const x=q.x-a.x,y=q.y-a.y,z=q.z-a.z,d=sqrt(x*x+y*y)
  if(c*x+v*y<d*cos(PI/6))continue
  rays++
  let blocked=false
  for(let h=wall.x-wall.radius+.01;h<wall.x+wall.radius;h+=.3){
   const u=(h-a.x)/x
   if(u>0&&u<=1&&a.z+u*z<storeRoof(h,a.y+y*u)-.08){blocked=true;break}
  }
  if(blocked)continue
  for(let r=8;r<d-4;r+=4){
   const f=r/d
   if(a.z+f*z<floor(a.x+f*x,a.y+f*y)-.08){blocked=true;break}
  }
  assert.ok(blocked)
 }
}
assert.ok(rays>1e6)
console.log('PASS greenhouse seats, beam integration and views',{rays,visible})

const ramps=p.lanes.filter(q=>q.junction&&q.width>=6),walks=p.lanes.filter(q=>q.width===2)
const end=q=>q.points.at(-1),start=q=>q.points[0]
const homePorts=p.homes.filter(a=>a.rover)
assert.equal(homePorts.length,2)
assert.equal(p.laneLights.length,12)
assert.equal(p.rovers.filter(a=>a.transit).length,1)
assert.equal(p.rovers.filter(a=>a.charging).length,1)
const shops=bays(p).filter(b=>b.q.tier===1)
for(const shop of shops){
 const q=ramps.find(t=>start(t).x===shop.x)
 assert.ok(q&&q.garage)
 near(start(q).y,shop.y)
 near(start(q).z,shop.z)
}
for(const h of [...homePorts,p.hall]){
 const link=ramps.find(q=>start(q).x===h.x)
 assert.ok(link.width>=(h===p.hall?13:7))
 near(start(link).y,h.y-h.length/2)
 near(start(link).z,h.z)
}
for(const m of p.rovers){
 if(m.transit){
  assert.ok(p.road.width>=m.width+2&&m.x===p.roads[3][0].x)
  for(let t=0;t<72;t+=.25){
   const q=roverAt(p,t)
   for(const [u,v] of q.wheels)near(floor(q.x+v,q.y-u),q.z)
  }
  continue
 }
 const q=ramps.find(t=>start(t).x===m.x)
 assert.ok(q.width>=7&&q.width>=m.width+2)
 assert.ok(m.y+m.length/2<start(q).y&&m.y-m.length/2>end(q).y)
 near(m.yaw,-PI/2)
 if(q.garage)assert.ok(shops.find(b=>b.x===m.x).available)
}
let maxGrade=0,walking=0
for(const q of [...ramps,...walks]){
 const foot=q.width===2,a=start(q),b=end(q)
 if(!foot){
  // Straight links have infinite turning radius up to the junction.
  for(const v of q.points)near(v.yaw,-PI/2)
  near(b.y,p.transport[0][0].y)
  near(b.z,floor(b.x,b.y))
  const x=a.x,h=q.width/2
  for(const t of [...p.homes,p.hall,...p.terraces,...p.domes,...p.terraceTanks,...p.terraceDishes,p.terraceSolar,...p.terraceCranes]){
   if(t.y-t.length/2>=a.y||t.y+t.length/2<=b.y)continue
   assert.ok(abs(t.x-x)>=h+t.width/2,JSON.stringify([x,t]))
  }
 }
 for(let i=1;i<q.points.length;i++){
  const u=q.points[i-1],v=q.points[i],l=v.s-u.s,n=Math.ceil(4*l)
  const c=(v.x-u.x)/l,s=(v.y-u.y)/l
  for(const t of [...p.lamps,...p.laneLights]){
   const ds=max(0,min(l,(t.x-u.x)*c+(t.y-u.y)*s))
   assert.ok(hypot(t.x-u.x-c*ds,t.y-u.y-s*ds)>q.width/2+(t.watts?1.04:.13))
  }
  for(const f of [-.499,-.25,0,.25,.499]){
   let last
   for(let j=0;j<=n;j++){
    const x=u.x+c*l*j/n-s*f*q.width,y=u.y+s*l*j/n+c*f*q.width,z=floor(x,y)
    if(!f)near(z,u.z+(v.z-u.z)*j/n,.002)
    if(j){
     const slope=abs(last-z)*n/l
     if(foot)walking=max(walking,slope)
     else maxGrade=max(maxGrade,slope)
    }
    last=z
   }
  }
 }
}
assert.ok(maxGrade<=.12&&walking<=.18,JSON.stringify({maxGrade,walking}))
const doors=p.homes.filter(h=>!h.rover)
assert.equal(doors.length,10)
const entrance=(h,u)=>hypot(h.x-u.x,h.y-h.length/2-5.6-u.y)<.01&&abs(h.z-u.z)<.01
for(const h of doors){
 const q=walks.find(v=>entrance(h,start(v))||entrance(h,end(v)))
 const b=entrance(h,start(q))?end(q):start(q)
 assert.ok(doors.some(t=>t!==h&&entrance(t,b))||ramps.some(t=>t.garage&&abs(start(t).x-b.x)<=t.width/2&&b.y<=start(t).y&&b.y>=end(t).y))
}
const turn=p.lanes.find(q=>q.width===4&&q.points.length>10)
for(const t of turn.points)near(hypot(t.x-start(turn).x,t.y-end(turn).y),12)
const gantry=p.terraceCranes[1],drop=end(p.depot.transfer),scale=gantry.width/30
near(drop.x,gantry.x+5*scale)
near(drop.y,gantry.y)
near(floor(drop.x,drop.y),gantry.z)
const track=p.depot.transfer.points.at(-2)
assert.ok(track.y>gantry.y+5.5*scale+p.depot.transfer.width/2)
console.log('PASS six cabin routes, garage and hall gradients, pedestrian links and gantry',{maxGrade,walking})
