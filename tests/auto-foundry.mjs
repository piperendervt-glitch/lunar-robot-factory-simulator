// Intro, original manifest. Exercise just the foundry planner after the
// second rover, so the test can inspect parts before construction takes them.
import assert from 'node:assert/strict'
import {markAutoStart} from '../src/auto-access.mjs'
import {additionalContract,foundry,foundryQuote} from '../src/auto-foundry.mjs'
import {location} from '../src/apron.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {advanceTicks,command,init,rates,restorePower,selectSite} from '../src/sim.mjs'
import {freightBatch} from '../src/supply.mjs'

let w=markAutoStart(fieldLaunch(init()))
const first=foundryQuote(w)
assert.equal(first.mass,260+140+90+48)
assert.equal(first.volume,1.56)
assert.equal(first.tier,'medium')
assert.equal(first.err,'fund')
assert.ok(!first.items.processor)
assert.ok(Math.abs(first.cost-((78+44+33+36)*.95+(10e6+150000*350)/8e5))<1e-9)
assert.equal(first.args,null)
assert.equal(command(w,'autoBase',[true]),'')
advanceTicks(w,40*3600*30,[0,0],()=>w.rovers.length===2)
assert.equal(w.rovers.length,2)
assert.equal(command(w,'autoBase',[false]),'')
const next=n=>foundry(w,w.autoBase,{held:new Set([1]),get bus(){return rates(w)}},n,1)
const q=foundryQuote(w)
assert.equal(q.err,'')
assert.equal(q.mass,first.mass)
assert.notDeepEqual(q.site,location(w))
assert.equal(next(1).wait,true)
assert.equal(w.autoBase.reason,'foundrySupply')
assert.equal(w.order,null)
const budget=w.credits
w.autoBase.autoOrders=true
const order=next(1)
assert.deepEqual(order.do,['order',q.args])
assert.equal(command(w,...order.do),'')
assert.equal(w.credits,budget-q.cost)
assert.equal(w.accounts.freight,q.cost)
const reload=()=>{w=restorePower(JSON.parse(JSON.stringify(w)))}
reload()
assert.equal(foundryQuote(w).err,'busy')
assert.equal(next(1).wait,true)
assert.equal(w.autoBase.reason,'flight')
advanceTicks(w,Math.ceil(q.seconds*30)+1)
assert.equal(w.order,null)
assert.equal(foundryQuote(w).err,'busy')
assert.ok(selectSite({...w,landing:location(w)},'large'))
let loads=0,steps=[],unpacked=false
for(const goal of [1,3,5]){
 while(w.t<14*86400){
  const action=next(goal)
  if(!action)break
  assert.ok(!action.need,action.say?.[0])
  if(action.do){
   const [cmd,args]=action.do
   assert.notEqual(cmd,'order')
   if(cmd==='haul'){
    assert.deepEqual(args,['once'])
    loads++
   }
   if(cmd==='metal'){
    for(const k of Object.keys(q.items))assert.equal(w.equipment[k],1)
    steps.push(args[0])
   }
   assert.equal(command(w,...action.do),'')
  }
  const after=w.t+1
  advanceTicks(w,30*120,[0,0],()=>!w.span&&w.t>=after)
  if(!unpacked&&w.unpacked.mre>0){
   unpacked=true
   reload()
   assert.equal(foundryQuote(w).err,'busy')
  }
 }
 assert.equal(w.metal.stock.beam,goal)
 assert.equal(next(goal),undefined)
 assert.equal(w.accounts.freight,q.cost)
 assert.ok(!w.lineWork&&!w.tip&&!w.project)
 reload()
}
assert.ok(unpacked)
assert.equal(loads,8)
assert.ok(steps.includes('dump')&&steps.includes('remelt'))
assert.equal(steps.filter(k=>k==='beam').length,5)
assert.equal(foundryQuote(w).err,'have')
console.log('Foundry: one 538 kg shipment, eight trips, five beams in',Math.round(w.t/3600),'h')

// Only fill a funding gap with work remaining in the ordinary ledger.
const contract=ws=>additionalContract(ws,ws.autoBase||{},{held:new Set([1]),get bus(){return rates(ws)}})
const funds=w.credits
assert.ok(!w.accounts.paid.lunarTie)
while(!w.accounts.paid.lunarTie&&w.t<16*86400){
 const action=contract(w)
 assert.ok(action&&!action.need,action?.say?.[0])
 if(action.do)assert.equal(command(w,...action.do),'')
 advanceTicks(w,30*120)
}
assert.equal(w.metal.tiesMade,1)
assert.equal(w.credits,funds+w.economy.contracts.lunarTie)
assert.equal(contract(w),undefined)
const standard=budget=>fieldLaunch(init({...presets.standard,realism:{preset:'standard',multipliers:{budget}}}))
const parts=foundryQuote(standard(1.15))
assert.equal(parts.mass,538.025)
assert.equal(parts.items.processor,1)
assert.equal(freightBatch(parts.items).items.processor,1)
// Don't charge for a spare if the player chose a generous budget, or
// when buying the spare would leave too little for the main equipment.
assert.equal(foundryQuote(standard(2)).mass,538)
assert.equal(foundryQuote(standard(1.12)).mass,538)

// A spare chip can earn the storage payment only in a completed store.
const yard=init({tier:'heavy',items:{parts:1,builder:2,rover:1,battery:1,
 rails:1,furnace:1,starter:1,processor:1}})
assert.equal(contract(yard),undefined)
const store=architectureQuote(yard,{x:9,y:-13,kind:'store',sand:.125})
installArchitecture(yard,store.pieces)
const stow=contract(yard)
assert.equal(stow.do[0],'town')
assert.equal(command(yard,...stow.do),'')
assert.ok(!yard.accounts.paid.stockpile)
advanceTicks(yard,30000)
assert.ok(yard.accounts.paid.stockpile)
assert.equal(yard.chipStore.vault.length,1)
assert.equal(contract(yard),undefined)
