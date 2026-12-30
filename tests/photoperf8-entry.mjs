// Compiled room variants vs. per-room uniforms. Read the real headers,
// including the shuttle and both light rigs, without opening a browser.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Mesh,MeshBasicMaterial,PerspectiveCamera,Scene} from 'three'
import {roomShaderSettings} from '../src/room-view.mjs'
import {prepareView} from '../src/prepare-view.mjs'

const variants=new Set(),before=new Set()
for(const name of ['home','works','control','bridge','cabin','dome']){
 const raw=gunzipSync(readFileSync(new URL('../src/rooms/'+name+'.bin',import.meta.url)))
 const room=JSON.parse(raw.toString('utf8',4,4+raw.readUInt32LE(0)))
 const day=name==='dome'
 const {defines,uniforms}=roomShaderSettings(room,day,name)
 const floor=room.finishes.findIndex(f=>f.name==='floor')
 const cap=name==='cabin'?5400:Number(Math.min(900*(room.gain||1),16*room.key).toFixed(1))
 const finer=room.panes?2:day?1:0
 assert.equal(uniforms.probeCount.value,room.envs.length)
 assert.equal(uniforms.floorId.value,floor)
 assert.equal(uniforms.lampCap.value,cap)
 assert.equal(uniforms.mirrorBias.value,finer)
 assert.equal(!!defines.DAY,day)
 variants.add(JSON.stringify(defines))
 before.add([day,floor,cap,finer,room.envs.length].join())
}
assert.equal(variants.size,2)
assert.ok(before.size>variants.size)

// Additional cuts may include an object already in the scene and may
// share a material. Deduplicate by object identity, preserving order.
const scene=new Scene(),camera=new PerspectiveCamera(),stock=new MeshBasicMaterial()
const batch=Array.from({length:8},()=>new Mesh(undefined,stock))
scene.add(...batch.slice(0,4))
const programs=[],submitted=[],props=new Map()
const gl={fenceSync:()=>null}
const job=prepareView({
 info:{programs},getContext:()=>gl,getRenderTarget(){},setRenderTarget(){},
 properties:{get:m=>props.get(m)||{}},
 compile(objects){
  objects.traverse(o=>{
   submitted.push(o)
   const program={program:{},isReady:()=>true,getUniforms(){}}
   programs.push(program)
   props.set(o.material,{currentProgram:program})
  })
 }
},true)
job.collect(scene,camera,null,[...batch,...batch])
const pending=job.submit()
assert.ok(!pending.next().done)
assert.equal(submitted.length,5)
for(const _ of pending){}
assert.deepEqual(submitted,batch.reverse())
console.log('PASS P8 room shader settings, shared rig variants and entry queue')
