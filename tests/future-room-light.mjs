import assert from 'node:assert/strict'
import {DataUtils} from 'three'
import {workLightVolume,worksLamps,hallLamps,workBeam} from '../src/future-room-light.mjs'
import {hangarLamp} from '../src/future-hangars.mjs'
import {roomBeams} from '../src/future-task-lights.mjs'
import {SENSOR} from '../src/exposure.mjs'

for(const [lamps,count,kW] of [[worksLamps,294,44.28],[hallLamps,98,22.288]]){
 assert.equal(lamps.length,count)
 assert.ok(Math.abs(lamps.reduce((s,a)=>s+a[6],0)-kW)<1e-6)
}
const bake=workLightVolume()
let r
do{r=bake.next()}while(!r.done)
const texture=r.value
const {width,height,data}=texture.image
assert.ok(data.every(v=>v<31744))
const lux=(x,y,z,c,hall=false)=>{
 const i=19+x/2+width*((hall?129:47)+y/2+height*z/2)
 return DataUtils.fromHalfFloat(data[4*i+c])*136000/SENSOR
}
const near=(a,b,e=.5)=>assert.ok(Math.abs(a-b)<e,a+' / '+b)
// Independent sum on an oriented receiver. The grid keeps the full
// incident value in blue and the shadowed direct component in alpha.
function direct(x,y,lamps,z=0,ny=0,nz=1){
 let E=0
 for(const [u,v,h,a,b,c,k,n] of lamps.flatMap(roomBeams)){
  const r=Math.hypot(x-u,y-v,z-h)
  if(r>=34)continue
  const cosine=((x-u)*a+(y-v)*b+(z-h)*c)/(r*Math.hypot(a,b,c))
  const receiver=Math.max(0,(v-y)*ny+(h-z)*nz)/r
  if(cosine>0)E+=(n+1)*k*150000/(2*Math.PI)*cosine**n*receiver/(r*r+1.35)
 }
 return E
}
// One cell in each 32-cell optic feeds the end window. Recompute both
// direct and once-returned light with the split loading-lane prism.
for(const [x,y,expected,net,hall] of [[0,84,615.705,616],[20,84,399.599,410],
 [0,76,803.073,10],[0,40,429.029,435],[0,-80,258.333,264],
 [0,0,541.813,719,true],[0,-46,474.351,480,true]]){
 const E=direct(x,y,hall?hallLamps:worksLamps)
 near(E,expected,.001)
 const returned=lux(x,y,0,2,hall)-E
 if(hall)near(returned,y===0?177.59:5.36,.35)
 else assert.ok(returned>0&&returned<16)
 near(lux(x,y,0,2,hall)-lux(x,y,0,3,hall),net,1)
}
// 0.8 m work plane between the floor and 2 m grid layers.
for(const [x,y,expected,hall] of [[0,84,635],[20,84,428],[20,60,388],[0,40,447],
 [0,0,705,true],[0,-46,498,true],[4,-34,580,true]]){
 const upward=z=>lux(x,y,z,2,hall)-lux(x,y,z,3,hall)
 const E=.6*upward(0)+.4*upward(2)
 near(E,expected,1)
 assert.ok(E>=300&&E<=750)
}
// A second numerical integral over the penumbra of each live spot.
for(const [w,a,p] of [[60,.96,.93],[160,1.13,.65],[240,.913,.65]]){
 const intensity=136000*workBeam(w,a,p)
 const outer=Math.cos(a),inner=Math.cos((1-p)*a)
 let flux=0
 for(let i=0;i<2000;i++){
  const u=Math.min(1,((i+.5)/2000)*(1-outer)/(inner-outer))
  flux+=intensity*u*u*(3-2*u)*2*Math.PI*(1-outer)/2000
 }
 near(flux,150*w,.02)
}
// The front of the machine, far wall and soffit seen from the stop.
// Compare the independent beam integral and the grid with one return.
for(const [y,z,down,beam,total] of [[-42,2,false,319.428,385],[-40,4,false,380.998,426],
 [-38,8,false,415.025,451],[50,8,false,321.598,389],[0,28,true,564.044,659]]){
 near(direct(0,y,hallLamps,z,down?0:-1,down?-1:0),beam,.001)
 near(lux(0,y,z,2*width+(down?2:1),true),total,1)
}
// HANGAR 2. Five 600 W diffusers at 150 lm/W, aimed into the bay.
const {step,y,z,flux,slope,areaTerm}=hangarLamp
near(flux*5/150,3000)
for(const [v,h,wall,expected] of [[-4.23,0,false,579],[-4.23,.8,false,635],
 [-3.5,6,true,475],[9.32,8,true,402]]){
 const dy=v-y,dz=z-h
 const projected=(dz+slope*dy)/Math.hypot(1,slope)
 // Each lens has a cos² distribution about its tilted normal.
 const E=[-2,-1,0,1,2].reduce((a,i)=>{
  const d=Math.hypot(dy,dz,step*i)
  return a+3*flux/(2*Math.PI)*(projected/d)**2*(wall?dy:dz)/d/(d*d+areaTerm)
 },0)
 near(E,expected)
}
// Undersides receive floor return without an ambient term.
assert.ok(lux(0,76,4,2+2*width)>0)
assert.ok(lux(4,-34,0,2,true)>lux(14,-34,0,2,true))
assert.ok(lux(0,0,28,2+2*width,true)>0)
// Separate beams graze the curved end wall at the end of each rail.
for(const side of [-1,1]){
 assert.ok(lux(6*side,48,12,1+2*width,true)>lux(0,48,12,1+2*width,true))
 assert.ok(lux(20*side,0,24,2+2*width)>0)
}
texture.dispose()
console.log('PASS work lights of the hall and the assembly works: lamps, floor return, no ambient term')
