import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {growLight} from '../src/future-grow-light.mjs'
import {plan} from '../src/future-plan.mjs'
import {lampLines} from '../src/future-crops.mjs'

const count=lampLines().length
assert.ok(count>0&&count<=30)
// Test every subset of the current fourteen light strips. The
// lowest set bit must recover the original group and its ordering.
for(let set=0;set<1<<Math.min(count,14);set++){
 let bits=set
 for(let i=0;i<count;i++)if(set&(1<<i)){
  assert.equal(Math.trunc(Math.log2(bits & -bits)+.5),i)
  bits&=bits-1
 }
 assert.equal(bits,0)
}

// Read each batch from the actual assembled shader. Cover the colour
// receiver on the headset and desktop. The atlas has a fixed LOD.
for(const defines of [{TOUR_SOFT_SUN:1},{}]){
 const shader={...ShaderLib.standard,defines,uniforms:{}}
 growLight(shader,null,plan.domes,{value:false})
 const src=shader.fragmentShader
 assert.ok(src.includes('pending|=1<<i;'))
 assert.ok(src.includes('int i=int(log2(float(pending & -pending))+.5);'))
 const ray=src.slice(src.indexOf('float lampAccess('),src.indexOf('vec2 trayDirect('))
 const batches=ray.split('if(opaque>=.057)return 0.;').slice(0,-1)
 const groups=batches.map(block=>Array.from(block.matchAll(/vec4 v(\d)=vegetation\(q\1\.xy,tile\);/g),m=>+m[1]))
 assert.deepEqual(groups.flat(),[0,1,2,3,4,5,6])
 assert.deepEqual(groups.map(g=>g.length),[1,3,3])
 assert.deepEqual(Array.from(ray.matchAll(/lai\+=v(\d)\.a/g),m=>+m[1]),groups.flat())
 for(const i of groups.flat()){
  assert.ok(ray.includes('float s'+i+'=('+i+'.+.55)/7.;'))
  assert.ok(ray.includes('float edge=('+i+'.+1.)/7.;'))
  assert.ok(ray.includes('opaque=max(opaque,v'+i+'.r-q'+i+'.z);'))
  assert.ok(ray.includes('if(s'+i+'<.92)opaque=max(opaque,.086-abs(v'+i+'.g-q'+i+'.z-.052));'))
 }
 // An opaque tray/housing can stop access at any of the seven taps.
 // A partially obscured ray needs all seven layers in their original
 // order. No averaging between taps or change in the extinction law.
 function access(groups,taps){
  let opacity=0,area=0
  for(const group of groups){
   for(const k of group)opacity=Math.max(opacity,taps[k])
   if(opacity>=.057)return 0
   for(const k of group)area+=.17*(k+.55)
  }
  const t=Math.max(0,(opacity-.021)/(.057-.021))
  return (1-t*t*(3-2*t))*Math.exp(-.6*area/.4)
 }
 for(let mask=0;mask<128;mask++)for(const depth of [.019,.04,.056999,.057,.09]){
  const taps=groups.flat().map(i=>mask&(1<<i)?depth:0)
  assert.equal(access(groups,taps),access(groups.flat().map(k=>[k]),taps))
 }
}
console.log('PASS grouped lamp rays, seven visibility intervals and early exits')
