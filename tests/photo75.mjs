import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {foilHeight,encodeFolds} from '../src/fold-field.mjs'
import {filmTransmission,slopeVariance} from '../src/fold-optics.mjs'
import {hardwareFinish} from '../src/finish.mjs'
import {preset} from '../src/graphics.mjs'
import {radianceCut} from '../src/ray-light.mjs'
import './ground75.mjs'
import './photo75-lander.mjs'
import './photo75-base.mjs'

const n=256,size=n*n,atlas=encodeFolds(n,foilHeight)
assert.equal(atlas.length,16*size)
// A worker can only depend on the two functions sent to it.
assert.deepEqual(Function('return ('+encodeFolds+')(128,('+foilHeight+'))')(),encodeFolds(128,foilHeight))
for(const [type,scale] of [.92,.95,.48,.102].entries()){
 const {h,sx,sy}=foilHeight(n,type)
 const step=[0,0],edge=[0,0]
 let flat=0,square=0,raw=0,restored=0,lost=0
 for(let y=0;y<n;y+=8)for(let x=0;x<n;x+=8){
  let a=0,b=0,m=0
  for(let v=y;v<y+8;v++)for(let u=x;u<x+8;u++){
   const i=v*n+u,j=v*n+(u+1)%n,k=(v+1)%n*n+u
   const dx=Math.abs(h[j]-h[i]),dy=Math.abs(h[k]-h[i])
   step[0]+=dx;step[1]+=dy
   if(u===n-1)edge[0]+=dx
   if(v===n-1)edge[1]+=dy
   if(sx[i]===sx[j]&&sy[i]===sy[j])flat++
   square+=sx[i]**2+sy[i]**2
   const p=4*(i+type*size),s=(atlas[p]-128)/127,t=(atlas[p+1]-128)/127
   a+=s/64;b+=t/64;m+=atlas[p+2]/255/64
   raw+=scale**2*(s*s+t*t)/64
  }
  const variance=slopeVariance(a,b,m,scale)
  lost+=variance
  restored+=scale**2*(a*a+b*b)+variance
 }
 for(let k=0;k<2;k++)assert.ok(edge[k]*n<step[k]*1.7)
 assert.ok(flat>size*.36)
 const rms=Math.sqrt(square/size)
 assert.ok(rms>[.21,.20,.09,.01][type]&&rms<[.38,.36,.18,.05][type])
 assert.ok(lost>.12*raw&&Math.abs(restored-raw)<.025*raw)
}
assert.equal(slopeVariance(.4,.3,.249,1),0)
console.log('PASS 75 periodic facets, pinned folds and slope energy after 8 by 8 filtering')

const face=filmTransmission(1),edge=filmTransmission(0)
assert.ok(face[0]>face[1]&&face[1]>face[2])
assert.ok(edge.every((c,i)=>c>0&&c<face[i]))
assert.ok(edge[2]/edge[0]<face[2]/face[0])
assert.ok(radianceCut(1,0)&&radianceCut(0,1))
assert.ok(!radianceCut(0,0)&&!radianceCut(1,.98))
const rig=hardwareFinish(),m=rig.panel()
for(const name of ['medium','high','photoreal','ultra','vr','low','photoreal','medium']){
 const g=preset(name),use=['high','photoreal','ultra'].includes(name)
 rig.detail(g.density,g.texture,g)
 const sh={...ShaderLib.physical,uniforms:{}}
 rig.compile(sh,0)
 assert.equal(!!m.defines.SHELL_OPTICS,use)
 assert.equal(sh.fragmentShader.includes('float lost=scaleFold'),use)
 if(use){
  assert.ok(sh.fragmentShader.includes('env=mix(rayGlossy.rgb,env,resolved)'))
  assert.equal(sh.fragmentShader.split('reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,body,skin)').length,2)
 }
}
console.log('PASS 75 angular absorption, replacement of coarse specular light, day to night history cut and preset changes')
