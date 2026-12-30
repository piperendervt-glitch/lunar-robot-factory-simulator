import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {solarShader} from '../src/shadows.mjs'
import {wearerReceiver} from '../src/wearer-shadow.mjs'
import {groundReceiver} from '../src/future-ground-sun.mjs'
import {span} from '../src/future-sun-bake.mjs'
import {centre} from '../src/future-sun-survey.mjs'
import {volumeRead} from '../src/future-sun-volume.mjs'

// Evaluate the scalar selector from the actual generated shader. Both
// syntaxes below are shared by JS and GLSL. Supply the two lookups as
// callbacks so we can detect even a hidden read outside the grade map.
function receiver(defines){
 const sh={...ShaderLib.standard,defines,uniforms:{}}
 solarShader(sh,true)
 wearerReceiver(sh)
 groundReceiver(sh,{value:null})
 const src=sh.fragmentShader
 assert.match(src,/return gradePlane>\.5&&max\(abs\(uv\.x-\.5\),abs\(uv\.y-\.5\)\)<\.5&&textureSize\(surveyLight,0\)\.x>1;/)
 assert.match(src,/onGrade=inSurvey\(siteUV\);/)
 assert.match(src,/min\(daylight,solarVisibility\(\)\)/)
 const expression=src.match(/float daylight=(onGrade\?texture2D\(surveyLight,siteUV\)\.r:[^;]+);/)[1]
 const read=new Function('onGrade','gradePlane','vWorld','texture2D','siteDisc',
  'const surveyLight=0,siteUV=0;return '+expression)
 return (x,y,z,grade,tex,disc)=>{
  const inside=grade&&Math.abs(x-centre[0])<span[0]/2&&Math.abs(y-centre[1])<span[1]/2
  return read(inside,Number(grade),{x,y,z},tex,disc)
 }
}
for(const mode of [{TOUR_SOFT_SUN:1},{TOUR_PAIRED_SUN:1},{}]){
 const sample=receiver(mode)
 const white=()=>({r:1})
 // The previous local horizon interval collapses to [-1,1] cm
 // on an unobstructed slope. Coarse display vertices straddle it.
 const floor=(x,y,rough)=>-160+.025*(x-500)+.014*(y+1900)+(rough?.24*Math.sin(x*.4)*Math.cos(y*.24):0)
 const offsets=[-.10,-.05,-.005,0,.005,.05,.10]
 let count=0
 for(const sign of [-1,1])for(const axis of [0,1])for(const rough of [true,false]){
  for(const edge of [-.1,-.001,0,.001,.1,1,13,107]){
   const pos=[...centre]
   pos[axis]+=sign*(span[axis]/2+edge)
   const [x,y]=pos
   for(const dz of offsets){
    const base=floor(x,y,rough)
    let reads=0
    const light=sample(x,y,base+dz,true,white,p=>{
     reads++
     const t=Math.max(0,Math.min(1,(p.z-base+.01)/.02))
     return t*t*(3-2*t)
    })
    assert.ok(light>=.99,JSON.stringify({x,y,rough,dz,light}))
    assert.equal(reads,0)
    count++
   }
  }
 }
 assert.equal(count,448)
 // Keep the surveyed penumbra on the inside, and the 3D shadow for
 // berms and roof panels sharing the same material on either side.
 assert.equal(sample(...centre,-166,true,()=>({r:.27}),()=>0),.27)
 for(const x of [centre[0],centre[0]+span[0]/2+3]){
  assert.equal(sample(x,-1900,-164,false,white,p=>p.z===-164?.34:1),.34)
 }
}
// A foot on a clear slope may project below an uphill column. Keep the
// original samples within the plan, and keep real hills in both cases.
const floorH=new Function('mapped','return '+volumeRead.match(/float floorH=([^;]+);/)[1])
const height=new Function('z','code','floorH','max','return '+volumeRead.match(/float h=(max\([^;]+\));/)[1])
const local=new Function('mapped','high','return '+volumeRead.match(/if\(([^()]+)\)light=min/)[1])
assert.equal(local(false,0),false)
assert.equal(local(false,.1),true)
assert.equal(local(true,0),true)
for(const dz of [-.10,-.01,0,.01,.10,1]){
 const delta=mapped=>height(-145+dz,100,floorH(mapped),Math.max)
 assert.ok(Math.abs(delta(true)-dz)<1e-6)
 assert.ok(Math.abs(delta(false)-Math.max(dz,0))<1e-6)
}
console.log('PASS P7c grade, slopes and relief, all four boundaries, shared berms and roof, feet')
