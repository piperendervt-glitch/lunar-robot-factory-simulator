// Real Intro checkpoints, including migration, play and mid-interval resume.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {startWorld,starts} from '../src/starts/index.mjs'
import {advanced33} from './advanced33.mjs'
import {advanceTicks,command,restorePower,SAVE_VERSION} from '../src/sim.mjs'
import {loadMission,writeMission} from '../src/save.mjs'
import {launchQuote,returnClear,defaultSite} from '../src/ryugu.mjs'
import {DAY,transfer} from '../src/ryugu-orbit.mjs'
import {podBudget} from '../src/ryugu-flight.mjs'

const json=JSON.stringify
const caughtTick=2246468048
const replay=(w,quota=false)=>{
 let encoded
 writeMission(s=>{
  if(quota&&s[0]!=='~')throw new DOMException('simulated limit','QuotaExceededError')
  encoded=s
 },w)
 if(quota)assert.ok(encoded.startsWith('~')&&encoded.length<2.5*1024*1024)
 const slot='lrfs'+SAVE_VERSION+'.world'
 const loaded=loadMission(key=>key===slot?encoded:null)
 assert.equal(loaded.source,SAVE_VERSION)
 assert.ok(json(loaded.world)===json(w),'start point changed in normal save')
 return loaded.world
}
await assert.rejects(startWorld('standard'))
await assert.rejects(startWorld('realistic'))
{
 // Keep checking migration of the previous Intro run independently
 // of the title payloads generated with the new construction rules.
 const old=advanced33()
 assert.equal(Math.round(old.t*30),2232932048)
 assert.equal(old.credits,7790.510605186423)
 assert.equal(old.driver.legacyRisk,true)
 const file='logs/rover38/mission/intro/caught.json'
 if(existsSync(file)){
  const original=JSON.parse(readFileSync(file,'utf8'))
  assert.equal(original.v,33)
  assert.ok(json(restorePower(original))===json(old),'not the original Intro campaign')
 }
}
assert.deepEqual(starts.map(s=>s.id),['advanced','ready'])
for(const {id,day} of starts){
 const w=await startWorld(id)
 assert.equal(Math.floor(w.t/86400),day)
 assert.equal(w.seed,554)
 assert.equal(w.v,SAVE_VERSION)
 assert.equal(w.realism.preset,'intro')
 assert.equal(Object.keys(w.accounts.paid).length,53)
 assert.ok(w.free&&w.fieldControl&&!w.accounts.adjusted&&!w.ryugu)
 if(id==='advanced'){
  assert.equal(Math.round(w.t*30),caughtTick)
  assert.equal(w.credits,7790.510610370944)
  assert.ok(w.driver.result.caught)
  for(const key of ['surveyPack','rockClaw','samplePod','launchBrace']){
   assert.equal(w.equipment[key],0)
   assert.ok(w.economy.prices[key]>0)
  }
  // Retain the whole campaign ledger, including unrounded thermal state.
  const file='logs/starts44/fresh/intro/caught.json'
  if(existsSync(file)){
   const original=JSON.parse(readFileSync(file,'utf8'))
   assert.equal(original.v,38)
   assert.ok(json(restorePower(original))===json(w),'not the request 44 Intro campaign')
  }
 }else{
  assert.equal(id,'ready')
  const o={route:'lander',g:90,gear:true,mirror:true,brace:false,reserve:60,day:1447,days:354}
  const q=launchQuote(w,o)
  assert.equal(q.err,'')
  assert.ok(w.ryuguRobot&&w.port.own.ready&&w.port.own.hydro&&!w.port.receiver)
  assert.equal(launchQuote(w,{...o,reserve:65,day:1523,days:370}).err,'')
  assert.ok(podBudget(1,transfer(1895*DAY,268,true).dv)<65)
  assert.ok(returnClear(w,defaultSite))
 }
 const b=replay(w)
 advanceTicks(b,1811)
 advanceTicks(w,31)
 const c=replay(w,true)
 advanceTicks(c,1780)
 assert.ok(json(c)===json(b),'different ticks after resuming '+id)
}

// Use the same commands as the console. No inventory or terrain fixtures.
const w=await startWorld()
const issue=(cmd,...args)=>assert.equal(command(w,cmd,args),'',cmd)
const until=test=>{
 advanceTicks(w,86400*30,undefined,()=>test()||w.tip||w.rovers[0].stalled)
 assert.ok(test()&&!w.tip&&!w.rovers[0].stalled,String(test))
}
const r=w.rovers[0],mass=w.delivered,count=w.cells.length
assert.equal(Math.round(w.t*30),caughtTick)
issue('target',0,'rock')
until(()=>!r.goal&&!r.dig&&r.load>0)
assert.equal(r.load,200)
issue('target',0,'dock')
until(()=>!r.goal&&!r.unloading&&!r.load&&!r.grip)
assert.equal(w.delivered,mass+200)
issue('request',7,2,1)
until(()=>!w.jobs.length)
assert.equal(w.cells.length,count+1)
assert.equal(w.debris.length,0)
replay(w)
console.log('PASS Intro starting worlds, migration, replay, manual haul and construction')
