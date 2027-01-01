import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {markAutoStart} from '../src/auto-access.mjs'
import {solar,solarQuote} from '../src/auto-solar.mjs'
import {approveSupply,supplyOffer} from '../src/auto-ui.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {loadMission} from '../src/save.mjs'
import {advanceTicks,command,init,restorePower,roverInventory} from '../src/sim.mjs'

const launch=markAutoStart(fieldLaunch(init()))
const w={...launch,cargo:{...launch.cargo,film:0},spares:0}
const a=w.autoBase={enabled:true}
const noHaul=()=>assert.fail('Unrelated cargo must not be moved')
const step=world=>solar(world,a,{},noHaul)
assert.equal(step(w).wait,true)
assert.equal(a.reason,'solarSupply')
const q=solarQuote(w)
assert.deepEqual(q.items,{film:1,spares:1})
assert.equal(q.tier,'small')
assert.equal(q.mass,132)
assert.ok(q.args)
assert.deepEqual(solarQuote({...w,cargo:launch.cargo}).items,{spares:1})
assert.deepEqual(solarQuote({...w,spares:launch.spares}).items,{film:1})
assert.equal(solarQuote(launch).err,'have')
assert.equal(solarQuote({...w,credits:0}).err,'fund')
const ship={...q.site,tier:q.tier,items:{}}
const full={...w,landers:[ship]}
const changed=solarQuote(full)
assert.ok(changed.site)
assert.notDeepEqual(changed.site,q.site)
assert.deepEqual(step({...w,order:{items:{earthWater:1}}}),{wait:true})
assert.equal(solarQuote({...w,lineWork:{}}).args,null)
assert.equal(w.credits,launch.credits)
assert.ok(!w.order)

// Optional integration run against any completed settlement save. No
// fixtures are required in the repository and no materials are granted.
// node tests/auto-solar.mjs --save logs/lunar-launch/day5-complete2.json
if(process.argv.includes('--save')){
 const text=readFileSync(process.argv[process.argv.indexOf('--save')+1],'utf8')
 let world=loadMission(()=>text).world
 const hour=30*3600
 const untilApproval=hours=>{
  advanceTicks(world,hour*hours,[0,0],()=>['solarSupply','blocked'].includes(world.autoBase.reason))
  assert.equal(world.autoBase.reason,'solarSupply',world.autoBase.issue?.[0])
 }
 const films=()=>world.cells.filter(c=>c.k==='film').length
 assert.ok(world.autoBase.colony.finished)
 untilApproval(1)
 let site
 for(let i=0;i<2;i++){
  const f=films(),n=world.rovers.length,cost=world.accounts.freight
  const offer=supplyOffer(world)
  assert.ok(offer.solar&&!offer.err)
  assert.notDeepEqual(offer.site,site)
  site=offer.site
  assert.equal(approveSupply(world,offer,command),'')
  assert.equal(approveSupply(world,offer,command),'stalePlan')
  advanceTicks(world,hour)
  assert.equal(world.autoBase.reason,'flight')
  world=restorePower(JSON.parse(JSON.stringify(world)))
  untilApproval(120)
  assert.equal(films(),f+1)
  assert.equal(world.rovers.length,n+1)
  assert.ok(roverInventory(world).exitFree)
  advanceTicks(world,5*60*30)
  assert.ok(!world.order&&!world.project)
  assert.equal(world.accounts.freight,cost+offer.cost)
  console.log('Completed expansion',i+1,world.t/3600,'h',site)
 }
}
console.log('Expansion approvals and cargo planning OK')
