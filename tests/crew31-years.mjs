// Independent 365-day trials. Each worker owns its own world, clock and seed.
// No restarts at an accident. A failed command or accident fails the run.
import {Worker} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'

const variants=['iron','cut','adit'],levels=['realistic','standard','intro']
const file=(level,seed,variant)=>'logs/crew31/'+variant+'/'+level+'-'+seed+'.json'
const seeds=Array.from({length:20},(_,i)=>i+1)
const jobs=seeds.toReversed().flatMap(seed=>levels.flatMap(level=>variants.map(variant=>[level,seed,variant])))
async function next(){
 while(jobs.length){
  const argv=jobs.shift()
  if(process.argv.includes('--resume')&&existsSync(file(...argv)))continue
  try{
   await new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('crew-year.mjs',import.meta.url),{argv,stdout:true})
    worker.stdout.resume()
    worker.on('error',reject)
    worker.on('exit',n=>n?reject(new Error('exit '+n)):resolve())
   })
   console.log('PASS',...argv)
  }catch(error){
   console.error(argv,error)
   process.exitCode=1
  }
 }
}
if(!process.argv.includes('--audit')){
 const n=Math.max(1,Math.min(12,availableParallelism()-4))
 await Promise.all(Array.from({length:n},next))
}
for(const variant of variants)for(const level of levels){
 const doses=[],sums={},hot=new Set()
 for(const seed of seeds){
  const a=JSON.parse(readFileSync(file(level,seed,variant)))
  assert.equal(a.variant,variant)
  assert.equal(a.preset,level)
  assert.equal(a.seed,seed)
  assert.equal(a.permanent,365*86400)
  assert.ok(a.quiet>=a.permanent)
  assert.deepEqual(a.reports,[])
  assert.equal(a.crews.length,5)
  assert.equal(a.replacements,1)
  assert.equal(a.bays.length,5)
  for(const h of a.bays){
   assert.equal(h.shell,variant==='iron'?'iron':'glass')
   assert.equal(h.method,variant==='iron'?undefined:variant)
   if(variant==='cut')assert.ok(h.replaced>0)
   assert.ok(h.tested&&!h.broken&&!h.hole)
  }
  for(const group of a.crews){
   assert.equal(group.length,4)
   for(const p of group){assert.equal(p.health,'well');doses.push(p.dose)}
  }
  for(const e of a.events)if(e.type==='crewWarning'&&e.detail==='temperature')hot.add(seed+'/'+e.t)
  for(const [k,v] of Object.entries(a.operations))sums[k]=(sums[k]||0)+v
 }
 console.log(variant,level,{runs:seeds.length,maxDose:Math.max(...doses),hot:hot.size,...sums})
}
