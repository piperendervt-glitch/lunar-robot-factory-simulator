import assert from 'node:assert/strict'
import {plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {granuleBed,impactBed,fragmentShadows,wallReturn} from '../src/future-road.mjs'
import {clodReturn} from '../src/future-trail-light.mjs'
import {residual} from '../src/track-surface.mjs'
import {trailClods,stoneMesh,aggregateProfile} from '../src/stones.mjs'

// Independent trigonometric calculation of the projected solid angle.
const sun=lunarSky(plan.utc),rise=Math.tan(sun.el)
const check=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.01,{actual,expected})
const lux=136000
check(lux*sun.z,3473.80)
const tilt=20*Math.PI/180
check(lux*Math.sin(sun.el+tilt),49763.87)
check(lux*wallReturn(rise,Math.tan(tilt),.5),597.17)
assert.equal(wallReturn(rise,0,0),0)
assert.equal(wallReturn(-.5,.1,1),0)

// Crosswise sunlight, level trail, 40 cm tyre, 8 cm to the crest.
// The stationary bed retains only the residual sinkage after passage.
const floor=residual(plan.car.pressure,plan.car.tread)
assert.equal(floor,.005)
const step=floor+.27*floor
const exposed=(plan.car.tread+.08-step/rise)/plan.car.tread
assert.ok(Math.abs(exposed-.578693)<1e-5)
const grade=1.5*step/.08
check(lux*wallReturn(rise,grade,grade+step/.4),20.95)

// Light-space squares cover the face of a 10 cm clod. A nearer
// blocker hides that face. A more distant one subtends less area.
const received=d=>lux*clodReturn([d,d,d,d],[0,Math.cos(sun.el),sun.z])
check(received(.1),1109.16)
check(received(.125),707.30)
check(received(.2),226.36)
assert.equal(received(-.1),0)
assert.equal(received(.42),0)

// Mip-independent height profile and the true opposite horizon,
// checked by exhaustive search at texels crossing the tile seam.
const n=384,w=n+32,data=new Uint8Array(4*w*w)
const impacts=impactBed(3)
fragmentShadows(data,w,0,impacts,'walls')
for(let j=0;j<n;j+=11)for(let i=0;i<n;i+=7){
 const at=k=>impacts[j*n+(i+k)%n]
 let best=0
 for(let k=1;k<=55;k++)best=Math.max(best,(at(k)-at(0))/k)
 const byte=data[4*((j+16)*w+i+16)+1]
 assert.ok(Math.abs(byte-Math.min(1,best/.56)*255)<=.50001)
}
const z=granuleBed()
let slope=0,covered=0
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const at=k=>z[j*n+(n+i+k)%n]
 assert.ok(at(0)>=0&&at(0)*.005<=.00675)
 slope+=((at(1)-at(-1))/2)**2
 if(at(0)>0)covered++
}
assert.ok(Math.abs(Math.sqrt(slope/z.length)-.08781)<.00001)
assert.ok(Math.abs(covered/z.length-.60)<.01)
for(const s of trailClods(964,-1848)){
 const cap=aggregateProfile(s,0,2,1)
 assert.ok(cap.d>=.01&&cap.d<=.05)
 const {position}=stoneMesh([cap])
 const high=Math.max(...position.filter((_,k)=>k%3===2))
 assert.ok(high>0&&high<=.004)
}
console.log('PASS settled granules, two horizons, reflected sunlight and tyre profile',{covered,exposed})
