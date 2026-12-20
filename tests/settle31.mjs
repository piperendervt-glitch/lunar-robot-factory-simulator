// Standard-manifest continuation after the surface party returns. The
// local player sends commands only, including all ore and spoil haulage.
import assert from 'node:assert/strict'
import {townQuote} from '../src/town.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {flareNotice} from '../src/safety.mjs'
import {channelMbps} from '../src/radio.mjs'
import {rates} from '../src/power.mjs'
import {lifeLeft} from '../src/reliability.mjs'
import {chooseLanding} from '../src/landing-ui.mjs'
import {dock} from '../src/realism.mjs'
import {roverPresets} from '../src/rover.mjs'

export function underground(w,{issue,wait,save,town,seal,order,make,form,mine,visit,clear,driveUntil}){
 const paid=w.accounts.paid
 const days=86400
 const near=w.realism.battery&&process.env.PASS31_NEAR==='1'
 // Player maintenance policy. Check the collector in the dock before
 // sending it out for another bay and its many trips with loaded skips.
 const service=(target,action,part)=>{
  wait(()=>clear()&&Math.abs(w.rovers[0].v)<.04)
  const count=w.maintenance?.count||0
  issue('maintain',{target,action,part,actor:'builder0'})
  wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
  assert.equal(w.maintenance.count,count+1)
 }
 const haulCheck=()=>{
  if(!w.realism.wear)return
  if(w.health.rover0.dust>1)service('rover0','clean')
  for(const part of ['wheels','bearings','drive'])if(lifeLeft(w,'rover0',part)<10000)service('rover0','repair',part)
  for(const part of ['joints','seals'])if(w.health.rover0.parts[part].wear>=.8)service('rover0','repair',part)
 }
 const isolate=h=>{
  assert.equal(w.crew.people.length,0)
  if(h.pressure>1){
   issue('habitat',h.id,'refill',false)
   wait(()=>h.kw>0)
   issue('safety','vent',h.id)
   wait(()=>h.pressure<1,600)
   issue('safety','vent',h.id)
  }
  issue('habitat',h.id,'stop')
 }
 const sheet=kg=>{
  while(w.metal.stock.plate+1e-9<kg)form('plate')
 }
 // Timed cars can run on a lunar relay, without a rack or computer.
 // With a battery, keep using the skip. A whole shift at the face
 // draws more than a full charge even with a powered outlet nearby.
 const useRope=w.realism.drive&&!w.realism.battery
 const rope=x=>w.lines.find(l=>l.kind==='rope'&&l.points.at(-1).x===x)
 const outlet=x=>useRope?{outlet:rope(x).id}:{}
 // Long battery runs keep a checkpoint after each 25th physical return.
 // Re-enter the same job on resume, before reserving any more material.
 function haulToFinish(){
  const j=w.lineWork,r=w.rovers[0]
  assert.ok(j.town&&j.dig&&!j.outlet)
  let n=j.hauls||0,time=performance.now()
  driveUntil(()=>{
   if((j.hauls||0)-n>=25){
    const next=performance.now()
    console.log('hauls',j.id,j.hauls,'in',(next-time)/1000,'s, pending kg',j.dig.spoil-j.sent,'kWh',r.kwh)
    n=j.hauls;time=next
    save('haul'+j.id+'-'+n)
   }
   return !w.lineWork
  },1600000)
  assert.ok(!w.buildings.some(b=>b.broken))
  assert.ok(Math.abs(j.sent-j.dig.spoil)<1e-6)
 }
 function buildBay(p){
  if(!w.realism.battery)return town(p)
  wait(clear)
  if(near&&p.method==='adit'){
   // 01 inspects wear in the factory while the lighter Earth builder
   // takes the new job. Together with the skip this leaves 140 kg.
   const target=['sieve','core','sieve','furnace','sieve'][w.habitats.filter(h=>h.method==='adit').length]
   issue('maintain',{actor:'builder0',target,action:'inspect'})
   wait(()=>w.maintenance.active?.actor==='builder0')
  }
  issue('town',p)
  if(near&&p.method==='adit')assert.equal(w.lineWork.builderKg,60)
  haulToFinish()
 }
 if(w.realism.battery&&w.lineWork?.dig&&!w.lineWork.outlet){
  const j=w.lineWork
  haulToFinish()
  save(j.plan.method==='cut'?'cut':'adit'+(w.habitats.filter(h=>h.method==='adit').length-1))
 }
 const park=()=>{
  const other=w.rovers[2]
  if(other.x<-6&&other.y>-8){
   issue('configure','rover2',1,'all')
   issue('target',2,'point',null,{x:-11,y:-10})
   wait(()=>!other.goal&&!other.v&&!other.stalled)
   issue('configure','rover2',1,'off')
  }
  // The core-controlled proof vehicle's parking place overlaps the
  // first cableway post. Clear the northern lane before laying it.
  const fourth=w.rovers[3]
  if(w.realism.drive&&fourth?.machine&&fourth.x>-8){
   issue('configure','rover3',1,'all')
   issue('target',3,'point',null,{x:-17,y:-5})
   driveUntil(()=>!fourth.goal&&!fourth.v&&!fourth.stalled,1200,3)
   issue('configure','rover3',1,'off')
   save('northLane')
  }
 }
 const cableway=x=>{
  if(rope(x))return
  const stock=()=>w.metal.stock
  const part=metalQuote(w,'laminations').input.plate
  sheet(part+(x===-10?6:1))
  make('laminations')
  while(stock().aluminium<3.72)make('deep')
  make('winding');make('motor');make('cable');make('relayFe')
  wait(()=>clear()&&Math.abs(w.rovers[0].v)<.04)
  issue('line','rope',[dock,{x,y:x===-10?-4.45:-3.6}],{})
  driveUntil(()=>rope(x)?.ready&&clear())
  assert.ok(!rope(x).fault)
  issue('dispatchLine',rope(x).id,'mode','timed')
  save('muck'+Math.abs(x))
 }
 // The old approach at (-1, -7) is now a repeatedly cut training lane.
 // With traction enabled, approach due south at x=-3, clear of the
 // worked-out western quarry on the return from the proof bay.
 const platePlan={kind:'pod',shell:'iron',mode:'oxygen',mm:w.realism.scatter?1.5:1,x:w.fieldControl&&w.realism.drive?-3:-5,y:-11,patch:true}
 const vault={kind:'pod',shell:'glass',mode:'oxygen',method:'cut',use:'store',x:-3,y:-7,patch:true,depth:2}
 if(!paid.proof){
  for(const h of w.habitats)if(h.on)isolate(h)
  if(!w.equipment.earthBorer){
   // The returning hauler and the empty outbound hauler share the
   // western lane. Park the proof rover north of both before ordering
   // the borer, clear of the future adit and the lander's footprint.
   const fourth=w.rovers[3]
   if(!w.realism.drive&&fourth?.machine&&Math.hypot(fourth.x+9,fourth.y+4)<1.5){
    if(fourth.kwh<.1){
     issue('maintain',{actor:'rover0',target:'rover3',action:'jump'})
     wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
     assert.ok(fourth.kwh>=.1)
     issue('target',0,'dock')
     driveUntil(()=>clear()&&w.rovers[0].kwh>=1)
    }
    issue('configure','rover3',1,'all')
    issue('target',3,'point',null,{x:-12,y:1})
    driveUntil(()=>!fourth.goal&&!fourth.v&&!fourth.stalled,1200,3)
    issue('configure','rover3',1,'off')
    save('northLane')
   }
   const load={earthBorer:6,earthDock:7,earthLock:1,processor:2}
   if(w.equipment.earthPatch<7)load.earthPatch=7-w.equipment.earthPatch
   if(w.equipment.seal<14)load.seal=14-w.equipment.seal
   if(w.realism.wear&&w.spares<20)load.spares=1
   order(load,-24,-16,'large')
   save('deepDelivery')
  }
  if(w.realism.wear){
   haulCheck()
   // Reserve a sieve run for the material from the cut, then store the
   // rest at the intake. The first cut yields 16.8 t of loose material.
   service('sieve','clean')
   for(const part of ['mesh','bearings'])if(lifeLeft(w,'sieve',part)<23000)service('sieve','replace',part)
  }
  if(w.tailings<2300&&w.metal.stock.plate<10){
   mine(2300)
   save('deepMine')
  }
  const need=townQuote(w,platePlan).parts.plate
  sheet(need+1+(w.metal.stock.radiator?0:metalQuote(w,'radiator').input.plate))
  if(!w.metal.stock.radiator)make('radiator')
  while(w.metal.stock.darkGlass<3)make('darkGlass')
  save('ironParts')
  town(platePlan)
  const h=w.habitats.at(-1)
  seal(h)
  issue('habitat',h.id,'proof')
  wait(()=>paid.proof&&!h.relief)
  assert.ok(h.proven)
  isolate(h)
  save('proof')
 }
 if(!paid.buried){
  if(w.realism.drive)park()
  if(useRope){
   cableway(-5)
   cableway(-12)
  }
  if(w.chipStore.vault.length)town({kind:'retrieve',x:w.chipStore.x,y:w.chipStore.y,processor:2,precision:1})
  if(!w.habitats.some(h=>h.use==='store'&&h.method==='cut')){
   haulCheck()
   buildBay({...vault,...outlet(-5)})
   save('cut')
  }
  town({kind:'stow',x:vault.x,y:vault.y,processor:2,precision:1})
  assert.ok(paid.buried)
  save('buried')
 }
 const rooms=w.habitats.filter(h=>h.method==='adit')
 if(!paid.deepYear){
  const kinds=['lock','tunnel','pod','pod','pod']
  if(!rooms.length&&w.metal.stock.radiator<10){
   park()
   sheet(10+10*metalQuote(w,'radiator').input.plate)
   for(let i=w.metal.stock.radiator;i<10;i++)make('radiator')
   while(w.metal.stock.cable<5){
    if(w.metal.stock.aluminium<2.7)make('deep')
    make('cable')
   }
   while(w.metal.stock.darkGlass<15)make('darkGlass')
   save('aditParts')
  }
  for(let i=rooms.length;i<5;i++){
   // The fourth collector in the extra demonstrations is parked on
   // the north approach to pod 2. Clear it before the builder departs.
   const fourth=w.rovers[3]
   if(i===3&&fourth?.machine&&Math.hypot(fourth.x+9,fourth.y+4)<1.5){
    if(fourth.kwh<.1){
     issue('maintain',{actor:'rover0',target:'rover3',action:'jump'})
     wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
     assert.ok(fourth.kwh>=.1)
     issue('target',0,'dock')
     driveUntil(()=>clear()&&w.rovers[0].kwh>=1)
    }
    issue('configure','rover3',1,'all')
    issue('target',3,'point',null,{x:-14,y:-3})
    wait(()=>!fourth.goal&&!fourth.v)
    assert.ok(!fourth.stalled)
    issue('configure','rover3',1,'off')
    save('northLane')
   }
   haulCheck()
   if(near)for(const part of ['drive','seals','joints','bearings','wheels']){
    if(w.health.rover0.parts[part].wear>.5)service('rover0','repair',part)
   }
   // The lock and tunnel alone require more than 1,100 contact
   // operations. Use a separate hoist for the next two occupied bays.
   if(useRope&&i===2)cableway(-10)
   if(w.realism.wear){
    const need=kinds.slice(i).reduce((kg,k)=>kg+(k==='pod'?2772:2112),0)
    if(w.feed-w.packedFeed>=need)issue('configure','sieve',1,'off')
    else if(lifeLeft(w,'sieve','mesh')<20000)service('sieve','replace','mesh')
   }
   const p={kind:kinds[i],mode:'oxygen',method:'adit',shell:'glass',support:true,depth:2,extended:true,...outlet(i===4?-5:i>=2?-10:-12),
    patch:true,x:-15+2*i,y:-6,use:i===4?'refuge':'home'}
   if(near)Object.assign(p,i===4?{x:-10,y:-3,rot:1}:{x:-4-2*i,y:-5})
   const q=townQuote(w,p)
   if(q.missing?.includes('feed'))wait(()=>w.feed-w.packedFeed>=q.parts.feed,30*days)
   buildBay(p)
   rooms.push(w.habitats.at(-1))
   save('adit'+i)
  }
  if(!rooms.every(h=>h.tested)){
   if(w.oxygen<32){
    issue('configure','extractor',1,'all')
    wait(()=>w.oxygen>=32,20*days)
    issue('configure','extractor',1,'off')
   }
   for(const h of rooms)seal(h)
   save('aditReady')
  }
  // A sealed transfer cabin needs the outside face of the lock.
  // The temporary construction parking place covers it on Standard.
  const fourth=w.rovers[3]
  if(useRope&&fourth?.machine&&Math.hypot(fourth.x+17,fourth.y+6)<2){
   issue('configure','rover3',1,'all')
   issue('target',3,'point',null,{x:-19,y:-3})
   driveUntil(()=>!fourth.goal&&!fourth.v&&!fourth.stalled,1200,3)
   issue('configure','rover3',1,'off')
   save('airlockLane')
  }
  // The standard relief site now crosses the launch track. Pin a clear
  // second touchdown west of the rail, just as in the supply panel.
  chooseLanding(w,'pin',{x:-24,y:-26})
  visit(rooms,true)
  chooseLanding(w,'auto')
  save('deepYear')
 }
 if(!paid.division){
  if(w.crew.people.length){
   issue('crew','return')
   wait(()=>!w.crew.people.length&&!w.crew.transfer&&!w.crew.ship)
   for(const h of rooms)isolate(h)
   save('surfaceAgain')
  }
  divide(w,{issue,wait,save,make,clear,driveUntil,order})
  assert.ok(paid.division)
  save('division')
 }
}

// Use an actual flare warning received by the player to schedule a route.
// Earlier exhaust can damage every vehicle. The contract requires one
// undamaged collector, so unload a new one after the last crew departs.
export function divide(w,{issue,wait,save,make,clear,driveUntil,order}){
 let who=w.rovers.findIndex(r=>!r.damage)
 if(who===-1){
  who=w.rovers.length
  // Dusty 01 will be parked off-grid for the flare wait. Import
  // the warming and charging capacity, and a real crate of spares.
  if(w.realism.preset==='intro')order({rover:1,spares:1},19,-23,'medium',1,null,[roverPresets.ice])
  else order({rover:1},19,-23)
  issue('standby',who,true)
  issue('target',0,'point',null,{x:5,y:-8})
  driveUntil(clear)
  wait(()=>!w.rovers[who].ramp)
  issue('target',who,'dock')
 }
 const r=w.rovers[who]
 const free=()=>!r.v&&!r.goal&&!r.hold&&!r.ramp&&!r.dig&&!r.load&&!r.unloading&&!r.recharging
 wait(free)
 if(!w.metal.thermostat){
  if(!w.metal.stock.relayFe)make('relayFe')
  make('fitHeater')
 }
 if(!w.metal.thermostat.closed){
  issue('switch','heater','set')
  wait(()=>w.metal.thermostat.closed,60)
 }
 for(const [i,part] of ['field','cache'].entries())if(!w.offload?.cards?.[i]){
  issue('maintain',{target:'core',actor:'builder0',action:'decision',part})
  wait(()=>w.offload?.cards?.[i]&&!w.maintenance?.active,1000)
 }
 if(!w.offload.results?.route?.site){
  wait(free)
  issue('target',who,'rock')
  issue('target',who,'point',null,{x:r.x,y:r.y})
  driveUntil(free)
  wait(()=>channelMbps(w),60*86400)
  issue('offload','route',who)
  wait(()=>w.offload.results?.route,60*86400)
  assert.ok(w.offload.results.route.site)
  save('earthPlan')
 }
 wait(()=>{
  const n=flareNotice(w)
  return n&&!n.active&&n.left>60&&channelMbps(w)&&rates(w).loads.some(l=>l.id==='heater'&&l.kw*l.fraction>0)
 },180*86400)
 const delay=flareNotice(w).left-5,end=w.t+delay
 wait(()=>w.t>=end-1e-8,Math.ceil(delay))
 issue('offload','split')
 wait(()=>w.offload.outage?.worked,120)
 save('linkDown')
 wait(()=>w.offload.survived,60*86400)
 driveUntil(()=>free()&&!w.offload.trip)
 issue('offload','native')
}
