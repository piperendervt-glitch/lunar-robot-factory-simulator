// Standard payload. Nothing placed in advance and no grants of energy,
// stock or soil. 'node tests/auto-base.mjs long' also runs several days.
import assert from 'node:assert/strict'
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
assert.equal(toggle({...fresh,project:{}},true),'lock')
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
 advanceTicks(manual,8*hour)
 assert.ok(manual.delivered>before)
 assert.equal(manual.made,1)
 assert.equal(manual.cells.length,w.cells.length)
 assert.ok(autoPlan(manual).ready)
 assert.equal(command(manual,'assemble',[true]),'')
 advanceTicks(manual,2*hour)
 assert.equal(manual.autoBase.reason,'blocked')
 assert.match(manual.autoBase.issue[1],/交換部品/)
 const built=w.cells.length
 for(const h of [35,48]){
  advanceTicks(w,h*hour-30*w.t)
  assert.equal(w.cells.length,built)
  assert.equal(w.autoBase.built,w.cells.length-1)
  assert.ok(kits.every(k=>w.cells.some(c=>c.k===k)))
  assert.equal(w.made,1)
  assert.equal(w.autoBase.reason,'ready')
  assert.ok(w.autoBase.enabled)
  const p=autoPlan(w)
  assert.equal(p.target,roverModel(w.roverSpec).kit)
  assert.ok(p.ready&&p.feed>=p.target&&p.film===film)
  for(const changed of [{jobs:[{}]},{assembly:true},{progress:.5},{packedFeed:w.feed}])
   assert.equal(autoPlan({...w,...changed}).ready,false)
  ledger()
  console.log(h,'h',w.cells.length,'frames',Math.round(w.delivered),'kg')
 }
 const reserve=structuredClone(w)
 reserve.feed=0
 advanceTicks(reserve,60)
 assert.equal(reserve.autoBase.reason,'reserve')
 advanceTicks(reserve,6*hour)
 assert.equal(reserve.autoBase.reason,'ready')
 assert.equal(reserve.cells.length,built)
 reserve.project={}
 restorePower(reserve)
 assert.equal(reserve.autoBase.enabled,false)
}
assert.equal(toggle(w,false),'')
const pending=w.jobs.length,delivered=w.delivered,n=w.cells.length
advanceTicks(w,5*hour)
assert.ok(w.cells.length<=n+pending)
assert.equal(w.jobs.length,0)
assert.equal(w.delivered,delivered)
console.log('auto-base ok')
