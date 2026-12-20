import assert from 'node:assert/strict'
import {init,advanceTicks,step,rates,request,target} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {sky} from '../src/physics.mjs'
import {configure} from '../src/power.mjs'
import {available,efficiency,lifeLeft,cleanDust,replacePart,repairPart} from '../src/reliability.mjs'
import {reactorInterval,reactorTick,spaceDoseRate} from '../src/reactor.mjs'
import {stopReason} from '../src/playback.mjs'

const run=(w,s,stop)=>advanceTicks(w,Math.round(s*30),undefined,stop)
const copy=x=>JSON.parse(JSON.stringify(x))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
const world=(flags={},seed=554)=>init({...presets.standard,seed,realism:{wear:true,...flags}})
function replay(w,seconds){
 const single=copy(w),ticks=seconds*30
 for(let i=0;i<ticks;i++)step(single)
 const split=copy(w)
 advanceTicks(split,751)
 const resumed=copy(split)
 advanceTicks(resumed,ticks-751)
 advanceTicks(w,ticks)
 assert.deepEqual(copy(w),copy(single))
 assert.deepEqual(copy(w),copy(resumed))
}
{
 const intro=init()
 run(intro,120)
 assert.equal(intro.health,undefined)
 assert.equal(intro.coreDose,undefined)
 const w=world({excavate:true,arm:true,drive:true})
 const h=w.health.rover0
 assert.notEqual(h.parts.wheels.limit,world({},555).health.rover0.parts.wheels.limit)
 assert.ok(target(w,0))
 replay(w,140)
 assert.equal(w.rovers[0].load,5)
 assert.equal(h.parts.blade.used,5)
 assert.equal(h.parts.joints.used,1)
 for(const k of ['wheels','drive','bearings','seals'])assert.ok(h.parts[k].used>0)
 const dust=h.dust,wear=h.parts.seals.wear,remaining=lifeLeft(w,'rover0','blade')
 cleanDust(w,'rover0')
 close(h.dust,dust/10)
 assert.equal(h.parts.seals.wear,wear)
 assert.ok(lifeLeft(w,'rover0','blade')>remaining)
 // Force only a short remaining edge to exercise a normal powered failure.
 h.parts.blade.limit=6
 h.parts.blade.wear=.84
 run(w,120)
 assert.equal(h.failed,'blade')
 assert.equal(available(w,'rover0'),false)
 assert.equal(rates(w).rovers[0],0)
 assert.equal(stopReason(w.events,{}),'failure')
 const mass=w.rovers[0].load
 run(w,500)
 assert.equal(w.rovers[0].load,mass)
 assert.equal(target(w,0),false)
 assert.equal(w.history.filter(e=>e.type==='failure').length,1)
}
{
 const w=world()
 w.feed=30
 assert.equal(request(w,0),'')
 run(w,5700)
 assert.equal(w.jobs.length,0)
 assert.equal(w.health.furnace.parts.lining.used,1)
 const p=w.health.builder0.parts
 for(const k of ['wheels','rail','joints','grip'])assert.ok(p[k].used>0)
 assert.ok(w.health.furnace.cycles>0)
}
{
 // Thresholds inside an otherwise long weather interval must stop all
 // three playback paths at exactly the same time and consumption.
 const w=world(),p=w.health.sieve.parts.mesh
 w.raw=200
 p.limit=5
 replay(w,180)
 assert.equal(p.wear,1)
 assert.equal(rates(w).sieve,0)
 assert.equal(w.health.sieve.failed,'mesh')
 // Limit at 5 kg, within one 30 Hz tick at 0.05 kg/s. Last 2 kg
 // take longer because friction and backlash now reduce throughput.
 assert.ok(Math.abs(w.raw-195)<.05/30)
 assert.ok(w.history.at(-1).t>100)
 assert.deepEqual(w.history.map(h=>h.type),['wearWarning','failure'])
 assert.ok(w.history.every(h=>h.id==='sieve'&&h.detail==='mesh'))
 assert.equal(repairPart(w,'sieve','mesh'),true)
 assert.equal(p.wear,.4)
 assert.equal(efficiency(w,'sieve'),1)
}
{
 const w=init({tier:'heavy',items:{rack:1,reactor:1},realism:{life:true}})
 const h=w.health.rack
 configure(w,'rack',1,'off')
 run(w,45)
 assert.equal(h.hours,0)
 configure(w,'rack',1,'all')
 h.parts.board.limit=1/60
 replay(w,120)
 assert.equal(h.failed,'board')
 assert.equal(rates(w).compute,0)
 assert.equal(repairPart(w,'rack','board'),false)
 assert.equal(replacePart(w,'rack','board'),true)
 assert.equal(h.hours,0)
 assert.ok(rates(w).compute>0)
}
{
 // Fixture uses the rate after attenuation by the reactor's own skirt.
 // A separate local cover attenuates the sky term only.
 const w=init({tier:'heavy',items:{rack:1,science:1},realism:{radiation:true}})
 w.health.core.shield=150
 const s={rates:{fission:{rate:.001}}}
 reactorInterval(w,s);reactorTick(w,s,3600)
 close(w.coreDose,.001+spaceDoseRate(false,150))
 close(w.rackDose,.001013)
 close(w.opticsDose,.001013)
 assert.ok(w.coreDose<w.rackDose)
}
{
 // Seed 43 receives a one-hour particle event at t=35,460 s.
 const w=world({wear:false,radiation:true},43)
 run(w,35460)
 assert.equal(w.history.at(-1).type,'particles')
 const initial=w.coreDose
 run(w,3600)
 close(w.coreDose-initial,.030013)
 assert.equal(w.health.core.dose,w.coreDose)
 assert.ok(w.health.core.parts.board.wear>0)
 // A preceding, separately metered exposure can leave the controller
 // upset for two minutes. A save must retain that reset timer.
 w.coreDose+=1
 run(w,60)
 assert.equal(w.history.at(-1).type,'upset')
 assert.ok(!available(w,'core'))
 const resumed=copy(w)
 run(resumed,120)
 assert.equal(resumed.history.at(-1).type,'recovered')
 assert.ok(available(resumed,'core'))
}
{
 // First-minute hits, precomputed from the independent counter streams.
 for(const [id,seed] of [['radiator',691],['solar1',226916],['cell0',156603]]){
  const w=init({...presets.power,realism:{meteor:true},seed})
  if(id==='cell0'){w.cells[0].k='film';w.rev++}
  replay(w,60)
  const hit=w.history.find(h=>h.type==='meteor')
  assert.equal(hit.id,id)
  const loss=id==='radiator'?w.radiatorDamage:id==='solar1'?w.arrays[1].damage:w.cells[0].damage
  close(loss,id==='cell0'?.002:.001)
  assert.equal(w.health[id].parts.surface.wear,loss)
  const old=rates(w)
  assert.ok(replacePart(w,id,'surface'))
  if(id==='radiator')assert.ok(rates(w).rejection>old.rejection)
  if(id==='solar1')assert.ok(rates(w).gen>old.gen)
 }
 const rare=world({wear:false,meteor:true},1464676)
 run(rare,60)
 assert.equal(rare.history.at(-1).detail,'large')
 close(rare.radiatorDamage,.1)
}
{
 const w=init({...presets.power,realism:{wear:true,charged:true}})
 // Jump the laboratory clock to a penumbra, then run the actual solver.
 w.t=1031220;w.sun=sky(w.t,undefined,w)
 assert.ok(w.sun.vis>0&&w.sun.vis<1)
 run(w,600)
 const q=w.exposure.charged
 assert.ok(q>0&&q<.00001)
 assert.ok(w.history.some(h=>h.type==='chargedDust'))
 close(w.arrays[1].plantDust[0],q)
 assert.ok(w.health.solar1.parts.tracker.used>0)
 assert.equal(w.rovers[0].cutKg,undefined)
 assert.equal(w.health.rover0.parts.blade.used,0)
}
console.log('PASS wear limits, duty counters, dose, particle resets, impacts and charged deposition through replay')
