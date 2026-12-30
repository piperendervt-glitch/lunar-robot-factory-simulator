// Mock only the driver: exercise the production XR preparation generators.
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,PlaneGeometry,PerspectiveCamera,Scene,Texture} from 'three'
import {prepareView} from '../src/prepare-view.mjs'
import {prepareVisit} from '../src/visit-warm.mjs'
import {indexMaterial,uploadVisit} from '../src/visit-geometry.mjs'

// A single shared program used to allow an entire scene in one slice.
// The uncapped synchronous path is still used for one-shot submissions.
for(const [xr,together] of [[true,false],[false,false],[true,true]]){
 let reflected=0
 const program={program:{},isReady:()=>true,getUniforms(){reflected++}}
 const shared=new MeshBasicMaterial(),geometry=new PlaneGeometry()
 const cuts=Array.from({length:250},()=>new Mesh(geometry,shared))
 const sent=[],target={},before={}
 let active=before
 const job=prepareView({
  xr:{isPresenting:xr},info:{programs:[program]},getContext:()=>({fenceSync:()=>null}),
  getRenderTarget:()=>active,setRenderTarget:t=>{active=t},
  properties:{get:()=>({currentProgram:program})},
  compile(batch){
   assert.equal(active,target)
   batch.traverse(o=>sent.push(o))
  }
 },true)
 job.collect(new Scene(),new PerspectiveCamera(),target,cuts)
 const pending=job.submit(null,together)
 let previous=0,pauses=0
 for(const _ of pending){
  assert.equal(active,before)
  assert.ok(sent.length>previous&&sent.length-previous<=96)
  previous=sent.length
  pauses++
 }
 assert.equal(active,before)
 assert.equal(reflected,1)
 if(xr&&!together){assert.ok(pauses>=2);assert.ok(sent.length-previous<=96)}
 else assert.equal(pauses,0)
 assert.deepEqual(sent,cuts.slice().reverse())
}

// A shared texture should be submitted again only on a new version or
// new queue. All index ranges and renderer flags must survive every pause.
const map=new Texture({width:1,height:1}),material=new MeshBasicMaterial({map})
const indexed=indexMaterial(),batches=[],images=[],session=new EventTarget()
const renderer={
 xr:{enabled:true,getSession:()=>session},sortObjects:true,autoClear:true,
 getRenderTarget(){},setRenderTarget(){},initTexture:t=>images.push(t.version),
 render(batch){
  for(const m of batch.children)assert.equal(m.geometry.drawRange.count,0)
  batches.push(batch.children.length)
 }
}
const room=new Scene()
for(let i=0;i<260;i++)room.add(new Mesh(new PlaneGeometry(),material))
function enqueue(queue){
 for(const _ of uploadVisit(renderer,room,null,null,[],indexed,queue)){}
}
function consume(transfer){
 for(const _ of transfer){
  assert.ok(renderer.xr.enabled&&renderer.autoClear&&renderer.sortObjects)
  for(const m of room.children)assert.equal(m.geometry.drawRange.count,Infinity)
 }
}
const queue=[]
enqueue(queue);enqueue(queue);enqueue(queue)
assert.equal(images.length,0)
consume(queue[0])
assert.deepEqual(batches,[128,128,4])
consume(queue[1])
assert.deepEqual(images,[0])
map.needsUpdate=true
consume(queue[2])
assert.deepEqual(images,[0,1])
const next=[]
enqueue(next)
consume(next[0])
assert.deepEqual(images,[0,1,1])

// Ending XR at the boundary must not send later packets on a new session.
const interrupted=[],count=batches.length
enqueue(interrupted)
const upload=interrupted[0]
while(batches.length===count)assert.equal(upload.next().done,false)
renderer.xr.getSession=()=>null
session.dispatchEvent(new Event('end'))
assert.equal(upload.next().done,true)
assert.equal(batches.length,count+1)
for(const m of room.children)assert.equal(m.geometry.drawRange.count,Infinity)
assert.ok(renderer.xr.enabled&&renderer.autoClear&&renderer.sortObjects)
indexed.dispose()

// CPU planning is independent, but the first real submission must
// follow both link fences. Cancellation must leave the depth job for
// the next entry, without running either partial upload.
{
 const history=[],scene=new Scene()
 const driver={xr:{isPresenting:true},extensions:{has:()=>false},info:{programs:[]}}
 const detector={*link(){yield;history.push('passes')}}
 const draw=()=>{history.push('depth');scene.userData.crewDepthJobs.delete(draw)}
 scene.userData.crewDepthJobs=new Set([draw])
 scene.userData.tagSunCuts=()=>history.push('cuts')
 function* upload(){history.push('transfer')}
 const view={
  scene,host:{renderer:driver,detector},
  *prepare(){},*prepareLighting(){history.push('plan')}
 }
 function* rooms(){
  return {
   *submit(plan){yield* plan();yield;history.push('complete')},
   *upload(indexed,queue){queue.push(upload())}
  }
 }
 const first=prepareVisit(view,{},null,rooms())
 assert.equal(first.next().done,false)
 first.return()
 assert.deepEqual(history,['plan'])
 assert.equal(scene.userData.crewDepthJobs.size,1)
 for(const _ of prepareVisit(view,{},null,rooms())){}
 assert.deepEqual(history,['plan','plan','complete','depth','transfer','cuts','passes'])
 assert.equal(scene.userData.crewDepthJobs.size,0)
}
console.log('PASS P9 XR cached shader slices, upload bounds and versioned texture queue')
