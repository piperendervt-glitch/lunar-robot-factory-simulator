import assert from 'node:assert/strict'
import {brakedSpeed} from '../src/slide-warning.mjs'

// SI, 1/30 s. A locked rim produces signed shear opposing travel.
// 0.30 + (−120 − (−240) − 30) / 180 / 30 = 0.3166666667 m/s.
// −0.40 + (120 − 30 + 30) / 200 / 30 = −0.38 m/s.
// 0.24 + (−90 − 45 − 15) / 250 / 30 = 0.22 m/s.
// From rest, |240| > 120 + 30. (−240 + 30) / 200 / 30 = −0.035.
for(const [v,m,g,s,r,limit,expected] of [
 [.30,180,-240,-120,30,150,.31666666666666665],
 [-.40,200,30,120,30,150,-.38],
 [.24,250,45,-90,15,110,.22],
 [0,200,240,0,30,120,-.035],
 [0,200,150,0,30,120,0], // static support exactly equals gravity
 [.025,200,100,-60,10,120,0] // sign crossing is clamped at rest
])assert.ok(Math.abs(brakedSpeed(v,m,g,s,r,limit)-expected)<1e-12)
console.log('PASS 42 · locked-wheel forecast, hold and reversal')
