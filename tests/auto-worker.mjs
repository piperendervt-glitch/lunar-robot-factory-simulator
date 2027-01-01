import assert from 'node:assert/strict'
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads'

if(!isMainThread){
 // Set the bundle constant before importing the game modules.
 globalThis.__QA__=workerData.qa
 globalThis.self={postMessage:data=>parentPort.postMessage(data)}
 await import('../src/sim-worker.mjs')
 parentPort.on('message',data=>self.onmessage({data}))
}else{
 const {init,command}=await import('../src/sim.mjs')
 const {simulationBridge}=await import('../src/sim-bridge.mjs')
 const {fieldLaunch}=await import('../src/field.mjs')
 const {markAutoStart}=await import('../src/auto-access.mjs')
 const {earthDisplay}=await import('../src/earth.mjs')
 const {presets}=await import('../src/manifest.mjs')
 const {matchesSave,loadMission}=await import('../src/save.mjs')
 const {startWorld}=await import('../src/starts/index.mjs')
 const {advanceProject,startProject,projectFrame}=await import('../src/future-project.mjs')
 for(const qa of [false,true]){
  const thread=new Worker(new URL(import.meta.url),{workerData:{qa}})
  try{
   const bridge=simulationBridge({
    postMessage:m=>thread.postMessage(m),
    set onmessage(callback){thread.on('message',data=>callback({data}))},
    set onerror(callback){thread.on('error',callback)},
    terminate(){thread.terminate()}
   })
   let w
   const run=ticks=>new Promise(resolve=>bridge.run(w,{ticks,speed:1000,steer:[0,0]},next=>{
    w=next;resolve()
   }))
   const save=pack=>new Promise(resolve=>assert.ok(bridge.save(w,{pack},resolve)))
   // A developer-only preset must also be authorised inside the worker.
   w=fieldLaunch(init({...presets.standard,realism:{preset:'realistic'}}))
   w.autoBase={enabled:true,reason:'wait',frames:1,built:0,at:0}
   await run(1)
   assert.equal(w.autoBase.enabled,qa)
   assert.equal(w.radio.queue.length,qa?1:0)
   if(qa){
    const text=await save(false)
    assert.ok(matchesSave(text,w))
    // Opening this in the regular game must not restart the operator.
    assert.equal(loadMission(()=>text).world.autoBase,undefined)
    await run(120)
    assert.ok(w.fission?.work)
    continue
   }
   // Radio latency applies to the orders, not the local switch.
   w=markAutoStart(fieldLaunch(init({...presets.standard,realism:{preset:'intro',radio:true,earthOnly:true}})))
   w.teleop.delay=true
   assert.equal(command(w,'autoBase',[true]),'')
   await run(1)
   assert.equal(w.radio.queue[0].cmd,'target')
   assert.ok(!w.rovers[0].goal)
   assert.ok(earthDisplay(w).autoBase.enabled)
   await run(39)
   assert.ok(w.rovers[0].goal)
   assert.ok(!earthDisplay(w).rovers[0].goal)
   await run(90)
   assert.ok(earthDisplay(w).rovers[0].goal)
   await run(3600)
   assert.ok(w.delivered>0)
   assert.equal(w.history.filter(h=>h.type==='command'&&h.id==='target').length,2)
   assert.ok(matchesSave(await save(true),w))
   // The main-thread study can move while a reply or save is pending.
   w=await startWorld('advanced')
   await run(1)
   assert.equal(startProject(w,'priority'),null)
   const waiting=run(2)
   for(let i=0;i<60;i++)advanceProject(w)
   await waiting
   assert.equal(w.project.months,60)
   w.project.view=3;w.project.rate=4
   for(const packed of [false,true]){
    advanceProject(w)
    const text=await save(packed)
    assert.ok(matchesSave(text,w))
    const loaded=loadMission(()=>text).world
    assert.deepEqual(loaded.project,w.project)
    assert.deepEqual(projectFrame(loaded),projectFrame(w))
   }
  }finally{await thread.terminate()}
 }
 console.log('auto-worker ok')
}
