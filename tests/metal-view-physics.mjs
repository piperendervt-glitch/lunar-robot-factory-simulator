import assert from 'node:assert/strict'
import {incandescence,liftPath,scan} from '../src/metal-view.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9*Math.max(1,b),a+' != '+b)
const vector=(a,b)=>a.forEach((x,i)=>close(x,b[i]))
// At 1873 K and Ω = π sin²(0.2666°) = 6.8018e-5 sr.
// Red    (exp(22135.0292/5772)-1)/(exp(22135.0292/1873)-1)/Ω
// Green  (exp(26159.5800/5772)-1)/(exp(26159.5800/1873)-1)/Ω
// Blue   (exp(31972.8200/5772)-1)/(exp(31972.8200/1873)-1)/Ω
close(incandescence(1873,650),4.9079334138)
close(incandescence(1873,550),1.1623061145)
close(incandescence(1873,450),.1438079638)
for(const nm of [450,550,650]){
 close(incandescence(5772,nm),14702.0615387)
 assert.ok(incandescence(900,nm)<incandescence(1873,nm))
}
// First quarter orbit in a 72-layer rim. Half a perimeter of a
// 496 × 296 mm frame. Layer 6/12 at +46% of the blade length.
vector(scan('wheel',1/288),[0,.145,.002])
vector(scan('frame',1/120),[.248,.148,.002])
vector(scan('blade',.5),[.2668,0,.012])
vector(scan('wedge',1),[-.060,0,.030])
// Ease(1/2) = 1/2. Check the lift, the outboard traverse and the
// final approach to the MRE mount independently.
const at={x:-2.67,y:-2.84,z:.68}
vector(liftPath(at,-3.94,.27),[-2.67,-2.84,1.1605])
vector(liftPath(at,-3.94,.53),[-3.305,-2.95,1.641])
vector(liftPath(at,-3.94,.71),[-3.94,-2.4435,1.641])
console.log('PASS  Furnace radiance, layer toolpaths and dock transfer')
