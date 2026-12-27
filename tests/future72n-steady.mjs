import assert from 'node:assert/strict'
import {PerspectiveCamera,Matrix4,Vector4} from 'three'
import {steady} from '../src/steady.mjs'
import {meterRank} from '../src/sensor.mjs'

// 100 samples. At rank 51, 40 earlier samples and 20 in bin 181
// put the reading 11/20 of the way from 180.5 to 181.5. The 97th
// reading lies 7/10 of the way through bin 184.
const bins=new Uint16Array(256)
assert.equal(meterRank(bins,0),0)
bins[180]=40;bins[181]=20;bins[182]=30;bins[184]=10
assert.equal(meterRank(bins,51),181.05)
assert.equal(meterRank(bins,97),184.2)
assert.equal(meterRank(bins,60),181.5)
// Moving one sample across the 60th-rank boundary changes the reading
// by 1/31 of one eighth of a stop, not an entire bin.
bins[181]--;bins[182]++
assert.ok(Math.abs((meterRank(bins,60)-181.5)/8-1/248)<1e-12)

// Read the temporal pass uniforms without creating a GL context.
let clip
const average=steady({setRenderTarget(){},render(mesh){clip=mesh.material.uniforms}})
const camera=new PerspectiveCamera(90,2,.1,100)
function sample(t,x=0){
 camera.position.x=x
 camera.updateMatrixWorld()
 camera.userData.rideTime=t
 camera.userData.carriage=new Matrix4().makeTranslation(x,0,0)
 average.aim(camera,200,100)()
 average.resolve({texture:null,depthTexture:null},camera,200,100)
 return clip.first.value
}
assert.equal(sample(250),true)
assert.equal(sample(250+1/30,.14),false)
// Cab travels 14 cm along X. At z=-4 the previous world projection of
// the current centre lies 50*.14/4 = 1.75 pixels to the right. A wire
// bolted to the cab remains centred, irrespective of the translation.
const now=new Vector4(0,0,-4,1).applyMatrix4(camera.projectionMatrix)
const old=now.clone().applyMatrix4(clip.motion.value)
const cab=now.clone().applyMatrix4(clip.toCab.value).applyMatrix4(clip.fromCab.value)
assert.ok(Math.abs(100*old.x/old.w-1.75)<1e-9)
assert.ok(Math.abs(cab.x)<1e-9)
assert.equal(sample(250+1/30+.25,.14),false)
assert.equal(sample(290,.14),true)
assert.equal(sample(290,.14),false)
assert.equal(sample(249,.14),true)
assert.equal(sample(undefined,.14),true)
assert.equal(sample(undefined,.14),false)
console.log('PASS carriage projection, normal long frame, train jump, reverse seek, leaving tour')
