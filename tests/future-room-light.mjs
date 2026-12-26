import assert from 'node:assert/strict'
import {DataUtils} from 'three'
import {workLightVolume,worksLamps,hallLamps} from '../src/future-room-light.mjs'
import {SENSOR} from '../src/exposure.mjs'

for(const [lamps,count,kW] of [[worksLamps,294,1397.4],[hallLamps,98,201.4]]){
 assert.equal(lamps.length,count)
 assert.ok(Math.abs(lamps.reduce((s,a)=>s+a[6],0)-kW)<1e-6)
}
const bake=workLightVolume()
let r
do{r=bake.next()}while(!r.done)
const texture=r.value
const {width,height,data}=texture.image
assert.ok(data.every(v=>v<31744))
// A tilted (cosine^6) 5.8 kW beam 16.36 metres above the floor.
// Directly below it cos(theta) = 1 / sqrt(1+.57²). Other luminaires
// and reflections contribute positive flux at the same point.
const lowerBound=5800*150*7/(2*Math.PI*(16.36**2+1.35)*(1+.57**2)**3)
const lux=(x,y,z,c,hall=false)=>{
 const i=19+x/2+width*((hall?129:47)+y/2+height*z/2)
 return DataUtils.fromHalfFloat(data[4*i+c])*136000/SENSOR
}
assert.ok(lux(10,0,0,2)>lowerBound)
// The assembly jig gets more light than the storage area. Undersides
// receive light reflected by floor and equipment, with no ambient term.
assert.ok(lux(0,76,0,2)>2*lux(0,40,0,2))
assert.ok(lux(0,76,4,2+2*width)>0)
assert.ok(lux(4,-34,0,2,true)>lux(14,-34,0,2,true))
assert.ok(lux(4,-34,0,2,true)>9000)
assert.ok(lux(0,0,28,2+2*width,true)>0)
// Separate beams graze the curved end wall at the end of each rail.
for(const side of [-1,1]){
 assert.ok(lux(6*side,48,12,1+2*width,true)>lux(0,48,12,1+2*width,true))
 assert.ok(lux(20*side,0,24,2+2*width)>0)
}
texture.dispose()
console.log('PASS work lights of the hall and the assembly works: lamps, floor return, no ambient term')
