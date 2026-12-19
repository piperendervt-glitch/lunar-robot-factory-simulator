import assert from 'node:assert/strict'
import {Box3,ShaderLib} from 'three'
import {model} from '../src/assemblies.mjs'
import {hardwareFinish} from '../src/finish.mjs'

const finishes=hardwareFinish(),panel=finishes.panel()
const program=()=>{
 const shader={...ShaderLib.physical,uniforms:{}}
 finishes.compile(shader,0)
 return shader
}
finishes.detail(0,0)
const low=program()
assert.equal(panel.anisotropy,0)
assert.equal(low.uniforms.uFinish.value,null)
assert.equal(low.uniforms.uPhotoLOD.value,2)
assert.ok(!low.fragmentShader.includes('texture(uFinish'))

finishes.detail(1,1)
const mid=program(),map=mid.uniforms.uFinish.value
assert.equal(map.image.width,128)
assert.equal(map.image.depth,2)
assert.equal(mid.uniforms.uPhotoLOD.value,1)
assert.equal(low.uniforms.uFinish.value,map)
assert.ok(panel.anisotropy>0&&mid.vertexShader.includes('part=reference0'))
assert.ok(mid.fragmentShader.includes('anisotropyVector * (clear * brushed)'))
for(const q of [2,3,0,1]){
 finishes.detail(q,2)
 assert.equal(mid.uniforms.uFinish.value?.image.width||0,[0,128,256,512][q])
 assert.equal(mid.uniforms.uPhotoLOD.value,0)
}
assert.deepEqual(map.image.data,mid.uniforms.uFinish.value.image.data)

// The original framing of all five projected colour views must still match
// after adding fasteners, wiring and optics. No new drawing pass for them.
const rover=model('rover'),bounds=new Box3().setFromObject(rover,true)
assert.equal(rover.meshes.length,8)
const extent=[...bounds.min.toArray(),...bounds.max.toArray()]
for(const [i,v] of [-.57774668,-.529,.0211174,.815,.529,1.302].entries())
 assert.ok(Math.abs(extent[i]-v)<1e-6)
const {position:p,normal,surf}=rover.parts.body.geometry.attributes
for(const y of [.264,.436]){
 // The front vertex of each dielectric dome faces out through its ring.
 let found=false
 for(let i=0;i<p.count;i++){
  if(Math.hypot(p.getX(i)-.379,p.getY(i)-y,p.getZ(i)-1.125)>1e-6)continue
  assert.ok(normal.getX(i)>.9&&surf.getX(i)===0&&surf.getY(i)<.1)
  found=true
 }
 assert.ok(found)
}
console.log('PASS  Hardware mip limits, material switches, repeatable finish and collector registration')
