// Node timing supplement. For a side-by-side measurement keep the source
// tree just before A under logs/pace44/before/src and run node tests/pace44.mjs.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {advanced33} from './advanced33.mjs'

const beforeURL=new URL('../logs/pace44/before/src/sim.mjs',import.meta.url)
const afterURL=new URL('../src/sim.mjs',import.meta.url)
const digest=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex')
const hour=3600*30
// Even without the optional before tree, check the exact interval counts
// and output bytes measured for the same initial state at the end of 0.
const expected={
 idle:[61,0,'734f7f382b8271c8d68842ba2e6d08955d66d358466c22fb44e29f9eed1dfba8'],
 haul:[54804,54761,'775a4b45d48a74445f536f408e807e8b3e5b04f50bc258d6e136e10f8f01bc8a'],
 moving:[900,900,'157aeeefe782a3647c030d1b1425d912f625bb79d807d196f34614f108b69918']
}
async function measure(name,url){
 const {restorePower,command,advanceTicks}=await import(url)
 function world(haul){
  const w=advanced33(restorePower)
  if(haul){
   assert.equal(command(w,'driver',['fire',{}]),'')
   advanceTicks(w,hour,undefined,()=>!w.driver.shot)
   assert.equal(w.driver.sections[0].broken.mode,'slide')
   // Only the timing fixture bypasses shipping. The regression replay
   // pays for a real flight and waits for the rover to unload it.
   Object.assign(w.equipment,{coilKit:10,pulser:1,rotorBank:1})
   assert.equal(command(w,'driver',['build',{work:'repair',at:0,supports:2}]),'')
  }
  return w
 }
 const run=(w,ticks)=>{
  let intervals=0,mechanical=0
  const mark=performance.now()
  advanceTicks(w,ticks,undefined,(_,fast)=>{intervals++;if(fast)mechanical++})
  const ms=performance.now()-mark,us=ms*1000/ticks
  assert.ok(!w.tip&&!w.rovers[0].stalled)
  assert.equal(w.v,url===afterURL?40:38)
  const {growth,waitLog,...previous}=w
  if(url===afterURL){
   // The shot removes the broken section, and no repair finishes in
   // this timing window. The main workshop stays free for every tick.
   const start=2232932048,end=Math.round(w.t*30),pv=4*1361*6*.045/1000
   const samples=[[start/30,1,7,pv,185799.24931952637]]
   if(w.driver.sections[0].broken)samples.push([2232938266/30,1,7,pv,146727.79728823935])
   assert.deepEqual(growth,{samples})
   assert.deepEqual(waitLog,{runs:[[start,end,'idle']],totals:{idle:end-start}})
  }
  // The v38 digest still covers the entire physical state and ledger.
  return {ticks,intervals,mechanical,us,speed:1e6/(30*us),hash:digest(url===afterURL?{...previous,v:38}:w)}
 }
 run(world(false),hour)
 run(world(true),30*120)
 const data={}
 // One hour includes charging time. Also measure an uninterrupted
 // outbound leg, after warm-up, from the first turn of the loaded wheels.
 for(const mode of ['idle','haul','moving']){
  const samples=[]
  for(let i=0;i<(mode==='haul'?1:3);i++){
   const w=world(mode!=='idle'),r=w.rovers[0]
   if(mode==='moving')advanceTicks(w,hour,undefined,()=>w.lineWork.phase==='unload'&&r.v>0)
   const row=run(w,mode==='moving'?30*30:hour)
   if(mode==='moving')assert.ok(r.load===177&&w.lineWork.trip===1&&w.lineWork.phase==='unload')
   if(mode==='haul')assert.ok(w.lineWork?.trip>1||w.driver.job?.phase!=='deliver')
   assert.deepEqual([row.intervals,row.mechanical,row.hash],expected[mode])
   samples.push(row)
  }
  samples.sort((a,b)=>a.us-b.us)
  data[mode]=samples[Math.floor(samples.length/2)]
  console.log(name,mode,JSON.stringify(data[mode]))
 }
 return data
}
const before=process.argv.includes('--before')||!process.argv.includes('--after')&&existsSync(beforeURL)
const old=before&&await measure('before',beforeURL)
if(!process.argv.includes('--before')){
 const current=await measure('after',afterURL)
 if(old){
  for(const mode of ['idle','haul','moving']){
   for(const key of ['ticks','intervals','mechanical','hash'])assert.equal(current[mode][key],old[mode][key],mode+' '+key)
   console.log(mode,(old[mode].us/current[mode].us).toFixed(2)+'×')
  }
  assert.ok(current.haul.us<=old.haul.us,'repair throughput regressed')
 }
}
