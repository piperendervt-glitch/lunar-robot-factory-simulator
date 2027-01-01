// Standard payload. Nothing placed in advance and no grants of energy,
// stock or soil. 'node tests/auto-base.mjs long' also runs several days.
// Append 'district' to continue until every site is commissioned.
import assert from 'node:assert/strict'
import {foundryQuote} from '../src/auto-foundry.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {markAutoStart} from '../src/auto-access.mjs'
import {autoPlan} from '../src/auto-plan.mjs'
import {runAutoBase} from '../src/auto-base.mjs'
import {advanceTicks,command,init,restorePower,nextKit,future,quote,frameQuotes} from '../src/sim.mjs'
import {integrator} from '../src/sim-batch.mjs'
import {presets} from '../src/manifest.mjs'
import {kits,specs,frameMass,PLANT,rule} from '../src/power.mjs'
import {roverModel} from '../src/rover.mjs'
import {spareMass} from '../src/contracts.mjs'

const launch=()=>markAutoStart(fieldLaunch(init()))
const toggle=(w,on)=>command(w,'autoBase',[on])
for(const w of [fieldLaunch(init()),{...launch(),challenge:{}},...['standard','realistic'].map(preset=>
 markAutoStart(fieldLaunch(init({...presets.standard,realism:{preset}}))))]){
 assert.equal(toggle(w,true),'lock')
 w.autoBase={enabled:true,at:0}
 restorePower(w)
 assert.equal(w.autoBase,undefined)
 w.autoBase={enabled:true,at:0}
 advanceTicks(w,30)
 assert.equal(w.autoBase.enabled,false)
 assert.equal(w.rovers[0].goal,null)
}

const fresh=launch()
assert.equal(toggle({...fresh,project:{}},true),'')
const empty=launch()
empty.cargo.film=0
assert.equal(toggle(empty,true),'')
advanceTicks(empty,100)
assert.equal(empty.autoBase.reason,'blocked')
assert.match(empty.autoBase.issue[1],/太陽電池膜/)
assert.equal(empty.cells.length,1)
empty.cargo.film=empty.plan.items.film
advanceTicks(empty,30*601)
assert.notEqual(empty.autoBase.reason,'blocked')

// The same next machine on two different overloaded structures should
// report the current estimate, not a fixed percentage from a sample run.
function extensionReport(n){
 const site=launch()
 site.feed=150
 site.store=20
 for(let x=1;x<=n;x++)site.cells.push({x,y:0,z:1.18,h:1.5,k:x<=3?'film':x===4?'belt':'',cost:frameMass(1.5),id:x,feet:0})
 assert.equal(toggle(site,true),'')
 runAutoBase(site,0,[0,0],()=>assert.fail('Unsafe extension requested'))
 assert.equal(site.autoBase.reason,'blocked')
 const [en,ja]=site.autoBase.issue
 assert.match(en,/coil winder.*estimated load.*78%/)
 assert.match(ja,/巻線機.*推定負荷.*78%/)
 assert.doesNotMatch(ja,/設置空間/)
 const pct=en.match(/([\d.]+)%/)[1]
 assert.ok(Number(pct)>78&&ja.includes(pct+'%'))
 return pct
}
assert.notEqual(extensionReport(4),extensionReport(6))
assert.equal(toggle(fresh,'yes'),'invalid')
advanceTicks(fresh,99)
assert.ok(!fresh.autoBase)
assert.equal(toggle(fresh,true),'')
assert.equal(toggle(fresh,false),'')
advanceTicks(fresh,900)
assert.equal(fresh.delivered,0)
assert.ok(!fresh.rovers[0].goal)

const w=launch(),hour=3600*30
const spares=w.spares,film=w.cargo.film
assert.equal(toggle(w,true),'')
const saved=structuredClone(w)
advanceTicks(w,30*45)
advanceTicks(saved,37)
restorePower(saved)
advanceTicks(saved,30*45-37)
assert.deepEqual(saved.autoBase,w.autoBase)
assert.equal(saved.delivered,w.delivered)
assert.equal(saved.raw,w.raw)
assert.ok(w.delivered>0)
assert.equal(rule(w,'sieve').when,'all')
const step=integrator(),ticks=6*hour-30*45
const result=step({world:w,ticks,speed:10000,steer:[0,0]})
assert.equal(result.used,ticks)
assert.ok(result.world.autoBase.built>=3)
assert.equal(w.cells.length,w.autoBase.built+1)
assert.ok(w.cells.some(c=>c.k==='film'))
assert.ok(w.kwh>0)
// Compare shared contacts with independent quotes. Each location and
// height must solve its own load, including warnings and rail checks.
function checkQuotes(world){
 const f=future(world),inspect=frameQuotes(f)
 let checked=0
 for(const c of f.cells)for(const dir of [0,2,3,1])for(const h of [.97,1.12]){
  const actual=inspect(c.id,dir,h)
  assert.deepEqual(actual,quote(f,c.id,dir,h))
  if(actual.load!=null)checked++
 }
 assert.ok(checked>0)
}
checkQuotes(w)
checkQuotes(fieldLaunch(init({...presets.standard,realism:{preset:'realistic'}})))
function ledger(){
 assert.ok(!w.tip&&!w.broken.length&&!w.lost.length)
 let feed=w.feed,parts=w.spares,rolls=w.cargo.film
 for(const c of w.cells){
  if(c.id)feed+=frameMass(c.h)
  if(c.k){feed+=specs[c.k].print;parts+=spareMass(c.k)}
  if(c.k==='film')rolls++
 }
 for(const j of w.jobs)if(!j.fixed){
  feed+=j.cost;parts+=j.spares
  if(j.k==='film')rolls++
 }
 feed+=w.made*roverModel(w.roverSpec).kit
 parts+=w.made*roverModel(w.roverSpec).parts
 assert.ok(Math.abs((w.delivered-w.raw)*PLANT.yield-feed)<1e-5)
 assert.equal(parts,spares)
 assert.equal(rolls,film)
}
ledger()
if(process.argv.includes('long')){
 // A player reserves a rover as soon as the last machine is fitted,
 // then switches automation back on while feed is still missing.
 advanceTicks(w,27*hour,[0,0],()=>!nextKit(w))
 const manual=structuredClone(w),before=manual.delivered
 assert.equal(nextKit(manual),undefined)
 assert.ok(manual.feed+manual.raw*PLANT.yield<roverModel(manual.roverSpec).kit)
 assert.equal(toggle(manual,false),'')
 assert.equal(command(manual,'assemble',[true]),'')
 assert.equal(toggle(manual,true),'')
 advanceTicks(manual,8*hour,[0,0],()=>manual.rovers.length>=2)
 assert.ok(manual.delivered>before)
 assert.equal(manual.made,1)
 assert.equal(manual.cells.length,w.cells.length)
 assert.ok(autoPlan(manual).ready)
 assert.equal(command(manual,'assemble',[true]),'')
 advanceTicks(manual,2*hour)
 assert.equal(manual.autoBase.reason,'blocked')
 assert.match(manual.autoBase.issue[1],/交換部品/)
 const built=w.cells.length
 advanceTicks(w,8*hour,[0,0],()=>w.rovers.length>=2)
 assert.equal(w.autoBase.built,w.cells.length-1)
 assert.ok(kits.every(k=>w.cells.some(c=>c.k===k)))
 assert.equal(w.made,1)
 const p=autoPlan(w)
 assert.equal(p.target,roverModel(w.roverSpec).kit)
 assert.ok(p.ready&&p.feed>=p.target&&p.film===film)
 for(const changed of [{jobs:[{}]},{assembly:true},{progress:.5},{packedFeed:w.feed}])
  assert.equal(autoPlan({...w,...changed}).ready,false)
 ledger()
 const shared=structuredClone(w)
 shared.aiAuto=true
 runAutoBase(shared,shared.autoBase.at,[0,0],()=>assert.fail('Took over a reserved rover'))
 assert.equal(shared.autoBase.reason,'blocked')
 assert.match(shared.autoBase.issue[0],/automatic digging/)
 assert.equal(command(shared,'lead',[1]),'')
 assert.equal(toggle(shared,false),'')
 assert.equal(toggle(shared,true),'')
 runAutoBase(shared,0,[0,0],()=>null)
 assert.notEqual(shared.autoBase.reason,'blocked')
 const reserve=structuredClone(w)
 reserve.feed=0
 advanceTicks(reserve,2*hour,[0,0],()=>reserve.autoBase.reason==='reserve')
 assert.equal(reserve.autoBase.reason,'reserve')
 advanceTicks(reserve,6*hour,[0,0],()=>reserve.autoBase.expanding)
 assert.equal(reserve.autoBase.expanding,true)
 assert.equal(reserve.cells.length,built)
 // Continue on the same terrain. A separate visitor project does not
 // prevent automation or supply any materials to the operating base.
 w.project={months:31}
 const credits=w.credits
 advanceTicks(w,12*hour,[0,0],()=>w.autoBase.reason==='foundrySupply')
 assert.equal(w.autoBase.reason,'foundrySupply')
 assert.ok(w.workshop.bench&&!w.workshop.rails)
 assert.ok(!w.buildings.length&&!w.order)
 const flight=foundryQuote(w)
 assert.ok(!flight.err)
 assert.equal(command(w,'order',flight.args),'')
 advanceTicks(w,480*hour,[0,0],()=>w.lineWork?.plan?.kind==='hangar'||w.autoBase.reason==='blocked')
 assert.ok(w.workshop.test?.ok,w.autoBase.issue?.[0])
 assert.equal(w.workshop.rating,24)
 assert.equal(w.lineWork?.plan.kind,'hangar')
 assert.equal(w.lineWork.local,688)
 assert.equal(toggle(w,false),'')
 restorePower(w)
 assert.equal(toggle(w,true),'')
 assert.equal(w.autoBase.expanding,true)
 advanceTicks(w,240*hour,[0,0],()=>w.buildings.length>=26&&!w.lineWork)
 assert.ok(w.autoBase.bayCheck?.done)
 assert.ok(w.workshop.mill&&w.workshop.spans>=2)
 const district=autoPlan(w)
 assert.equal(district.phase,'expand')
 assert.deepEqual([district.hangars,district.pad,district.stores],[1,1,1])
 assert.equal(w.cells.length,built)
 assert.deepEqual(w.project,{months:31})
 assert.ok(w.credits>=credits&&!w.order)
 assert.equal(w.autoBase.enabled,true)
 console.log(w.t/3600,'h',district.count,'sites',Math.round(w.delivered),'kg')
 if(process.argv.includes('district')){
  advanceTicks(w,1700*hour,[0,0],()=>['blocked','supply','complete'].includes(w.autoBase.reason))
  const final=autoPlan(w)
  assert.equal(w.autoBase.reason,'supply',w.autoBase.issue?.[0])
  assert.equal(final.count,final.goal)
  assert.equal(final.phase,'complete')
  assert.ok(w.credits>=credits&&!w.order&&!w.lineWork)
  assert.equal(w.cells.length,built)
  const state=structuredClone(w.autoBase.colony)
  assert.ok(state)
  assert.equal(toggle(w,false),'')
  restorePower(w)
  assert.equal(toggle(w,true),'')
  assert.deepEqual(w.autoBase.colony,state)
  advanceTicks(w,hour)
  assert.equal(w.autoBase.reason,'supply')
  assert.ok(!w.order&&w.credits>=credits)
  console.log(w.t/3600,'h',final.count,'sites',Math.round(w.delivered),'kg')
 }
}
assert.equal(toggle(w,false),'')
const pending=w.jobs.length,delivered=w.delivered,n=w.cells.length
advanceTicks(w,5*hour)
assert.ok(w.cells.length<=n+pending)
assert.equal(w.jobs.length,0)
assert.equal(w.delivered,delivered)
console.log('auto-base ok')
