import assert from 'node:assert/strict'
import {allocate} from '../src/power.mjs'

const circuit=(kw,rank=1)=>({enabled:true,rank,kw})
const pulse=(target,peak,rank)=>({...circuit(target,rank),pulse:{target,peak}})
const delivered=l=>l.kw*l.fraction
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b)

// Three finishing pulses in one tier, with a higher-priority 1 kW load.
// At half supply duty the 8 kW pulse uses its last 1 kW, the 4 kW pulse
// gets 2 of its last 3 kW and the third is exactly at its 1 kW knee.
const a=pulse(1,8),b=pulse(3,4),c=pulse(1,2),steady=circuit(6)
const high=pulse(1,8,2),low=pulse(2,3,0),off={...circuit(0),enabled:false}
const loads=[b,low,a,steady,high,c,off]
allocate(loads,8)
assert.deepEqual(loads.map(delivered),[2,0,1,3,1,1,0])
assert.deepEqual(loads.map(l=>l.fraction),[.5,0,.5,.5,1,.5,0])

// Sweep either side of each knee. Reuse the same circuits as the mirror
// calculation does, changing both the power budget and furnace demand.
for(const kw of [6,0,1.5])for(const f of [.75,.05,1,.25,.125,.99,.8,.4,0]){
 steady.kw=kw
 const demand=[Math.min(4*f,3),0,Math.min(8*f,1),kw*f,1,Math.min(2*f,1),0]
 const supply=demand.reduce((sum,x)=>sum+x,0)
 for(const order of [loads,loads.slice().reverse()]){
  allocate(order,supply)
  loads.forEach((l,i)=>close(delivered(l),demand[i]))
  if(kw||f<.75)for(const l of [a,b,c,steady])close(l.fraction,f)
 }
}

// The sole pulse in each of three different tiers uses the original
// one-pulse solution. Only the intermediate priority is shed here.
const middle=pulse(1,4)
const separate=[low,middle,circuit(6),high]
allocate(separate,5)
assert.deepEqual(separate.map(delivered),[0,1,3,1])
assert.equal(middle.kw,2)
allocate(separate,10)
assert.deepEqual(separate.map(delivered),[2,1,6,1])
allocate(separate,.5)
assert.deepEqual(separate.map(delivered),[0,0,0,.5])
console.log('PASS seed factory · finishing pulses share one bus by priority, peak and remaining energy')
