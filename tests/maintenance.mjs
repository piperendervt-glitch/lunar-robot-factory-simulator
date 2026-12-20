import assert from 'node:assert/strict'
import {init,advanceTicks,step,restorePower,rates,request,target,deposit,dock,service,chassis,balance,track} from '../src/sim.mjs'
import {actors,maintenanceQuote,scheduleMaintenance,cancelMaintenance,towStep} from '../src/maintenance.mjs'
import {available} from '../src/reliability.mjs'
import {configure} from '../src/power.mjs'
import {origin} from '../src/contracts.mjs'

const run=(w,s)=>advanceTicks(w,Math.round(s*30))
const reload=w=>restorePower(JSON.parse(JSON.stringify(w)))
function world(){
 const w=init({tier:'heavy',items:{parts:1,builder:2,rover:2,sieve:1,furnace:1,battery:1,
  rails:1,starter:1,feed:50,rack:1,core:1},realism:{wear:true,life:true,drive:true,arm:true,battery:true,radiation:true}})
 w.rovers[1].standby=true
 return w
}
function fail(w,id,part){
 const h=w.health[id]
 h.parts[part].wear=1;h.failed=part;h.worst=1
}
const inspect={actor:'builder0',target:'sieve',action:'inspect'}
const blade={actor:'builder0',target:'rover1',action:'replace',part:'blade'}

{
 const w=world()
 assert.equal(scheduleMaintenance(w,inspect),'')
 const id=w.maintenance.queue[0].number
 assert.equal(scheduleMaintenance(w,{...inspect,at:30,action:'clean'}),'')
 run(w,82)
 assert.equal(w.maintenance.active.action,'clean')
 assert.equal(cancelMaintenance(w,0,id),'invalid')
 assert.equal(w.maintenance.active.action,'clean')
 assert.equal(cancelMaintenance(w,0,w.maintenance.active.number),'')
 assert.equal(w.maintenance.active,null)
}

{
 const w=world()
 assert.equal(scheduleMaintenance(init(),inspect),'off')
 assert.equal(scheduleMaintenance(w,{...inspect,target:'builder0'}),'invalid')
 assert.equal(scheduleMaintenance(w,{...blade,target:'rover0'}),'range','garage obstructs the builder')
 assert.deepEqual(actors(w),['rover0','rover1','builder0','builder1'])
 assert.equal(scheduleMaintenance(w,{...inspect,at:100}),'')
 assert.equal(scheduleMaintenance(w,{...inspect,at:1.5,action:'clean'}),'')
 assert.equal(cancelMaintenance(w,1),'')
 assert.equal(w.maintenance.queue[0].action,'clean')
 run(w,1.5);assert.equal(w.maintenance.active,null)
 w.raw=10
 w.dust.hopper=Array(8).fill(.25)
 const dust=w.dust.hopper.slice()
 configure(w,'builder0',1,'off')
 run(w,60)
 assert.equal(w.maintenance.active.progress,0)
 assert.equal(rates(w).sieve,0)
 assert.equal(w.raw,10)
 assert.equal(request(w,0,0,1,'',0),'busy')
 configure(w,'builder0',1,'all')
 step(w);assert.equal(rates(w).loads.find(l=>l.id==='builder0').kw,.3)
 run(w,159)
 assert.ok(w.maintenance.active.progress>.99)
 run(w,1)
 assert.equal(w.maintenance.count,1)
 assert.deepEqual(w.dust.hopper,dust.map(n=>n*.1))
 assert.equal(scheduleMaintenance(w,inspect),'')
 run(w,80)
 assert.equal(w.health.sieve.inspected,w.t)
 assert.ok('mesh' in w.health.sieve.inspection.wear)
 assert.equal(w.maintenance.count,2)
 assert.equal(w.history.at(-1).detail,'inspect')
}
{
 const w=world(),b=w.rovers[1]
 Object.assign(b,dock);fail(w,'rover1','blade')
 w.spares=0
 assert.equal(scheduleMaintenance(w,blade),'spares')
 assert.equal(scheduleMaintenance(w,{...blade,action:'forge'}),'')
 run(w,125)
 assert.equal(w.feed,48);assert.equal(w.packedFeed,48)
 assert.equal(w.maintenance.active.phase,'print')
 assert.ok(rates(w).print>0)
 assert.equal(request(w,0,0),'busy')
 assert.equal(service(w,'pave'),'busy')
 const saved=reload(w)
 run(w,650)
 for(let i=0;i<19500;i++)step(saved)
 assert.deepEqual(reload(w),reload(saved),'firing and repair survive one-tick playback and reload')
 assert.equal(w.health.rover1.failed,'')
 assert.equal(w.health.rover1.parts.blade.serial,1)
 assert.equal(w.maintenance.seconds,775)
 assert.equal(w.maintenance.scrap[0].kg,2)
 assert.equal(w.maintenance.spares,0)
 assert.equal(w.maintenance.feed,2)
 assert.equal(w.maintenance.active,null)
}
{
 const w=world(),initial=w.spares
 fail(w,'builder0','grip')
 const job={action:'repair',target:'builder0',part:'grip',actor:'builder1'}
 assert.equal(scheduleMaintenance(w,job),'')
 step(w)
 assert.equal(w.spares,initial-1)
 assert.equal(cancelMaintenance(w),'')
 assert.equal(w.spares,initial)
 assert.equal(scheduleMaintenance(w,job),'')
 run(w,560)
 assert.ok(available(w,'builder0'))
 assert.ok(Math.abs(w.health.builder0.parts.grip.wear-.4)<.001)
 assert.equal(w.spares,initial-1)
 fail(w,'builder0','grip');fail(w,'builder1','grip')
 fail(w,'rover0','drive');fail(w,'rover1','drive')
 assert.equal(scheduleMaintenance(w,job),'unavailable')
 run(w,1800)
 assert.ok(actors(w).every(id=>!available(w,id)),'no disembodied technician')
}
{
 const w=world()
 const shield={actor:'builder0',target:'core',action:'shield'}
 const before=balance(w).mass
 assert.equal(scheduleMaintenance(w,shield),'feed')
 w.tailings=50
 assert.equal(scheduleMaintenance(w,shield),'')
 run(w,320)
 assert.equal(w.tailings,0)
 assert.equal(w.health.core.shield,50)
 assert.equal(origin(w).local,50)
 assert.equal(balance(w).mass,before+50)
 fail(w,'core','board')
 const board={...shield,action:'replace',part:'board'}
 assert.equal(maintenanceQuote(w,{...board,action:'repair'}).err,'board')
 assert.equal(scheduleMaintenance(w,board),'')
 run(w,400)
 assert.equal(w.cores,0)
 assert.equal(w.health.core.shield,50)
 assert.equal(w.health.core.failed,'')
 assert.equal(w.health.core.hours,0)
 assert.equal(w.maintenance.cores,1)
 assert.equal(balance(w).mass,before+50-60)
 assert.equal(maintenanceQuote(w,board).err,'core')
}
{
 const w=world(),job={...blade,actor:'builder0',target:'rover0',action:'forge'}
 w.packedFeed=0
 assert.ok(target(w,0,'dock'))
 run(w,300)
 const before=balance(w).mass
 assert.equal(scheduleMaintenance(w,job),'')
 run(w,458)
 assert.equal(w.maintenance.active.phase,'travel')
 const resumed=reload(w)
 run(w,360);run(resumed,360)
 assert.deepEqual(reload(w),reload(resumed))
 assert.equal(w.maintenance.parks.builder0,.6)
 assert.equal(w.health.builder0.parts.rail.used,.6)
 assert.equal(track(w,{who:0,path:[0],dir:0})[0][0],-1.23-.6)
 assert.equal(origin(w).local,2)
 assert.equal(balance(w).mass,before)
}
{
 const w=world(),a=w.rovers[0],b=w.rovers[1],initial=w.spares
 Object.assign(b,{x:-3,y:-9})
 a.spec={...a.spec,mount:'none'}
 fail(w,'rover1','blade')
 const job={...blade,actor:'rover0'}
 assert.equal(scheduleMaintenance(w,job),'')
 run(w,150)
 assert.equal(a.load,2)
 assert.ok(a.tools)
 assert.equal(w.spares,initial-2)
 const saved=reload(w)
 run(saved,500)
 assert.equal(saved.maintenance.count,1)
 assert.equal(saved.rovers[0].load,0)
 assert.ok(saved.rovers[0].kwh<1.2)
 assert.equal(saved.health.rover1.failed,'')
 assert.equal(cancelMaintenance(w),'')
 assert.equal(w.spares,initial-2,'cancel leaves a crate on the vehicle')
 assert.ok(!target(w,0,'rock'))
 assert.ok(deposit(w,0)||target(w,0,'dock'))
 run(w,350)
 assert.equal(w.spares,initial)
 assert.equal(w.raw,0)
 assert.equal(w.health.rover1.failed,'blade')
}
{
 const w=world(),a=w.rovers[0],b=w.rovers[1]
 Object.assign(b,{x:-3,y:-9})
 fail(w,'rover1','drive')
 assert.equal(towStep({x:0,y:0},{x:1,y:0},1.4),null)
 assert.equal(scheduleMaintenance(w,{...blade,action:'tow'}),'failed')
 assert.equal(scheduleMaintenance(w,{...blade,action:'tow',actor:'rover0'}),'')
 run(w,280)
 assert.equal(w.maintenance.active.phase,'tow')
 assert.ok(b.y> -9&&b.y< -4)
 const saved=reload(w)
 for(let i=0;i<3000;i++){
  step(w)
  const gap=Math.hypot(a.x-b.x,a.y-b.y)
  assert.ok(gap>=chassis&&gap<1.55)
 }
 run(saved,100)
 assert.deepEqual(reload(w),reload(saved),'same tow trajectory after resume')
 assert.equal(w.maintenance.active,null)
 assert.equal(w.health.rover1.failed,'drive','towing does not fix the drive')
 assert.ok(b.y> -4.2)
}
{
 const w=world(),initial=w.spares,earth=origin(w).earth
 const job={...blade,actor:'rover0',action:'salvage'}
 Object.assign(w.rovers[1],{x:-3,y:-9});fail(w,'rover1','drive')
 assert.equal(scheduleMaintenance(w,job),'')
 run(w,610)
 assert.equal(w.spares,initial,'still in transit')
 assert.equal(w.rovers[0].load,20)
 assert.ok(w.health.rover1.stripped)
 run(w,200)
 assert.equal(w.maintenance.recovered,20)
 assert.equal(w.spares,initial+20)
 assert.equal(origin(w).earth,earth)
 assert.equal(scheduleMaintenance(w,job),'unavailable')
 assert.equal(scheduleMaintenance(w,blade),'unavailable')
 assert.equal(w.rovers.length,2,'the stripped chassis remains on the ground')
}
console.log('PASS  scheduled maintenance, physical access, shielding, supply and tow recovery')
