import assert from 'node:assert/strict'
import {once} from 'node:events'
import {isMainThread,parentPort,Worker} from 'node:worker_threads'
import {init,target,request,advanceTicks} from '../src/sim.mjs'
import {switchLamp,switchCamera} from '../src/lighting.mjs'
import {motionBetween} from '../src/sim-batch.mjs'
import {playbackOptions} from '../src/playback.mjs'
import {simulationBridge,pressureChanges} from '../src/sim-bridge.mjs'
import {ground,groundRev,changedNodes} from '../src/terrain.mjs'
import {horizon} from '../src/physics.mjs'
import {writeMission,matchesSave} from '../src/save.mjs'

if(!isMainThread){
 // Exercise the browser entry point with actual cross-thread structured clones.
 globalThis.self={postMessage:data=>parentPort.postMessage(data)}
 await import('../src/sim-worker.mjs')
 parentPort.on('message',data=>self.onmessage({data}))
}else{
 const thread=new Worker(new URL(import.meta.url))
 const bridge=simulationBridge({
  postMessage(message){thread.postMessage(message)},
  set onmessage(callback){thread.on('message',data=>callback({data}))},
  set onerror(callback){thread.on('error',callback)},
  terminate(){thread.terminate()}
 })
 try{
  const reference=init()
  let screen=init()
  const submit=request=>new Promise(resolve=>bridge.run(screen,request,(next,info)=>{
   screen=next
   resolve(info)
  }))
  const compare=async(ticks,speed=1,steer=[0,0])=>{
   const from=screen.terrain.trackRev,marks={...screen.terrain.pressure}
   // Opt into the interrupt groups under test. Playback defaults to continuous.
   const answer=await submit({ticks,speed,steer,off:{...playbackOptions(),process:false}})
   const changes=pressureChanges.get(screen.terrain.pressure)
   assert.equal(changes.from,from)
   for(const key of changes.deletes)delete marks[key]
   Object.assign(marks,changes.writes)
   assert.deepEqual(marks,screen.terrain.pressure)
   let reason
   const used=advanceTicks(reference,ticks,steer,()=>{
    if(speed>1)reason=reference.events[0]
    reference.events.length=0
    return reason
   })
   assert.equal(answer.used,used)
   assert.equal(answer.reason,reason)
   assert.equal(JSON.stringify(screen),JSON.stringify(reference),'full v19 save after '+ticks+' requested ticks')
   assert.ok(bridge.active)
   return answer
  }
  for(const w of [reference,screen])target(w,0)
  for(const n of [1,7,54,91,38,1])await compare(n)
  // Cuts arrive as single nodes. The mirror keeps its height field, reads the
  // same ground as a fresh copy and knows which places were left alone.
  const soil=screen.terrain.dz,fresh=structuredClone(screen)
  const around=[...Array(80)].map((_,i)=>[-10+i%10*2+.03,-8+Math.floor(i/10)*2+.07])
  const heights=()=>around.map(([x,y])=>ground(x,y,screen)),places=()=>around.map(([x,y])=>groundRev(screen.terrain,x,y,.1))
  assert.deepEqual(heights(),around.map(([x,y])=>ground(x,y,fresh)))
  let z=heights(),r=places(),from=screen.terrain.rev
  for(let i=0;i<400&&screen.terrain.rev<from+20;i++){
   await compare(41)
   const h=heights(),q=places()
   q.forEach((rev,j)=>{if(rev===r[j])assert.equal(h[j],z[j])})
   z=h;r=q
  }
  assert.ok(screen.terrain.rev>from&&screen.terrain.dz===soil)
  assert.ok(changedNodes(screen.terrain,screen.terrain.rev-1))
  const clean=structuredClone(screen)
  assert.deepEqual(z,around.map(([x,y])=>ground(x,y,clean)))
  for(let az=0;az<6;az+=.5)assert.equal(horizon(-3,1,2,az,screen),horizon(-3,1,2,az,clean))

  const stop=await compare(300000,10000)
  assert.equal(stop.reason,'pickup')
  assert.ok(stop.used<300000&&screen.terrain.rev>0&&screen.terrain.trackRev>0)

  // The worker writes the same bytes as a save here, also after the main
  // thread has edited the lists that the worker does not follow.
  screen.completions=[...(screen.completions||[]),{key:'test',n:1}]
  const saved=pack=>new Promise(resolve=>assert.ok(bridge.save(screen,{pack},resolve)))
  let text;writeMission(s=>text=s,screen)
  assert.equal(await saved(false),text)
  const packed=await saved(true)
  assert.equal(packed[0],'~')
  assert.ok(matchesSave(packed,screen)&&packed.length<text.length)
  assert.equal(bridge.save({...screen},{},()=>{}),false)
  if(reference.completions===undefined)delete screen.completions
  else screen.completions=structuredClone(reference.completions)
  bridge.invalidate()
  assert.equal(bridge.save(screen,{},()=>{}),false)

  // A command received during a batch must survive its late reply.
  const response=once(thread,'message')
  let stale=false
  bridge.run(screen,{ticks:1234,speed:100},()=>{stale=true})
  assert.ok(bridge.busy)
  bridge.invalidate()
  assert.equal(pressureChanges.has(screen.terrain.pressure),false)
  for(const w of [screen,reference]){
   switchLamp(w,'all',false)
   target(w,0,'dock')
  }
  await response
  assert.ok(!stale&&!bridge.busy)
  assert.equal((await compare(30000,10)).reason,'unload')
  await compare(163,100)
  assert.ok(screen.span)
  // A new object from storage is a synchronization point even at the same t.
  screen=JSON.parse(JSON.stringify(screen))
  await compare(4000*30)
  bridge.invalidate()
  for(const w of [reference,screen])assert.equal(request(w,0),'')
  assert.equal((await compare(6000*30,1000)).reason,'sintered')
  await compare(30*30)
  assert.equal(screen.cells.length,2)
  await compare(34,1,[.5,-.5])
  const before=screen
  await compare(1,1,[.5,-.5])
  const frame=motionBetween(before,screen,.5)
  assert.notEqual(frame.rovers[0].x,screen.rovers[0].x)
  assert.equal(JSON.stringify(screen),JSON.stringify(reference))
  assert.equal(motionBetween(before,{...screen,t:screen.t+2},.5).rovers,screen.rovers)
  assert.equal(motionBetween(before,{...screen,terrain:{rev:screen.terrain.rev+1}},.5).rovers,screen.rovers)
  assert.equal(motionBetween(before,screen,1),screen)
  // A pending interrupt switches off an observing camera before any
  // following tick. The no-worker path must produce the same save.
  screen=init()
  switchCamera(screen,0)
  screen.impacts.push({x:1,y:-3,t:0})
  screen.events.push('impact')
  const fallback=simulationBridge(null),copy=structuredClone(screen)
  const job={ticks:10,speed:1000,off:{...playbackOptions(),impact:false}}
  fallback.run(copy,job,(_,result)=>assert.equal(result.used,0))
  const hit=await submit(job)
  assert.equal(hit.focus,0)
  assert.equal(hit.reason,'impact')
  assert.equal(screen.camera,-1)
  assert.equal(JSON.stringify(screen),JSON.stringify(copy))
  console.log('PASS worker saves, alerts, cancellation, lamp commands, reload and render-only interpolation')
 }finally{await thread.terminate()}
}
