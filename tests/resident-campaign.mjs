// Start at the actual last frame of request 27. Issue commands at lunar
// reception as in that campaign. No weather, inventory or budget overrides.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {advanceTicks,executeCommand,restorePower} from '../src/sim.mjs'
import {reportText} from '../src/resident-ui.mjs'
import {partials} from '../src/safety-physics.mjs'
import {flareNotice} from '../src/safety.mjs'
import {crewQuote} from '../src/crew.mjs'
import {readiness} from '../src/habitat.mjs'
import {evaStatus} from '../src/eva.mjs'

const day=86400,dir='logs/crew28/'
fs.mkdirSync(dir,{recursive:true})
const write=(name,data)=>fs.writeFileSync(dir+name+'.json',JSON.stringify(data))
const run=(w,t,stop)=>advanceTicks(w,Math.round(t*30),[0,0],stop)
const doIt=(w,cmd,...args)=>{
 const err=executeCommand(w,{cmd,args})
 assert.ok(!err,JSON.stringify({cmd,args,err,t:w.t,transfer:w.crew.transfer,eva:w.crew.eva?.error}))
}
const lab=preset=>restorePower(JSON.parse(fs.readFileSync('logs/town27/'+preset+'-ready.json')).w)
const ui={ja:true,D:(en,ja)=>ja,elapsed:t=>t.toFixed(1)+' s'}
function play(preset,care,seed=554,testDays=31){
 const w=lab(preset),sample=seed===554,shoot=sample&&preset==='intro',start=w.credits
 w.seed=seed
 const snap=id=>{if(shoot)write(id,w)}
 const homes=w.habitats.filter(h=>h.kind==='pod')
 const plan={count:2,days:care?30:3,backup:care,recycle:care,shift:care?8:24}
 if(!care)doIt(w,'habitat',homes[0].id,'refill',false)
 doIt(w,'crew','plan',plan)
 const ready=readiness(w,{...plan,...crewQuote(w)})
 assert.equal(ready.ready,care)
 let respond
 doIt(w,'crew','book')
 const arrival=w.crew.flight.arrival
 run(w,arrival-w.t)
 if(care)snap('landing')
 run(w,2000,()=>w.crew.transfer?.blocked||w.crew.arrivals&&!w.crew.transfer)
 assert.equal(w.crew.arrivals,1,JSON.stringify(w.crew.transfer))
 assert.equal(w.crew.transfer,null)
 const t0=w.t
 if(care){
  for(const h of homes.slice(0,2))doIt(w,'safety','inspect',h.id)
  run(w,620)
  snap('settled')
  if(sample){
   doIt(w,'eva','prepare')
   run(w,12000,()=>w.crew.eva?.phase==='ready')
   doIt(w,'eva','exit')
   run(w,100,()=>w.crew.eva?.phase==='outside')
   snap('outside')
   doIt(w,'eva','assign','replace')
   run(w,900,()=>w.crew.eva?.error||w.crew.replacements)
   console.log('EVA',preset,w.crew.eva?.error, w.crew.replacements, evaStatus(w).remaining)
   assert.equal(w.crew.replacements,1)
   snap('service')
   doIt(w,'eva','return')
   run(w,7200,()=>!w.crew.eva)
   assert.equal(w.crew.eva,null)
  }
  const until=t0+testDays*day
  let storms=0
  while(w.t<until-.01&&!w.crew.reports.length){
   run(w,until-w.t,()=>w.crew.reports.length||flareNotice(w))
   if(w.crew.reports.length||!flareNotice(w))break
   doIt(w,'crew','shelter',homes.at(-1).id)
   run(w,6000,()=>!flareNotice(w))
   storms++
   doIt(w,'crew','resume')
   run(w,120,()=>!w.crew.transfer)
  }
  console.log(preset,seed,storms,'events',w.crew.reports.length, w.crew.quiet/day)
 }else{
  run(w,2*day,()=>w.crew.warnings.some(a=>a.key==='hypoxia'))
  respond=restorePower(JSON.parse(JSON.stringify(w)))
  if(sample&&preset==='realistic')write('signs',w)
  run(w,day,()=>w.crew.reports.length)
  if(sample&&preset==='realistic')write('report',w)
 }
 const c=w.crew,r=c.reports[0]
 const row={preset,seed,care,ready:ready.ready,checks:ready.checks,start,arrival,t0,end:w.t,flight:c.paid,balance:w.credits,research:c.research,
  quiet:c.quiet/day,safeFlare:c.flareSafe,replacements:c.replacements,
  receipts:Object.fromEntries(['firstCrew','safeMonth','sheltered','suitService'].map(k=>[k,w.accounts.paid[k]])),
  dose:c.people.map(p=>p.dose),reports:c.reports.length,compensation:c.compensation||0,trust:c.trust,
  investigation:r&&reportText(w,r,ui),report:r}
 if(respond){
  // Fork the exact warning packet. Keep shifts, spares, tests and funding
  // unchanged and take only the corrective action recommended by the gauge.
  doIt(respond,'habitat',homes[0].id,'refill',true)
  run(respond,w.t-respond.t)
  assert.equal(w.t,respond.t)
  assert.equal(respond.crew.reports.length,0)
  assert.ok(respond.crew.people.every(p=>p.health==='well'))
  const h=respond.habitats.find(h=>h.id===homes[0].id)
  row.response={end:respond.t,oxygen:partials(h).o2,reports:respond.crew.reports.length,
   compensation:respond.crew.compensation||0,balance:respond.credits}
 }
 if(sample)write(preset+(care?'-care':'-neglect'),row)
 if(r)console.log(row.investigation)
 assert.equal(!!r,!care)
 if(!care)assert.equal(r.outcome,{intro:'warning',standard:'injured',realistic:'dead'}[preset])
 else if(sample)assert.ok(Object.values(row.receipts).every(Boolean))
 return row
}
const [preset,batch]=process.argv.slice(2)
for(const level of preset?[preset]:['intro','standard','realistic']){
 if(batch==='seeds'){
  const rows=[]
  for(let seed=1;seed<=20;seed++){
   rows.push(play(level,true,seed,3))
   write(level+'-seeds',rows)
  }
 }else{
  play(level,false)
  play(level,true)
 }
}
