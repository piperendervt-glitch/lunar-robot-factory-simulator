import assert from 'node:assert/strict'
import {shadowToe} from '../src/sensor.mjs'

// Test the common print toe with both limiting values of the highlight
// range. Up to 0.02, the shoulder and the mid-grey terms are inactive.
function shadow(grey,range){
 const v=Math.max(0,(grey-.007)/(.074-.007))
 const fraction=1-v*v*(3-2*v)
 const gain=shadowToe.height*fraction/(shadowToe.knee+grey)
 return grey*(1+gain+.051*(1-range)+.106*range)
}
let peak=0
for(const f of [0,.5,1]){
 let previous=shadow(0,f)
 assert.equal(previous,0)
 for(let k=1;k<=20000;k++){
  const value=shadow(k/1e6,f),slope=(value-previous)*1e6
  assert.ok(slope>0&&slope<=5)
  peak=Math.max(peak,slope)
  previous=value
 }
}
// At 0.002, 0.034 * 2 / 12 is added, plus the 5.1% shoulder term.
assert.ok(Math.abs(shadow(.002,0)-.007768666666666667)<1e-12)
assert.ok(Math.abs(peak-4.506)<.001)
console.log('PASS dark response, maximum slope',peak)
