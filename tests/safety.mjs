import assert from 'node:assert/strict'
import {init,advanceTicks,restorePower,command,step} from '../src/sim.mjs'
import {HAB_DAY as DAY,gasPressure,saturation} from '../src/habitat-physics.mjs'
import {finishHabitat,readiness} from '../src/habitat.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {instruments,recommendations,flareNotice,hazardText,limits} from '../src/safety.mjs'
import {draw} from '../src/incidents.mjs'
import {sky} from '../src/physics.mjs'
import {stopReason,playbackOptions} from '../src/playback.mjs'
const safetyStops=playbackOptions({safety:false})
import {simulate} from '../src/sim-batch.mjs'
import {initRadio} from '../src/radio.mjs'
import {initEarth} from '../src/earth.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
const run=(w,s,test)=>advanceTicks(w,Math.round(s*30),undefined,test)
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
// Instrument bench with one trained operator. Only the outcome rule is
// varied between runs, all equipment and environmental inputs are equal.
function bench(preset='realistic',mode='oxygen'){
 const w=init()
 w.realism.preset=preset
 const h=finishHabitat(w,{kind:'pod',x:4,y:-16,rot:0,mode,patch:true})
 Object.assign(h,{on:true,refill:true,inflate:1,kelvin:293,tested:true,o:h.targetO,n:h.targetN,
  vapour:.45*saturation(7,293),sample:true})
 h.pressure=gasPressure(h)
 Object.assign(w.crew,{arrivals:1,food:10,oxygen:10,water:10,recycle:.9,
  people:[{room:h.id,home:h.id,health:'well',dose:0,annual:0,id:1,name:'有峰 凪',role:'整備技師',fatigue:0,start:0,shift:8}]})
 w.equipment.earthN2=1;w.equipment.earthWater=1
 return w
}
const act=(w,action)=>command(w,'safety',[action,w.habitats[0].id])
{
 const w=bench(),h=w.habitats[0]
 const short=readiness(w,{count:1,days:7}),long=readiness(w,{count:4,days:30})
 for(const key of ['water','air','food']){
  assert.ok(short.checks[key]);assert.ok(!long.checks[key])
 }
 run(w,DAY)
 const c=w.crew
 close(c.breathed,.84);close(c.eaten,.8);close(c.food,9.2)
 close(c.recovered,2.7);close(c.wasteWater,.3);close(c.water,9.7)
 close(h.scrubbed+h.co2,1);close(h.oUsed,10-c.oxygen)
 assert.ok(!c.reports.length&&h.kw>.1&&h.kelvin>290&&h.kelvin<305)
 assert.ok(c.warnings.some(a=>a.key==='ship'))
 assert.equal(act(w,'backup'),'stock')
}
{
 // Switching off the people feature while unoccupied must not stop
 // the existing habitat or quietly create an arriving crew.
 const w=bench()
 assert.equal(command(w,'crew',['enable',false]),'busy')
 w.crew.people=[]
 assert.equal(command(w,'crew',['enable',false]),'')
 const h=w.habitats[0]
 h.wear=.9
 run(w,3600)
 assert.equal(command(w,'crew',['book']),'state')
 assert.equal(command(w,'safety',['vent',h.id]),'state')
 assert.ok(!h.fire&&!w.crew.reports.length&&!w.crew.warnings.length&&h.energy>0)
 close(w.crew.oxygen,10);close(w.crew.water,10);close(w.crew.food,10)
}
{
 // Reload part-way through a non-mechanical interval and a puncture,
 // then compare all equipment and people to the 30 Hz run.
 const a=bench(),b=copy(a)
 a.habitats[0].hole=b.habitats[0].hole=true
 advanceTicks(a,157)
 const resumed=copy(a)
 advanceTicks(resumed,463)
 advanceTicks(a,463)
 for(let i=0;i<620;i++)step(b)
 assert.deepEqual(copy(a),copy(b));assert.deepEqual(copy(a),copy(resumed))
}
for(const [preset,outcome,health] of [['intro','warning','well'],['standard','injured','injured'],['realistic','dead','dead']]){
 const w=bench(preset),h=w.habitats[0]
 h.hole=true;h.puncture='meteor';h.tested=false;h.refill=false
 const q=instruments(w,h)
 assert.ok(q.seconds>340&&q.seconds<355&&q.leak>9)
 run(w,10)
 assert.ok(w.crew.warnings.some(a=>a.key==='depress'))
 assert.ok(!w.crew.reports.length)
 assert.equal(stopReason(['crewWarning'],{}),'crewWarning')
 run(w,540,()=>w.crew.reports.length)
 const r=w.crew.reports[0]
 assert.equal(r.outcome,outcome);assert.equal(r.key,'depress')
 assert.equal(w.crew.people[0].health,health)
 assert.ok(r.since<r.danger&&r.danger<r.t&&r.danger>=q.seconds-20&&r.t<500)
 assert.ok(r.factors.includes('meteor')&&r.factors.includes('valve')&&r.factors.includes('backup'))
 assert.ok(r.metrics.o2<12&&r.name&&r.role)
 assert.ok(hazardText(r.key).action&&hazardText(r.key,false).cause)
 assert.equal(w.crew.suspended,preset!=='intro')
 assert.equal(recommendations(w,r),false)
 assert.ok(w.history.some(a=>a.type==='crewReport'))
}
{
 // Same pressure event with and without playback interruption. Split
 // inside the exposure countdown, after the first signal but before harm.
 const w=bench(),h=w.habitats[0]
 h.hole=true;h.refill=false
 const first=simulate(w,{ticks:18000,speed:1000,off:safetyStops})
 assert.equal(first.reason,'crewWarning')
 assert.ok(first.used<18000&&!w.crew.reports.length)
 run(w,371.1)
 assert.ok(w.crew.warnings.find(a=>a.key==='depress').danger>0)
 const resumed=copy(w),uninterrupted=copy(w)
 const a=simulate(w,{ticks:4500,speed:1000,off:safetyStops})
 const b=simulate(resumed,{ticks:4500,speed:1000,off:safetyStops})
 assert.equal(a.reason,'crewReport');assert.equal(a.used,b.used)
 assert.deepEqual(copy(w),copy(resumed))
 const c=simulate(uninterrupted,{ticks:4500,speed:1000,off:{safety:true}})
 assert.equal(c.used,4500);assert.equal(c.reason,undefined)
 assert.deepEqual(w.crew.reports,uninterrupted.crew.reports)
 w.events.push('crewWarning','crewReport','linkDown')
 assert.equal(simulate(w,{ticks:0,speed:1}).last,'crewReport')
}
{
 // Closing a ventilation valve when the atmosphere is already depleted
 // cannot restart the hypoxia timer.
 const w=bench(),h=w.habitats[0]
 h.refill=false
 assert.equal(act(w,'vent'),'')
 run(w,100)
 const a=w.crew.warnings.find(a=>a.key==='depress')
 assert.ok(a.danger>0&&a.elapsed>30)
 assert.equal(act(w,'vent'),'')
 run(w,80)
 assert.equal(w.crew.reports[0].danger,a.danger)
 assert.equal(w.crew.people[0].health,'dead')
}
{
 // Earth receives nothing during the actual blackout. On reacquisition
 // an inquiry outranks the restoration event, even after a save.
 const w=bench('standard')
 w.realism.earthOnly=w.realism.radio=true;w.earthHorizon=Math.PI/2
 w.radio=initRadio(w);initEarth(w)
 w.habitats[0].hole=true;w.habitats[0].refill=false
 simulate(w,{ticks:18000,speed:1})
 assert.equal(w.crew.reports.length,1)
 assert.equal(w.downlink.report.crew.reports.length,0)
 const resumed=copy(w)
 resumed.earthHorizon=-Math.PI/2;resumed.span=null
 const result=simulate(resumed,{ticks:3600,speed:100,off:safetyStops})
 assert.equal(result.reason,'crewReport')
 assert.equal(resumed.downlink.report.crew.reports.length,1)
}
{
 const w=bench(),h=w.habitats[0]
 h.scrubber=1
 const spare=copy(w)
 run(w,36000,()=>w.crew.reports.length)
 assert.equal(w.crew.reports[0].key,'co2')
 assert.ok(w.crew.reports[0].metrics.co2>2)
 spare.crew.backup=1
 run(spare,8000)
 assert.ok(spare.crew.warnings.some(a=>a.key==='co2'))
 assert.equal(act(spare,'backup'),'')
 run(spare,36000)
 assert.equal(spare.crew.backup,0)
 assert.ok(!spare.crew.reports.length&&instruments(spare,spare.habitats[0]).co2<.5)
 // A depleted cabin has no replacement cartridge and no operator.
 // Isolate it and use the prepositioned patch with the powered press.
 const r=w.crew.reports[0]
 assert.equal(recommendations(w,r),false)
 assert.equal(command(w,'habitat',[h.id,'refill',false]),'')
 assert.equal(act(w,'vent'),'');run(w,360)
 assert.ok(h.pressure<1)
 assert.equal(act(w,'inspect'),'');run(w,600)
 assert.equal(h.scrubber,0);assert.equal(h.patch,false)
 assert.equal(act(w,'vent'),'')
 assert.equal(command(w,'habitat',[h.id,'refill',true]),'')
 run(w,3*DAY+6000)
 assert.ok(recommendations(w,r))
 assert.equal(command(w,'safety',['review']),'')
 assert.equal(w.crew.suspended,false)
}
{
 const w=bench()
 assert.equal(command(w,'configure',['habitat',1,'off']),'')
 run(w,180)
 assert.ok(w.crew.warnings.some(a=>a.key==='power'))
 assert.equal(w.habitats[0].kw,0)
 w.habitats[0].kelvin=265;w.span=null
 run(w,2100)
 assert.equal(w.crew.reports[0].key,'temperature')
}
{
 const w=bench(),air=bench('realistic','air')
 w.habitats[0].wear=air.habitats[0].wear=.81
 const safe=copy(w)
 run(w,500,()=>w.habitats[0].fire)
 assert.ok(w.habitats[0].fire)
 const suppress=copy(w)
 run(w,150)
 assert.equal(w.crew.reports[0].key,'fire')
 assert.ok(w.habitats[0].fuel<.1)
 run(air,500);assert.ok(!air.habitats[0].fire)
 assert.equal(act(suppress,'extinguish'),'')
 assert.equal(act(suppress,'extinguish'),'state')
 assert.equal(act(suppress,'inspect'),'')
 run(suppress,720)
 assert.ok(!suppress.crew.reports.length&&suppress.habitats[0].checkedAt)
 assert.equal(suppress.habitats[0].patch,false)
 safe.habitats[0].wear=.72;safe.crew.spares=1
 assert.equal(act(safe,'inspect'),'')
 run(safe,700)
 assert.equal(safe.crew.spares,0);assert.ok(safe.habitats[0].wear<.01)
 assert.equal(act(safe,'vent'),'')
 run(safe,15);assert.ok(safe.habitats[0].pressure<30)
 assert.equal(act(safe,'vent'),'')
}
{
 // Same deterministic radio event, with and without the shielded refuge.
 const w=bench()
 for(w.seed=0;draw(w.seed,'flare',0)>=.08;w.seed++);
 const start=3600+60*Math.floor(1260*draw(w.seed,'flareTime',0))
 w.t=start-1860;w.sun=sky(w.t,undefined,w)
 assert.equal(flareNotice(w),null)
 run(w,60);assert.equal(flareNotice(w).left,1800)
 const safe=copy(w)
 const q=architectureQuote(safe,{kind:'shield',x:4,y:-16,sand:.125})
 assert.equal(q.err,'')
 installArchitecture(safe,q.pieces)
 safe.crew.sheltering=true;safe.crew.refuge=safe.habitats[0].id
 run(safe,5400);run(w,5400)
 assert.ok(safe.crew.flareSafe&&!safe.crew.reports.length)
 assert.ok(safe.crew.people[0].dose>15&&safe.crew.people[0].dose<16)
 assert.equal(w.crew.reports[0].key,'storm');assert.equal(w.crew.people[0].health,'injured')
 assert.ok(w.crew.people[0].dose>30&&!w.crew.flareSafe)
 const p=safe.crew.people[0]
 p.annual=limits.annual;p.dose=limits.career
 run(safe,60)
 assert.ok(safe.crew.people[0].needsReturn&&safe.crew.warnings.some(a=>a.key==='limit'))
}
console.log('PASS resident metabolism, pressure warning, clock replay, severity, scrubber, power, fire and storm response')
