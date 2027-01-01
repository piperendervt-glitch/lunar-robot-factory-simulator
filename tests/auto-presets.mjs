// node tests/auto-presets.mjs long: run through the actual expansion.
// Exercise QA in an isolated module graph. The test runner itself may
// already have imported the normal edition, which must keep its guard.
import assert from 'node:assert/strict'
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads'

if(isMainThread){
 const {canChooseAutoBase,canAutoBase}=await import('../src/auto-access.mjs')
 for(const preset of ['standard','realistic']){
  assert.equal(canChooseAutoBase(preset),false)
  const long=process.argv.includes('long')||process.argv.includes(preset)
  const result=await new Promise((resolve,reject)=>{
   const thread=new Worker(new URL(import.meta.url),{workerData:{preset,long}})
   thread.once('message',resolve)
   thread.once('error',reject)
   thread.once('exit',code=>reject(Error('No automatic progress result ('+code+')')))
  })
  assert.equal(canAutoBase(result),false)
  if(long)console.log(preset,Math.round(result.t),'s',result.autoBase.reason,result.plan,result.autoBase.issue?.[0]||'')
 }
 console.log('QA automatic starts and normal edition lock OK')
}else{
 globalThis.__QA__=true
 const {command,init,advanceTicks}=await import('../src/sim.mjs')
 const {fieldLaunch}=await import('../src/field.mjs')
 const {markAutoStart}=await import('../src/auto-access.mjs')
 const {presets}=await import('../src/manifest.mjs')
 const {realism}=await import('../src/realism.mjs')
 const {autoPlan}=await import('../src/auto-plan.mjs')
 const {projectReady}=await import('../src/future-project.mjs')
 const {preset,long}=workerData
 const w=markAutoStart(fieldLaunch(init({...presets.standard,realism:realism(preset)})))
 assert.equal(command(w,'autoBase',[true,true]),'')
 assert.equal(w.rovers.length,1)
 assert.equal(w.delivered,0)
 assert.equal(projectReady(w),false)
 advanceTicks(w,30*5)
 // The remote reactor cannot be powered on landing. The very first
 // operation must reach the rover through the normal command queue.
 assert.ok(w.fission.work)
 assert.ok(!w.fission.running)
 if(long){
  // Include the metal flight and eleven furnace campaigns. The reactor is 500 metres away, and
  // the standard and realistic presets require multiple round trips.
  const stop=()=>w.buildings.some(b=>b.kind==='door')||!w.autoBase.enabled||
   preset==='realistic'&&w.autoBase.reason==='blocked'
  advanceTicks(w,960*3600*30,[0,0],stop)
  assert.ok(w.fission.running)
  assert.ok(w.delivered>0)
  if(preset==='realistic'&&w.autoBase.reason==='blocked'){
   assert.ok(w.autoBase.issue?.[0]&&w.autoBase.issue[1])
   const blocked=w.t
   advanceTicks(w,30*60)
   assert.ok(w.t>blocked,'An operator warning should not freeze the clock')
  }else{
   assert.ok(autoPlan(w).hangars>0,JSON.stringify(w.autoBase))
   assert.ok(w.workshop.test.ok)
   assert.ok(w.autoBase.expanding)
   assert.ok(projectReady(w))
   assert.ok(w.rovers.length>=2)
  }
 }
 assert.ok(!w.project)
 assert.deepEqual(w.realism,realism(preset))
 assert.equal(w.autoBase.enabled,true)
 const {realism:flags,t,autoBase,autoBaseEligible}=w
 parentPort.postMessage({realism:flags,t,autoBase,autoBaseEligible,plan:autoPlan(w)})
}
