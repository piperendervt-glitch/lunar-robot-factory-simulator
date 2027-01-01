import assert from 'node:assert/strict'
import {advanceTicks,command} from '../src/sim.mjs'
import {docked} from '../src/realism.mjs'
import {onDeck,shelter} from '../src/building-space.mjs'
import {checkBay} from '../src/auto-bay.mjs'
import {commissioned,completeOrder} from './rig-fixture.mjs'

const copy=w=>JSON.parse(JSON.stringify(w))
const initial=commissioned()
initial.fieldControl=true
assert.ok(checkBay(initial,{},{},0).need)
for(const x of [8,4]){
 initial.feed=688
 assert.equal(command(initial,'town',[{kind:'hangar',x,y:-12}]),'')
 completeOrder(initial)
}
const doors=initial.buildings.filter(p=>p.kind==='door')
assert.equal(doors.length,2)
{
 // A second rover blocks the first entrance. The fallback must be
 // reachable in both directions, and clearing a blockage must allow retry.
 const w=copy(initial),a={}
 const parked=x=>({...copy(w.rovers[0]),x,y:-13})
 w.rovers.push(parked(8),parked(4))
 const blocked=checkBay(w,a,{},0)
 assert.ok(blocked.need&&!a.bayCheck.done)
 assert.match(blocked.say[1],/往復経路/)
 w.rovers.pop()
 assert.deepEqual(checkBay(w,a,{},0).do,['target',[0,'point',null,{x:4,y:-12}],0])
 assert.equal(a.bayCheck.door,doors[1].id)
}

function run(w,a,watch){
 for(let s=0;s<1500;s++){
  const order=checkBay(w,a,{},0)
  assert.ok(!order?.need,order?.say?.[1])
  if(!order){
   assert.ok(docked(w.rovers[0])&&a.bayCheck.done)
   return
  }
  if(order.do)assert.equal(command(w,...order.do),'')
  advanceTicks(w,30)
  watch?.(order)
 }
 assert.fail('commissioning did not finish')
}
{
 const w=copy(initial),a={},r=w.rovers[0],orders=[]
 let saved
 run(w,a,order=>{
  if(order.do)orders.push(order.do[1][1])
  if(r.lowered){
   assert.ok(onDeck(r.x,r.y,w)&&shelter(w,r).hangar)
   assert.equal(r.lift,1)
   assert.equal(r.load,0)
   assert.ok(!a.bayCheck.done)
   saved=copy({w,a})
  }
 })
 assert.deepEqual(orders,['point','down','up','dock'])
 const c=a.bayCheck
 // The existing 425 mm stroke takes 0.425 / 0.6 s in each direction
 // in Intro, each end stop is observed on the next one-second poll.
 assert.equal(c.lowered-c.entered,1)
 assert.equal(c.checked-c.lowered,1)
 assert.ok(c.returned>c.checked&&r.kwh<initial.rovers[0].kwh)
 assert.ok(!r.lift&&!r.lowered&&!r.load&&!w.workshop.mill)
 assert.equal(checkBay(w,a,{},0),undefined)
 assert.ok(saved)
 run(saved.w,saved.a)
 assert.deepEqual(copy(saved),copy({w,a}))
}
{
 const w=copy(initial),a={},r=w.rovers[0],orders=[]
 r.spec.width=0
 let start
 run(w,a,order=>{
  if(!order.do)return
  orders.push(order.do[1][1])
  if(orders.length===2)start={x:r.x,y:r.y}
 })
 assert.deepEqual(orders,['point','point','dock'])
 assert.ok(start&&a.bayCheck.checked>a.bayCheck.entered)
}
console.log('PASS hangar access, scoop motion, save on deck, hauler test and physical return')
