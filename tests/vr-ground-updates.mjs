import assert from 'node:assert/strict'
import {Mesh,PerspectiveCamera,Scene,Vector2,Vector4} from 'three'
import {terrainMesh} from '../src/ground-grid.mjs'
import {groundPatch} from '../src/vr-ground-patch.mjs'
import {surveyWindow} from '../src/future-frustum.mjs'
import {gravelShader,rockRadius,rubbleBands} from '../src/gravel.mjs'

// Compare partial uploads with the full index rebuilt for the same
// conservative view. The reference sees the same edits but receives
// no hint about their location.
const {mesh:g,xy}=terrainMesh(true),p=g.attributes.position
const terrain=new Mesh(g),origin=new Vector2(),eye=new Vector4(0,0,1.6,0)
for(let i=0;i<p.count;i++)p.setXYZ(i,xy[2*i],xy[2*i+1],0)
new Scene().add(terrain)
const patch=groundPatch(terrain,origin,g.index.clone(),eye)
const control=new Mesh(g),reference=patch.cover.clone()
const kept=surveyWindow(terrain,origin,patch.cover)
surveyWindow(control,origin,reference)
const camera=new PerspectiveCamera(78,1,.055,13000)
camera.up.set(0,0,1)
camera.position.set(0,0,1.6)
camera.lookAt(0,20,1.6)
camera.updateMatrixWorld()
const uploaded=new Uint32Array(kept.count)
let sent=0,full=0
function move(x,y,active=true){
 eye.set(x,y,1.6,+active)
 patch.update()
 // Solar depth may consume the update before either eye.
 patch.cover.clearUpdateRanges()
}
function draw(partial,submit=true){
 terrain.onBeforeRender(null,{},camera)
 assert.equal(g.index,kept)
 const count=g.drawRange.count
 terrain.onAfterRender()
 reference.array.set(patch.cover.array)
 reference.needsUpdate=true
 control.onBeforeRender(null,{},camera)
 assert.equal(g.drawRange.count,count)
 assert.deepEqual(g.index.array.subarray(0,count),kept.array.subarray(0,count))
 if(submit){
  if(partial)full+=count
  for(const {start,count:size} of kept.updateRanges){
   if(partial)sent+=size
   uploaded.set(kept.array.subarray(start,start+size),start)
  }
  kept.clearUpdateRanges()
  assert.deepEqual(g.index.array.subarray(0,count),uploaded.subarray(0,count))
 }
 control.onAfterRender()
}
draw(false)
for(let i=0;i<10;i++){move(i*.5,i*.5);draw(true)}
assert.ok(sent<full/4)
console.log('PASS moving patch index uploads (bytes)',4*full,'->',4*sent)
move(-4,5);draw(false,false)
move(0,1);move(-1,4);draw(false)
move(0,0,false);draw(false)
camera.lookAt(-20,0,1.6)
camera.updateMatrixWorld()
move(-1,0);draw(false)
move(-2,0);draw(false)

// step includes equality. A fully blurred grain contributes zero
// at every radius, even at maximum density and maximum radius.
const bound=Number(gravelShader.match(/if\(blur>=([\d.]+)\|\|seedAt\(cell\+53\.\)<1\.-density/)[1])
assert.equal(bound,rockRadius(1,1))
for(const {fill} of rubbleBands)for(const seed of [0,.1,.5,1-fill,.999,1]){
 for(const h of [0,.3,.9,1])for(const blur of [0,.1,.32,bound,.5,1]){
  const r=rockRadius(1,h)
  const discard=blur>=bound||seed<1-fill
  const t=Math.min(1,Math.max(0,(blur/r-.24)/.76))
  const atten=1-t*t*(3-2*t)
  assert.equal(discard?0:atten,(seed>=1-fill?1:0)*atten)
 }
}
