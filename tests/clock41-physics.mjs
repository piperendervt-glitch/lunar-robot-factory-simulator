import assert from 'node:assert/strict'
import {trajectory,height,nearby,radius} from '../src/ryugu-world.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {reportTime,remainingTicks,warpTicks} from '../src/ryugu-clock.mjs'

// Independent apocentre above the equator. r=502, mu=30.03435,
// u²=(0.014−2πr/27477.432)²+(−0.001)²=0.0101598046075.
// a=1/(2/r−(u²+w²)/mu), e=sqrt(1−r²u²/(mu*a)), h=a(1+e)−502.
// a, e = 276.56204, .83172410 / 279.00010, .83334177 /
// 280.69759, .83444966. Approximate the zero-light-pressure limit
// with large inertia only in this unit test. Samples are ≤10 s apart.
for(const [up,h] of [[.030,4.585353],[.043,9.502543],[.050,12.925594]]){
 const a=trajectory({lat:0,lon:0,z:0},{east:.014,north:-.001,up},0,{mass:1e15})
 assert.ok(Math.abs(a.maxRadial-h)<.002)
}
// Same rounded velocity and mass, different clearance under the arc
// over rock 691. The maxima need not occur at the same instant.
const t=1863*DAY+4*3600+56*60+8+518
for(const [lon,clearance] of [[0,7.296],[-.175,8.722],[-.204,8.868]]){
 const a=trajectory({lat:0,lon,z:0},{east:.014,north:-.001,up:.043},t,{mass:230.025})
 const radial=p=>radius(p.lat)+height(p)+p.z-502
 const peak=a.path.reduce((a,b)=>radial(a)>radial(b)?a:b)
 assert.equal(nearby(peak)[0].id,691)
 assert.ok(Math.abs(radial(peak)-a.maxRadial)<1e-9)
 assert.ok(Math.abs(a.maxHeight-clearance)<.001)
 assert.ok(Math.abs(a.maxRadial-9.488)<.001)
 assert.ok(Math.abs(a.first.seconds-887.84)<.01)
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
