import assert from 'node:assert/strict'
import {bladeSection,foldPoint} from '../src/mobility.mjs'

const same=(actual,expected)=>actual.forEach((v,i)=>assert(Math.abs(v-expected[i])<1e-10,
 `${v} differs from ${expected[i]}`))

// The leading corner starts at y=9 mm. x is clipped to
// sqrt(160²−9²) = 159.74667446 mm, even at the middle of the chevron.
// Half-way across and at the lip, subtract 7/160 and 14/160 radians
// from asin(9/160). Then 160 sin(a) gives +2.00470041 and −4.99443569 mm.
for(const [z,y] of [[0,.009],[.036,.002004700409],[-.072,-.004994435692]])
 same(bladeSection(z)[3],[.159746674457,y,z])

// On a 4 × 4 bay the binding stays at full recess. An interior fold at
// (2,2) moves 0.24/4, −0.29/4, then recedes 0.5+0.26−0.24. At (1,3)
// the reverse excursions give 0.76/4−0.5, 3.29/4−0.5, −(0.5−0.26+0.24).
same(foldPoint(0,2,4,4,1,1),[-.5,0,-1])
same(foldPoint(2,2,4,4,1,-1),[.06,-.0725,-.52])
same(foldPoint(1,3,4,4,-1,1),[-.31,.3225,-.48])
console.log('PASS  Grouser angular lead and insulation tuck arithmetic')
