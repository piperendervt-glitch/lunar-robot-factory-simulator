import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {plan} from '../src/future-plan.mjs'
import {glazing} from '../src/future-glazing.mjs'
import {glass} from '../src/future-glass.mjs'
import {solarSkin} from '../src/future-solar.mjs'
import {polishedEdges,slopeDensity} from '../src/future-polish.mjs'
import {surfaces} from '../src/surface.mjs'
import {preset} from '../src/graphics.mjs'

// Exercise stock and glass composition in the same material variants as
// the visits. Browser compilation and stereo motion are in vr-jitter.py.
function fragment(material,base=ShaderLib.standard){
 const sh={...base,defines:{...material.defines,TOUR_SOFT_SUN:1},uniforms:{}}
 material.onBeforeCompile(sh)
 return sh.fragmentShader.replace(/\/\/.*/g,'').replace(/\s+/g,' ')
}
const pane=fragment(glass(glazing(),plan,()=>0).material)
assert.ok(pane.includes('#ifdef TOUR_SOFT_SUN float distant=smoothstep(21.,45.,length(vViewPosition));'))
assert.match(pane,/grit=mix\(grit,\.5,distant.*?float dust=clamp\(/)
assert.ok(pane.includes('bevel=mix(bevel,.5*cover,unresolved);'))
assert.ok(pane.includes('roughnessFactor=sqrt(sqrt(pow2(pow2(roughnessFactor))+arcVariance));'))
const sheets=fragment(solarSkin())
assert.ok(sheets.includes('#ifdef TOUR_SOFT_SUN float lostSlope=(1.-resolve*resolve)*(.026*.026/12.+.005*.005/2.);'))
assert.ok(sheets.includes('roughnessFactor=sqrt(sqrt(pow2(pow2(roughnessFactor))+lostSlope));'))
const saved=['__QA__','__TEXTURES__'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
try{
 Object.assign(globalThis,{__QA__:false,__TEXTURES__:{}})
 const rig=surfaces({value:0},null),g=preset('high')
 const stock=rig.tourMetal(sh=>polishedEdges(sh,null))
 rig.detail(1,g.texture,g)
 const metal=fragment(stock,ShaderLib.physical)
 assert.ok(metal.includes('#ifdef TOUR_SOFT_SUN float spill=saturate(1.-2.*max(0.,rollEdge)/footprintR);'))
 assert.ok(metal.includes('float edgeVariance=.0256*spill*smoothstep(21.,65.,length(vViewPosition));'))
 assert.ok(metal.includes('material.roughness=min(1.,sqrt(sqrt(pow2(pow2(material.roughness))+edgeVariance)));'))
 assert.ok(metal.includes('a=sqrt(a*a+edgeVariance);'))
}finally{
 for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d)
 else delete globalThis[k]
}

// Project the 48 mm arc at different subpixel phases. Once unresolved,
// the mean tilt contribution decreases but its area stays constant.
const clamp=x=>Math.max(0,Math.min(1,x))
for(const width of [.024,.096,.19,.61])for(let i=0;i<32;i++){
 let total=0
 for(let j=-8;j<8;j++){
  const d=(j+i/32)*width
  const cover=clamp((.105-d)/width+.5)-clamp((.057-d)/width+.5)
  assert.ok(cover>=0&&cover<=Math.min(1,.048/width)+1e-12)
  total+=width*cover
 }
 assert.ok(Math.abs(total-.048)<1e-12)
}
// Each projected axis of mounting error is uniform. GGX peak at
// normal incidence scales as 1 / alpha^2. Compare equal F0 and light.
const variance=.026**2/12+.005**2/2
for(const resolve of [0,.25,.5,.75,1]){
 const added=(1-resolve**2)*variance
 assert.ok(Math.abs(resolve**2*variance+added-variance)<1e-12)
}
const peak=.1**4/(.1**4+variance)
assert.ok(peak>.59&&peak<.60)
// The rolled density is normalized even at a vanishingly small part.
// Sample the marginal with t = alpha tan(theta).
for(const a of [.052,.125]){
 const broad=Math.hypot(a,.16)
 assert.ok(slopeDensity(0,broad)<slopeDensity(0,a))
 let integral=0
 for(let i=0;i<1024;i++){
  const t=broad*Math.tan(Math.PI*((i+.5)/1024-.5))
  integral+=slopeDensity(t,broad)*(broad+t*t/broad)*Math.PI/1024
 }
 assert.ok(Math.abs(integral-1)<1e-6)
}
console.log('PASS VR glass, rolled stock and panel slope variance. Ideal sheet GGX peak ratio',peak)
