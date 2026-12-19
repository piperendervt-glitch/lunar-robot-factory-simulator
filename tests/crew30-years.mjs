// Run the same 4-person trial as request 28, changing only the initial seed.
// Each worker checks 365 consecutive inhabited days, all rotations, the EVA,
// and the absence of harm (including counterfactual reports on Intro).
import {Worker} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'

const levels=['realistic','standard','intro']
const file=(p,s)=>'logs/crew30/'+p+'-'+s+'.json'
const jobs=levels.flatMap(p=>Array.from({length:20},(_,i)=>[p,String(i+1)]))
async function next(){
 while(jobs.length){
  const argv=jobs.shift()
  if(process.argv.includes('--resume')&&existsSync(file(...argv)))continue
  try{
   await new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('crew-year.mjs',import.meta.url),{argv})
    worker.on('error',reject)
    worker.on('exit',n=>n?reject(new Error('exit '+n)):resolve())
   })
  }catch(error){
   console.error(argv,error)
   process.exitCode=1
  }
 }
}
if(!process.argv.includes('--audit')){
 const n=Math.max(1,Math.min(12,availableParallelism()-2))
 await Promise.all(Array.from({length:n},next))
}
for(const level of levels){
 const byType={},before={},sums={},doses=[],storms=[],hot=[]
 for(let seed=1;seed<=20;seed++){
  const a=JSON.parse(readFileSync(file(level,seed)))
  assert.equal(a.preset,level)
  assert.equal(a.seed,seed)
  assert.equal(a.permanent,365*86400)
  assert.ok(a.quiet>=a.permanent)
  assert.deepEqual(a.reports,[])
  assert.equal(a.crews.length,5)
  assert.equal(a.replacements,1)
  storms.push(a.operations.storms)
  for(const group of a.crews){
   assert.equal(group.length,4)
   for(const p of group){assert.equal(p.health,'well');doses.push(p.dose)}
  }
  for(const item of a.events){
   const key=item.type+' '+item.detail
   const counts=item.t<a.start?before:byType
   counts[key]=(counts[key]||0)+1
   if(item.type==='crewWarning'&&item.detail==='temperature'){
    const warning=a.events.find(e=>e.type==='crewWarning'&&e.detail==='flare'&&item.t>=e.t&&item.t-e.t<=5400)
    hot.push({seed,t:item.t,first:item.value,duringRetreat:!!warning})
   }
  }
  for(const [k,v] of Object.entries(a.operations))sums[k]=(sums[k]||0)+v
 }
 const high=new Set(hot.map(e=>e.seed+'/'+e.t)).size
 console.log(level,{maxDose:Math.max(...doses),sums,storms:[Math.min(...storms),Math.max(...storms)],
  temperatureEvents:high,outsideRetreat:hot.filter(e=>!e.duringRetreat).length,
  temperatureAtAlert:hot.length?[Math.min(...hot.map(e=>e.first)),Math.max(...hot.map(e=>e.first))]:[],
  duringYear:byType,beforeArrival:before})
}
const thermal='logs/crew30/realistic-1-thermal.json'
if(existsSync(thermal)){
 const runs=JSON.parse(readFileSync(thermal))
 const ref=JSON.parse(readFileSync(file('realistic',1)))
 assert.equal(runs.length,ref.operations.storms)
 for(const a of runs){
  assert.ok(a.now.throughout&&a.later.throughout&&!a.stay.throughout)
  assert.equal(a.later.arrived-a.now.arrived,1500)
  assert.ok(a.now.dose<a.later.dose&&a.later.dose<a.stay.dose)
  assert.equal(a.now.hot,ref.events.some(e=>e.detail==='temperature'&&e.t>=a.t&&e.t-a.t<=5400))
 }
 for(const k of ['now','later','stay']){
  const rows=runs.map(a=>a[k])
  console.log(k,{warnings:rows.filter(a=>a.hot).length,peakK:Math.max(...rows.map(a=>a.peak)),
   dose:Math.max(...rows.map(a=>a.dose)),arrival:rows[0].arrived})
 }
}
