import assert from 'node:assert/strict'
import {earthQuote,transferTicks,packetRate,cardWear,annualChips} from '../src/offload.mjs'
import {bestPeriod,analyseFrame} from '../src/compute-orders.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' ≠ '+b)

// 10−0−0, 10−2−6.912 and saturated 4−2−2.5, in Mbit/s.
close(packetRate(10,0,0),10)
close(packetRate(10,2,6.912),1.088)
close(packetRate(4,2,2.5),0)
assert.equal(transferTicks(24,10),72)   // 2.4 s
assert.equal(transferTicks(.9216,4),7)   // 6.912 ticks, rounded up
assert.equal(transferTicks(.08,2),2)     // 1.2 ticks
assert.equal(transferTicks(24,0),Infinity)

// Processing, transmission in both directions, propagation. Tariffs
// apply to the unrounded payload, not the number of 30 Hz link slots.
const route=earthQuote('route',10)
assert.equal(route.ticks,72+39+90+3+39)
close(route.link,.0625) // (24 + 1) × 0.0025
close(route.cpu,.045)   // 3 × 0.015
close(route.total,.1075)
const image=earthQuote('image',4)
assert.equal(image.ticks,7+42+60+1+42)
close(image.link,.002504) // (0.9216 + 0.08) × 0.0025
close(image.cpu,.03)
close(image.total,.032504)
const line=earthQuote('timetable',10,2)
assert.equal(line.ticks,18+39+120+1+39)
close(line.link,.031) // (6 + 0.2) × 0.0025 × 2
close(line.cpu,.12)
close(line.total,.151)
const design=earthQuote('design',4)
assert.equal(design.ticks,300+42+240+15+42)
close(design.link,.105) // 42 × 0.0025
close(design.cpu,.12)
close(design.total,.225)
assert.equal(earthQuote('route',0).ticks,Infinity)

// Cartridge wear: powered hours/20000 + absorbed Gy/10.
close(cardWear(2000,0),.1)
close(cardWear(1000,2.5),.3)
close(cardWear(10000,5),1)
// One 100 kg cart, integral 60 to 3600 s periods.
assert.equal(bestPeriod(2),60)
assert.equal(bestPeriod(.3),334)
assert.equal(bestPeriod(.01),3600)
for(const [dz,slopes] of [[.19,0],[.2,0],[.21,1]]){
 const a=analyseFrame({x:0,y:0,objects:[{x:3,y:4}],indices:[0,33],points:[[0,0,0],[1,0,dz]]})
 assert.deepEqual(a,{pairs:1,slopes,objects:1,nearest:5})
}
const chipStore={consumption:[{t:0,grams:25},{t:86400,grams:50}]}
for(const [day,grams] of [[364,75],[365,50],[366,0]])assert.equal(annualChips({chipStore,t:day*86400}),grams)
console.log('PASS Earth round trip, shared bandwidth, data charges, card wear, slope samples and 365-day totals')
