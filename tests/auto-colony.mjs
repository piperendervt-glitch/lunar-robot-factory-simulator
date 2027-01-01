// node tests/auto-colony.mjs long also runs from touchdown through the
// freight flight and five airtight rooms. No time skip or stock grants.
import assert from 'node:assert/strict'
import {colony,colonyQuote,colonyState} from '../src/auto-colony.mjs'
import {markAutoStart} from '../src/auto-access.mjs'
import {autoPlan} from '../src/auto-plan.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {readiness} from '../src/habitat.mjs'
import {location} from '../src/apron.mjs'
import {init,command,advanceTicks,rates,restorePower} from '../src/sim.mjs'

const launch=()=>markAutoStart(fieldLaunch(init()))
const w=launch(),quote=colonyQuote(w)
assert.equal(quote.mass,1434)
assert.equal(quote.cost,698.75)
assert.equal(quote.err,'fund')
assert.equal(quote.args,null)
assert.deepEqual(colonyState(w),{pad:false,rooms:0,shields:0,ready:false})
const at=location(w),pending={...w,aprons:[{...at,paved:true}]}
const a={}
const next=world=>colony(world,a,{get bus(){return rates(world)}})
assert.equal(next(pending).wait,true)
assert.equal(a.reason,'supply')
assert.ok(!pending.order)
const flight={...pending,order:{items:quote.items,left:10}}
assert.equal(next(flight).wait,true)
assert.equal(a.reason,'flight')
assert.equal(colonyQuote(flight).err,'busy')
const finished={colony:{finished:true}}
assert.equal(colony({...flight,order:{items:{film:1},left:10}},finished,{}),undefined)
assert.equal(finished.reason,'complete')
assert.equal(colony({...w,landers:[{items:{film:1}}]},finished,{}),undefined)

// An older mission can reach the freight flight at night with rover 02
// drained and parked across the only return route to the hopper.
const yard=launch()
const idle={...structuredClone(yard.rovers[0]),x:-1,y:-2.05,kwh:0,retreat:'wait',
 pausedTrip:{x:-1,y:-2.05,goal:null,dig:0,lowered:false}}
Object.assign(yard.rovers[0],{x:-2.7,y:-2.45})
yard.rovers.push(idle)
yard.landers=[{...location(yard),tier:'large',items:quote.items}]
function clearDock(change){
 yard.rovers[1]={...idle,...change}
 return colony(yard,{},{get bus(){return rates(yard)}})
}
assert.deepEqual(clearDock({}).do,['field',[0,{kind:'rescue',target:1}],0])
assert.equal(yard.rovers[1].kwh,0)
assert.equal(clearDock({kwh:1,retreat:null}).do[1][1].kind,'move')
for(const change of [{load:2},{coldPack:true},{pausedTrip:{dig:1}},{pausedTrip:{goal:{id:1}}}])
 assert.ok(clearDock(change).need)

if(process.argv.includes('long')){
 let world=launch()
 const hour=30*3600
 const run=(hours,reason)=>{
  advanceTicks(world,hours*hour,[0,0],()=>world.autoBase.reason===reason||world.autoBase.reason==='blocked')
  assert.equal(world.autoBase.reason,reason,world.autoBase.issue?.[0])
 }
 assert.equal(command(world,'autoBase',[true]),'')
 run(350,'supply')
 const before=world.credits,bill=colonyQuote(world)
 assert.equal(autoPlan(world).count,autoPlan(world).goal)
 assert.ok(colonyState(world).pad)
 assert.ok(!world.order&&!bill.err)
 advanceTicks(world,hour)
 assert.ok(world.credits>=before&&!world.order)
 const balance=world.credits
 assert.equal(command(world,'order',bill.args),'')
 assert.equal(world.credits,balance-bill.cost)
 run(1,'flight')
 world=restorePower(JSON.parse(JSON.stringify(world)))
 assert.equal(colonyQuote(world).err,'busy')
 run(80,'haul')
 run(2,'oxygen')
 assert.equal(world.autoBase.colony.want,17)
 run(200,'complete')
 assert.deepEqual(colonyState(world),{pad:true,rooms:5,shields:5,ready:true})
 assert.ok(Object.values(readiness(world).checks).every(Boolean))
 assert.ok(!world.order&&!world.crew?.people?.length&&!world.project)
 assert.equal(colonyQuote(world).args,null)
 console.log('Habitat complete',world.t/3600,'h')
}
console.log('Automatic habitat and manual supply OK')
