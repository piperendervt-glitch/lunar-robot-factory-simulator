import assert from 'node:assert/strict'
import {trajectory,height,nearby,radius} from '../src/ryugu-world.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {reportTime,remainingTicks,warpTicks} from '../src/ryugu-clock.mjs'

// Independent apocentre above the equator. The measured grid gives
// r=503.44 m on +X. mu=30.03435,
// u²=(0.014−2πr/27477.432)²+(−0.001)²=0.0102262900177.
// a=1/(2/r−(u²+w²)/mu), e=sqrt(1−r²u²/(mu*a)), h=a(1+e)−r.
// a, e = 277.60690, .83014448 / 280.06351, .83178519 /
// 281.77400, .83290882. Approximate the zero-light-pressure limit
// with large inertia only in this unit test. Samples are ≤10 s apart.
for(const [up,h] of [[.030,4.620744],[.043,9.576182],[.050,13.026040]]){
 const a=trajectory({lat:0,lon:0,z:0},{east:.014,north:-.001,up},0,{mass:1e15})
 assert.ok(Math.abs(a.maxRadial-h)<.002)
}
// Same rounded velocity and mass, different clearance under the arc
// over rock 691. The new relief changes the launch radius at each
// longitude, hence the radial peak and contact time also differ.
const t=1863*DAY+4*3600+56*60+8+518
for(const [lon,clearance,rise,seconds] of [
 [0,6.776,9.562,850.70],[-.175,7.940,9.545,842.13],[-.204,8.019,9.542,810.82]
]){
 const a=trajectory({lat:0,lon,z:0},{east:.014,north:-.001,up:.043},t,{mass:230.025})
 const radial=p=>radius(p.lat,p.lon)+height(p)+p.z-radius(0,lon)
 const peak=a.path.reduce((a,b)=>radial(a)>radial(b)?a:b)
 assert.equal(nearby(peak)[0].id,691)
 assert.ok(Math.abs(radial(peak)-a.maxRadial)<1e-9)
 assert.ok(Math.abs(a.maxHeight-clearance)<.001)
 assert.ok(Math.abs(a.maxRadial-rise)<.001)
 assert.ok(Math.abs(a.first.seconds-seconds)<.01)
}

// Round up to the first whole second covering the return signal.
// 803.6812 + 8192 / 789.5356 = 814.057
// 1042.4834 + 8192 / (469.2466 × 2) = 1051.212
// 514.6136 + 8192 / (1925.6481 × .5) = 523.122
for(const [day,radio,seconds] of [[405,1,815],[1032,2,1052],[1863,.5,524]])
 assert.equal(reportTime(day*DAY,{radio})-day*DAY,seconds)
// At 30 Hz 2 s−1 tick=59 ticks, 1−1/30 s=29 ticks, 1−1 s=0.
for(const [now,end,expected] of [[1/30,2,59],[1/30,1,29],[1,1,0]]){
 const epoch=1863*DAY
 assert.equal(remainingTicks(epoch+now,epoch+end),expected)
 assert.equal(warpTicks(2e6,epoch+now,epoch+end,false),expected)
 assert.equal(warpTicks(2e6,epoch+now,epoch+end,true),2e6)
}
console.log('PASS Ryugu local and radial height, report time and tick boundaries')
