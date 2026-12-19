// Operations trial. Supply and crew payments, retirement, shifts, failures,
// power, radiation and the 30 Hz clock are live. Prebuilt assets are a fixture.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {init,advanceTicks,executeCommand} from '../src/sim.mjs'
import {finishHabitat,readiness} from '../src/habitat.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {crewQuote} from '../src/crew.mjs'
import {flareNotice} from '../src/safety.mjs'
import {HAB_DAY as D} from '../src/habitat-physics.mjs'

const preset=process.argv[2]||'intro'
assert.ok(['intro','standard','realistic'].includes(preset))
const w=init({tier:'heavy',seed:554,items:{reactor:1,battery:1,rover:1,spares:1,earthWater:2,tank:1},realism:{preset}})
// As with the town tests, dispatch is at receipt. No override of radiation,
// Earth outages, the real seed, stocks or power after pre-commissioning.
const issue=(cmd,...args)=>{
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,credit:w.credits,transfer:w.crew.transfer,job:w.crew.eva?.error}))
}
function until(test,seconds){
 if(!test())advanceTicks(w,Math.ceil(seconds*30),undefined,()=>test()||w.tip||w.crew.reports.length||w.crew.transfer?.blocked)
 assert.equal(w.crew.reports.length,0,JSON.stringify(w.crew.reports))
 assert.ok(!w.tip&&!w.crew.transfer?.blocked&&test(),JSON.stringify({waiting:String(test),t:w.t,transfer:w.crew.transfer,eva:w.crew.eva}))
}
const wait=s=>{const t=w.t+s;until(()=>w.t>=t-1e-8,s)}
if(w.realism.remote)w.fission={ready:true,running:true,x:-300,y:-400,length:530,volt:2000,shield:800,modules:8,line:[]}
w.oxygen=60
// A compact five-bay installation in the old town trial's footprint.
for(const [i,kind] of ['pod','tunnel','pod','pod','lock'].entries()){
 const h=finishHabitat(w,{kind,x:2*i-10,y:-21,mode:'oxygen',rot:0,extended:true,patch:true})
 const q=architectureQuote(w,{kind:'shield',x:h.x,y:h.y,sand:i===3?.75:.5,material:'iron'})
 assert.equal(q.err,'')
 installArchitecture(w,q.pieces)
 issue('habitat',h.id,'start')
}
const refuge=w.habitats[3].id
until(()=>w.habitats.every(h=>h.tested||h.hole),2*D)
for(const h of w.habitats)if(h.hole)issue('habitat',h.id,'patch')
until(()=>w.habitats.every(h=>h.tested),D)
const plan={count:4,days:98,shift:8,backup:true,recycle:true}
issue('crew','plan',plan)
const flights=[],operations={storms:0,cartridges:0,inspections:0},before=w.credits
function launch(){
 const q=crewQuote(w)
 const r=readiness(w,{...q,count:4,days:98})
 console.log(preset,'book',w.t/D,w.credits,q.err,q.capacity,r.checks)
 assert.equal(q.err,'')
 flights.push({booked:w.t,arrival:q.arrival,kg:q.kg,cargo:q.cargo,cost:q.cost,x:q.x,y:q.y})
 issue('crew','book')
}
launch()
until(()=>w.crew.arrivals&&!w.crew.transfer,12*D)
const start=w.t-w.crew.permanent
const target=start+365*D
const backup=()=>w.habitats.find(h=>h.scrubber>=.8)
const notice=()=>flareNotice(w)&&!w.crew.transfer&&!w.crew.sheltering
const inspection=()=>w.habitats.some(h=>h.wear>=.5)
const evaDue=()=>w.accounts.paid.sheltered&&!w.crew.replacements
const due=()=>!w.crew.flight&&!w.crew.transfer&&w.t>=w.crew.ship.arrived+83*D
const stop=()=>w.crew.permanent>=365*D||notice()||backup()||inspection()||evaDue()||due()
while(w.crew.permanent<365*D){
 until(stop,target-w.t+60)
 if(notice()){
  issue('crew','shelter',refuge)
  until(()=>!w.crew.transfer,300)
  until(()=>!flareNotice(w),6000)
  issue('crew','resume')
  until(()=>!w.crew.transfer,300)
  operations.storms++
 }
 if(backup()){issue('safety','backup',backup().id);operations.cartridges++}
 if(inspection()){
  const edges=w.habitats.slice(1).map((h,i)=>[h.id,w.habitats[i].id])
  for(const [from,to] of edges){issue('habitat',from,'open',to);wait(3)}
  for(const h of w.habitats){issue('safety','inspect',h.id);operations.inspections++}
  until(()=>w.habitats.every(h=>!h.inspection),1200)
  for(const [from,to] of edges){issue('habitat',from,'close',to);wait(3)}
 }
 if(evaDue()){
  const eva=()=>w.crew.eva
  issue('eva','prepare')
  until(()=>eva()?.phase==='ready',3600)
  issue('eva','exit')
  until(()=>eva()?.phase==='outside',120)
  issue('eva','assign',{action:'replace',target:'rover0',part:'blade'})
  until(()=>w.crew.replacements===1,1200)
  issue('eva','return')
  until(()=>!eva(),5000)
 }
 if(due())launch()
}
assert.equal(w.crew.reports.length,0)
assert.ok(!w.buildings.some(b=>b.broken))
assert.equal(w.crew.arrivals,5)
assert.ok(w.accounts.paid.rotation&&w.crew.quiet>=365*D)
const c=w.crew
const contracts=Object.fromEntries(['firstCrew','safeMonth','sheltered','suitService','rotation'].map(k=>[k,w.accounts.paid[k]]))
const data={preset,seed:w.seed,start,end:w.t,flights,contracts,operations,permanent:c.permanent,quiet:c.quiet,reports:c.reports,
 before,paid:c.paid,research:c.research,credits:w.credits,trust:c.trust,replacements:c.replacements,
 consumed:{oxygen:c.breathed,food:c.eaten,recovered:c.recovered,wasteWater:c.wasteWater},
 crews:[...c.returned.map(r=>r.people),c.people].map(group=>group.map(({name,dose,health})=>({name,dose,health})))}
mkdirSync('logs/crew28',{recursive:true})
writeFileSync('logs/crew28/'+preset+'-year.json',JSON.stringify(data,null,2)+'\n')
console.log('PASS',preset,'continuous year',w.t,c.permanent,w.credits,c.research,operations,contracts)
