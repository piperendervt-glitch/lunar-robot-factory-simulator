import assert from 'node:assert/strict'
import {plan as p,futureGround as ground,rideAt} from '../src/future-plan.mjs'
import {padMarkers,landingFlood} from '../src/future-lighting.mjs'
import {suspension,localFrame} from '../src/future-suspension.mjs'
import {domeSpec} from '../src/future-dome-spec.mjs'
import {seatedEye} from '../src/future-car.mjs'

const {min,max,hypot,ceil,abs,sin,cos}=Math
const tower=p.terraceTower,pad=p.pads[p.lander.pad]
const polar=(o,a,b,h)=>({x:o.x+a*cos(o.yaw)-b*sin(o.yaw),
 y:o.y+a*sin(o.yaw)+b*cos(o.yaw),z:o.z+h})
// Centre of the first unobstructed pane to the right of the mullion.
const window=polar(tower,.47,-3.82,tower.window)
const near=(a,b,tol=1e-5)=>assert.ok(abs(a-b)<tol,`${a} vs ${b}`)
near(hypot(pad.x-tower.x,pad.y-tower.y),153.70,.1)
near(cos(tower.yaw)*(pad.x-tower.x)+sin(tower.yaw)*(pad.y-tower.y),0)
for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++)near(ground(tower.x+i,tower.y+j),tower.z)

// Half-metre line samples, including the toe and crest of the wall
// around the pad. Use the full berm even where the access gate opens.
function margin(a,b,berms,step=.5){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=hypot(dx,dy)
 let clearance=Infinity
 for(let i=0,n=ceil(l/step);i<n;i++){
  const f=i/n,x=a.x+f*dx,y=a.y+f*dy
  let h=ground(x,y)
  for(const site of berms){
   const r=abs(hypot(x-site.x,y-site.y)-site.bermRadius)-site.crown/2
   if(r<site.berm/site.grade)h=max(h,site.z+site.berm-site.grade*max(0,r))
  }
  clearance=min(clearance,a.z+f*dz-h)
  if(clearance<0)return clearance
 }
 return clearance
}
// Conservative horizontal radius for the deployed rectangular solar
// collector swept through all tracking angles, plus its offset arm.
const sun=p.towers.filter(q=>q.x> -260&&q.x<790)
function sight(a,b,berms=p.pads){
 let clear=margin(a,b,berms)
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=hypot(dx,dy)
 for(const q of sun){
  const u=q.x-a.x,v=q.y-a.y,t=(u*dx+v*dy)/(l*l)
  if(t<=0||t>=1||abs(u*dy-v*dx)>(hypot(q.width/2,q.arm)+.5)*l)continue
  clear=min(clear,a.z+t*dz-q.baseZ-q.height)
 }
 return clear
}
const racks=landingFlood(pad).poles.map(a=>({
 x:pad.x+a.x+.49*cos(a.a),y:pad.y+a.y+.49*sin(a.a),u:cos(a.a),v:sin(a.a)
}))
// Work in the radial frame of each floodlight. Bound the radiator,
// heads and bracing with two boxes. The upper and lower edges of the
// three narrow collars are significant for a sloping ray.
function occulted(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=hypot(dx,dy)
 for(const q of racks){
  const x=q.x-a.x,y=q.y-a.y,z=a.z-pad.z
  const f=(dx*x+dy*y)/(l*l),t=abs(dx*y-dy*x)/l
  if(t>3||f<0||f>1)continue
  function tube(radius,low,high){
   if(t>radius)return false
   const h=z+f*dz,e=abs(dz)*Math.sqrt(radius*radius-t*t)/l
   return h+e>=low&&h-e<=high
  }
  if(tube(.94,0,.455)||tube(.203,0,13.5))return true
  for(const h of [.58,3.61,7.1])if(tube(.34,h-.0975,h+.0975))return true
  function box(near,far,low,high){
   let start=0,end=1
   function slab(v,d,left,right){
    if(d===0)return v>=left&&v<=right
    const i=(left-v)/d,j=(right-v)/d
    start=max(start,min(i,j));end=min(end,max(i,j))
    return start<=end
   }
   return slab(z,dz,low,high)&&slab(-x*q.u-y*q.v,dx*q.u+dy*q.v,near,far)&&
    slab(x*q.v-y*q.u,-dx*q.v+dy*q.u,-2.46,2.46)
  }
  if(box(-.14,.08,7.76,13.5)||box(-1.16,.09,11.8,15.15))return true
 }
 return false
}
let total=0,visible=0,terrain=0
for(let i=-60;i<=60;i+=2)for(let j=-60;j<=60;j+=2){
 if(i*i+j*j>3600)continue
 const target={x:pad.x+i,y:pad.y+j,z:pad.z+.05}
 total++
 if(sight(window,target,[pad])<=0)continue
 terrain++
 if(!occulted(window,target))visible++
}
console.log('Aperture clearance',{total,visible,terrain,fraction:visible/total})
assert.ok(visible>=.95*total)
for(let h=10;h<=300;h++){
 const q={...pad,z:pad.z+h}
 assert.ok(sight(window,q,[pad])>0&&!occulted(window,q))
}
// One relay on the intermediate ridge. Check the paths in both
// directions against the graded ground, mast heights and pad berms.
const raised=(q,h=q.height)=>({...q,z:q.z+h})
assert.equal(p.radioPoles.length,1)
const antenna=q=>raised(q,q.height-1.33)
const relay=antenna(p.radioPoles[0]),primary=raised(tower,tower.antenna)
const path=[primary,...p.watchPoles.map(antenna)].map(q=>sight(relay,q))
assert.deepEqual(p.watchPoles.map(q=>q.pad),[0,1,3])
for(const q of p.watchPoles){
 const a=p.pads[q.pad]
 assert.ok(hypot(q.x-a.x,q.y-a.y)>82)
 near(q.height,12)
 assert.ok(sight(raised(q,q.height-2.97),raised(a,.5))>0)
}
assert.ok(path.every(v=>v>3),path)

// Include the foreground terraces, in addition to sampled topography.
const car=suspension(p.length,false)
const eye=localFrame(car)(...seatedEye(p.car,car,2))
const fixed=[...p.terraces,p.liquefier,...p.terraceDishes,...p.galleries,...p.terraceTanks,
 ...p.terraceRacks,...p.terraceCranes,p.terraceSolar,...p.homes,...p.greenhouses,p.hall,p.store]
assert.ok(sight(eye,window)>0)
for(const q of p.domes){
 // The roof crown only extends to a small part of its footprint.
 const l=hypot(window.x-eye.x,window.y-eye.y)
 let clearance=Infinity
 for(let i=0;i<=l;i+=.1){
  const f=i/l,x=eye.x+f*(window.x-eye.x),y=eye.y+f*(window.y-eye.y)
  const d=hypot(x-q.x,y-q.y)
  if(d>q.radius)continue
  const top=q.z+q.height-domeSpec.radius+Math.sqrt(domeSpec.radius**2-d**2)
  clearance=min(clearance,eye.z+f*(window.z-eye.z)-top)
 }
 assert.ok(clearance>.32)
}
for(const q of fixed){
 let lo=0,hi=1
 for(const [k,s] of [['x','width'],['y','length']]){
  const d=window[k]-eye[k],f=(q[k]-eye[k])/d,r=q[s]/(2*abs(d))
  lo=max(lo,f-r);hi=min(hi,f+r)
 }
 if(hi>lo)assert.ok(q.z+q.height<eye.z+lo*(window.z-eye.z),JSON.stringify(q))
}
// Check all three road lines through the turnout at 10 cm spacing.
const branch=p.lanes.find(q=>q.tower),line=branch.points
near(branch.width,7)
near(line[0].x,p.transport.at(-1).at(-1).x)
const lights=padMarkers(pad,ground).lane
let grade=0
for(const offset of [0,-3.5,3.5]){
 let last
 for(let s=0;s<=line.at(-1).s;s+=.1){
  const q=rideAt(s,line),x=q.x-offset*sin(q.yaw),y=q.y+offset*cos(q.yaw),z=ground(x,y)
  if(last)grade=max(grade,abs(z-last.z)/hypot(x-last.x,y-last.y))
  last={x,y,z}
  if(offset)continue
  for(const [u,v] of lights)assert.ok(hypot(x-pad.x-u,y-pad.y-v)>3.76)
  assert.ok(hypot(x-pad.x,y-pad.y)>pad.bermRadius+pad.crown/2+pad.berm/pad.grade+3.5)
  for(const o of sun)assert.ok(hypot(x-o.x,y-o.y)>16)
 }
}
assert.ok(grade<=.12,grade)
console.log('PASS control tower sight lines, relay and access road',{path,run:line.at(-1).s,grade})
