import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {EARTH,MOON} from '../src/physics.mjs'
import {SENSOR} from '../src/exposure.mjs'
import {photosite as footprint} from '../src/sensor.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideDuration,rideState,grain} from '../src/future-ride.mjs'
import {machineryBed} from '../src/future-traffic.mjs'
import {curtain} from '../src/future-scatter.mjs'
import {contactStrip,grainRadius,budgets,branches,drawBudget} from '../src/future-grain-launch.mjs'
import {grainFlight} from '../src/future-grain-flight.mjs'
import {suspension,contactHeight} from '../src/future-suspension.mjs'
import {lunarSky,distantPhase,earthDistance} from '../src/future-sky.mjs'

const near=(x,y,d=1e-8)=>assert.ok(Math.abs(x-y)<d,`${x} vs ${y}`)
// Contact samples on both edges and at every slope break, including
// the flat approach and the junction at the crest.
{
 const line=plan.roads[1]
 let probes=0
 for(let j=-44;j<=4*line.at(-1).s;j++)for(let i=-10;i<=10;i++){
  const x=line[0].x+i*.5,y=line[0].y+j*.25
  // The street from the crossing joins within a millimetre.
  near(machineryBed(x,y),futureGround(x,y),.001)
  probes++
 }
 console.log('PASS fired ramp versus full surface',probes)
}
{
 // Numerically integrate the separable tent over one pixel. A white
 // diagonal has one intersection at centre and two at the corners.
 const {centre,side,corner,white,leak}=footprint
 let c=0,n=0
 for(let i=0;i<512;i++){
  const x=(i+.5)/512-.5
  c+=(1-Math.abs(x))/512
  n+=Math.max(0,x)/512
 }
 near(centre,c*c)
 near(side,n*c)
 near(corner,n*n)
 near(centre+4*side+4*corner,1)
 near(centre+2*side,.75)
 near(centre+2*corner,.59375)
 near(white,1/Math.PI)
 const wing=y=>Math.max(0,y-white)*leak
 near(wing(.31),0)
 near(wing(white+2),2*wing(white+1))
 assert.ok(wing(6.4)>0&&wing(6.4)<.005)
 console.log('PASS pixel area and linear lamp scatter')
}
const s=lunarSky(plan.utc),deg=Math.PI/180
const earth=new T.Vector3(...s.earthDir),sun=new T.Vector3(s.x,s.y,s.z)
// Independently solve the triangle at the Sun from the two ranges
// and the observed elongation. The phase angle is at the Earth.
const elongation=earth.angleTo(sun)
const days=(Date.parse(plan.utc)-Date.UTC(2000,0,1,12))/86400000
const au=149597871*(1-.01671*Math.cos((357.529+.9856003*days)*deg))
const range=EARTH.radius/(1000*s.earthSine)
const parallax=Math.asin(range*Math.sin(elongation)/au)
const phase=Math.PI-elongation-parallax
near(s.earth,(1+Math.cos(phase))/2)
near(new T.Vector3(...s.earthSun).angleTo(earth.negate()),phase)
near(s.earth,.0301744,.00002)
near(Math.asin(s.earthSine)/deg,.925469,.001)
const mesh=new T.Mesh(new T.SphereGeometry(16),new T.ShaderMaterial({
 uniforms:{uSun:{value:new T.Vector3()},uGain:{value:0}}
}))
distantPhase(mesh,s,SENSOR)
const u=mesh.material.uniforms
assert.deepEqual(u.uSun.value.toArray(),s.earthSun)
assert.deepEqual(u.uAxis.value.toArray(),s.earthDir)
assert.ok(mesh.scale.x*16>earthDistance*u.uRadius.value)
const pixels=540/Math.tan(30*deg)
const maxWidth=2*pixels*u.uRadius.value*s.earth
near(maxWidth,.912,.002)
console.log('PASS crescent', {elongation:elongation/deg,phase:phase/deg,range,lit:s.earth,maxWidth})

const strip=contactStrip(readFileSync(new URL('../src/tex/grain-lane.bin',import.meta.url)))
const dust=curtain(s,undefined,undefined,strip)
const {geometry:g,material}=dust.root
const {grainTrack,grainFloor,now,grainShare,grainHand}=material.uniforms
const path=grainTrack.value.image,relief=grainFloor.value.image
assert.equal(path.width,relief.width)
assert.equal(path.height,4)
assert.equal(relief.height,81)
assert.equal(grainFloor.value.magFilter,T.LinearFilter)
assert.ok(path.width>8*(plan.track.at(-1).s+18))

// Transverse width at half peak optical depth. Use a faint packet so
// the area-driven minimum radius does not hide the velocity dispersion.
// The half-height root of (1 - d^2)^3 is sqrt(1 - cbrt(1/2)).
const v=material.vertexShader,f=material.fragmentShader
const [,minR]=v.match(/float r=max\(([\d.]+),radiusM\*scale\)/).map(Number)
const [,boundary]=v.match(/bool fine=radius<([\d.]+);/).map(Number)
const [,spread,reference]=v.match(/float dispersion=([\d.]+)\*max\(([\d.]+),grainLift\);/).map(Number)
const [,ceiling,initial,limit]=v.match(/float support=min\(([\d.]+),([\d.]+)\+dispersion\*min\(grainAge,([\d.]+)\)\);/).map(Number)
assert.match(v,/radiusM=fine\?max\(support,sqrt\(footprint\*packetCount\/[\d.]+\)\):radius/)
assert.ok(f.includes('tau=streak.w*h*h*h')&&v.includes('fine?0.:smoothstep'))
near(boundary*2,.0003)
const [,largestFine]=v.match(/r=min\(([\d.]+),[\d.]+\*exp2/).map(Number)
const [,smallestClod,span]=v.match(/r=([\d.]+)\+([\d.]+)\*pick\(k\+6u\)/).map(Number)
near(largestFine,grainRadius(1))
assert.ok(largestFine<boundary)
near(smallestClod,boundary)
near(2*(smallestClod+span),.005)
const support=(radius,age,lift=1)=>radius<boundary?
 Math.min(ceiling,initial+spread*Math.max(reference,lift)*Math.min(age,limit)):radius
near(2*support(35e-6,0),.02)
near(2*support(35e-6,1.4),.16)
near(2*support(35e-6,2.3),.25)
near(support(35e-6,2.9),support(35e-6,2.3))
near(support(35e-6,2.9,2.45),.25)
for(const clod of [.00015,.0005,.0025])near(support(clod,2.3),clod)
for(const depth of [8,18,32,64]){
 let narrow=Infinity,wide=0
 for(const radius of [.000006,.000035,.000149,.00015,.0005,.0025])for(const age of [0,.5,1,2.9]){
  const r=Math.max(minR,support(radius,age)*pixels/depth)
  let half=0
  for(let i=0;i<4096;i++){
   const x=(i+.5)/4096
   if((1-x*x)**3>=.5)half+=r/4096
  }
  near(half/r,Math.sqrt(1-Math.cbrt(.5)),.5/4096)
  narrow=Math.min(narrow,2*half);wide=Math.max(wide,2*half)
 }
 assert.ok(narrow>1.8&&narrow<2.1,narrow)
 near(wide,2*Math.max(minR,.125*pixels/depth)*Math.sqrt(1-Math.cbrt(.5)),.004)
 console.log('PASS packet and grain widths in pixels',{depth,narrow,wide})
}

// Slots are static, and only draw range and uniforms change. Replay after
// a cut, run through a change in density and let the last flights expire.
const end=rideDuration(),attr=g.attributes.position,version=attr.version
const budget=attr.count
assert.equal(budget,drawBudget(3))
assert.ok(budgets[3]>=300000&&budgets[3]<=1000000)
const cuts=[[end-58,3],[end-57.999,3],[end+43,3],[end+43,1],[end-58,1],[end-58,2],[end-58,3],[end+200,3]]
for(const [t,density] of cuts){
 dust.update(t,density)
 const n=g.drawRange.count
 assert.equal(g.attributes.position,attr)
 assert.equal(attr.version,version)
 assert.equal(g.drawRange.start,0)
 assert.equal(g.index,null)
 near(now.value,t)
 assert.equal(material.uniforms.grainTrack,strip.grainTrack)
 assert.equal(material.uniforms.grainFloor,strip.grainFloor)
 if(t>end+4)assert.equal(n,0)
 else{
  assert.ok(n>=[0,50000,150000,300000][density]&&n<=budget)
  assert.equal(n%8,0)
  assert.equal(n,drawBudget(density))
  assert.equal(material.uniforms.grainSlots.value,budgets[density])
  assert.equal(material.uniforms.grainBranches.value,branches[density])
  near(budgets[density]*grainShare.value,budgets[3])
 }
}
dust.stopAt({x:7,y:8,z:9},.08)
assert.deepEqual(grainHand.value.toArray(),[7,8,9,.08])
dust.stopAt(null)
assert.equal(grainHand.value.w,0)

// Compare the packed contact survey with a fresh chassis fit and with the
// unreduced terrain function, including steel, turns, grade and final stop.
const lane=(i,row,channel)=>path.data[4*(row*path.width+i)+channel]
let probes=0,maxRoadError=0
for(let i=0;i<path.width;i+=37){
 const p=suspension(i/8),c=Math.cos(p.yaw),d=Math.sin(p.yaw)
 for(const [k,q] of [p.x,p.y,c,d].entries())near(lane(i,0,k),Math.fround(q))
 for(const [k,q] of [p.z,p.steer,p.accel,p.pitch].entries())near(lane(i,1,k),Math.fround(q))
 for(const [index,wheel] of p.wheels.entries()){
  near(lane(i,2+(index>>1),2*(index&1)),wheel.x-p.x,1e-6)
  near(lane(i,2+(index>>1),2*(index&1)+1),wheel.y-p.y,1e-6)
 }
 for(let j=0;j<relief.height;j+=4){
  const side=(j-40)/8,x=p.x-d*side,y=p.y+c*side
  const z=T.DataUtils.fromHalfFloat(relief.data[j*relief.width+i])+lane(i,1,0)
  const road=i<100?contactHeight(x,y):futureGround(x,y)
  // Signed 1 mm quantization, half-float offset and 32-bit centre height.
  const delta=Math.abs(z-road)
  assert.ok(delta<.00053+.001*Math.abs(p.z-road),[i,j,z,road])
  maxRoadError=Math.max(maxRoadError,delta)
  probes++
 }
}
console.log('PASS GPU lane and wheel contacts',{probes,maxRoadError})

// Bound the support used by the horizontal eye-plane test. Heading
// interpolation has its shortest length at the perpendicular foot.
for(let i=0;i<path.width-1;i++){
 const x=lane(i,0,2),y=lane(i,0,3),a=lane(i+1,0,2)-x,b=lane(i+1,0,3)-y
 const t=Math.max(0,Math.min(1,-(x*a+y*b)/(a*a+b*b||1)))
 assert.ok(Math.hypot(x+t*a,y+t*b)>=.9999)
 for(const row of [2,3])for(const ch of [0,2]){
  assert.ok(Math.hypot(lane(i,row,ch),lane(i,row,ch+1))<=1.89)
 }
}
assert.ok(Math.hypot(.22,plan.car.tread/2)<.30)
{
 const trip=rideState(plan.car)
 trip.sit()
 const frame=trip.advance(187.5),{car,rear}=frame
 const axis=new T.Vector3(Math.cos(car.yaw),Math.sin(car.yaw),0)
 const c=new T.PerspectiveCamera(58,16/9,.055,13000)
 c.up.set(0,0,1)
 const renderer={getCurrentViewport:r=>r.set(0,0,1920,1080)}
 function view(offset,dir,z,expected){
  c.position.set(...rear).addScaledVector(axis,offset)
  c.lookAt(c.position.clone().addScaledVector(axis,dir).add(new T.Vector3(0,0,z)))
  c.updateMatrixWorld()
  dust.root.onBeforeRender(renderer,null,c)
  assert.equal(g.drawRange.count,expected,JSON.stringify({offset,dir,z}))
  // The shadow pass keeps all parent slots, even when no spray is visible.
  assert.equal(material.uniforms.dustCount.value,2)
 }
 for(const k of [1,2,3]){
  dust.update(frame.elapsed,k,false,car,frame)
  const n=drawBudget(k),only=material.uniforms.carOnly
  // At four seconds the longest tracks from the leading car can
  // cross the seat. Move well behind it before dropping either car.
  view(0,-1,-.49,n)
  assert.equal(only.value,-1)
  view(-12,-1,-.49,n/2)
  assert.equal(only.value,0)
  view(10,1,-.13,n/2)
  assert.equal(only.value,4)
  view(0,1,-.13,n)
  assert.equal(only.value,-1)
  view(-50,-1,0,0)
  view(0,-1,-4,n)
  assert.equal(only.value,-1)
  for(const offset of [0,4]){
   let j=0
   for(let i=0;i<n;i++)if((i&4)===offset){
    // Compare compacted IDs with the original ordered sequence,
    // including the first and last child of each speed stratum.
    assert.equal((j>>2)*8+offset+(j&3),i)
    j++
   }
   assert.equal(j,n/2)
  }
 }
}
console.log('PASS conservative rear and forward flight bounds and stable slot IDs')

// A foreground packet must be bounded in both coverage and peak
// opacity. Include very long streaks and the same per-eye dimensions
// used by the performance harness.
assert.ok(v.includes('r*major>closeArea')&&v.includes('smoothstep(1.,1.5,-eye.z)'))
assert.ok(v.includes('r*=shrink;')&&v.includes('major*=shrink;'))
const [,maxTau]=v.match(/if\(closePacket\)peak=min\(peak,([\d.]+)\)/).map(Number)
const [,normalLimit,wideLimit,loRadius,hiRadius]=v.match(/limit=mix\(([\d.]+),([\d.]+),smoothstep\(([\d.]+),([\d.]+),r\/height\)\)/).map(Number)
const [,minimum]=v.match(/keep=clamp\(peak\*packetCount\/limit,([\d.]+),1\.\)/).map(Number)
for(const [w,h] of [[960,540],[1920,1080],[1440,1600],[2064,2208]]){
 dust.root.onBeforeRender({getCurrentViewport:r=>r.set(w,0,w,h)})
 const cap=material.uniforms.closeArea.value
 near(Math.PI*cap/(w*h),.048)
 for(const z of [.061,.1,.5,1])for(const velocity of [0,2,8]){
  const scale=h*.5/Math.tan(Math.PI/6)/z
  const r=ceiling*scale,major=Math.hypot(r,Math.sqrt(10/3)*velocity*scale/96)
  const ratio=Math.min(1,Math.sqrt(cap/(r*major)))
  const weight=Math.max(0,Math.min(1,(r*ratio/h-loRadius)/(hiRadius-loRadius)))
  const threshold=normalLimit+(wideLimit-normalLimit)*weight**2*(3-2*weight)
  assert.ok(Math.PI*ratio**2*r*major/(w*h)<.05)
  for(const area of [1e-8,1e-5,1e-3])for(const copies of branches){
   const peak=Math.min(maxTau,4*area*scale**2/(Math.PI*r*major*ratio**2))
   const keep=Math.max(minimum,Math.min(1,peak*copies/threshold))
   // Even the upper stochastic rounding result stays below 5%.
   const tau=Math.ceil(65536*peak/keep)/65536
   assert.ok(1-Math.exp(-tau)<.05)
  }
 }
}
dust.update(end+3.99)
assert.equal(g.drawRange.count,drawBudget(3))
dust.update(end+4.01)
assert.equal(g.drawRange.count,0)
console.log('PASS close eye coverage and four-second flight window')

// Along the real track compare impact classifications and positions to
// an independent direct arc over the full terrain, with no rebound.
let above=0,landed=0
for(const distance of [37,225,392,613,725,836]){
 const p=suspension(distance)
 for(const w of p.wheels)for(const vz of [.27,.58,1.03,1.54,2.45]){
  const x=w.x-.2*w.c,y=w.y-.2*w.s,r=.001,z=futureGround(x,y)+r+.009
  const start=[x,y,z],initial=[-.8*w.c,-.8*w.s,vz]
  near(grain(vz,2*vz/MOON.g),0)
  for(const age of [.09,.3,.7,1.2,1.81,2.5,3.02,3.9]){
   const a=x+age*initial[0],b=y+age*initial[1],h=z+age*(vz-.81*age)
   const sample=grainFlight({start,initial,age,radius:r,floor:futureGround})
   const airborne=h>futureGround(a,b)+r
   assert.equal(sample.state,airborne?'flying':'ground',[distance,vz,age])
   if(airborne){
    for(const [k,q] of [a,b,h].entries())near(sample.p[k],q)
    above++
   }else landed++
  }
 }
}
assert.ok(above&&landed)
console.log('PASS absolute-time flight, contact and seek',{above,landed,budget})
