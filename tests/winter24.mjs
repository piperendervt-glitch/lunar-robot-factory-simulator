import assert from 'node:assert/strict'
import {init,advanceTicks,command,step,SAVE_VERSION} from '../src/sim.mjs'
import {beginTrial,outcome,YEAR_TICKS} from '../src/winter-trial.mjs'
import {annual,archive,readArchive,planningCopy,matches} from '../src/winter-record.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {defaultAssumptions} from '../src/winter-plant.mjs'
import {simulate} from '../src/sim-batch.mjs'
const saved=w=>JSON.parse(JSON.stringify(w))
const small=()=>init({tier:'heavy',items:{battery:1,solar:1,starter:1}})
{
 const w=init()
 assert.equal(beginTrial(w),'state')
 assert.equal(command(w,'onboardOff',[true]),'')
 assert.equal(beginTrial(w),'')
 assert.equal(beginTrial(w),'state')
 assert.equal(command(w,'onboardOff',[false]),'')
 step(w)
 assert.deepEqual(w.trial.loss,{reason:'nuclear',t:0})
 for(const [circuit,loss] of [['base','base'],['heater','heater']]){
  const w=small()
  beginTrial(w)
  command(w,'configure',[circuit,0,'off'])
  step(w)
  assert.equal(w.trial.loss.reason,loss)
 }
 for(const preset of ['intro','standard','realistic']){
  const w=init({tier:'heavy',items:{solar:1,battery:1},realism:{preset}})
  const c=planningCopy(earthDisplay(w),w.seed)
  assert.equal(c.realism.preset,preset)
  assert.equal(beginTrial(w),'')
  assert.equal(outcome(w.trial),0)
  assert.equal(JSON.parse(w.journal.initial).realism.preset,preset)
  assert.ok(!c.terrain.estimated)
 }
 const q={kind:'actual',done:true,months:Array.from({length:12},()=>({production:1,contact:1,growth:true}))}
 assert.equal(outcome(q),3)
 for(const kind of ['forecast','screen','replay'])assert.equal(outcome({...q,kind}),0)
 q.months[10].growth=false
 assert.equal(outcome(q),2)
 q.months[3].production=.999
 assert.equal(outcome(q),1)
 q.months[5].contact=0
 assert.equal(outcome(q),0)
}
{
 const w=small()
 advanceTicks(w,37)
 assert.equal(beginTrial(w),'')
 const fast=saved(w)
 for(let i=0;i<300;i++)step(w)
 advanceTicks(fast,300)
 assert.deepEqual(saved(w),saved(fast))
 assert.equal(command(w,'lamp',['all',false]),'')
 const start=saved(w)
 assert.throws(()=>annual(w,{settings:{...defaultAssumptions,roundTrip:.56}}))
 const prediction=annual(JSON.parse(w.journal.initial),{inputs:w.journal.inputs})
 assert.deepEqual(saved(w),start)
 assert.equal(prediction.level,undefined)
 // Reload on a partial sample and cross an annual boundary inside a batch.
 const elapsed=97*86400*30+29
 advanceTicks(w,elapsed)
 const resumed=saved(w)
 const left=YEAR_TICKS-elapsed-300
 const finish=simulate(resumed,{ticks:left+86400*30,steer:[0,0],speed:1000000})
 assert.equal(finish.used,left)
 assert.equal(resumed.t,resumed.trial.end/30)
 advanceTicks(resumed,86400*30)
 const record=readArchive(archive(resumed)),q=record.trial
 assert.ok(q.done&&q.points.length===366&&q.months.length===12)
 assert.ok(archive(resumed).includes('365.25 日'))
 assert.equal(q.level,0)
 assert.equal(q.points.at(-1).days,365.25)
 assert.equal(record.save,SAVE_VERSION)
 assert.equal(record.inputs.length,1)
 assert.throws(()=>readArchive(JSON.stringify({...record,save:0})))
 assert.throws(()=>readArchive(JSON.stringify({...record,seed:999})))
 const replay=annual(record.initial,{inputs:record.inputs,replay:true})
 assert.ok(matches(q,replay))
 assert.ok(!matches({...q,lowest:q.lowest+1},replay))
 assert.ok(matches({...q,generated:q.generated+2e-9},replay,1e-8))
 assert.ok(!matches({...q,first:q.first+1/30},replay,1e-8))
 assert.ok(!matches({...q,level:1},replay,1e-8))
 assert.equal(replay.level,undefined)
 for(const k of ['points','months','missing','loss','contact','generated','used','unservedHeat','first','lowest','minimumK','after'])
  for(const result of [replay,prediction])assert.deepEqual(saved(result[k]),q[k],k)
 const control=small()
 advanceTicks(control,337)
 command(control,'lamp',['all',false])
 advanceTicks(control,YEAR_TICKS-300+86400*30)
 for(const k of ['store','temp','t','winter','cells','equipment'])assert.deepEqual(control[k],resumed[k],k)
 assert.equal(beginTrial(resumed),'')
 assert.equal(JSON.parse(resumed.journal.initial).trial,undefined)
 assert.equal(resumed.journal.inputs.length,0)
}
console.log('PASS winter challenge levels, reactor restart, controls, 30 Hz replay, year, save/resume and local export')
