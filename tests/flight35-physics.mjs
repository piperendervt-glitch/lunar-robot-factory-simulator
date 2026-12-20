import assert from 'node:assert/strict'
import {EARTH,MOON,mission,flightState} from '../src/physics.mjs'
import {PRELUDE,flightFrame} from '../src/opening.mjs'
import {transferPoint} from '../src/flight-chart.mjs'

const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
// D=384,400 km. A craft at (.3,.4) D and its two rotations:
// 115,320 / D=.3, 153,760 / D=.4 and hypot(3,4)/10=.5.
// Distance from the surface is 192,200−6,371 = 185,829 km.
for(const [earth,moon] of [
 [[-115320,-153760,0],[269080,-153760,0]],
 [[153760,-115320,0],[153760,269080,0]],
 [[115320,153760,0],[-269080,153760,0]]
]){
 const p=transferPoint({earth:earth.map(v=>1000*v),moon:moon.map(v=>1000*v),lunarAxis:[0,0,1]})
 close(p.x,.3);close(p.y,.4);close(p.earth,185829000)
}
// Earth-Moon line along Y. Ship on the line at 1/4, 1/2, 3/4 D.
// To reach the Moon's surface, subtract 1,737.4 km from (288300,
// 192200,96100) km. Earth distances use radius 6371 km.
for(const [x,e,m] of [[.25,89729,286562.6],[.5,185829,190462.6],[.75,281929,94362.6]]){
 const p=transferPoint({earth:[0,-MOON.distance*x,0],moon:[0,MOON.distance*(1-x),0],lunarAxis:[0,0,1]})
 close(p.x,x);close(p.y,0);close(p.earth,e*1000);close(p.moon,m*1000)
}
// Meridian arc on a 1,737,400 m sphere for 1, .1, .001 radians.
const f=mission(),lunar=f.lunar
for(const [angle,metres] of [[1,1737400],[.1,173740],[.001,1737.4]]){
 const state={...f,lunar:t=>t===f.handoff?lunar(t):{...lunar(t),theta:lunar(f.handoff).theta-angle}}
 close(flightState(state,f.deorbit).rangeToSite,metres)
}
// Vertical travel transfers the same 8.6(1−t/3.85)^2 metre offset
// into the Moon-relative vector. Factors 1, 9/16, 1/4, 1/16 and 0.
for(const [s,m] of [[0,8.6],[.9625,4.8375],[1.925,2.15],[2.8875,.5375],[3.85,0]]){
 const sample=flightFrame(PRELUDE,s),p=transferPoint(sample)
 close(p.moon,m);close(sample.altitude,m);close(sample.rangeToSite,0)
 close(Math.hypot(...sample.moon.map((v,i)=>v-sample.earth[i])),MOON.distance)
 assert.ok(p.earth>MOON.distance-EARTH.radius-MOON.radius-8.6)
}
console.log('PASS 35 · rotating flight chart, body distances, polar ground range and vertical handoff')
