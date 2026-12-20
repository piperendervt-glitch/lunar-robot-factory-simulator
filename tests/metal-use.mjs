import assert from 'node:assert/strict'
import {init,advanceTicks,step,command,request,quote,remove,dock,order,target,service,outlook,balance,restorePower} from '../src/sim.mjs'
import {freightBatch,packing,shippingQuote} from '../src/supply.mjs'
import {origin} from '../src/contracts.mjs'
import {configure,rates,rejection,panelExtension} from '../src/power.mjs'
import {serviceQuote,lineLoss} from '../src/services.mjs'
import {reactorQuote,payCable,reactorOutput,startReactor} from '../src/reactor.mjs'
import {oxygenCapacity} from '../src/industry.mjs'
import {production} from '../src/production-ui.mjs'
import {goals} from '../src/console-ui.mjs'

const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' != '+b)
const factory=(extra={},realism={})=>init({tier:'heavy',items:{reactor:1,rover:1,starter:1,rails:1,builder:2,battery:1,...extra},realism})
const reload=w=>restorePower(JSON.parse(JSON.stringify(w)))
function finish(w,test,seconds=3000){
 if(!test())advanceTicks(w,seconds*30,undefined,test)
 assert.ok(test(),test+' '+JSON.stringify([w.t,w.events,w.port.work,w.maintenance?.active,w.rovers[0].stalled]))
}
{
 const w=factory()
 const items={mre:1,extruder:1,lathe:1}
 const quote=shippingQuote(w,'medium',items)
 assert.equal(quote.err,'')
 assert.equal(quote.mass,490)
 close(quote.volume,1.44)
 assert.equal(shippingQuote(w,'small',items).err,'mass')
 assert.equal(packing({ebm:1,anode:1},w.economy).mass,188)
 const crate=freightBatch(items)
 assert.deepEqual(crate.items,{mre:.25})
 assert.equal(crate.mass,65)
 assert.equal(order(w,'medium',items),'')
 w.order.left=1
 const before=w.credits
 advanceTicks(w,30)
 assert.equal(w.equipment.mre,0)
 assert.equal(w.landers[0].items.mre,1)
 close(w.credits-before,w.economy.contracts.foundry)
 assert.equal(command(w,'metal',['melt']),'missing')
 assert.equal(shippingQuote(w,'small',{mre:1}).err,'mounts')
 finish(w,()=>w.equipment.lathe&&w.equipment.extruder&&w.equipment.mre)
 close(w.credits-before,w.economy.contracts.foundry)
 assert.equal(w.accounts.imported,w.plan.landed+490)
}
for(const shape of ['beam','column']){
 const w=factory({tie:1},{structure:true})
 const preview=()=>quote(w,0,0,1,'','frame','local',shape)
 assert.equal(preview().err,'metal')
 assert.equal(request(w,0,0,.5,'',0,'frame',false,shape),'metalHeight')
 const stock=w.metal.stock
 stock[shape]=stock.tie=1
 const before=JSON.stringify(w)
 const q=preview()
 assert.ok(q.fit&&q.critical&&q.localTie)
 assert.equal(JSON.stringify(w),before)
 assert.equal(request(w,0,0,1,'',0,'frame','local',shape),'')
 assert.equal(w.jobs[0].p,1)
 assert.equal(w.ties,1)
 assert.equal(stock.tie+stock[shape],0)
 assert.equal(origin(w).local,0)
 finish(w,()=>!w.jobs.length)
 assert.equal(w.cells[1].metal,shape)
 assert.equal(w.members[0].metal,shape)
 assert.ok(w.cells[1].localTie)
 assert.equal(origin(w).local,13)
 assert.equal(remove(w,w.cells[1].id),'')
 finish(w,()=>!w.jobs.length)
 assert.equal(origin(w).local,0)
 assert.equal(w.metal.stock[shape],1)
 assert.equal(w.metal.stock.tie,1)
 assert.equal(w.ties,1)
 assert.equal(w.feed,0)
}
{
 const w=factory({mre:1,tank:1},{wear:true})
 const r=w.rovers[0],h=w.health.rover0
 Object.assign(r,dock)
 const fit=(target,part)=>command(w,'maintain',[{action:'local',actor:'builder0',target,part}])
 assert.equal(fit('rover0','wheel'),'metal')
 assert.equal(fit('rover0','bearings'),'invalid')
 w.metal.stock.wheel=1
 h.parts.wheels.wear=1;h.failed='wheels'
 const bearing=h.parts.bearings.serial
 configure(w,'builder0',1,'off')
 assert.equal(fit('rover0','wheel'),'')
 advanceTicks(w,300)
 assert.equal(w.metal.stock.wheel,0)
 assert.ok(!r.metal&&!target(w,0))
 assert.equal(w.maintenance.active.progress,0)
 assert.equal(command(w,'cancelMaintenance',[-1]),'')
 assert.equal(w.metal.stock.wheel,1)
 configure(w,'builder0',1,'all')
 assert.equal(fit('rover0','wheel'),'')
 advanceTicks(w,100)
 const saved=reload(w)
 advanceTicks(w,900)
 for(let i=0;i<900;i++)step(saved)
 assert.deepEqual(reload(w),reload(saved))
 assert.ok(r.metal.wheel)
 assert.equal(h.failed,'')
 assert.equal(h.parts.bearings.serial,bearing)
 assert.equal(h.parts.wheels.serial,1)
 assert.equal(w.spares,0)
 assert.equal(origin(w).local,8)
 assert.ok(!w.accounts.paid.rolling)
 for(const [part,to] of [['tool','builder1'],['rail','builder1'],['link','builder1'],['blade','rover0'],['gear','rover0'],
  ['frame','rover0'],['wedge','builder1'],['bolt','builder1'],['shell','tank'],['radiator','radiator']]){
  w.metal.stock[part]=1
  assert.equal(fit(to,part),'',part)
  advanceTicks(w,2400)
  assert.equal(w.metal.stock[part],0,part)
 }
 assert.equal(w.health.builder1.parts.grip.serial,1)
 assert.equal(w.health.builder1.parts.rail.serial,1)
 assert.equal(w.health.rover0.parts.blade.serial,1)
 assert.equal(oxygenCapacity(w),300)
 close(rejection(w)-rejection({...w,metal:null}),panelExtension(w.sun,w.temp))
 close(origin(w).local,8+1+6+4+2+4+12+.5+.5+8+4)
 assert.ok(target(w,0,'rock'))
 finish(w,()=>w.accounts.paid.rolling)
 assert.ok(Math.hypot(r.x-dock.x,r.y-dock.y)>0)
}
{
 const w=factory({mre:1,cable:1,tank:1})
 const p=w.port
 p.paved=true
 assert.equal(service(w,'book'),'')
 p.guest.left=1
 advanceTicks(w,30)
 w.metal.stock.plate=6
 assert.equal(serviceQuote(w,'localLine'),'localLine')
 w.metal.stock.cable=1
 const receipts=p.earned
 assert.equal(service(w,'steel'),'')
 assert.equal(w.metal.stock.plate,0)
 finish(w,()=>w.rovers[0].load===6)
 close(p.earned,receipts)
 finish(w,()=>!p.work)
 close(p.earned-receipts,6*w.economy.service.steel)
 assert.equal(service(w,'steel'),'notReady')
 assert.equal(p.steel,6)
 configure(w,'guestPower',1,'off')
 assert.equal(service(w,'localLine'),'')
 finish(w,()=>p.line?.at(-1).length>5)
 close(w.rovers[0].load+(3+p.line.at(-1).length)*.037,3.7)
 finish(w,()=>p.guest.connected)
 close(p.lineReserve+(3+p.line.at(-1).length)*.037,3.7)
 assert.equal(w.rovers[0].load,0)
 assert.ok(lineLoss(p)>0)
 assert.equal(origin(w).local,3.7)
 advanceTicks(w,60)
 assert.ok(!w.accounts.paid.transmit)
 configure(w,'guestPower',1,'all')
 close(rates(w).loads.find(l=>l.id==='guestPower').kw,1+lineLoss(p))
 finish(w,()=>w.accounts.paid.transmit)
 assert.ok(p.kwh>0)
 assert.equal(service(w,'disconnect'),'')
 finish(w,()=>!p.receiver)
 close(w.rovers[0].load+(3+p.line.at(-1).length)*.037,3.7)
 finish(w,()=>!p.work)
 assert.equal(origin(w).local,0)
 assert.equal(w.metal.stock.cable,1)
}
{
 const w=factory({},{remote:true})
 const rewire=factory({},{remote:true})
 rewire.fission={x:-300,y:-400,modules:8,ready:false,line:[],length:0}
 assert.equal(reactorQuote(rewire,'extend'),'stock')
 rewire.metal.stock.cable=1
 assert.equal(startReactor(rewire,'extend',undefined,()=>true),'')
 assert.equal(rewire.metal.stock.cable,0)
 assert.equal(rewire.fission.extension,100)
 assert.equal(rewire.fission.work.phase,'dock')
 const p={x:400,y:-500,volt:2000}
 assert.equal(reactorQuote(w,'deploy',p),'length')
 p.extension=100
 assert.equal(reactorQuote(w,'deploy',p),'stock')
 w.metal.stock.cable=1
 assert.equal(reactorQuote(w,'deploy',p),'')
 const f=w.fission={...p,length:600,line:[{x:0,y:0,length:600}],work:{phase:'lay'},shield:0}
 const r={x:1,y:0}
 payCable(w,r)
 assert.ok(f.length>600&&r.load>3.6&&r.load<3.7)
 f.length=700
 assert.equal(payCable(w,{...r,x:2}),false)
 Object.assign(f,{ready:true,running:true,work:null})
 const output=reactorOutput(f,w.sun,w.temp,w)
 assert.ok(output.net<output.kw)
 advanceTicks(w,3000)
 assert.ok(w.accounts.paid.transmit)
}
{
 const w=factory({mre:1,ebm:1,lathe:1,extruder:1},{radio:true,earthOnly:true})
 w.tailings=120
 assert.equal(command(w,'metal',['melt']),'')
 assert.ok(!w.metal.job)
 finish(w,()=>w.metal.job)
 assert.equal(w.tailings,60)
 advanceTicks(w,1000)
 const before=JSON.stringify(w)
 outlook(w)
 const ui={ja:true,D:(en,ja)=>ja,name:k=>k,button:(k,v)=>k+v,elapsed:String,duration:String}
 const page=production(w,ui)
 assert.match(page,/溶融レゴリス電解炉/)
 assert.match(page,/metal:pause/)
 assert.match(goals(w,'','',ui),/月で作ったアルミ線/)
 assert.doesNotMatch(page,/undefined|NaN/)
 assert.equal(JSON.stringify(w),before)
 close(balance(w).mass,w.plan.landed-180+60)
}
console.log('PASS lunar members, service, delivery, line deployment, sales, origin, command delay and previews')
