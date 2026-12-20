import assert from 'node:assert/strict'
import {init,command,advanceTicks,step,rates,restorePower} from '../src/sim.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {townQuote} from '../src/town.mjs'
import {habitatQuote,finishHabitat,readiness,habitatInterval,habitatStep} from '../src/habitat.mjs'
import {habitatHTML,habitatPreview} from '../src/habitat-ui.mjs'
import {HAB_DAY} from '../src/habitat-physics.mjs'
import {packing,freightBatch} from '../src/supply.mjs'
import {excavate} from '../src/terrain.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const run=(w,s,stop)=>advanceTicks(w,s*30,undefined,stop)
const set=(w,h,action,val)=>assert.equal(command(w,'habitat',[h.id,action,val]),'')
const pod={x:4,y:-16,kind:'pod',mode:'oxygen'}
function replay(w){
 const a=copy(w),b=copy(w)
 advanceTicks(a,547)
 const resumed=copy(a)
 advanceTicks(resumed,3360)
 for(let i=0;i<3907;i++)step(b)
 advanceTicks(w,3907)
 assert.deepEqual(copy(w),copy(b));assert.deepEqual(copy(w),copy(resumed))
}
function cover(w,h,sand=.125){
 const q=architectureQuote(w,{kind:'shield',x:h.x,y:h.y,sand})
 assert.equal(q.err,'')
 installArchitecture(w,q.pieces)
}
{
 // A real delivery and build order. Only the prior lunar production is a fixture.
 const w=init({tier:'heavy',items:{reactor:1,battery:1,rover:1,rails:1,starter:1,
  builder:1,furnace:1,tank:1,earthPod:1,earthWater:1,earthDock:1,earthPatch:1}})
 assert.deepEqual(freightBatch({earthPod:1}).items,{earthPod:1})
 const freight=packing({earthPod:1,earthDock:1,earthLock:1,earthTunnel:1,earthWindow:1},w.economy)
 close(freight.mass,329);close(freight.volume,.632)
 close(freight.goods,132*.95)
 assert.equal(townQuote(w,pod).err,'stock')
 w.feed=12;w.metal.stock.plate=1
 const q=townQuote(w,pod)
 assert.equal(q.err,'');assert.equal(q.trips,2);close(q.kg,191)
 const lock=townQuote(w,{...pod,kind:'lock'})
 assert.ok(lock.kg+lock.builderKg<200)
 assert.equal(lock.trips,2) // Lock and rigid ring exceed a single 250 litre bin.
 for(const quote of [lock,q]){
  const loads=quote.bays[0].loads
  assert.ok(loads.every(l=>l.volume<=.25&&l.kg+quote.builderKg<=200))
  close(loads.reduce((a,b)=>a+b.kg,0),quote.kg)
 }
 assert.equal(command(w,'town',[pod]),'')
 assert.equal(w.equipment.earthPod,0);close(w.metal.stock.plate,0);close(w.feed,0)
 run(w,2200)
 assert.equal(w.habitats.length,0)
 run(w,1800,()=>!w.lineWork&&!w.rovers[0].recharging)
 const h=w.habitats[0]
 assert.equal(h.inflate,0);assert.equal(h.local,13)
 assert.equal(habitatQuote(w,pod).err,'site')
 assert.equal(command(w,'town',[{...pod,kind:'resupplyPatch'}]),'')
 assert.equal(w.equipment.earthPatch,0);assert.equal(h.patch,false)
 run(w,600,()=>!w.lineWork)
 assert.equal(h.patch,true)
 set(w,h,'start')
 run(w,240)
 assert.equal(h.inflate,0)
 assert.equal(w.equipment.earthWater,1)
 w.oxygen=25;w.span=null
 command(w,'configure',['habitat',1,'off'])
 run(w,60)
 assert.equal(h.o,0);close(rates(w).habitat,0)
 command(w,'configure',['habitat',1,'all'])
 replay(w)
 assert.ok(h.inflate>0&&h.inflate<1)
 run(w,HAB_DAY)
 assert.ok(h.tested&&h.refill)
 close(w.oxygen+w.boiled+h.oUsed,25)
 close(h.waterUsed+w.habWater,10);close(w.habJugs,1)
 close(h.o+h.vapour+h.condensate+h.co2+h.scrubbed+h.leaked,h.oUsed+h.waterUsed+.002)
 const before=h.o
 set(w,h,'refill',false)
 run(w,HAB_DAY)
 close(h.o,before*Math.exp(-.002))
 set(w,h,'refill',true)
 run(w,900);close(h.o,h.targetO)
 assert.equal(w.equipment.earthN2,0)
 w.feed=12;w.metal.stock.plate=1
 assert.ok(townQuote(w,{...pod,x:6}).missing.includes('earthPod'))
 assert.match(habitatPreview(w,pod),/張力/)
 assert.match(habitatHTML(w,h.id),/µGy/)
}
{
 const w=init()
 assert.equal(habitatQuote(w,{...pod,x:50}).err,'length')
 const long=habitatQuote(w,{...pod,x:50,extended:true,window:true})
 assert.equal(long.err,'')
 assert.deepEqual(long.parts,{earthPod:1,earthDock:1,earthWindow:1,feed:12,plate:2,cable:1,radiator:1})
 assert.equal(habitatQuote(w,{...pod,x:4,y:-7}).err,'grade')
 const report=copy(w)
 report.terrain.estimated=true
 assert.equal(habitatQuote(report,{...pod,x:4,y:-7}).err,'')
 assert.match(habitatPreview(report,pod),/未観測/)
 assert.equal(habitatQuote(w,{...pod,x:.1}).err,'invalid')
 assert.equal(habitatQuote(w,{...pod,mode:'fake'}).err,'invalid')
 const tube=finishHabitat(w,{...pod,kind:'tunnel',rot:1})
 finishHabitat(w,{...pod,x:6})
 assert.equal(tube.doors.length,0)
 const north=finishHabitat(w,{...pod,y:-14})
 assert.equal(tube.doors[0].to,north.id)
 assert.equal(command(w,'habitat',[tube.id,'open',north.id]),'state')
}
for(const mode of ['air','mix']){
 const w=init()
 w.oxygen=25;w.water=10
 const h=finishHabitat(w,{...pod,mode})
 set(w,h,'start');set(w,h,'water','base')
 run(w,HAB_DAY)
 assert.ok(!h.tested);assert.equal(h.n,0)
 w.equipment.earthN2=1;w.span=null
 replay(w);run(w,HAB_DAY)
 assert.ok(h.tested)
 close(h.nUsed+w.habNitrogen,20);close(w.habCans,1)
 close(h.waterUsed+w.water,10)
}
{
 const w=init({tier:'heavy',items:{rfc:1,gasTank:1,reactor:1,tank:1}})
 w.oxygen=40;w.winter.water=12
 const p=['pod','tunnel','pod','pod','lock'].map((kind,i)=>finishHabitat(w,{...pod,kind,x:pod.x+i*2}))
 set(w,p[0],'water','rfc')
 for(const h of p)set(w,h,'start')
 run(w,HAB_DAY)
 assert.equal(readiness(w).town,true);assert.equal(readiness(w).ready,false)
 for(const h of p)cover(w,h)
 assert.ok(readiness(w).ready)
 close(w.winter.water+p.reduce((a,h)=>a+h.waterUsed,0),12)
 assert.match(habitatHTML(w,null),/8 \/ 8/)
 w.radio={power:true,mbps:0};assert.equal(readiness(w).ready,false);delete w.radio
 for(const h of p)set(w,h,'stop')
 set(w,p[4],'outer',true)
 set(w,p[3],'open',p[4].id)
 replay(w)
 assert.ok(p[3].pressure<1&&p[4].pressure<1)
 assert.ok(p[2].pressure>30&&p[0].pressure>30)
 set(w,p[3],'close',p[4].id)
 assert.equal(p[4].doors[0].open,true)
 command(w,'configure',['habitat',1,'off'])
 run(w,3)
 assert.equal(p[4].doors[0].open,true)
 command(w,'configure',['habitat',1,'all'])
 run(w,2)
 assert.equal(p[4].doors[0].open,false)
 assert.equal(readiness(w).ready,false)
}
{
 // Seed 554, room 4, minute 2394793 falls below the unprotected
 // puncture threshold. Run both roofs through the same incident sample.
 const w=init(),h=finishHabitat(w,{...pod,patch:true})
 const protectedRoom=copy(w)
 cover(protectedRoom,h)
 for(const a of [w,protectedRoom]){
  a.realism.meteor=true;a.t=2394792*60
  const s={rates:{habitat:0}}
  habitatInterval(a,s,()=>{})
  a.t+=60;habitatStep(a,s,60,true)
 }
 assert.ok(h.hole&&!protectedRoom.habitats[0].hole)
 const repair=init()
 const b=finishHabitat(repair,{...pod,patch:true})
 b.hole=true
 set(repair,b,'patch')
 assert.equal(b.patch,false)
 replay(repair)
 assert.ok(b.hole&&b.repair>0)
 run(repair,600)
 assert.ok(!b.hole&&!b.repair)
}
{
 const w=init()
 w.realism.scatter=true;w.uid=21;w.oxygen=20
 const h=finishHabitat(w,pod)
 set(w,h,'start')
 run(w,3600)
 assert.ok(h.hole&&!h.tested)
 assert.equal(command(w,'habitat',[h.id,'patch']),'state')
}
{
 const w=init(),h=finishHabitat(w,pod)
 set(w,h,'start')
 excavate(w,{x:h.x-1,y:h.y-1},180,.5)
 run(w,120)
 assert.ok(h.broken&&h.hole)
 assert.equal(rates(w).habitat,0)
 assert.equal(command(w,'habitat',[h.id,'start']),'state')
}
console.log('PASS Earth-only construction, deployment, thermal control, RFC, leakage, isolation, shielding, repairs, readiness and replay')
