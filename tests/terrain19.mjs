import assert from 'node:assert/strict'
import {init,target,advanceTicks} from '../src/sim.mjs'
import {simulate,integrator} from '../src/sim-batch.mjs'
import {simulationBridge} from '../src/sim-bridge.mjs'
import {recentTracks,rememberTracks,travelRecorder,crossings} from '../src/wheel-marks.mjs'
import {printing} from '../src/track-surface.mjs'
import {impactGround} from '../src/terrain.mjs'

const mission=()=>{
 const w=init()
 assert.equal(target(w,0),true)
 return w
}
const marks=w=>recentTracks.get(w.terrain.pressure)?.marks
const reference=mission(),sync=mission(),split=mission()
const request={ticks:390,speed:1}
advanceTicks(reference,request.ticks,undefined,()=>{reference.events.length=0})
simulate(sync,request)
for(let i=0;i<request.ticks;i++)simulate(split,{...request,ticks:1})
assert.ok(marks(sync).length>100)
assert.deepEqual(marks(sync),marks(split))
assert.equal(JSON.stringify(reference),JSON.stringify(sync))
assert.equal(marks(JSON.parse(JSON.stringify(sync))),undefined)
assert.equal(travelRecorder({downlink:{}},[]),undefined)
// A worker reply invalidated by a command may not stamp a rejected path.
const worker={postMessage(x){this.request=structuredClone(x)}}
const bridge=simulationBridge(worker),step=integrator()
const send=()=>worker.onmessage({data:structuredClone(step(worker.request))})
let screen=mission()
bridge.run(screen,request,()=>assert.fail('cancelled reply committed'))
bridge.invalidate()
send()
assert.equal(marks(screen),undefined)
bridge.run(screen,request,next=>{screen=next})
send()
assert.deepEqual(marks(screen),marks(sync))
assert.equal(JSON.stringify(screen),JSON.stringify(sync))

// No grouser impressions from spinning in place, a ramp or a stopped
// encoder. The pressure-only shading is independent of these stamps.
const p={x:0,y:0,a:0,wheel:0},r={...p,x:.04,wheel:2}
for(const q of [{...r,x:0},{...r,ramp:{}},{...r,wheel:0}]){
 const out=[]
 crossings(p,q,out)
 assert.equal(out.length,0)
}
// Changes of preset or viewing direction must not regenerate tracks
// from saved pressure alone. Return to the same camera exactly.
const view=printing(),shader={uniforms:{}}
view.bind(shader)
function draw(w,x,density=2){
 view.update(w.terrain.pressure,{x,y:-4},density)
 return shader.uniforms.uPrint.value.image.data
}
const image=draw(screen,0).slice()
assert.ok(image.some(n=>n>220))
// A one metre recenter at 160 texels/m changes only the cache address.
const shifted=draw(screen,.8),n=shader.uniforms.uPrint.value.image.width
for(let row=0;row<n;row++)assert.deepEqual(
 shifted.subarray(row*n,row*n+n-160),image.subarray(row*n+160,row*n+n))
assert.ok(draw(screen,60).every(n=>!n))
assert.deepEqual(draw(screen,0),image)
assert.equal(draw(screen,0,0).length,1)
assert.ok(draw(screen,0,1).length<image.length)
assert.ok(draw(screen,0,3).length>image.length)
assert.equal(draw(reference,0).length,1)
assert.deepEqual(draw(screen,0),image)
assert.equal(JSON.stringify(screen),JSON.stringify(sync))
impactGround(screen,{x:0,y:-4,radius:3,depth:.1,escaped:0})
rememberTracks(screen.terrain,[])
assert.equal(marks(screen).length,0)
assert.equal(draw(screen,0).length,1)
console.log('PASS rendering-only wheel history across worker batches, presets, save reload and soil disturbance')
