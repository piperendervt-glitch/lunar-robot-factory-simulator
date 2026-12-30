import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {solarShader} from '../src/shadows.mjs'
import {wearerReceiver} from '../src/wearer-shadow.mjs'
import {groundReceiver} from '../src/future-ground-sun.mjs'

const sh={...ShaderLib.standard,uniforms:{},defines:{TOUR_SOFT_SUN:1}}
solarShader(sh,true)
wearerReceiver(sh)
groundReceiver(sh,{value:null})
const src=sh.fragmentShader
const kernel=src.slice(src.indexOf('float surveyPenumbra('),src.indexOf('float worldVisibility();'))
assert.equal(kernel.match(/textureLod\(surveyLight,.*?0\.\)\.r/g)?.length,4)
assert.match(src,/if\(onGrade&&footprint<1\.\)\s*daylight=mix\(surveyPenumbra/)
assert.match(src,/min\(daylight,solarVisibility\(\)\)/)
assert.match(src,/world=min\(world,groundVisibility/)

// Execute one axis of the generated GLSL and compare the four effective
// weights with the centred cubic basis evaluated at each sample centre.
const scalar=kernel.slice(kernel.indexOf('vec2 a='),kernel.indexOf('return mix('))
 .replaceAll('vec2 ','const ').replaceAll('floor(','Math.floor(')
const axis=new Function('p','size','const f=p-Math.floor(p),g=1-f;'+scalar+'return [lo,hi,right]')
function basis(x){
 x=Math.abs(x)
 return x<1?2/3-x*x+x*x*x/2:(2-x)**3/6
}
for(const size of [8192,12288])for(let i=0;i<=256;i++){
 const p=3314+i/256
 const [u,v,right]=axis(p,size)
 const a=u*size-.5-Math.floor(p),b=v*size-.5-Math.floor(p)
 assert.ok(a>=-1&&a<=0&&b>=1&&b<=2)
 const weights=[-a*(1-right),(1+a)*(1-right),(2-b)*right,(b-1)*right]
 for(let j=0;j<4;j++)
  assert.ok(Math.abs(weights[j]-basis(j-1-(p-Math.floor(p))))<1e-12)
}
// Project a pixel onto the front of the retaining wall from the apron.
// Use the asymmetric left eye from fake-headset and the 32 x 18 m light
// window. At full scale the vertical footprint falls between two row
// pitches and two column pitches. The wall still needs the area integral.
const wall={...ShaderLib.standard,uniforms:{},defines:{TOUR_SOFT_SUN:1,PLANE_RECEIVER:1}}
solarShader(wall)
const shader=wall.fragmentShader
assert.match(shader,/vec2 pitch=span\/size;/)
assert.match(shader,/#if defined\(TOUR_SOFT_SUN\) && defined\(PLANE_RECEIVER\)\s*(?:\/\/[^\n]*\s*)*bool widePixel=any\(greaterThan\(12\.\*pixelVariance,4\.\*pitch\*pitch\)\);/)
assert.match(shader,/#else\s*bool widePixel=12\.\*max\(pixelVariance\.x,pixelVariance\.y\)/)
assert.match(shader,/if\(span\.x<33\.&&true&&true&&widePixel\)/)
function wallPoint(i,j){
 const side=i/1651*2.22-1.38,up=1-j/1766*2.43
 const forward=Math.cos(.2)+up*Math.sin(.2)
 const y=forward*Math.sin(.64)-side*Math.cos(.64)
 const t=(2120-2091.365)/y
 const x=t*(forward*Math.cos(.64)+side*Math.sin(.64))
 const z=t*(up*Math.cos(.2)-Math.sin(.2))
 return [.88225*x,z+.005*x]
}
const centre=wallPoint(220,572),dx=wallPoint(221,572),dy=wallPoint(220,573)
const [across,height]=centre.map((v,i)=>Math.hypot(dx[i]-v,dy[i]-v))
const wide=(scale,row)=>across>scale*2*32/2048||height>scale*2*row/2048
assert.equal(wide(1,32),false)
assert.equal(wide(.72,32),true)
for(const scale of [.72,.85,1])assert.equal(wide(scale,18),true)
console.log('Surveyed penumbra, live and boot contacts, per-axis headset wall footprint')
