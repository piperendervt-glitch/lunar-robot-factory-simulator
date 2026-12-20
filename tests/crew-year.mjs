// Operations trial. Supply and crew payments, retirement, shifts, failures,
// power, radiation and the 30 Hz clock are live. Prebuilt assets are a fixture.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {init,advanceTicks,executeCommand} from '../src/sim.mjs'
import {finishHabitat,readiness,habitatQuote} from '../src/habitat.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {crewQuote} from '../src/crew.mjs'
import {digging} from '../src/deep.mjs'
import {flareNotice} from '../src/safety.mjs'
import {HAB_DAY as D} from '../src/habitat-physics.mjs'

const preset=process.argv[2]||'intro'
const seed=Number(process.argv[3]??554),batch=process.argv[3]!=null
const comparison=process.argv.includes('--compare')?[]:null
const variant=process.argv[4]?.startsWith('--')?undefined:process.argv[4]
if(variant)assert.ok(batch&&['iron','cut','adit'].includes(variant))
assert.ok(Number.isSafeInteger(seed)&&seed>=0)
assert.ok(['intro','standard','realistic'].includes(preset))
const w=init({tier:'heavy',seed,items:{reactor:1,battery:1,rover:1,spares:1,earthWater:2,tank:1},realism:{preset}})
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
// The original test remains the default. The three request 31 installations
// share a footprint, with the lock at the downhill end for the adit.
const bays=variant?['lock','tunnel','pod','pod','pod']:['pod','tunnel','pod','pod','lock']
const underground=variant==='cut'||variant==='adit'
const shelter=variant?4:3
for(const [i,kind] of bays.entries()){
 const plan={kind,x:2*i-10,y:-21,mode:'oxygen',rot:0,extended:true,patch:true}
 const site=variant?habitatQuote(w,{...plan,x:-2-2*i,y:-19,use:i===shelter?'refuge':'home',
  ...underground?{shell:'glass',method:variant,depth:1.95,support:variant==='adit'}:{shell:'iron',mm:2}}):plan
 if(variant)assert.equal(site.err,'',JSON.stringify(site))
 const h=finishHabitat(w,site)
 if(!underground){
  const q=architectureQuote(w,{kind:'shield',x:h.x,y:h.y,sand:i===shelter?.75:.5,material:'iron'})
  assert.equal(q.err,'')
  installArchitecture(w,q.pieces)
 }
 if(variant==='cut')h.replaced=digging('cut',site.depth).back
}
const refuge=w.habitats[shelter].id
if(variant){
 for(const h of w.habitats)issue('habitat',h.id,'heatOnly')
 until(()=>w.habitats.every(h=>h.kelvin>=285),2*D)
}
for(const h of w.habitats)issue('habitat',h.id,'start')
until(()=>w.habitats.every(h=>h.tested||h.hole),2*D)
for(const h of w.habitats)if(h.hole)issue('habitat',h.id,'patch')
until(()=>w.habitats.every(h=>h.tested),D)
const plan={count:4,days:98,shift:8,backup:true,recycle:true}
issue('crew','plan',plan)
const flights=[],operations={storms:0,cartridges:0,inspections:0},before=w.credits
function launch(){
 const q=crewQuote(w)
 const r=readiness(w,{...q,count:4,days:98})
 if(!batch)console.log(preset,'book',w.t/D,w.credits,q.err,q.capacity,r.checks)
 else console.log(preset,seed,'book',flights.length+1,Math.round(w.t/D))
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
// Fork a real warning, changing only the operator's decision. Each branch
// starts with exactly the same inventory, ground, weather and service state.
function response(delay){
 const a=structuredClone(w),last=a.history.length
 const people=a.crew.people
 const room=a.habitats.find(h=>h.id===refuge)
 let peak=room.kelvin,arrived=null
 function monitor(){
  peak=Math.max(peak,room.kelvin)
  if(arrived===null&&a.crew.sheltering)arrived=a.t-w.t
  return !flareNotice(a)
 }
 if(delay!==null){
  advanceTicks(a,delay*30,undefined,monitor)
  assert.equal(executeCommand(a,{cmd:'crew',args:['shelter',refuge]}),'')
 }
 advanceTicks(a,6000*30,undefined,monitor)
 assert.equal(flareNotice(a),null)
 assert.equal(a.crew.reports.length,0)
 const dose=Math.max(...a.crew.people.map((p,i)=>p.dose-people[i].dose))
 const hot=a.history.slice(last).some(e=>e.type==='crewWarning'&&e.detail==='temperature')
 return {delay,arrived,peak,dose,hot,throughout:a.crew.refugeSeconds>=3600}
}
while(w.crew.permanent<365*D){
 until(stop,target-w.t+60)
 if(notice()){
  if(comparison)comparison.push({t:w.t,now:response(0),later:response(1500),stay:response(null)})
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
if(variant){
 data.variant=variant
 data.bays=w.habitats.map(({kind,shell,x,y,depth,replaced,method,tested,broken,hole})=>({kind,shell,x,y,depth,replaced,method,tested,broken,hole}))
}
const dir=variant?'logs/crew31/'+variant:batch?'logs/crew30':'logs/crew28'
mkdirSync(dir,{recursive:true})
if(batch){
 data.events=w.history.filter(a=>['meteor','upset','failure','wearWarning','crewWarning','crewReport'].includes(a.type))
 data.contracts=Object.fromEntries(Object.entries(contracts).map(([k,v])=>[k,v?.cr]))
}
const name=dir+'/'+preset+'-'+(batch?seed:'year')
if(comparison){
 assert.ok(comparison.every(row=>row.now.throughout&&row.later.throughout))
 writeFileSync(name+'-thermal.json',JSON.stringify(comparison,null,2)+'\n')
}else writeFileSync(name+'.json',JSON.stringify(data,null,2)+'\n')
console.log('PASS',preset,seed,'continuous year',w.t,c.permanent,w.credits,c.research,operations)
