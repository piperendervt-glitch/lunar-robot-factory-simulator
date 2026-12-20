import assert from 'node:assert/strict'
import {init,command,order,request,restorePower,advanceTicks} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {configure} from '../src/power.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {stopGroups,stopReason,playbackOptions} from '../src/playback.mjs'
import {mergeWork,watchWork} from '../src/completions.mjs'
import {workList,workSummary} from '../src/completion-ui.mjs'
import {notices} from '../src/dispatch-ui.mjs'
import {docked} from '../src/realism.mjs'

const restored=w=>restorePower(JSON.parse(JSON.stringify(w)))
// v36 lacked entries for untouched groups. They become continuous. An
// explicit override, including a timed-jump preference, survives migration.
const off=playbackOptions(),saved=playbackOptions({process:false,impact:true,ryuguTime:true})
assert.equal(off.ryuguTime,false)
assert.equal(saved.ryuguTime,true)
assert.equal(saved.process,false)
assert.equal(saved.impact,true)
assert.equal(saved.arrival,true)
assert.deepEqual(playbackOptions(JSON.parse(JSON.stringify(saved))),saved)
for(const [group,types] of Object.entries(stopGroups)){
 for(const type of types){
  assert.equal(stopReason([type]),undefined)
  assert.equal(stopReason([type],off),undefined)
  assert.equal(stopReason([type],playbackOptions({[group]:false})),type)
 }
}
const old=init()
old.v=36;delete old.completions
assert.deepEqual(restored(old).completions,[])
const ui={D:(en,ja)=>ja,ja:true,button:(k,s)=>k+' '+s,elapsed:String,txt:String,credits:String}
{
 const events=[1,2,3].map(t=>({type:'power',where:'base:base',t}))
 assert.match(notices(init(),events,ui),/3 ×3/)
 assert.equal(events.length,3)
}
{
 const w=fieldLaunch(init())
 w.events.push('down','crewReport','power')
 const report=simulate(w,{ticks:90,speed:10000})
 assert.equal(report.reason,undefined)
 assert.equal(report.used,90)
 assert.match(workSummary(w,report.completions,ui),/⚠/)
 assert.equal(report.completions.find(e=>e.type==='down').alarm,true)
 w.events.push('power')
 assert.equal(simulate(w,{ticks:90,speed:10000,off:playbackOptions({power:false})}).reason,'power')
}
{
 const w=fieldLaunch(init()),watch=watchWork(w)
 // Two independent receipts during a single transmission. No receipt may
 // vanish behind accounts.latest, nor repeat on the next packet.
 w.accounts.paid={sieve:{t:30,cr:42},frame:{t:30,cr:54}}
 w.accounts.latest='frame'
 watch.step(w);watch.step(w)
 assert.deepEqual(watch.rows.map(e=>[e.id,e.count]),[['sieve',1],['frame',1]])
 const repeated={type:'ryuguUpdate',phase:'landed',where:'ryugu',action:'wait'}
 watch.reported({...repeated,t:70,seq:3})
 watch.reported({...repeated,t:130,seq:4})
 assert.equal(watch.rows.at(-1).count,2)
 assert.equal(watch.rows.at(-1).seq,4)
 assert.equal(watch.rows.at(-1).t,130)
}
{
 // A cold-limited pack may suddenly read 100% without receiving any
 // energy. A real recharge after that loss does count.
 const w=fieldLaunch(init()),r=w.rovers[0]
 r.kwh=r.spec.pack/2
 const watch=watchWork(w)
 r.coldPack=true
 watch.step(w)
 assert.equal(watch.rows.length,0)
 r.kwh=0
 watch.step(w)
 assert.match(workSummary(w,[],ui),/193 K/)
 r.kwh=r.spec.pack/2
 watch.step(w)
 assert.equal(watch.rows[0].type,'chargeDone')
}
{
 const w=fieldLaunch(init())
 assert.equal(command(w,'field',[0,{kind:'charge'}],0),'')
 const result=simulate(w,{speed:10000,ticks:7200,off:playbackOptions({rover:false})})
 assert.equal(result.reason,'chargeDone')
 assert.equal(result.completions[0].count,1)
 assert.ok(docked(w.rovers[0]),'a solar top-up during approach cannot complete a dock order')
}
{
 // An approach is part of the dig order. Full and unload are distinct
 // jobs in one rendering interval, and a later move must not rewrite
 // the coordinates stored for the full tray.
 const w=fieldLaunch(init())
 assert.equal(command(w,'field',[0,{kind:'dig',x:-1,y:-5}],0),'')
 assert.equal(command(w,'field',[0,{kind:'unload'},true],0),'')
 const result=simulate(w,{speed:10000,ticks:1800})
 assert.equal(result.used,1800)
 assert.equal(result.reason,undefined)
 const jobs=result.completions.filter(a=>a.type!=='chargeDone')
 assert.deepEqual(jobs.map(a=>a.type),['fullLoad','unload'])
 assert.ok(jobs[0].y<-5&&jobs[1].y>-3)
 assert.equal(w.raw,200)
 configure(w,'sieve',1,'all')
 const stop=simulate(w,{speed:10000,ticks:150000,off:playbackOptions({contract:false})})
 assert.equal(stop.reason,'contractPaid')
 assert.equal(w.t,w.accounts.paid.sieve.t)
}
{
 // Real intake and power use. Compare split / resumed reporting against
 // a single request and an independent simulation with no playback layer.
 const w=fieldLaunch(init())
 const run=(a,ticks)=>{
  const report=simulate(a,{speed:10000,ticks,off})
  assert.equal(report.reason,undefined)
  assert.equal(report.used,ticks)
  mergeWork(a.completions,report.completions)
 }
 const issue=(cmd,args,seconds)=>{
  assert.equal(command(w,cmd,args,0),'')
  run(w,seconds*30)
 }
 issue('target',[0,'point',null,{x:-1,y:-5}],8)
 issue('operate',[0,'cut'],100)
 issue('operate',[0,'unload'],60)
 assert.equal(w.raw,200)
 configure(w,'sieve',1,'all')
 run(w,5000*30)
 assert.equal(request(w,0),'')
 assert.equal(order(w,'small',{core:1}),'')
 const reference=restored(w),split=restored(w)
 const ticks=30*86400*30
 const start=w.t
 // One uninterrupted 10,000x request, including daylight transitions.
 run(w,ticks)
 assert.equal(w.t-start,30*86400)
 run(split,123457)
 const resumed=restored(split)
 run(resumed,ticks-123457)
 assert.deepEqual(resumed.completions,w.completions)
 advanceTicks(reference,ticks,undefined,()=>{reference.events.length=0})
 assert.deepEqual({...restored(w),completions:[]},{...restored(reference),completions:[]})
 assert.deepEqual(restored(resumed),restored(w))
 for(const type of ['fullLoad','moveDone','chargeDone','unload','refined','sintered','joined','arrival','contractPaid']){
  const row=w.completions.find(e=>e.type===type)
  assert.ok(row,type)
  if(type!=='chargeDone')assert.equal(row.count,1,type)
 }
 const count=w.completions.filter(e=>!e.alarm).reduce((n,e)=>n+e.count,0)
 assert.ok(workSummary(w,w.completions,ui).includes('完了した作業があります ('+count+')'))
 assert.ok(workSummary(w,w.completions,{...ui,D:en=>en}).includes('Completed tasks'))
 assert.match(workList(w,w.completions,ui),/workVisit:0/)
 assert.match(workList(w,w.completions,ui),/一覧を消す/)
 console.log('PASS 10,000×, 30 days continuous, t='+start+' to '+w.t+' s, '+count+' completions',JSON.stringify(w.completions))
 w.completions.length=0
 assert.deepEqual(restored(w).completions,[])
}
