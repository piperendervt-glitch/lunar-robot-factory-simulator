import assert from 'node:assert/strict'
import {init,advanceTicks,command,rates,step,target,request} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {excavate} from '../src/terrain.mjs'
import {composition} from '../src/geology.mjs'
import {METAL,recipes,metalMass,metalPayload,metalQuote,bathCapacity,splitCharge} from '../src/metallurgy.mjs'
import {stopReason} from '../src/playback.mjs'

const close=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' ≠ '+y)
const copy=w=>JSON.parse(JSON.stringify(w))
const order=(w,id)=>command(w,'metal',[id])
function shop(){
 const w=init()
 Object.assign(w.equipment,{mre:1,extruder:1,ebm:1,lathe:1})
 Object.assign(w,{tailings:240,tailingsFe:14,tailingsOre:10,feed:40})
 return w
}
function balance(m){
 const e=m.energy
 const stored=(m.T-METAL.room)*bathCapacity(m)+(m.bed-METAL.room)*METAL.bed
 // Differentiate the independent accumulators instead of inferring
 // "radiated" as the unaccounted part of the electrical input.
 close(e.electric,e.heat+e.electrolysis+e.loss,.01)
 close(e.electric-e.electrolysis-stored,e.radiated,.01)
 close(e.radiated,e.liner+e.panel+e.bed,.01)
 for(const key of ['loss','panel','liner','bed'])assert.ok(e[key]>=-1e-6,key)
}
function complete(w){
 advanceTicks(w,120000*30,undefined,w=>!w.metal.job)
 assert.equal(w.metal.job,null)
 balance(w.metal)
}
function make(w,id){
 assert.equal(order(w,id),'',id)
 complete(w)
 assert.equal(w.metal.last,id)
}
{
 // One physical collector load from two lithologies. The exposed deep site
 // changes the Fe and Ti assays by different amounts.
 const w=init(),r=w.rovers[0],[a,b]=w.sites
 excavate(w,b,900,2)
 const top=composition(w,a.x,a.y,0),bottom=composition(w,b.x,b.y,.2)
 assert.ok(target(w,0,'rock',a.id))
 advanceTicks(w,120*30,undefined,()=>r.dig&&r.load>=50)
 const fraction=r.load/200
 assert.ok(fraction>.2&&fraction<.4)
 assert.ok(target(w,0,'rock',b.id))
 advanceTicks(w,120*30,undefined,()=>r.load===200&&!r.dig)
 const fe=fraction*top.fe+(1-fraction)*bottom.fe,ti=fraction*top.ti+(1-fraction)*bottom.ti
 close(r.fe,fe);close(r.ore,2*ti)
 assert.ok(target(w,0,'dock'))
 advanceTicks(w,4500*30)
 close(w.rawFe,fe);close(w.tailingsFe,fe);close(w.tailingsOre,2*ti)
 close(w.tailings,100)
 const expected=splitCharge(60,fe,ti,true),q=metalQuote(w,'deep')
 close(q.ironFe,expected.ironFe)
 close(q.output.aluminium,expected.aluminium)
 close(q.output.titanium,expected.titanium)
}
{
 const w=shop()
 w.equipment.mre=0
 for(const id of Object.keys(recipes))assert.equal(metalQuote(w,id).err,'missing')
 w.equipment.mre=1
 assert.equal(order(w,'constructor'),'invalid')
 assert.equal(order(w,'pause'),'missing')
 assert.equal(order(w,'dump'),'metal')
 assert.equal(order(w,'remelt'),'metal')
 assert.equal(order(w,'ingot'),'metal')
 w.packedFeed=w.feed
 assert.equal(order(w,'mold'),'feed','imported feed cannot pass for lunar material')
 w.tailings=59
 assert.equal(order(w,'melt'),'feed')
 w.tailings=60
 const before=copy(w)
 for(const id of Object.keys(recipes))metalQuote(w,id)
 assert.deepEqual(copy(w),before)
 assert.equal(order(w,'melt'),'')
 assert.equal(w.tailings,0)
 assert.equal(metalPayload(w.metal),60)
 assert.equal(order(w,'melt'),'busy')
 configure(w,'metal',0,'off')
 advanceTicks(w,600*30)
 assert.equal(w.metal.T,300)
 assert.equal(w.metal.energy.electric,0)
 configure(w,'metal',1,'all')
 configure(w,'base',1,'off')
 advanceTicks(w,30)
 assert.equal(w.metal.energy.electric,0)
 configure(w,'base',1,'all')
 advanceTicks(w,30)
 configure(w,'base',1,'off')
 advanceTicks(w,30)
 assert.equal(w.metal.energy.electric,16000,'skid controller can finish its accepted order')
}
{
 // With an empty battery, the kiln and oxygen extractor keep a large
 // competing demand on the same bus. A partial final heater pulse must
 // still reach 1,873 K if the available share exceeds the insulation leak.
 const w=shop()
 assert.equal(order(w,'melt'),'')
 advanceTicks(w,4600*30)
 assert.equal(w.metal.job.stage,'heat')
 Object.assign(w.equipment,{extractor:1,tank:1})
 w.store=0
 assert.equal(request(w,0),'')
 const other=copy(w)
 advanceTicks(w,1800*30)
 advanceTicks(other,23047)
 const resumed=copy(other)
 advanceTicks(resumed,1800*30-23047)
 assert.deepEqual(w,resumed)
 assert.ok(w.grid<.5&&w.slag>0&&w.jobs[0].p>0)
 assert.equal(w.metal.job.stage,'melt')
 assert.equal(w.metal.T,METAL.hot)
 assert.ok(w.metal.processed>0)
 balance(w.metal)
}
{
 // Mix the next lot only after the first charge has been weighed.
 const w=shop(),q=metalQuote(w,'melt')
 assert.equal(order(w,'melt'),'')
 Object.assign(w,{tailingsFe:16.5,tailingsOre:14})
 advanceTicks(w,8000*30)
 assert.equal(w.metal.job.stage,'melt')
 const frozen=w.metal.job.p,kg=w.metal.processed,T=w.metal.T
 assert.ok(frozen>0&&frozen<1)
 assert.equal(order(w,'pause'),'')
 advanceTicks(w,3600*30)
 assert.ok(w.metal.T<T)
 assert.equal(w.metal.processed,kg)
 assert.equal(w.metal.job.resume,frozen)
 assert.equal(order(w,'pause'),'')
 advanceTicks(w,1)
 assert.equal(w.metal.job.stage,'heat')
 assert.equal(w.metal.processed,kg)
 complete(w)
 const m=w.metal
 close(m.ironMade,q.ironFe)
 close(m.stock.iron,q.output.iron)
 close(m.oxygenMade,q.output.oxygen)
 close(m.vented,m.oxygenMade)
 close(m.stock.iron+m.slag+m.oxygenMade,60)
 assert.equal(w.oxygen,0)
 assert.equal(w.events.at(-1),'metalDone')
 assert.equal(stopReason(['metalDone'],{}),'metalDone')
 assert.equal(stopReason(['metalDone'],{process:true}),undefined)
 close(m.anode,119/120)
 assert.ok(m.cycles>.5)
 assert.equal(order(w,'hold'),'')
 const electric=m.energy.electric,loss=rates(w).metal.loss
 advanceTicks(w,3600*30)
 assert.equal(w.metal.T,T)
 close(w.metal.energy.electric-electric,3.6e6*loss,.01)
 assert.equal(order(w,'hold'),'')
 make(w,'mold')
 assert.equal(w.metal.stock.mold,1)
 assert.ok(w.metal.T<T)
 assert.equal(order(w,'ingot'),'')
 advanceTicks(w,1000*30)
 assert.equal(w.metal.job.stage,'cast')
 assert.ok(w.metal.job.p>0)
 assert.equal(w.metal.stock.ingot,0)
 balance(w.metal)
 assert.equal(order(w,'pause'),'')
 advanceTicks(w,3600*30)
 balance(w.metal)
 assert.equal(order(w,'pause'),'')
 complete(w)
 assert.equal(w.metal.spent,2)
 assert.equal(w.metal.stock.ingot,6)
 make(w,'rod');make(w,'tie')
 assert.equal(w.metal.tiesMade,1)
 assert.equal(w.metal.stock.tie,1)
 assert.equal(w.ties,0)
 close(w.metal.stock.chips,.8)
 make(w,'remelt')
 close(w.metal.stock.chips,0)
 close(w.metal.stock.iron+w.metal.stock.rod+3,q.output.iron)
}
{
 // Two independent oxygen sources. The old plant can consume only
 // unreserved residue. Account for a full tank, boil-off and venting.
 const w=shop(),split=splitCharge(60,14,5,true)
 Object.assign(w.equipment,{tank:1,extractor:1})
 w.oxygen=249.99;w.tailings=70
 make(w,'deep')
 const m=w.metal,s=m.stock
 close(s.iron+s.aluminium+s.titanium+m.oxygenMade+m.slag,60)
 close(s.aluminium,split.aluminium)
 close(s.titanium,split.titanium)
 close(m.anode,59/60)
 assert.ok(m.vented>0&&w.oxygen<=250)
 assert.ok(w.tailings<10)
 close(w.oxygen+w.boiled+m.vented,249.99+w.oxygenMade)
 close(w.oxygenMade,m.oxygenMade+.11*(10-w.tailings))
 make(w,'cable')
 assert.equal(w.metal.stock.cable,1)
 close(w.metal.stock.aluminium+2.7,split.aluminium)
 assert.equal(w.feed,39)
}
{
 // Physical limits must not order a replacement or clear the slag bin.
 const w=shop()
 w.metal.slag=80
 assert.equal(order(w,'melt'),'slag')
 assert.equal(w.tailings,240)
 make(w,'dump')
 assert.equal(w.metal.dumped,80)
 assert.equal(w.metal.slag,0)
 w.metal.anode=.01
 assert.equal(metalQuote(w,'melt').err,'')
 assert.equal(order(w,'deep'),'anode')
 assert.equal(order(w,'anode'),'spares')
 w.equipment.anode=1
 assert.equal(order(w,'anode'),'')
 assert.equal(w.equipment.anode,0)
 assert.equal(w.metal.spentAnodes,0)
 assert.equal(metalPayload(w.metal),8)
 complete(w)
 assert.equal(w.metal.spentAnodes,1)
 assert.equal(w.metal.anode,1)
}
{
 const w=shop()
 w.metal.stock.wire=10
 w.equipment.lathe=0
 assert.equal(order(w,'wheel'),'missing')
 assert.equal(w.metal.stock.wire,10)
 w.equipment.lathe=1
 assert.equal(order(w,'wheel'),'')
 assert.equal(rates(w).metal.kw,3)
 advanceTicks(w,4000*30)
 assert.equal(w.metal.bed,900)
 assert.equal(w.metal.job.stage,'print')
 const r=rates(w).metal
 assert.ok(r.kw<2&&r.kw>1)
 close(r.platen,r.cooling)
 assert.ok(r.panel<=r.rejection)
 advanceTicks(w,40000*30,undefined,w=>w.metal.job?.stage==='cut')
 assert.equal(w.metal.job.stage,'cut')
 assert.equal(w.metal.stock.wheel,0)
 assert.equal(w.metal.stock.chips,0)
 complete(w)
 assert.equal(w.metal.stock.wheel,1)
 close(w.metal.stock.chips,2)
 close(w.metal.energy.electric,58.5e6,.01)
 assert.ok(w.metal.bed<900)
}
// Every finished assembly is costed, including the non-printing routes.
for(const [id,recipe] of Object.entries(recipes)){
 if(!recipe.size)continue
 const w=shop()
 const [key]=Object.keys(recipe.input)
 const kg=recipe.input[key]
 w.metal.stock[key]=kg
 if(key==='wire')assert.ok(recipe.size.every((v,i)=>v<=METAL.envelope[i]))
 make(w,id)
 assert.equal(w.metal.stock[id],1)
 close(w.metal.stock[key],0)
 close(metalMass[id]+w.metal.stock.chips,kg)
}
{
 // Straddle cold start, a hot-stage boundary, a partial interval and
 // a tool change at 30 Hz. A JSON save can split any of these intervals.
 for(const id of ['melt','bolt']){
  const start=shop()
  start.metal.stock.wire=1
  assert.equal(order(start,id),'')
  if(id==='melt')advanceTicks(start,4600*30)
  const slow=copy(start),fast=copy(start),ticks=(id==='melt'?300:1350)*30
  for(let i=0;i<ticks;i++)step(slow)
  advanceTicks(fast,ticks)
  let mixed=copy(start),left=ticks
  for(const n of [11,1777,199,3301,246]){
   advanceTicks(mixed,n)
   left-=n;mixed=copy(mixed)
  }
  advanceTicks(mixed,left)
  assert.deepEqual(fast,slow)
  assert.deepEqual(fast,mixed)
  balance(fast.metal)
 }
}
console.log('PASS powered metal chain, feed origin, slag and electrode, gas/heat/mass closure, finishing, deterministic resumption')
