import assert from 'node:assert/strict'
import {discFraction,SUN_RADIUS,terrainSlope,horizon} from '../src/physics.mjs'
import {elevation,farSlope} from '../src/lola.mjs'

const close=(a,b,tol=1e-12)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`)
const deg=Math.PI/180
// Flat terrain. At d=20, 1000 and 75820 m, d²/3474800 gives
// 0.115115 mm, 0.287786 m and 1654.389432 m of curvature drop.
for(const [d,drop] of [[20,.000115115],[1000,.287786347],[75820,1654.389432]])
 close(-terrainSlope(d,0)*d,drop,1e-6)
// Heights 1/100, 20/1000 and 150/5000 give .01, .02, .03 before
// subtracting d/3474800. The highest hill blocks the first two.
const ridge=[[100,1,.00997122136526],[1000,20,.01971221365258],[5000,150,.02856106826292]]
for(const [d,h,s] of ridge)close(terrainSlope(d,h),s)
const mask=Math.atan(Math.max(...ridge.map(([d,h])=>terrainSlope(d,h))))
close(mask/deg,1.635983924,1e-8)
// Centre half a radius below: a 120° circular sector less the
// triangle sqrt(3)/4, all divided by pi. At sqrt(3)/2 radii the
// sector is 60°, with the same triangle. Symmetry gives the upper half.
for(const [q,f] of [[-Math.sqrt(3)/2,.0288344428112],[-.5,.195501109478],
 [0,.5],[.5,.804498890522],[Math.sqrt(3)/2,.971165557189]]){
 close(discFraction(q*SUN_RADIUS,0),f)
 close(discFraction(mask+q*SUN_RADIUS,mask),f)
}
// LOLA raster, zero-based indices. At pixel (2823,4211) the four
// relative heights are [−5.5,−5.5; −6.5,−7]. For (168,−244),
// u=.245344, v=.874247 give −5.5−v(1+u/2) = −6.481492 m.
// (2838,4214) gives 19.5+.453156(1.5+.392595/2)=20.268687 m.
// (2839,4230) gives 5−.5(.864585+.100623)−.864585×.100623.
close(elevation(168,-244),-6.481492,1e-6)
close(elevation(-2,-500),20.268687,1e-6)
close(elevation(-300,-400),4.430398,1e-6)
// Three maxima in independent 20 m steps over the far source raster
// from (0,0,.3). (d,h)=(11060,−190.6644), (12680,−149.2858),
// (31880,87.6062). Slopes −.020422, −.015422, −.006427.
// Retained, quantised support rays should be within .01°.
for(const [az,el] of [[45,-1.16993],[60,-.88357],[75,-.36821]]){
 close(Math.atan(farSlope(0,0,.3,az*2))/deg,el,.01)
}
// At NE the far mountain actually sets the runtime horizon.
close(horizon(0,0,.3,45*deg),Math.atan(farSlope(0,0,.3,90)))
console.log('PASS LOLA pixels, curvature, near and far mountain silhouettes and solar segments')
