import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {MOVE,REST,offsets,steady} from '../src/steady.mjs'
import {preset} from '../src/graphics.mjs'

const near=(a,b,e=1e-12)=>assert.ok(Math.abs(a-b)<e,a+' '+b)

// Halton points in bases 2 and 3, less one half.
// 1: 1/2, 1/3. 2: 1/4, 2/3. 3: 3/4, 1/9. 6: 3/8, 2/9.
assert.equal(offsets.length,32)
assert.deepEqual(offsets[0],[0,0])
for(const [i,x,y] of [[1,0,-1/6],[2,-1/4,1/6],[3,1/4,-7/18],[6,-1/8,-5/18]]){
 near(offsets[i][0],x);near(offsets[i][1],y)
}
// All within the pixel and no two alike. On average they lie at its centre in
// x, and in y at (13 + 14/9 + 5/81 - 31/2)/32 = -0.0276.
assert.ok(offsets.flat().every(x=>x>=-.5&&x<.5))
assert.equal(new Set(offsets.map(String)).size,32)
near(offsets.reduce((s,o)=>s+o[0],0)/32,0)
near(offsets.reduce((s,o)=>s+o[1],0)/32,(13+14/9+5/81-31/2)/32)
assert.ok(MOVE<REST&&REST===offsets.length)

// A pixel shows what lay at its offset in the unshifted picture. At 90
// degrees and 200 x 100 pixels, x = 1 at a depth of 4 m lies at
// 100 + 100/(2*4)*1 = 112.5 pixels.
const W=200,H=100,camera=new PerspectiveCamera(90,2,.1,100)
camera.updateMatrixWorld()
const pixel=()=>{const p=new Vector3(1,.5,-4).project(camera);return [W*(.5+.5*p.x),H*(.5+.5*p.y)]}
near(pixel()[0],112.5);near(pixel()[1],56.25)
const before=camera.projectionMatrix.toArray(),average=steady({setRenderTarget(){},render(){}})
// The first frame of a new view is not shifted, so a still can use it alone.
average.aim(camera,W,H)()
assert.deepEqual(camera.projectionMatrix.toArray(),before)
assert.equal(average.index,0)
// The next two look through the points above: the pole moves the other way.
for(const [i,x,y] of [[1,0,-1/6],[2,-1/4,1/6],[3,1/4,-7/18]]){
 average.aim(camera,W,H)()
 average.resolve({texture:null,depthTexture:null},camera,W,H)
 assert.equal(average.index,i)
 const back=average.aim(camera,W,H),[a,b]=pixel()
 near(a,112.5-x);near(b,56.25-y)
 back()
 assert.deepEqual(camera.projectionMatrix.toArray(),before)
}
// Another size of the picture starts again.
average.aim(camera,2*W,2*H)()
assert.equal(average.index,0)

assert.equal(preset('photoreal').aa,8)
for(const level of ['low','medium','high','ultra','vr'])assert.notEqual(preset(level).aa,8)
console.log('PASS 65 · sub-pixel sampling pattern, unshifted first frame, only photoreal averages over time')
