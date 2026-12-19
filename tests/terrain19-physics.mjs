import assert from 'node:assert/strict'
import {spline,printDepth} from '../src/track-surface.mjs'
import {crossings} from '../src/wheel-marks.mjs'
import {stellarMoment,skyIrradiance,hemisphereGain} from '../src/star-view.mjs'
import {ZERO_FLUX} from '../src/stars.mjs'
import {gravelShader} from '../src/gravel.mjs'

const near=(a,b,e=1e-12)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
// With h=0, 1/2 and 1 the radii are .11, .165 and .33. The centred
// jitter reaches .39, .335 and .17 respectively, just tangent to the rim.
assert.ok(gravelShader.includes('(1.-2.*radius)*jitter'))
for(const [h,offset] of [[0,.39],[.5,.335],[1,.17]])
 near(.5*(1-2*(.11+.22*h*h)),offset)
// A single full-pressure node. At offset t the central weight is
// 3/4 - t² and its physical derivative is -20t / m. Multiply by the
// other axis' weight for the two-dimensional tensor product.
const basis=t=>spline[0].map((a,i)=>a+t*(spline[1][i]+t*spline[2][i]))
const slope=t=>spline[1].map((b,i)=>10*(b+2*t*spline[2][i]))
for(const [u,v,h,dx,dy] of [
 [0,0,.5625,0,0],                     // (3/4)²
 [.25,0,.515625,-3.75,0],            // (11/16)(3/4), -5(3/4)
 [.5,-.25,.34375,-6.875,2.5]         // (1/2)(11/16), -10(11/16), 5/2
]){
 near(basis(u)[1]*basis(v)[1],h)
 near(slope(u)[1]*basis(v)[1],dx)
 near(basis(u)[1]*slope(v)[1],dy)
}
// Shift by one node at the half cell. Equal values and slopes, no seam.
assert.deepEqual(basis(.5),[0,.5,.5])
assert.deepEqual(basis(-.5),[.5,.5,0])
assert.deepEqual(slope(.5),[0,-10,10])
assert.deepEqual(slope(-.5),[-10,10,0])

// Encoder reference = 90° + asin(9/160) - .0125 rad = 1.6145760322.
// Cross at 1/4, 1/2 and 3/4 of a 40 mm, 0.04 rad tick including reverse.
for(const [a,b,x] of [[-.05,.15,.01],[.10,-.10,.02],[-.15,.05,.03]]){
 const out=[]
 crossings({wheel:1.6145760322+a,x:0,y:-4,a:.1},
           {wheel:1.6145760322+b,x:.04,y:-4,a:.14},out)
 assert.equal(out.length,3)
 near(out[0],x,1e-10);near(out[1],-4);near(out[2],.1+x,1e-10)
}
// 14 mm lead over 72 mm. At 36 mm lateral offset the ridge is 7 mm
// back, at d=9 mm its strength is .3+.7*.5, and the 66 mm shoulder
// has area (72-66)/12=.5. A stamp never wraps beyond the 144 mm width.
near(printDepth(0,-.007,.036),1)
near(printDepth(0,.002,-.036),.65)
near(printDepth(.2,-.01283333333333333,.066),.6)
near(printDepth(.2,0,.08),.2)

// A unit-flux star at zenith, a double star (0, .8, .6), a source
// below the horizon. Dot the moment with local up, in zero-mag units.
const up=[0,0,1]
for(const [dir,flux,y,z] of [
 [up,1,0,1],[[0,.8,.6],2,1.6,1.2],[[0,.8,-.6],3,0,0]
]){
 const m=stellarMoment([{dir,flux}],up)
 near(m.x/ZERO_FLUX,0);near(m.y/ZERO_FLUX,y);near(m.z/ZERO_FLUX,z)
}
// π × 10^(-.4(24+26.74)) × (648000/π)² = 6.760831919e-10.
// Add the vertical flux in solar units. The eye multiplies by 16.
near(skyIrradiance(0,true),6.760831919e-10,1e-19)
near(skyIrradiance(1e-9,true),1.676083192e-9,1e-18)
near(skyIrradiance(6e-10,false),2.041733107e-8,1e-17)
// Hemisphere response (.5 + .5 cos θ) has reciprocals 2, 4/3, 1.
for(const [z,gain] of [[0,2],[.5,4/3],[1,1]])near(hemisphereGain(z),gain)
console.log('PASS pressure spline, wheel encoder, chevron impressions and stellar irradiance')
