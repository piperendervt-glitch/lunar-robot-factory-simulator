import assert from 'node:assert/strict'
import {plan} from '../src/future-plan.mjs'
import {drives} from '../src/trial-path.mjs'
import {rideCar,traffic} from '../src/future-ride.mjs'
import {passageDeposits,depositedFines} from '../src/future-deposit.mjs'
const a=passageDeposits(plan)
const limits=()=>a.extra.value.toArray()
const run=(leg,t,lap=1)=>{
 const p=leg?drives[leg-1].car(t):rideCar(t)
 if(leg)p.lap=lap
 a.update(p.s,p)
 return limits()
}
const clean=run(0,150)
assert.ok(clean.every(q=>q< -3000))
const first=run(1,8)
assert.ok(first[0]< -305&&first[0]> -310)
assert.ok(run(1,11)[0]> -302)
// The stop is now inside the gate, clear of the tanker turnaround.
const atGate=run(1,drives[0].duration)[1]
assert.ok(Math.abs(run(2,0)[1]-atGate)<1e-8)
assert.ok(run(2,.5)[1]>=atGate-1e-8)
const gate=run(2,3)
assert.ok(gate[1]< -1468&&gate[1]> -1476)
assert.ok(run(2,7)[1]> -1461)
const edge=run(2,drives[1].duration-4)
assert.ok(edge[2]>2198&&edge[2]<2204)
const parked=run(2,drives[1].duration)[2]
assert.ok(Math.abs(run(3,0)[2]-parked)<1e-8)
assert.ok(run(3,.5)[2]>=parked-1e-8)
assert.ok(run(3,3)[2]>2209)
assert.ok(run(1,3,2).every(q=>q>3000))
assert.deepEqual(run(1,8),first)
const {lead}=traffic(50)
a.update(lead.metres,lead)
assert.deepEqual(limits(),first)
assert.deepEqual(run(0,0),clean)
const shader=depositedFines(plan)
assert.ok(!/undefined|NaN|texture\w*\s*\(/.test(shader))
console.log('PASS P8 delayed soil marks at plateau, pad gate and works, restart and rewind')
