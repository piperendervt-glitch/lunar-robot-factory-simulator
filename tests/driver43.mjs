import assert from 'node:assert/strict'
import {init,executeCommand,advanceTicks,restorePower,SAVE_VERSION} from '../src/sim.mjs'
import {driverShot} from '../src/driver-physics.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {shotPlan,charger} from '../src/driver.mjs'
import {cask} from '../src/driver-load.mjs'
import {driverScene,ratedScene} from './driver-scenes.mjs'
import {watchWork} from '../src/completions.mjs'
import {stopReason,playbackOptions} from '../src/playback.mjs'
import {collectorFree} from '../src/line-build.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {advanced33} from './advanced33.mjs'

const issue=(w,...args)=>executeCommand(w,{cmd:'driver',args})
const ok=(w,...args)=>assert.equal(issue(w,...args),'',JSON.stringify(args))
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const until=(w,test,seconds=2000000)=>{
 if(!test())advanceTicks(w,30*seconds,undefined,()=>test()||w.tip)
 assert.ok(test()&&!w.tip,String(test))
}
const complete=w=>until(w,()=>!w.driver.job&&collectorFree(w))
const kit={rotorBank:1,coilKit:10,pulser:1,driverHead:1}
{
 const w=driverScene()
 const watcher=watchWork(w),d=w.driver
 const first=d.sections[0]
 d.local=first.base+first.fillKg+first.lunar
 const q=shotPlan(w)
 assert.equal(q.err,'')
 assert.ok(q.structure.first.stress>1)
 ok(w,'fire',{})
 const b=copy(w)
 until(w,()=>!!d.failures)
 advanceTicks(b,Math.round(30*w.t))
 assert.deepEqual(copy(w),copy(b))
 assert.equal(w.feed,20-cask(10))
 assert.equal(d.bucket,0)
 assert.equal(d.local,0)
 assert.equal(shotPlan(w).capacity,0)
 assert.equal(d.lost,10)
 assert.equal(d.received,0)
 assert.equal(d.sections[0].broken.phase,'pulse')
 assert.equal(d.sections[0].broken.at,0)
 assert.equal(d.sections[0].broken.stress,q.structure.first.stress)
 assert.ok(!d.tested&&!w.accounts.paid.driverTest)
 assert.equal(issue(w,'fire',{}),'broken')
 assert.equal(issue(w,'build',{work:'repair',at:0}),'stock')
 assert.equal(issue(w,'build',{work:'bucket',bucket:10}),'stock')
 watcher.step(w)
 const alarm=watcher.rows.find(r=>r.type==='broken')
 assert.ok(alarm.alarm&&alarm.mode==='slide'&&alarm.stress>1)
 assert.equal(stopReason(['broken']),undefined)
 assert.equal(stopReason(['broken'],playbackOptions({broken:false})),'broken')
 Object.assign(w.equipment,kit)
 const restore={work:'repair',at:0,supports:2}
 ok(w,'build',restore)
 assert.equal(w.equipment.coilKit,0)
 assert.ok(d.sections[0].broken&&w.lineWork)
 complete(w)
 assert.equal(d.length,100)
 assert.ok(!d.sections[0].broken&&d.scrap>1000)
 const rebuilt=d.sections[0]
 assert.equal(d.local,rebuilt.base+rebuilt.fillKg+rebuilt.lunar)
 assert.equal(issue(w,'fire',{}),'bucket')
 ok(w,'build',{work:'bucket',bucket:10})
 assert.equal(w.equipment.driverHead,0)
 complete(w)
 ok(w,'fire',{})
 until(w,()=>!d.shot)
 assert.ok(d.tested&&w.accounts.paid.driverTest)
 // The first shell broke with the cart. The second came back.
 assert.ok(Math.abs(w.feed-(20-2*cask(10)))<1e-9)
 assert.deepEqual(d.casks,[cask(10)])
 assert.equal(d.failures.length,1)
 assert.equal(d.lostBucket,10)
 const installed=d.local
 w.metal.stock.plate=32
 for(const bucket of [30,22]){
  ok(w,'build',{work:'bucket',bucket})
  complete(w)
  assert.equal(d.bucket,bucket)
  assert.equal(d.local,installed+bucket-10)
 }
 assert.equal(w.metal.stock.plate,0)
 assert.equal(d.spares,140)
}
{
 const w=ratedScene(200),d=w.driver
 const add={work:'upgrade',at:0,feeds:2}
 assert.deepEqual(driverPlan(w,add).parts,{cable:1,inverter:1})
 assert.equal(issue(w,'build',add),'stock')
 w.metal.stock.cable=2;w.metal.stock.inverter=1
 ok(w,'build',add)
 complete(w)
 assert.equal(d.sections[0].feeds,2)
 assert.equal(charger(d),8)
 assert.equal(issue(w,'build',add),'range')
 assert.deepEqual(driverPlan(w,{...add,at:100}).parts,{cable:1})
 ok(w,'build',{...add,at:100})
 complete(w)
 assert.equal(charger(d),16)
 assert.equal(w.metal.stock.cable,0)
 assert.equal(w.metal.stock.inverter,0)
 assert.equal(charger(copy(w).driver),16)
}
{
 // Self-weight: the train can get back on temporary works. Release of
 // the shoring never commissions the unstable stage.
 const w=init()
 w.free=true;Object.assign(w.equipment,kit,{feeder:4})
 const p={pitch:20,az:45}
 assert.equal(driverPlan(w,p).structure.first.phase,'dead')
 ok(w,'build',p)
 until(w,()=>!w.driver.job,60000000)
 assert.equal(w.driver.length,100)
 assert.equal(w.driver.sections[0].broken.mode,'buckling')
 assert.equal(w.history.at(-1).phase,'dead')
 assert.equal(w.driver.bucket,10)
 assert.equal(w.driver.local,0)
 assert.equal(issue(w,'build',p),'broken')
}
{
 // A brake failure cannot credit an orbit, deliver or return a payload.
 const w=driverScene(),d=w.driver,p={target:'surface',kg:1}
 assert.equal(shotPlan(w,p).structure.first.phase,'brake')
 ok(w,'fire',p)
 until(w,()=>!d.shot)
 assert.equal(d.lost,1)
 assert.equal(d.sections[0].broken.phase,'brake')
 assert.ok(!d.flying?.length&&!d.delivered)
}
{
 const big={kg:1000,g:350,speed:3500,target:'escape',banks:120}
 const q=driverShot(big)
 assert.equal(q.err,'')
 assert.ok(q.requiredBucket>10&&q.speed>3000&&q.kg>300&&q.banks>20)
 assert.equal(driverShot({...big,speed:3e6}).err,'model')
 assert.equal(driverShot({...big,g:.5,speed:100}).err,'')
 const rotary=driverShot({target:'escape',switching:'local',speed:2380,kg:100,g:30})
 assert.equal(rotary.err,'peak')
 assert.ok(rotary.stage<2&&rotary.peak>rotary.peakLimit)
 const w=ratedScene(3200,45),d=w.driver
 w.feed=3000;d.bucket=27
 const p={kg:300,target:'escape',g:100}
 for(const seg of d.sections)seg.banks=8
 assert.equal(shotPlan(w,p).err,'')
 d.sections[1].banks=1
 d.sections[31].banks=500
 assert.equal(shotPlan(w,p).err,'capacity')
 assert.equal(shotPlan(w,p).stages[1].err,'capacity')
 d.sections[1].banks=8;d.sections[30].banks=1
 assert.equal(shotPlan(w,p).err,'force')
 d.sections[30].banks=8
 d.bucket=10
 assert.equal(shotPlan(w,p).err,'bucket')
 assert.equal(shotPlan(w,{...p,speed:0}).err,'range')
 assert.equal(shotPlan(w,{...p,target:'surface',range:50000}).err,'survey')
 assert.equal(driverPlan(w,{work:'upgrade',at:100,banks:1e9}).err,'stock')
 assert.equal(driverPlan(w,{work:'upgrade',at:100,banks:1e12}).err,'model')
 assert.equal(driverPlan(w,{work:'upgrade',at:100,banks:1e99}).err,'model')
}
{
 // Two 300 kg nets at the same landing point combine only on arrival.
 const w=driverScene(100,128,{bucket:30,supports:6,banks:10})
 w.feed=2*(400+cask(400));w.credits=2000
 const d=w.driver,p={target:'surface',kg:400}
 ok(w,'receiver',p)
 until(w,()=>d.net?.units===1)
 assert.equal(shotPlan(w,p).receiverKg,300)
 assert.ok(shotPlan(w,p).overload)
 ok(w,'fire',p)
 until(w,()=>!d.shot&&!d.flying?.length)
 assert.ok(!d.result.caught&&d.lost===400)
 ok(w,'receiver',p)
 assert.ok(shotPlan(w,p).overload)
 until(w,()=>d.net.units===2)
 assert.equal(shotPlan(w,p).receiverKg,600)
 ok(w,'fire',p)
 until(w,()=>d.shot.onBucket===200)
 const other=copy(w)
 assert.equal(d.shot.lifts,5)
 until(w,()=>!d.shot&&!d.flying?.length)
 advanceTicks(other,Math.round((w.t-other.t)*30))
 assert.deepEqual(copy(other),copy(w))
 until(w,()=>!d.net.waiting.length)
 assert.equal(d.net.cargo.feed,400)
 assert.ok(Math.abs(w.feed)<1e-9)
}
{
 const w=driverScene(3200,45,{banks:12,bucket:40,supports:8,fillHeight:800})
 w.equipment.launchBrace=1
 assert.equal(issue(w,'fire',{key:'lBuilder',target:'escape',g:100,braces:1}),'stock')
 assert.equal(w.metal.stock.lBuilder,0)
 const p={target:'escape',kg:400,g:100}
 w.feed=2*(400+cask(400));w.credits=2000
 ok(w,'receiver',p)
 until(w,()=>w.t>=w.driver.customers.escape.ready)
 assert.ok(shotPlan(w,p).overload)
 ok(w,'fire',p)
 until(w,()=>!!w.driver.result)
 assert.equal(w.driver.lost,400)
 assert.ok(w.driver.result.overload&&!w.driver.result.caught)
 ok(w,'receiver',p)
 assert.equal(shotPlan(w,p).receiverKg,300)
 until(w,()=>w.t>=w.driver.customers.escape.incoming.ready)
 assert.equal(shotPlan(w,p).receiverKg,600)
 ok(w,'fire',p)
 until(w,()=>w.driver.received>0)
 assert.equal(w.driver.received,400)
 assert.equal(w.driver.lost,400)
}
{
 assert.equal(SAVE_VERSION,40)
 assert.ok(!init().driver)
 const original=advanced33(a=>a)
 assert.equal(original.v,33)
 assert.ok(original.driver.sections.every(s=>s.supports==null))
 for(const id of ['advanced','ready','arrival','direct']){
  const w=await startWorld(id)
  assert.equal(w.driver.length,700)
  assert.ok(!w.driver.legacyRisk)
  assert.ok(w.driver.sections.every(s=>s.supports===2&&!s.broken))
  assert.equal(shotPlan(w).structure.first,null)
  assert.deepEqual(copy(w).driver,w.driver)
  // The actual v33 payload and v37 fixtures for the other mission
  // phases have the same unanchored rail. Import must preserve it.
  const old=copy(id==='advanced'?original:{...w,v:37,driver:original.driver})
  assert.equal(old.driver.length,700)
  assert.equal(old.driver.legacyRisk,true)
  assert.ok(old.driver.sections.every(s=>s.supports===1&&!s.broken))
  assert.ok(shotPlan(old).structure.first)
  assert.deepEqual(copy(old).driver,old.driver)
 }
 const w=driverScene()
 w.v=37
 delete w.driver.sections[0].banks
 const legacy=copy(w)
 assert.equal(legacy.driver.legacyRisk,true)
 assert.equal(legacy.driver.bucket,10)
 assert.equal(legacy.driver.sections[0].banks,1)
 assert.ok(!legacy.driver.sections[0].broken)
 ok(legacy,'fire',{})
 until(legacy,()=>!legacy.driver.shot)
 assert.ok(legacy.driver.sections[0].broken)
}
console.log('PASS 43 physical stages, self-weight and launch losses, repairs, loading, nets, ships, notices and migration')
