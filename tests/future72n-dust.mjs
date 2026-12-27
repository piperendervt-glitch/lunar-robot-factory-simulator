import assert from 'node:assert/strict'
import {MOON} from '../src/physics.mjs'
import {futureGround} from '../src/future-plan.mjs'
import {singleGrain} from '../src/future-scatter.mjs'
import {rideCar,traffic,speed} from '../src/future-ride.mjs'

const near=(x,y,t=1e-7)=>assert.ok(Math.abs(x-y)<t,[x,y])
near(speed,25/6)
near(MOON.g,1.624)
// 12% diffuse reflectance gives sqrt(1-w)=.88/1.12=11/14.
near(singleGrain(.12),75/196)
for(const r of [0,.088,.116,.126,.130,.132,.172,1]){
 const s=Math.sqrt(1-singleGrain(r))
 near((1-s)/(1+s),r)
}
// Integrate the cosine-law returns on the projected disc, with unit
// sphere area element d(phi) d(z), instead of using the phase formula.
const phase=mu=>8/(3*Math.PI)*(Math.sqrt(1-mu*mu)-mu*Math.acos(mu))
near(phase(-1),8/3)
near(phase(0),8/(3*Math.PI))
near(phase(1),0)
let phaseMean=0
for(let i=0;i<4096;i++)phaseMean+=phase((i+.5)/2048-1)/4096
near(phaseMean,1)
for(const mu of [-.72,-.26,0,.26,.72]){
 let projected=0
 for(let i=0;i<512;i++){
  const z=(i+.5)/512,r=Math.sqrt((1-z*z)*(1-mu*mu))
  for(let j=0;j<512;j++)projected+=z*Math.max(0,r*Math.cos(2*Math.PI*j/512)-mu*z)
 }
 near(phase(mu),8*projected/(512*512),.00002)
}
// The launch data are the actual four wheel contacts on a shared
// strip at 125 mm spacing. Decode the binary as a GPU sampler would.
import {readFileSync} from 'node:fs'
import {DataUtils} from 'three'
import {contactStrip} from '../src/future-grain-launch.mjs'
const {grainTrack,grainFloor}=contactStrip(readFileSync(new URL('../src/tex/grain-lane.bin',import.meta.url)))
const {width:n,data:path}=grainTrack.value.image
const height=grainFloor.value.image.data
const checkpoints=[]
for(const time of [119.3,159.3,12,217,119.3]){
 for(const vehicle of [rideCar(time),traffic(time).lead]){
  const s=vehicle.s*8,i=Math.floor(s),u=s-i
  function read(row,k){
   const j=4*(row*n+i)+k
   return path[j]+u*(path[j+4]-path[j])
  }
  near(vehicle.x,read(0,0),.002)
  near(vehicle.y,read(0,1),.002)
  near(vehicle.steer,read(1,1),.003)
  for(const [j,w] of vehicle.wheels.entries()){
   near(w.x,read(0,0)+read(2+(j>>1),2*(j%2)),.003)
   near(w.y,read(0,1)+read(2+(j>>1),2*(j%2)+1),.003)
  }
  // Cover both wheel paths, the crown and the two soft road edges.
  for(const row of [12,31,40,49,68]){
   const d=(row-40)/8
   const x=path[4*i]-d*path[4*i+3],y=path[4*i+1]+d*path[4*i+2]
   const z=path[4*(n+i)]+DataUtils.fromHalfFloat(height[row*n+i])
   near(futureGround(x,y),z,.002)
  }
  checkpoints.push([vehicle.x,vehicle.y,read(1,0)])
 }
}
assert.deepEqual(checkpoints.slice(0,2),checkpoints.slice(-2))
console.log('PASS all eight contacts, cross grade and rewound track')
