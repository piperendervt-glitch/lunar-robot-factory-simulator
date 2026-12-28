import assert from 'node:assert/strict'
import {DataUtils,Vector3} from 'three'
import {SENSOR} from '../src/exposure.mjs'
import {hallStart,dimensions,hallPath,integrateRooms} from '../src/future-room-grid.mjs'
import {efficiency,hallLamps,jigs} from '../src/future-task-lights.mjs'

const {abs,PI,hypot}=Math
const near=(a,b,e)=>assert.ok(abs(a-b)<e,a+' / '+b)
const [width,height]=dimensions
function bake(lamps){
 const steps=integrateRooms({worksLamps:[],hallLamps:lamps,jigs,efficiency})
 let r
 do{r=steps.next()}while(!r.done)
 return (x,y,z,c,start=hallStart)=>{
  const i=19+x/2+width*(start+27+y/2+height*z/2)
  return DataUtils.fromHalfFloat(r.value[4*i+c])*136000/SENSOR
 }
}
// A 0.1 W test source, below the 1 lux threshold for all secondary
// patches. The 63 mm depth of the recessed diffuser projects an
// 85.5 mm blind strip onto the 372 mm opening for this measurement.
const point=bake([[0,42.8,16.17,0,.29,1,.0001,2]])
const y=5.2,z=3.83,r=hypot(y,z),cos=(.29*y+z)/(r*hypot(.29,1))
const lux=15*3/(2*PI)*cos**2*(y/r)/(r*r+1.35)
const clear=1-.063*y/(.372*z)
const front=width*2+1
near(lux,.08436,.0001)
near(point(0,48,20,front,102),lux,.0001)
near(point(0,48,20,front),lux*clear,.0001)
assert.ok(point(0,48,16,front,102)>0)
assert.equal(point(0,48,16,front),0)
// An interception on the service rail, and a second ray passing the
// rail 0.64 m off centre. Both start at the real 120 W ceiling head.
const dz=14.91-10.59
assert.equal(hallPath(14.41,5.37,14.91,(14.41-6.36)*1.01,0,dz*1.01),0)
assert.equal(hallPath(14.41,5.37,14.91,(14.41-7)*1.01,0,dz*1.01),1)
// Include the end prisms in the incident and the transmitted cubes.
const room=bake(hallLamps)
near(room(0,0,0,2),675,1)
near(.6*room(0,0,0,2)+.4*room(0,0,2,2),662,1)
near(room(0,-46,0,2),480,1)
near(.6*room(0,-46,0,2)+.4*room(0,-46,2,2),498,1)
near(room(0,48,16,front),53,1)
near(room(0,50,8,front),334,1)
near(room(0,0,28,front+1),652,1)
assert.ok(room(0,-10,0,2)<.5*room(0,-10,0,2,102))
assert.ok(room(6,48,12,front)>room(0,50,8,front))
for(let x=-20;x<=20;x+=4)for(let y=-48;y<=48;y+=4)
 for(let z=0;z<=28;z+=4)for(const c of [0,1,2,front-1,front,front+1])
  assert.ok(room(x,y,z,c)<=room(x,y,z,c,102))

// Compare the spherical polygon in hallOpening against independent
// differential view factors for the soil seen through the doorway.
function opening(py,pz){
 const d=py+53,h=Math.min(13,pz)
 const q=[[-9,0],[9,0],[9,h],[-9,h]].map(([x,z])=>new Vector3(x,-d,z-pz))
 const area=new Vector3()
 q.forEach((a,i)=>{
  const b=q[(i+1)%4],c=new Vector3().crossVectors(a,b)
  area.addScaledVector(c,Math.atan2(c.length(),a.dot(b))/c.length())
 })
 const s=.05
 let sum=0
 for(let x=.5*s-9;x<9;x+=s)for(let z=.5*s;z<h;z+=s)
  sum+=s*s*d*d/(x*x+d*d+(z-pz)**2)**2
 near(-area.y/PI,2*sum/PI,1.e-5)
 return -area.y/PI
}
assert.ok(opening(-46,8)>.60)
const far=opening(48,16)
assert.ok(far>.014&&far<.015)
console.log('PASS hall beam visibility, one bounce and projected aperture',{lux,clear,far})
