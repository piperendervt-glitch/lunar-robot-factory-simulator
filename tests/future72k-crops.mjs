import assert from 'node:assert/strict'
import {sheet} from '../src/mesh.mjs'
import {pack} from '../src/assemblies.mjs'
import {shapeLeaves} from '../src/future-crops.mjs'

// A 40 cm blade tilted atan(4/3) above horizontal. Cross the positive
// Y edge with the direction up the blade. Its face starts at (.8,0,-.6).
const plant=pack(()=>sheet([
 [[0,-.02,0],[0,.02,0]],[[.24,-.02,.32],[.24,.02,.32]]],'3a683b'))
const {normal,position}=plant.attributes
const before=position.array.slice()
const near=(a,b)=>assert.ok(Math.abs(a-b)<2.e-6,a+' / '+b)
near(normal.getZ(0),-.6)
shapeLeaves(plant)
assert.deepEqual(position.array,before)
near(normal.getZ(0),-.376/Math.hypot(1.04,.04,.376))
near(normal.getZ(2),-.824/Math.hypot(.56,.04,.824))
const clear=(r,t)=>1-.75*r*r/(r*r+t*t)
for(const r of [.15,.28])for(const t of [0,.15,.28,.5,.75,1])
 near(clear(r,t),1-.75*Math.sin(Math.atan2(r,t))**2)

// Integrate the projected horizon band over the forward half of a
// vertical receiver. The cubic matches the slope 4/pi at grazing
// incidence and full coverage at 90 degrees.
const side=u=>u*(1+.27323954*(1-u*u))
for(let i=0;i<=1800;i++){
 const t=i*Math.PI/3600,u=Math.sin(t)
 const exact=(2*t+Math.sin(2*t))/Math.PI
 assert.ok(Math.abs(side(u)-exact)<.0175)
}
// 0.8 m above the spring ring, 4 m from the rim in this direction.
near(.76*side(.8/Math.hypot(4,.8)),.18820776)
near(.76*.8**2/(13.6**2+.8**2),.00262069)
// A leaf 30 cm lower and 30 cm away from the canopy top sees the
// reflected ray travelling sqrt(2) times as far inside the leaves.
near(Math.exp(-.6*3*Math.hypot(.3,.3)/.71),.34109336)
console.log('PASS outward leaf arch, sheath occlusion',{
 bottom:normal.getZ(0),top:normal.getZ(2),access:clear(.15,.15)
})

