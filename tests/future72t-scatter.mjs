import assert from 'node:assert/strict'
import {curtain} from '../src/future-scatter.mjs'

// Initial support radius 10 mm. At 0.60 m/s the 50 mm/s floor
// adds 25 mm in half a second. At 1.60 m/s, 80 mm/s adds 60 mm
// in 0.75 s. At 2.30 m/s, 115 mm/s adds 149.5 mm in 1.30 s.
const cases=[
 [.60,.50,.050,.035],
 [1.60,.75,.080,.070],
 [2.30,1.30,.115,.1595]
]
const near=(x,y,e=1e-10)=>assert.ok(Math.abs(x-y)<=e,[x,y])
const {vertexShader:vertex}=curtain({x:1,y:0,z:0}).root.material
const [,floor,reference]=vertex.match(/float dispersion=([\d.]+)\*max\(([\d.]+),grainLift\);/).map(Number)
const [,cap,initial,ageLimit]=vertex.match(/float support=min\(([\d.]+),([\d.]+)\+dispersion\*min\(grainAge,([\d.]+)\)\);/).map(Number)
assert.ok(vertex.includes('grainLift=upward;')&&vertex.includes('vec3(kick,upward)'))
assert.ok(vertex.includes('max(support,sqrt(footprint*packetCount/.04))'))
assert.ok(vertex.includes('float peak=footprint*scale*scale/(r*major)'))
assert.ok(vertex.includes('peak/=keep'))
const velocity=v=>floor*Math.max(reference,v)
const radius=(v,t)=>Math.min(cap,initial+velocity(v)*Math.min(t,ageLimit))
for(const [up,t,spread,r] of cases){
 near(velocity(up),spread)
 near(radius(up,t),r)
}
near(radius(2.45,3),.25)
near((.075/radius(2.3,1.3))**2,22500/101761)

// The thin packet sampler must not restore the old per-disc peak
// where the new kernels overlap. Check an apex and the dense lower
// curtain independently, including a screen-wide packet.
const [,regular]=vertex.match(/float limit=mix\(([\d.]+),/).map(Number)
const [,lo,hi]=vertex.match(/limit=min\(limit,[\d.]+\*mix\(1\.,ratio\*ratio,smoothstep\(([\d.]+),([\d.]+),rise\)\)\);/).map(Number)
assert.ok(vertex.includes('float rise=grainAge*(grainLift-.5*grainG*grainAge)'))
assert.ok(vertex.includes('float ratio=(.01+.05*min(grainAge,2.3))/support'))
function limit(up,t,screen=regular){
 const rise=t*(up-.81*t)
 const u=Math.min(1,Math.max(0,(rise-lo)/(hi-lo)))
 const ratio=radius(1,t)/radius(up,t)
 return Math.min(screen,regular*(1+(ratio**2-1)*u*u*(3-2*u)))
}
near(limit(.6,.5),.022)
near(limit(2.3,1.3),.022*22500/101761)
near(limit(2.3,1.3,.002),.002)

// Integrate the radial optical depth in elliptical annuli instead
// of assuming its area. Splitting a packet or thinning it with a
// known probability must conserve the expected summed cross section.
let integral=0
const n=4096
for(let i=0;i<n;i++){
 const d=(i+.5)/n
 integral+=2*Math.PI*d*(1-d*d)**3/n
}
near(integral,Math.PI/4,2e-8)
for(const count of [1,2,4])for(const keep of [1,1/4,1/64])for(const extent of [0,4]){
 let expected=0,total=0
 for(const [up,t] of cases){
  const area=1e-6*up,scale=100
  const r=radius(up,t)*scale,major=Math.sqrt(r*r+10/3*extent**2)
  const peak=4*(area/count)/Math.PI*scale**2/(r*major)/keep
  total+=count*keep*peak*integral*r*major/scale**2
  expected+=area
 }
 near(total/expected,1,3e-8)
}
console.log('PASS launch-dependent dispersion, support and integrated grain area')
