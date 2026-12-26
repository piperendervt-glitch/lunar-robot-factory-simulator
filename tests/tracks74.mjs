import assert from 'node:assert/strict'
import {DataUtils,HalfFloatType,UnsignedByteType} from 'three'
import {bootSteps,markLimit,printing,residual,soleHeight} from '../src/track-surface.mjs'
import {rememberTracks} from '../src/wheel-marks.mjs'
import {stride} from '../src/eva-physics.mjs'
import {terrainState,tread} from '../src/terrain.mjs'

// A two-leg trail already recorded by an EVA. Sampling it must not
// introduce a shortcut across a turn, nor move a print after fatigue.
const start={x:12,y:-16},turn={x:14,y:-16},end={x:14,y:-14}
const w={terrain:terrainState(),crew:{eva:{phase:'outside',trail:[start,turn,end]}}}
const boots=bootSteps(w,turn,8)
assert.equal(boots.length,Math.floor(4/stride().length))
for(const b of boots){
 const d=b.step*stride().length
 const offset=b.step%2?.128:-.128
 if(d<2)assert.deepEqual([b.x,b.y],[start.x+d,start.y+offset])
 else assert.deepEqual([b.x,b.y],[turn.x-offset,turn.y+(d-2)])
}
w.crew.eva.exertion=.4
assert.deepEqual(bootSteps(w,turn,8),boots)
assert.deepEqual(bootSteps({...w,terrain:{estimated:true}},turn,8),[])
assert.deepEqual(bootSteps({...w,buildings:[{x:13,y:-16,z:1,kind:'floor'}]},turn,8),boots.slice(3))
assert.deepEqual(bootSteps({...w,lines:[{kind:'road',built:2,
 corners:[{...start,s:0},{...turn,s:2}]}]},turn,8),boots.slice(3))

// At the centre of each half lug, a second sample in the light
// direction rises by more than a 2.2 degree Sun can clear.
for(let i=0;i<9;i++){
 const x=-.128+.0315*i,z=soleHeight(x,.035,3)
 assert.ok(z<-.0035&&z>=-markLimit)
 for(const sign of [-1,1]){
  const h=soleHeight(x+sign*.015,.035,3)
  assert.ok(h-z>.015*Math.tan(2.2*Math.PI/180))
 }
}
assert.ok(soleHeight(0,.085,3)>0)
assert.equal(soleHeight(0,.125,3),0)

const sh={uniforms:{}},cache=printing()
cache.bind(sh)
function draw(level){
 const snapshot=JSON.stringify(w)
 cache.update(w.terrain.pressure,turn,level,w)
 assert.equal(JSON.stringify(w),snapshot)
 const texture=sh.uniforms.uPrint.value
 if(texture.image.width===1)return null
 assert.equal(texture.type,HalfFloatType)
 const {width:n,data}=texture.image
 const window=sh.uniforms.uWindow.value
 return (x,y)=>{
  const i=Math.floor((x-window.x)/window.w+n/2),j=Math.floor((y-window.y)/window.w+n/2)
  return DataUtils.fromHalfFloat(data[i+j*n])
 }
}
assert.equal(draw(1),null)
cache.update(w.terrain.pressure,turn,3,w,false)
assert.equal(sh.uniforms.uPrint.value.image.width,1)
for(const level of [2,3]){
 const read=draw(level)
 for(const b of boots)assert.ok(read(b.x,b.y)<-.001)
 assert.equal(read(13,-15),0)
 const before=sh.uniforms.uPrint.value.image.data.slice()
 cache.update(w.terrain.pressure,{x:turn.x+4,y:turn.y+4},level,w)
 draw(level)
 assert.deepEqual(sh.uniforms.uPrint.value.image.data,before)
 w.crew.eva.trail=[start,turn]
 const shortened=draw(level)
 for(const b of boots)assert.equal(shortened(b.x,b.y)===0,b.step>2)
 w.crew.eva.trail.push(end)
 draw(level)
 assert.deepEqual(sh.uniforms.uPrint.value.image.data,before)
}
w.crew.eva=null
assert.equal(draw(3),null)
// Real wheel pressure without the corresponding travel history has no
// orientation. A fresh encoder crossing leaves a groove and two lips.
const rover={...turn,a:0},b=.144,L=.05,W=40
tread(w,rover,W,L,b)
assert.equal(draw(3),null)
rememberTracks(w.terrain,[turn.x,turn.y,0,1])
const read=draw(3),depth=residual(W/(b*L),b)
const height=(x,y)=>read(turn.x+x,turn.y+.457+y)
assert.ok(Math.abs(height(0,0)+depth)<.00002)
assert.ok(height(0,.082)>0&&height(0,-.082)>0)
assert.ok(height(.02,0)-height(0,0)>.02*Math.tan(2.2*Math.PI/180))
assert.equal(height(0,.16),0)
assert.equal(residual(50000,b),markLimit)
// Slide diagonally so the previous edge cuts through a mark. Moving
// back must exactly restore the same grooves, including the shoulders.
const original=sh.uniforms.uPrint.value.image.data.slice()
for(const [x,y] of [[5,5],[-5,-5],[4,5],[-4,-5]]){
 cache.update(w.terrain.pressure,{x:turn.x+x,y:turn.y+y},3,w)
 draw(3)
 assert.deepEqual(sh.uniforms.uPrint.value.image.data,original)
}
cache.update(w.terrain.pressure,turn,3,w,false)
assert.equal(sh.uniforms.uPrint.value.type,UnsignedByteType)
assert.ok(sh.uniforms.uPrint.value.image.data.some(n=>n>220))
draw(3)
assert.deepEqual(sh.uniforms.uPrint.value.image.data,original)
console.log('PASS 74 · nine sole lugs, clipped EVA trail and pressure-dependent wheel depressions')
