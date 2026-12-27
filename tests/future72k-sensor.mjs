import assert from 'node:assert/strict'
import {tourPrint} from '../src/sensor.mjs'

// Unit exposure: .85 * 1 / 2 times the ratio .894 / .860.
assert.equal(tourPrint(0),0)
assert.ok(Math.abs(tourPrint(1)-.4418023255813954)<1e-12)
// 72x preserves the original negative exactly to L=1. It has a tiny
// maximum near -0.011 stops (less than 0.00007 code/stop of descent
// before the join). Count the daylight peak separately from this toe.
const y=t=>255*tourPrint(2**t),h=1/512
let min=Infinity,max=0,delta=0,last=0,falling=false,peaks=0
for(let i=-30/h;i<=30/h;i++){
 const t=i*h,v=(y(t+h)-y(t-h))/(2*h)
 assert.ok(v>0)
 if(t>0&&v<last&&!falling)peaks++
 falling=v<last
 last=v
 if(2**t<.03||t>3)continue
 const stop=y(t+.5)-y(t-.5)
 min=Math.min(min,v,stop)
 max=Math.max(max,v,stop)
 delta=Math.max(delta,Math.abs(y(t+1)-2*y(t)+y(t-1)))
}
assert.equal(peaks,1)
// Sunlit paint and dark stock now span more codes per stop. Bound both
// the peak and the change across a full stop around the new shoulder.
assert.ok(min>=9&&max<=34&&delta<12)
console.log('PASS tour print codes/stop', {peaks,min,max,delta})
