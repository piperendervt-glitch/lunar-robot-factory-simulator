import assert from 'node:assert/strict'
import * as T from 'three'
import {EARTH,MOON} from '../src/physics.mjs'
import {SENSOR} from '../src/exposure.mjs'
import {photosite as footprint} from '../src/sensor.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideDuration,grain} from '../src/future-ride.mjs'
import {curtain,machineryBed} from '../src/future-traffic.mjs'
import {lunarSky,distantPhase,earthDistance} from '../src/future-sky.mjs'

const near=(x,y,d=1e-8)=>assert.ok(Math.abs(x-y)<d,`${x} vs ${y}`)
// Contact samples on both edges and at every slope break, including
// the flat approach and the junction at the crest.
{
 const line=plan.roads[1]
 let probes=0
 for(let j=-44;j<=4*line.at(-1).s;j++)for(let i=-10;i<=10;i++){
  const x=line[0].x+i*.5,y=line[0].y+j*.25
  near(machineryBed(x,y),futureGround(x,y),1e-10)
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

const dust=curtain(s)
const g=dust.root.geometry,{launch,expiry}=g.attributes
const {width,depth,data}=dust.root.material.uniforms.traces.value.image
// At 32 and 64 pixels across, measure the half-maximum widths of
// isolated maxima in the actual texture. Broad merged peaks count too.
for(const channel of [2,3]){
 const widths=[]
 for(let row=0;row<depth*width;row++){
  const sample=x=>data[(row*width+x)*4+channel]
  for(let x=1;x<width-1;x++){
   const v=sample(x)
   if(v<32||sample(x-1)>=v||sample(x+1)>v)continue
   let lo=x,hi=x
   while(sample(lo-1)>.5*v)lo--
   while(sample(hi+1)>.5*v)hi++
   widths.push((hi-lo+1)*(8<<channel)/width)
  }
 }
 widths.sort((a,b)=>a-b)
 const median=widths[widths.length>>1],p95=widths[Math.floor(widths.length*.95)]
 assert.ok(median>=1&&median<=2&&p95<=2)
 console.log('PASS trace widths', {footprint:8<<channel,peaks:widths.length,median,p95})
}

// Check the entire ballistic ring against the reduced draw list.
// Include rewind, a wrapped ring, both densities, and an empty stop.
const end=rideDuration()
for(const [t,density] of [[end-58,3],[end-57.999,3],[end+43,3],[end+43,1],[end-58,3],[end+200,3]]){
 dust.update(t,density)
 const ids=g.index.array.subarray(0,g.drawRange.count)
 for(let i=1;i<ids.length;i++)assert.ok(ids[i]>ids[i-1])
 const submitted=new Set(ids)
 let visible=0
 const capacity=launch.count*(density<2?.44:1)
 for(let i=0;i<capacity;i++){
  const age=t-launch.getW(i),up=launch.getZ(i)
  if(age<0||age>expiry.getX(i)||up>=2.25)continue
  visible++
  assert.ok(submitted.has(i))
  near(grain(up,2*up/MOON.g),0)
 }
 assert.ok(ids.length<capacity*.25)
 if(t===end-58){
  // Check expiry against the current grade without the ramp shortcut
  // or the iterative intercept. Compare every packet, including those
  // which have already touched the ground. Wheels in emission order.
  const byWheel=Array(6).fill(0),p=g.attributes.position
  for(let i=0;i<capacity;i++){
   const dt=t-launch.getW(i),vz=launch.getZ(i)
   if(dt<0||vz>=2.25||expiry.getX(i)<0)continue
   const x=p.getX(i)+dt*launch.getX(i),y=p.getY(i)+dt*launch.getY(i)
   const above=p.getZ(i)+dt*(vz-.5*MOON.g*dt)>=futureGround(x,y)
   assert.equal(dt<=expiry.getX(i),above)
   if(above)byWheel[Math.floor(i/100)%6]++
  }
  assert.deepEqual(byWheel,[970,988,164,61,1663,1280])
  assert.equal(visible,5126)
 }
 if(t===end+200)assert.equal(ids.length,0)
 console.log('PASS airborne packets', {t,density,capacity,submitted:ids.length,visible})
}
