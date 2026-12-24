import assert from 'node:assert/strict'
import {cask} from '../src/driver-load.mjs'
import {ratedScene as driverScene} from './driver-scenes.mjs'
import {E_SINTER} from '../src/physics.mjs'
import {init,restorePower,executeCommand,advanceTicks,rates,SAVE_VERSION} from '../src/sim.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {driverFootprint,driverPoint} from '../src/driver-physics.mjs'
import {yearlyKg,shotPlan} from '../src/driver.mjs'
import {finishHabitat} from '../src/habitat.mjs'
import {origin} from '../src/contracts.mjs'
import {stopReason} from '../src/playback.mjs'

const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const issue=(w,...args)=>executeCommand(w,{cmd:'driver',args})
const run=(w,sec,stop)=>advanceTicks(w,Math.round(sec*30),undefined,stop)
const off=(w,paused)=>executeCommand(w,{cmd:'configure',args:['driver',1,paused?'off':'all']})
const launch=(w,options)=>assert.equal(issue(w,'fire',options),'')
const stock={driverHead:1,coilKit:10,rotorBank:1,pulser:1,feeder:4}
// Every shell that flies is fired first.
const kiln=kg=>cask(kg)*E_SINTER/8000
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' '+b)
{
 const w=init({tier:'heavy',items:{solar:2,rover:1,builder:1,rails:1,battery:1,...stock}})
 const m=origin(w)
 assert.equal(issue(w,'build',{x:-37}),'range')
 assert.equal(issue(w,'build',{local:true}),'stock')
 assert.equal(issue(w,'build',{feeds:0}),'range')
 assert.equal(issue(w,'build',{banks:2}),'stock')
 assert.deepEqual(driverPlan(w).parts,stock)
 assert.equal(issue(w,'build',{}),'')
 assert.equal(w.lineWork.stored,1245+4*42)
 assert.equal(w.lineWork.trips,13+4)
 for(const k in stock)assert.equal(w.equipment[k],0)
 assert.equal(w.driver.length,0)
 assert.ok(issue(w,'build',{}))
 assert.equal(issue(w,'fire',{}),'missing')
 assert.equal(w.rovers[0].service,'line')
 run(w,4000,()=>w.driver.job.phase==='lay'&&!w.lineWork)
 assert.equal(w.driver.job.phase,'lay')
 assert.ok(Math.abs(w.driver.job.stored+w.driver.job.installed+w.driver.job.load-1245)<1e-7)
 assert.ok(w.driver.job.load>0&&w.driver.job.load<=100)
 off(w,true)
 const prior=w.driver.job.s
 run(w,400)
 assert.equal(w.driver.job.s,prior)
 assert.equal(rates(w).loads.find(a=>a.id==='driver').kw,0)
 off(w,false)
 run(w,267.5)
 const b=copy(w)
 run(w,1300)
 for(let i=0;i<100;i++)run(b,13)
 assert.deepEqual(copy(w),copy(b))
 assert.ok(w.driver.job.s>prior)
 assert.equal(origin(w).local,m.local)
 assert.ok(w.driver.energy>0&&w.driver.loss>0)
}
{
 const w=driverScene()
 const a=driverPoint(w,w.driver,7)
 assert.ok(driverFootprint(w,a.x,a.y,.6))
 assert.equal(issue(w,'fire',{key:'crew'}),'range')
 assert.equal(issue(w,'fire',{target:'orbit'}),'length')
 assert.equal(issue(w,'fire',{target:'earth'}),'range')
 assert.equal(issue(w,'fire',{kg:-1}),'range')
 assert.equal(issue(w,'fire',{seconds:0}),'range')
 assert.equal(issue(w,'fire',{target:'surface',key:'oxygen'}),'stock')
 assert.equal(w.feed,30)
 assert.equal(issue(w,'predict',{target:'surface'}),'')
 assert.ok(w.driver.forecast.q.prediction.failureMiss>0)
 assert.equal(w.driver.shots,0)
 launch(w,{})
 near(w.feed,20-cask(10))
 assert.equal(w.driver.shot.phase,'cask')
 assert.equal(issue(w,'fire',{}),'busy')
 run(w,149+kiln(10))
 assert.equal(w.driver.shot.phase,'charge')
 const b=copy(w)
 for(let i=0;i<3000;i++)advanceTicks(w,1)
 run(b,100)
 assert.deepEqual(copy(w),copy(b))
 // The cargo and its shell are both back on the cart.
 near(w.feed,30-cask(10))
 assert.deepEqual(w.driver.casks,[cask(10)])
 assert.equal(w.driver.last.phase,'return')
 assert.ok(w.driver.tested&&w.driver.hot>0)
 assert.equal(w.accounts.paid.driverTest.cr,w.economy.contracts.driverTest)
 assert.equal(stopReason(['bucketHome'],{}),'bucketHome')
 assert.equal(stopReason(['bucketHome'],{process:true}),undefined)
}
{
 const w=driverScene(),p={target:'surface'}
 launch(w,p)
 run(w,500+kiln(10))
 assert.equal(w.driver.lost,10)
 assert.ok(!w.accounts.paid.ballistic)
 const before=w.credits
 assert.equal(issue(w,'receiver',p),'')
 assert.ok(w.credits<before&&!w.driver.net)
 assert.equal(issue(w,'receiver',p),'busy')
 run(w,270000,()=>w.driver.net)
 // The lander brings a folded net. Its robot needs a while to set it up.
 assert.equal(w.driver.net.units,0)
 assert.ok(shotPlan(w,p).overload&&shotPlan(w,p).clearing)
 run(w,40000,()=>w.driver.net.units)
 assert.ok(!shotPlan(w,p).overload)
 launch(w,p)
 run(w,300+kiln(10),()=>w.driver.flying?.length)
 const b=copy(w)
 run(w,95);run(b,21.3);run(b,73.7)
 assert.deepEqual(copy(w),copy(b))
 // Caught, but still in the net until the robot has winched it in.
 assert.equal(w.driver.net.cargo.feed,undefined)
 assert.equal(w.driver.net.waiting.length,1)
 near(w.feed,10-2*cask(10))
 assert.equal(w.accounts.paid.ballistic.cr,w.economy.contracts.ballistic)
 assert.equal(yearlyKg(w),0)
 run(w,40000,()=>!w.driver.net.waiting.length)
 assert.equal(w.driver.net.cargo.feed,10)
}
{
 // Commissioning rig with an already built 5 km line. The clock, launch,
 // power consumption and contract settlement run as in a normal world.
 for(const [preset,cr] of [['intro',1080],['standard',900],['realistic',1125]]){
  const w=init({tier:'heavy',items:{solar:2,battery:1,builder:1,rails:1,furnace:1},realism:{preset}})
  w.driver=driverScene(5000,45).driver
  w.feed=30;w.free=true
  launch(w,{target:'orbit'})
  run(w,12000,()=>w.driver.orbital)
  assert.deepEqual(w.accounts.paid.orbital,{cr,t:192537/30})
  assert.ok(w.driver.shot.actual>=1680)
  assert.equal(w.driver.received,0)
 }
}
{
 const w=driverScene(5000,45)
 const p={target:'orbit',key:'metal',kg:5}
 w.metal.stock.plate=10
 launch(w,p)
 run(w,8500,()=>w.driver.flying?.[0]?.flight.impact)
 assert.ok(w.driver.orbital)
 assert.equal(w.metal.stock.plate,5)
 assert.ok(w.driver.flying[0].flight.impact)
 assert.equal(w.driver.lost,0)
 run(w,3000)
 assert.equal(w.driver.lost,5)
 assert.equal(w.driver.result.flight.err,'survey')
 assert.equal(w.port.exports,undefined)
 assert.equal(issue(w,'receiver',p),'')
 run(w,270000)
 const before=w.credits
 launch(w,p)
 run(w,9000)
 assert.equal(w.port.exports,5)
 assert.equal(w.driver.received,5)
 assert.equal(w.metal.stock.plate,0)
 assert.ok(w.credits>before)
 assert.equal(yearlyKg(w),0)
}
{
 const w=driverScene(10000,45)
 const d=w.driver
 w.feed=3*(10+cask(10))
 assert.equal(issue(w,'repeat',{target:'escape',seconds:13000}),'')
 run(w,60000)
 assert.equal(d.shots,3)
 assert.equal(d.flying.length,3)
 assert.equal(d.blocked,'stock')
 assert.ok(!d.repeat)
 assert.equal(yearlyKg(w),30)
 assert.equal(d.best,30)
 assert.equal(yearlyKg({...w,t:w.t+365*86400}),0)
 near(w.feed,0)
}
{
 const w=driverScene(),p={target:'surface'}
 const a=shotPlan(w,p).prediction.failure
 const h=finishHabitat(w,{kind:'pod',x:Math.round(a.x),y:Math.round(a.y),mode:'oxygen',rot:0,patch:false})
 w.driver.hot=30
 assert.ok(shotPlan(w,p).hazards.some(v=>v.kind==='habitat'))
 launch(w,p)
 run(w,500+kiln(10))
 assert.ok(w.driver.last.failure&&w.driver.last.actualHeat>w.driver.last.heat)
 assert.ok(h.hole&&h.puncture==='driver')
 assert.ok(w.history.some(e=>e.detail==='driver'))
 assert.equal(w.driver.lost,10)
}
{
 // A robot comes off the production queue once. Loading takes the
 // complete individual with its provenance, regardless of the kg field.
 const w=driverScene(12000,45),p={target:'asteroid',key:'lBuilder',kg:1}
 assert.equal(issue(w,'fire',p),'stock')
 assert.equal(issue(w,'reserve'),'')
 w.metal.ready={id:'lBuilder',mass:60,local:48}
 w.metal.stock.lBuilder=1
 run(w,4)
 assert.equal(w.driver.robot.local,48)
 assert.equal(w.metal.ready,null)
 assert.equal(issue(w,'fire',{...p,g:31}),'load')
 launch(w,p)
 assert.equal(w.metal.stock.lBuilder,0)
 assert.equal(w.driver.shot.net,60)
 assert.equal(w.driver.shot.robot.local,48)
 assert.equal(w.driver.robot,undefined)
 run(w,65000,()=>!!w.driver.flying?.length)
 assert.equal(w.driver.flying[0].target,'asteroid')
 assert.equal(yearlyKg(w),60)
}
{
 const w=driverScene(),p={target:'surface',key:'oxygen',kg:9}
 w.oxygen=18
 assert.equal(issue(w,'fire',p),'stock')
 w.equipment.flightCan=1
 const a=shotPlan(w,p).prediction.nominal
 w.driver.depots=[{...a,arrival:0,cargo:{}}]
 w.driver.net={x:0,y:0,z:0,arrival:0,cargo:{}}
 assert.ok(shotPlan(w,p).catchable)
 launch(w,p)
 assert.equal(w.driver.shot.kg,10)
 assert.equal(w.oxygen,9)
 assert.equal(w.equipment.flightCan,0)
 run(w,600)
 // A net from an older save gets its robot with the first parcel.
 assert.equal(w.driver.depots[0].waiting.length,1)
 run(w,40000,()=>!w.driver.depots[0].waiting.length)
 assert.equal(w.driver.depots[0].cargo.oxygen,9)
 assert.deepEqual(w.driver.net.cargo,{})
}
{
 const w=init()
 w.v=26
 delete w.equipment.driverHead
 delete w.economy.contracts.driverTest
 delete w.economy.prices.coilKit
 w.economy.prices.rover=9
 const b=copy(w)
 assert.equal(b.v,SAVE_VERSION)
 assert.equal(b.equipment.driverHead,0)
 assert.equal(b.economy.prices.rover,9)
 assert.ok(b.economy.prices.coilKit&&b.economy.contracts.driverTest)
}
console.log('PASS powered driver construction, cutoff, replay, tests, delivery, missed capture, reimpact, accident and escape ledger')
