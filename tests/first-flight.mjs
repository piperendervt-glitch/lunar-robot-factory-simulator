import assert from 'node:assert/strict'
import {EARTH,FIRST_ROCKETS,firstMission,flightState,mission} from '../src/physics.mjs'
import {PRELUDE,flightFrame} from '../src/opening.mjs'

const close=(actual,expected,tolerance=.002)=>
 assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} versus ${expected} ± ${tolerance}`)

// Work backwards using the two exhaust velocities and the reference
// trim fraction. For the minimum, 1280 exp(1823.1991 / 3187.16125)
// = 2268.015 kg. Multiplying by exp(927.9050 / 3353.8743) gives
// 2990.892 kg, then × 9850 / 9813.83760 = 3001.912 kg.
// The axial Δv varies slightly with the Earth parking orbit.
const samples=[
 // tier, landed, axial Δv, belly propellant, axial propellant, trim, wet
 ['medium',550+360+210+160,927.9050,988.015,722.877,11.021,3001.912],
 // One collector, two builders, a battery and one mirror kit.
 ['large',1280+180+2*60+100+9,927.9395,1303.716,953.899,14.543,3961.158],
 // Power preset swaps a reactor and builder for PV, batteries and a mirror.
 ['large',4191-1500-60+2*55+2*100+9,927.8983,2277.065,1665.991,25.400,6918.456],
 // Standard without a mirror, then with one, filling the tanks.
 ['heavy',4200-9,927.8966,3234.976,2366.832,36.085,9828.893],
 ['heavy',4200,927.8964,3241.923,2371.914,36.162,9850]
]
for(const [tier,landed,dv,belly,axial,trim,wet] of samples){
 const f=firstMission(tier,landed),plan={tier,landed}
 assert.ok(f.valid)
 const brake=landed*Math.exp(1823.1991/(325*9.80665))
 const capture=brake*Math.exp(dv/(342*9.80665))
 close(f.descent.mass,brake)
 close(f.captureBurn.mass,capture)
 close(f.wet,capture*9850/9813.83760)
 close(f.descent.mass-landed,belly)
 close(f.captureBurn.mass-f.descent.mass,axial)
 close(f.trim,trim)
 close(f.wet,wet)
 close(f.wet-landed,belly+axial+trim)
 // Empty stack plus wet lander. Each scaled first stage expends
 // 418000 k kg, then drops 28500 k kg before the upper engine starts.
 const k=FIRST_ROCKETS[tier].booster/446500
 close(f.m,542100*k+wet)
 close(f.trace.find(s=>s.t===f.second).m,95600*k+wet)
 close(f.rocket.first.thrust,7750000*k)
 close(f.rocket.upper.thrust,1250000*k)
 close(f.rocket.scale**3,k,1e-12)
 close(f.park.u,0)
 close(f.park.v,Math.sqrt(EARTH.mu/f.park.r))
 assert.ok(f.dv.reserve>488&&flightState(f,f.fairing).altitude>1e5)
 const at=t=>flightFrame(t,0,plan)
 let last=-Infinity
 for(let t=0;t<=PRELUDE;t+=.25){
  const s=at(t)
  assert.ok(s.time>last&&s.altitude>=0&&Number.isFinite(s.speed))
  last=s.time
 }
 close(at(34).time,f.park.t)
 close(at(34).altitude,f.park.r-EARTH.radius)
 close(flightFrame(PRELUDE,3.85,plan).time,f.touchdown)
 console.log('PASS',tier,landed,'kg at touchdown,',wet,'kg at injection')
}

for(const [tier,limit] of [['medium',1410],['large',3010],['heavy',4200]]){
 assert.ok(firstMission(tier,limit).valid)
 const over=firstMission(tier,limit+1)
 assert.ok(!over.valid&&over.wet>FIRST_ROCKETS[tier].tli)
}
assert.ok(!firstMission('small',1280).valid)
assert.ok(!firstMission('unknown',1280).valid)
assert.ok(!firstMission('medium',NaN).valid)
assert.throws(()=>flightFrame(0,0,{tier:'small',landed:1280}),RangeError)
// Same cargo on two launchers, then different cargo on the same launcher.
// Seeking or returning to the reference flight must never reuse stale cuts.
const frame=(tier,landed)=>flightFrame(34,0,{tier,landed})
const medium=frame('medium',1280),large=frame('large',1280),extra=frame('large',1689)
for(const field of ['altitude','speed','time']){
 assert.notEqual(medium[field],large[field])
 assert.notEqual(large[field],extra[field])
}
assert.ok(medium.scale<large.scale&&large.scale<1)
assert.deepEqual(frame('medium',1280),medium)
close(flightFrame(34).time,mission().park.t)
console.log('PASS first-flight capacities, retargeted orbit and opening playback')
