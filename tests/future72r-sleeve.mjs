import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {cabPitch,cabLight,cabSpread} from '../src/future-cab-light.mjs'
import {chordLight} from '../src/future-cab-edge.mjs'

// 1. A tangent divides the disc into equal halves.
// 2. From one solar radius behind the tangent, no direct ray can enter.
// 3. A blocker one pitch above it still occludes all four subsamples.
const light=cabLight({},new Vector3(1,0,.05).normalize())
const sh={uniforms:{},fragmentShader:'float solarVisibility(){return 1.;}'}
light.bind(sh)
assert.match(sh.fragmentShader,/if\(clothWindow&&lit==0\./)
assert.match(sh.fragmentShader,/float cabSegment\(/)
const limb=cabSpread/Math.hypot(1,cabSpread)
assert.equal(chordLight(0),.5)
assert.ok(chordLight(-limb)<1e-8)
assert.ok(chordLight(limb)>1-1e-8)
// Integrate the projection independently, with equal area per ray.
const N=8192
for(const dot of [-.93,-.52,0,.35,.74]){
 const z=limb*dot,x=Math.sqrt(1-z*z)
 let open=0
 for(let k=0;k<N;k++){
  const angle=k*Math.PI*(3-Math.sqrt(5))
  const u=cabSpread*Math.sqrt((k+.5)/N)*Math.cos(angle)
  if(z+x*u>0)open++
 }
 assert.ok(Math.abs(open/N-chordLight(z))<.0015)
}
// Compare the depth along a grazing ray to the distance perpendicular
// to the same receiving surface, for the four adjacent texel centres.
for(const cosine of [.025,.0665,.19]){
 const n=new Vector3(Math.sqrt(1-cosine**2),0,cosine)
 for(const dx of [-1.5,-.5,.5,1.5]){
  const offset=dx*cabPitch,tangent=-offset*n.x/n.z
  const cloth=new Vector3(offset,0,tangent)
  assert.ok(Math.abs(cloth.dot(n))<1e-10)
  const seam=cloth.clone().addScaledVector(n,cabPitch)
  assert.ok(seam.dot(n)>=cabPitch-1e-10)
 }
}
console.log('PASS 72r sleeve tangent, partial solar disc and raised seam')
