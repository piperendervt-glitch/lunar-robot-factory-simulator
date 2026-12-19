// Performance supplement. Run after through31 has produced these checkpoints.
// These branches only measure the cost of replay and cannot earn ledger rows.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower} from '../src/sim.mjs'
const mode=process.argv[2]||'check'
const path='logs/perf31/late-'
const read=path=>JSON.parse(readFileSync(path+'.json'))
const baseline=mode==='before'?[]:read(path+'before')
const digest=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex')
const measure=(w,ticks)=>{
 let intervals=0,moving=0
 const cpu=process.cpuUsage(),t=performance.now()
 advanceTicks(w,ticks,undefined,(_,fast)=>{intervals++;if(fast)moving++})
 const wall=performance.now()-t,{user,system}=process.cpuUsage(cpu)
 return {wall,ms:(user+system)/1000,intervals,moving}
}
const rows=[]
for(const [file,ice] of [['standard/home',true],['realistic/room4',true],['standard/arrival',false],['intro/under',false]]){
 const start=restorePower(read('logs/pass31/'+file))
 if(ice)assert.equal(executeCommand(start,{cmd:'target',args:[0,'ice']}),'')
 const tick=ice?30:1800
 advanceTicks(start,tick*(ice?70:300))
 const ticks=tick*(ice?100:1440)
 const row={file,ticks,start:digest(start),samples:[]}
 rows.push(row)
 let end
 for(let i=0;i<3;i++){
  const w=restorePower(JSON.parse(JSON.stringify(start)))
  const sample=measure(w,ticks)
  row.samples.push(sample)
  end??=digest(w)
  assert.equal(digest(w),end)
 }
 row.end=end
 row.wall=row.samples.map(s=>s.wall).sort((a,b)=>a-b)[1]
 row.ms=row.samples.map(s=>s.ms).sort((a,b)=>a-b)[1]
 const base=baseline.find(r=>r.file===file)
 if(base){
  assert.equal(base.start,row.start,file+' initial state')
  assert.equal(base.end,end,file+' final state')
 }
 console.log(file,row.samples[0].intervals,'intervals',row.samples[0].moving,'moving',row.wall.toFixed(1),'ms wall',row.ms,'ms cpu',base?(100*(1-row.ms/base.ms)).toFixed(1)+'% saving':'')
}
if(mode!=='check')writeFileSync(path+mode+'.json',JSON.stringify(rows,null,2))
