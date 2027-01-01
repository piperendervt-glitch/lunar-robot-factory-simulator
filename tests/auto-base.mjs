// Standard payload. Nothing placed in advance and no grants of energy,
// stock or soil. 'node tests/auto-base.mjs long' also runs several days.
import assert from 'node:assert/strict'
import {fieldLaunch} from '../src/field.mjs'
import {markAutoStart} from '../src/auto-access.mjs'
import {advanceTicks,command,init,restorePower,nextKit} from '../src/sim.mjs'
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
 assert.ok(manual.cells.length>w.cells.length)
 assert.equal(command(manual,'assemble',[true]),'')
 advanceTicks(manual,2*hour)
 assert.equal(manual.autoBase.reason,'blocked')
 assert.match(manual.autoBase.issue[1],/交換部品/)
 for(const h of [48,96,144]){
  const before=w.cells.length
  advanceTicks(w,h*hour-30*w.t)
  assert.ok(w.cells.length>before)
  assert.equal(w.autoBase.built,w.cells.length-1)
  assert.ok(kits.every(k=>w.cells.some(c=>c.k===k)))
  assert.equal(w.made,1)
  ledger()
  console.log(h,'h',w.cells.length,'frames',Math.round(w.delivered),'kg')
 }
}
assert.equal(toggle(w,false),'')
const pending=w.jobs.length,delivered=w.delivered,n=w.cells.length
advanceTicks(w,5*hour)
assert.ok(w.cells.length<=n+pending)
assert.equal(w.jobs.length,0)
assert.equal(w.delivered,delivered)
console.log('auto-base ok')
