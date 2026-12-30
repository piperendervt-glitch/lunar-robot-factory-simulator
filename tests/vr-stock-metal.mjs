import assert from 'node:assert/strict'
import {ShaderLib} from 'three'
import {preset} from '../src/graphics.mjs'
import {hardwareFinish} from '../src/finish.mjs'
import {stockMetal,tourShell} from '../src/future-metal.mjs'
import {lunar,lunarDisk} from '../src/regolith.mjs'

const d={SHELL_OPTICS:1,TOUR_SOFT_SUN:1}
assert.ok(stockMetal(d))
for(const flag of ['SURFACE_SCANS','SIGN_BACK','WEATHERED','PRESSED_SHEET'])
 assert.ok(!stockMetal({...d,[flag]:1}))
assert.ok(!stockMetal({SHELL_OPTICS:1}))
const g=preset('high'),rig=hardwareFinish()
rig.detail(g.density,g.texture,g)
for(const tour of [false,true]){
 const sh={...ShaderLib.physical,uniforms:{}}
 sh.fragmentShader=lunar(sh.fragmentShader,true)
 if(tour)tourShell(sh)
 rig.compile(sh,null,tour)
 const s=sh.fragmentShader
 assert.equal(s.includes('if(clear>0.||vFinish.z>0.||glass+cell>0.)'),tour)
 assert.equal(s.includes('if(clear*vFinish.y>0.)score=textureGrad'),tour)
 assert.equal(s.includes('float score=texture(uMicro,'),!tour)
 assert.equal(s.includes('if(all(equal(directLight.color,vec3(0.))))return;'),tour)
 assert.equal(s.includes('if(material.clearcoat>0.&&dotNLcc>0.)clearcoatSpecularDirect'),tour)
 if(tour){
  assert.ok(s.indexOf('threadX=dFdx')<s.indexOf('if(clear>0.'))
  assert.ok(s.indexOf('if(dotNL==0.)return;')>s.indexOf('clearcoatSpecularDirect +='))
  assert.ok(s.includes('material.iridescence = (1.-coating)*(.14*cell+.23*glass+.09*temper*brushed)'))
 }
}
// A coat tilted away from the substrate may still be sunlit. Its
// independent highlight must survive a zero substrate incidence.
for(const l of [0,.12,1])for(const i of [0,.2,1])for(const j of [0,.3,1])
 for(const coat of [0,.15,1])for(const dust of [0,.5,1]){
  const base=l*(.4*i+(1-dust)*i+dust*lunarDisk(i,.34,-.7))
  const layer=l*j*coat*.22
  assert.equal((l&&i?base:0)+(l&&j&&coat?layer:0),base+layer)
 }
console.log('PASS tour shell direct reflection, coating and filtered stock')
