// Offline bench analysis. No actuator access, no network and no game-state import.
import {readFileSync as read} from 'node:fs'
import {pathToFileURL} from 'node:url'
export function compare(text){
 const [header,...raw]=text.trim().replace(/^\uFEFF/,'').split(/\r?\n/)
 if(header!=='source,run,split,gap_mm,pitch_mm,dropout')throw Error('Unexpected schema. See validation/README.md')
 let ids=new Set()
 const rows=raw.map(l=>{
  let items=l.split(','),[source,id,split,a,b,v]=items
  if(items.length!==6||!['synthetic','measured'].includes(source)||!id||ids.has(id)||!['fit','test'].includes(split)||![a,b].every(s=>/^\d+(\.\d+)?$/.test(s)&&+s>0&&+s<1000)||!['0','1'].includes(v))throw Error('Invalid or repeated pass: '+l)
  ids.add(id)
  return {source,id,split,clearance:+b-+a,event:Number(v)}
 })
 if(new Set(rows.map(r=>r.source)).size!==1)throw Error('Separate synthetic and measured trials')
 const train=rows.filter(r=>r.split==='fit'),holdout=rows.filter(r=>r.split==='test')
 if(train.length<4||new Set(train.map(r=>r.event)).size!==2||holdout.length<2)throw Error('Need at least 4 fit passes including both classes, and 2 independent test passes')
 const miss=(group,delta)=>group.filter(r=>Number(r.clearance<=delta)!==r.event).map(r=>r.id)
 let model=Array.from({length:201},(_,i)=>i/10).map(mm=>({mm,n:miss(train,mm).length})).sort((a,b)=>a.n-b.n||a.mm-b.mm)
 let best=model[0],ties=model.filter(q=>q.n===best.n)
 return {source:rows[0].source,fit:train.length,test:holdout.length,nominal_test_misses:miss(holdout,0),
  fitted_extra_dead_zone_mm:best.mm,fit_misses:best.n,tie_range_mm:[best.mm,ties.at(-1).mm],
  fitted_test_misses:miss(holdout,best.mm),next_clearance_mm:+((best.mm+ties.at(-1).mm)/2).toFixed(2)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 console.log(JSON.stringify(compare(read(process.argv[2],'utf8')),null,2))
}
