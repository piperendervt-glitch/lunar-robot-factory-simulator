import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,RedFormat,FloatType,NearestFilter,Texture} from 'three'
import {steady,offsets,REST} from '../src/steady.mjs'

// Follow two actual history swaps, including the offset of the depth
// samples. The colour history itself is always on the pixel centres.
const camera=new PerspectiveCamera(60,16/9,.055,13000)
Object.assign(camera.userData,{moving:[],carriage:new Matrix4()})
let target,depth,shader
const average=steady({
 setRenderTarget(t){target=t},
 render(mesh){
  const {fragmentShader,uniforms:u}=mesh.material
  if(target.texture.format===RedFormat){
   assert.equal(target.texture.type,FloatType)
   assert.equal(target.texture.minFilter,NearestFilter)
   assert.equal(u.range.value,source.depthTexture)
   depth=target.texture
  }else{
   shader=fragmentShader
   if(average.index){
    assert.equal(u.previousRange.value,depth)
    assert.deepEqual(u.previousJitter.value.toArray(),offsets[average.index-1])
    assert.equal(u.parallax.value,average.index===1)
    assert.ok(!u.first.value&&!u.resting.value&&u.riding.value&&u.coverage.value)
   }
  }
 }
})
const source={texture:new Texture(),depthTexture:new Texture()}
for(let i=0;i<3;i++){
 camera.position.x=i===0?0:.04
 camera.updateMatrixWorld()
 camera.userData.rideTime=i/96
 average.aim(camera,192,108)()
 average.resolve(source,camera,192,108)
}

// Uniform 3x3 patch, zero motion. Evaluate the scalar limits used by
// the shader against hand calculations. A full-scale change makes the
// ordinary coverage clamp exact. The grate instead gets two 1/32 mixes.
const [,ratio,epsilon]=shader.match(/1\.-front>([\d.]+)\*max\(0\.,1\.-expected\)\+([\d.]+)\/16777216\./)
assert.match(shader,/if\(known&&coverage&&hidden\(p,.*\)\)known=false;/)
assert.match(shader,/if\(coverage&&riding&&!carried&&\(z<1\.\|\|!parallax\)\)/)
function patch(z,previous,old,now,parallax=true,priorCount=REST){
 const front=parallax?Math.min(...previous):Math.max(...previous)
 const hidden=1-front>ratio*(1-z)+epsilon/2**24
 if(hidden)return [now,1]
 const stable=z<1||!parallax
 const count=Math.min(priorCount+1,stable?REST:16)
 const bounded=stable?old+(now-old)/REST:now
 return [bounded+(now-bounded)/count,count]
}
// One nearer texel has inverse depth 1/8 instead of 1/16.
assert.deepEqual(patch(15/16,[15/16,15/16,7/8,15/16],1,0),[0,1])
// Unobstructed sky has no grille phase to retain.
assert.deepEqual(patch(1,[1,1,1,1],1,0),[0,16])
// The bright phase on a fixed grille replaces 1 - (31/32)^2.
assert.deepEqual(patch(.75,[.75,.75,.75,.75],0,1),[63/1024,32])
// Stopped: two taps on a thin rail, then nine sky samples. A solid
// moving panel covering the same sky still invalidates all history.
// The preceding silhouette was capped at 16 samples, so this first
// clear phase keeps (31/32)*(16/17) of the old colour.
assert.deepEqual(patch(1,[.75,.75,1,1],1,0,false,16),[31/34,17])
assert.deepEqual(patch(1,[.75,.75,.75,.75],1,0,false),[0,1])
console.log('PASS 72v exposed surface, clear sky and stationary grille')
