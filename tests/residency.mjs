import assert from 'node:assert/strict'
import {init,advanceTicks,restorePower,rates,command} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {gasPressure,saturation} from '../src/habitat-physics.mjs'
import {finishHabitat} from '../src/habitat.mjs'
import {canReopen,consequences,operator,localDesk} from '../src/residency.mjs'
import {crewQuote} from '../src/crew.mjs'
import {openPilot,transmit,pilotFrame} from '../src/teleop.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const run=(w,s,stop)=>advanceTicks(w,Math.round(s*30),undefined,stop)
const crew=(w,...args)=>command(w,'crew',args)
const review=w=>command(w,'safety',['review'])
function operatorBench(w){
 const h=finishHabitat(w,{kind:'pod',x:4,y:-16,rot:0,mode:'oxygen'})
 Object.assign(h,{inflate:1,on:true,refill:true,tested:true,kelvin:293,
  o:h.targetO,vapour:.45*saturation(7,293),sample:true,kw:.1})
 h.pressure=gasPressure(h)
 Object.assign(w.crew,{arrivals:1,food:10,water:10,oxygen:10,people:[
  {id:1,room:h.id,home:h.id,name:'有峰 凪',role:'運用主任',health:'well',dose:0,annual:0,start:0,shift:8,fatigue:0}
 ]})
 return h
}
{
 const w=init({...presets.standard,realism:{preset:'standard',residents:false}})
 assert.equal(w.crew.enabled,false)
 assert.equal(copy(w).crew.enabled,false)
 assert.equal(crew(w,'enable',true),'')
 const month=30*86400
 for(const [before,after,suspended] of [[.25,.3,false],[.85,.9,false],[.99,1,false],[.55,.55,true]]){
  const worker=copy(w)
  operatorBench(worker)
  Object.assign(worker.crew,{quiet:month-1,trust:before,suspended})
  run(worker,2)
  close(worker.crew.trust,after)
  const resumed=copy(worker)
  run(resumed,2)
  close(resumed.crew.trust,after)
 }
}
{
 // Close the oxygen valve on an underfilled room. The actual exposure
 // starts an inquiry and seals production circuits for twelve hours.
 const w=init({tier:'heavy',items:{reactor:1,battery:1,sieve:1,starter:1,furnace:1,rover:1,rack:1,parts:1,builder:1,rails:1},
  realism:{preset:'standard',remote:false}})
 const h=operatorBench(w)
 h.o=.5;h.refill=false;h.pressure=gasPressure(h)
 run(w,240,()=>w.crew.reports.length)
 assert.equal(w.crew.reports[0].key,'hypoxia')
 assert.equal(w.crew.reports[0].compensation,45)
 close(w.crew.trust,.75)
 assert.ok(w.crew.suspended&&!canReopen(w))
 assert.equal(crewQuote(w).err,'suspended')
 assert.equal(review(w),'state')
 const until=w.crew.holdUntil
 close(until-w.t,43200)
 w.raw=w.delivered=400;w.feed=180
 assert.equal(command(w,'request',[0]),'')
 const work=w.jobs[0]
 const paused=rates(w)
 for(const key of ['rack','sieve','furnace']){
  const branch=paused.loads.find(l=>l.id===key)
  assert.ok(!branch.enabled&&branch.kw===0&&branch.fraction===0)
 }
 assert.ok(paused.habitat>0&&paused.rovers[0]>0&&paused.gen>0)
 const heat=h.energy,credits=w.credits,stock=w.feed
 run(w,until-w.t-1/30)
 close(w.raw,400);close(w.feed,stock);close(work.p,0);close(w.credits,credits)
 assert.ok(h.energy>heat&&w.crew.suspended)
 const resumed=copy(w)
 for(const a of [w,resumed]){
  advanceTicks(a,1)
  close(a.t,until)
  assert.equal(review(a),'state') // Original oxygen deficiency persists.
  const next=rates(a)
  assert.ok(next.print>0&&next.sieve>0)
  assert.equal(command(a,'habitat',[h.id,'refill',true]),'')
  run(a,60)
  assert.ok(a.raw<400&&a.jobs[0].p>0)
  assert.ok(a.crew.suspended)
  run(a,3900)
  assert.ok(canReopen(a))
  assert.equal(review(a),'')
  assert.equal(review(a),'state')
  assert.equal(a.crew.reviewed,1);close(a.crew.trust,.85)
  assert.equal(a.crew.suspended,false)
 }
 assert.deepEqual(copy(w),copy(resumed))
}
{
 // Isolate the inquiry ledger. A single case with multiple casualties
 // charges each claim, but it cannot count as two independent failures.
 const w=init(),c=w.crew
 function file(...findings){
  const from=c.reports.length
  for(const [person,outcome] of findings)c.reports.push({person,outcome,t:w.t,key:'evaAir'})
  consequences(w,from)
 }
 file([1,'injured'],[2,'dead'],[3,'dead'])
 assert.equal(c.cases,1);assert.equal(c.fatalCases,1)
 close(c.compensation,405);close(c.trust,.55)
 assert.ok(!c.withdrawn)
 run(w,72*3600)
 assert.equal(review(w),'')
 file([4,'dead'])
 assert.equal(c.cases,2);assert.equal(c.fatalCases,2)
 close(c.compensation,585);close(c.trust,.25)
 assert.ok(c.withdrawn)
 assert.equal(w.history.filter(e=>e.type==='crewWithdraw').length,1)
 run(w,72*3600)
 assert.equal(review(w),'state')
 assert.equal(crew(w,'book'),'suspended')
 // Uncrewed operation can continue and a new award reflects lower trust.
 const before=w.credits
 w.delivered=200
 run(w,60)
 close(w.accounts.paid.sieve.cr,w.economy.contracts.sieve*.25)
 close(w.credits-before,w.accounts.paid.sieve.cr)
}
{
 const w=init()
 for(let n=1;n<=3;n++){
  w.crew.reports.push({person:n,outcome:'injured',t:w.t,key:'evaPower'})
  consequences(w,n-1)
  run(w,12*3600)
  assert.equal(w.crew.withdrawn,n===3)
  assert.equal(review(w),n===3?'state':'')
 }
}
{
 // A visiting charter pays the reduced tariff; it is not itself an
 // arriving long-stay crew. Apply trust to metered services as well.
 const w=init()
 w.crew.trust=.55
 w.port.guest={left:1,oxygen:0}
 run(w,1)
 assert.equal(w.port.visits,1);assert.equal(w.crew.arrivals,0)
 close(w.port.earned,.55*w.economy.service.landing)
 w.port.guest.connected=true;w.span=null
 run(w,60)
 const f=w.economy.service
 assert.ok(w.port.kwh>0)
 close(w.port.earned,.55*(f.landing+w.port.kwh*f.perKwh+w.port.gb*f.perGb+w.port.days*f.perDay))
}
{
 const w=init({...presets.standard,realism:{residents:false}})
 assert.equal(w.crew.enabled,false)
 assert.equal(crew(w,'plan',{count:3}),'state')
 assert.equal(crew(w,'book'),'state')
 assert.equal(command(w,'eva',['prepare']),'state')
 assert.equal(review(w),'state')
 assert.equal(crew(w,'enable',true),'')
 const h=operatorBench(w)
 assert.equal(crew(w,'enable',false),'busy')
 const p=w.crew.people[0]
 p.start=12
 assert.equal(crew(w,'local',true),'state')
 p.start=0;h.kw=0
 assert.equal(crew(w,'local',true),'state')
 h.kw=.1
 assert.equal(crew(w,'local',true),'')
 assert.equal(operator(w),p);assert.ok(localDesk(w))
 p.health='injured'
 assert.ok(!localDesk(w))
}
{
 // Commands from Earth need 39 ticks one way. The local operator may
 // drive the rover during Earth occultation, but booking a flight still
 // involves Earth and must wait for radio contact.
 const w=init({...presets.standard,realism:{preset:'realistic'}})
 operatorBench(w)
 const local=copy(w),remote=copy(w)
 assert.equal(crew(local,'local',true),'')
 local.earthHorizon=Math.PI/2
 advanceTicks(local,2)
 assert.equal(local.radio.mbps,0)
 assert.equal(command(local,'ice',[true]),'')
 assert.equal(local.feedIce,true)
 assert.equal(crew(local,'plan',{count:4}),'')
 assert.equal(local.crew.plan.count,2)
 assert.equal(local.radio.queue.length,1)
 openPilot(local)
 assert.equal(local.pilot.kind,'rover')
 assert.equal(pilotFrame(local.teleop,local.t).delay,0)
 transmit(local,{drive:.5})
 advanceTicks(local,1)
 close(local.pilot.drive,.5)
 assert.equal(local.crew.plan.count,2)
 assert.equal(command(w,'ice',[true]),'')
 advanceTicks(w,38);assert.equal(w.feedIce,false)
 advanceTicks(w,1);assert.equal(w.feedIce,true)
 openPilot(remote)
 advanceTicks(remote,38);assert.ok(!remote.pilot)
 advanceTicks(remote,1);assert.equal(remote.pilot.kind,'rover')
 advanceTicks(remote,39)
 // The frame meter reports physical flight time. Delivery is rounded
 // upward to the 39th simulation tick, as checked above.
 close(pilotFrame(remote.teleop,remote.t).delay,384400000/299792458)
}
console.log('PASS investigation hold and restart, trust, withdrawal, uncrewed mode, local operation and Earth delay')
