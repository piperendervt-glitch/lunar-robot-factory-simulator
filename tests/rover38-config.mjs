import assert from 'node:assert/strict'
import {init,command,advanceTicks,step,restorePower,balance,roverInventory,SAVE_VERSION} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {firstQuote,presets,outcomes} from '../src/manifest.mjs'
import {shippingQuote,flights} from '../src/supply.mjs'
import {roverSpec} from '../src/rover.mjs'
import {resizeRovers} from '../src/rover-ui.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const reload=w=>restorePower(JSON.parse(JSON.stringify(w)))
const small=roverSpec({size:'small',mount:'none'})
const truck=roverSpec({size:'large',cap:300,width:0,pack:2.4,pmax:800})
const list=[small,truck]
const items={rover:2,battery:1,reactor:1}
const quote=specs=>firstQuote('heavy',items,{},specs)
const order=(w,specs)=>command(w,'order',['medium',{rover:2},null,null,specs])

// Quantities add defaults even after a custom edit. Copy makes an
// independent vehicle. Decreasing quantity removes the last slot.
{
 const draft=[structuredClone(truck)]
 resizeRovers(draft,2)
 assert.deepEqual(draft,[truck,roverSpec()])
 resizeRovers(draft,4,draft[0])
 assert.deepEqual(draft,[truck,roverSpec(),truck,truck])
 draft[2].cap=100
 assert.equal(draft[0].cap,300)
 assert.equal(draft[3].cap,300)
 resizeRovers(draft,1)
 resizeRovers(draft,2)
 assert.deepEqual(draft,[truck,roverSpec()])
}

// Per-unit bills from the hardware table. Small 45+100.5 kg,
// medium 60+120 kg, large hauler 85+140 kg. Intro 104.5 Cr/180 kg.
for(const [designs,mass,volume,goods] of [
 [list,370.5,2.5,215.09583333333333],
 [[small,roverSpec()],325.5,2.1,188.97083333333333],
 [[truck,roverSpec()],405,2.8,235.125]
]){
 const q=quote(designs)
 assert.deepEqual(q.errors,[])
 close(q.mass,1600+mass)
 close(q.volume,2.16+volume)
 close(q.goods,228+goods)
 const f=init({tier:'heavy',items,roverSpecs:designs})
 close(f.plan.total,q.total)
 close(balance(f).mass,2880)
 close(f.credits,q.remaining)
 const s=shippingQuote(init(presets.minimum),'medium',{rover:2},null,designs)
 assert.equal(s.err,'')
 close(s.mass,mass)
 close(s.volume,volume)
 close(s.goods,goods)
}
assert.ok(outcomes(items,true,{},[truck,small])[0].ok)
assert.ok(!outcomes(items,false,{},[truck,truck])[0].ok)
// Reactor deployment is assigned to 01. The player may still choose
// a small first vehicle, but 02's larger tray cannot cover the assignment.
assert.ok(!outcomes(items,true,{remote:true},[small,truck]).at(-1).ok)
assert.ok(outcomes(items,false,{remote:true},[truck,small]).at(-1).ok)
for(const bad of [[small],[truck,small,truck],[null,small],new Array(2)]){
 const w=init(presets.minimum),before=w.credits
 assert.ok(quote(bad).errors.includes('invalid'))
 assert.throws(()=>init({tier:'heavy',items,roverSpecs:bad}),RangeError)
 assert.equal(order(w,bad),'invalid')
 assert.equal(w.credits,before)
 assert.equal(w.order,null)
}
{
 const draft=structuredClone(list)
 const w=fieldLaunch(init({tier:'heavy',items,roverSpecs:draft}))
 draft[1].pack=.6
 assert.deepEqual(w.plan.roverSpecs,list)
 assert.deepEqual(w.rovers.map(r=>r.spec),list)
 for(const [i,r] of w.rovers.entries()){
  close(r.kwh,list[i].pack)
  assert.equal(command(w,'target',[i,'point',null,{x:r.x,y:-8}],i),'')
 }
 advanceTicks(w,30*2)
 const resumed=reload(w)
 for(const v of [w,resumed]){
  advanceTicks(v,30*16)
  for(const r of v.rovers)assert.ok(Math.abs(r.y+8)<.1&&!r.goal&&!r.stalled)
  assert.equal(command(v,'operate',[1,'cut'],1),'missing')
  assert.equal(command(v,'operate',[0,'cut'],0),'')
 }
 assert.deepEqual(reload(w),reload(resumed))
}
// v32 used one design for the whole flight. The order is already paid
// and its design can differ from that of the two sleeping initial rovers.
{
 const old=fieldLaunch(init({tier:'heavy',items,roverSpec:small}))
 assert.equal(order(old,truck),'')
 old.v=32
 old.rovers[1].autoCharge=false
 for(const [i,r] of old.rovers.entries()){
  delete r.inside
  r.kwh=[.23,.31][i]
 }
 const w=reload(old)
 assert.equal(w.v,SAVE_VERSION)
 assert.deepEqual(w.rovers.map(r=>r.spec),[small,small])
 assert.deepEqual(w.rovers.map(r=>r.kwh),[.23,.31])
 assert.equal(w.rovers[1].autoCharge,false)
 assert.equal(w.credits,old.credits)
 assert.deepEqual(w.order,old.order)
 assert.deepEqual(w.order.roverSpec,truck)
 close(balance(w).mass,2880)
}
// Delivered designs follow ramp order. The next packed rover stays in
// the lander, including across a save midway through the first rollout.
{
 const draft=structuredClone(list)
 let w=fieldLaunch(init(presets.minimum))
 const q=shippingQuote(w,'medium',{rover:2},null,draft),start=w.accounts.imported
 assert.equal(order(w,draft),'')
 draft[0].pack=.6
 close(w.credits,q.remaining)
 assert.deepEqual(w.order.roverSpecs,list)
 w=reload(w)
 advanceTicks(w,Math.round(30*flights.medium.flight))
 assert.equal(w.rovers.length,0)
 assert.deepEqual(w.landers[0].roverSpecs,list)
 close(w.accounts.imported,start)
 for(const [i,spec] of list.entries()){
  assert.equal(command(w,'haul',['once']),'')
  step(w)
  w=reload(w)
  const r=w.rovers[i],l=w.landers[0]
  assert.ok(r.ramp)
  assert.deepEqual(r.spec,spec)
  assert.equal(l.items.rover,1-i)
  assert.deepEqual(l.roverSpecs,list.slice(i+1))
  assert.equal(roverInventory(w).total,2)
  assert.equal(roverInventory(w).packed,1-i)
  assert.equal(roverInventory(w).deployed,i+1)
  close(w.accounts.imported,start+(i?370.5:145.5))
  advanceTicks(w,30*20)
  assert.ok(!r.ramp&&r.y>l.y)
  assert.equal(command(w,'target',[i,'point',null,{x:r.x+5*(i?-1:1),y:r.y}],i),'')
  advanceTicks(w,30*20)
  assert.ok(Math.abs(r.x-l.x)>4.9&&!r.goal&&!r.stalled)
 }
 assert.deepEqual(w.rovers.map(r=>r.spec),list)
}
console.log('PASS mixed first and supply flights, itemized bills, individual trips and ramp save/resume')
