// Separate branch from the continuous, unmodified campaign. Run after
// through31.mjs LEVEL. No synthetic construction or account changes here.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower,shippingQuote,selectSite} from '../src/sim.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {receiverCost,shotPlan} from '../src/driver.mjs'
import {SUPPLY} from '../src/physics.mjs'
import {origin} from '../src/contracts.mjs'
import {orders,expansion} from './driver31-estimate.mjs'

const D=86400
// From a completed construction checkpoint only. No running flight or
// partial installation, no clock edits, no simulated payment of a contract.
function estimate(w){
 const d=w.driver
 assert.ok(!d.job&&!d.shot&&!w.order&&!d.customers.orbit)
 const plan=expansion(w,d,700)
 const current=plan[d.length/100-1],last=plan.at(-1)
 const flights=(700-d.length)/100,buildDays=last.days-current.days
 const shippingDays=(flights*SUPPLY.large.flight+SUPPLY.small.flight)/D
 const freight=last.freight-current.freight,catcher=receiverCost(w,'orbit')
 const remaining=w.credits-freight-catcher
 return {length:d.length,day:w.t/D,credits:w.credits,share:origin(w).share,flights,
  freight,catcher,earthKg:last.earth-current.earth,sinterKg:last.sinter-current.sinter,
  kWh:last.kWh-current.kWh,buildDays,shippingDays,earliestDay:w.t/D+buildDays+shippingDays,
  beforePayment:remaining,ifPaid:remaining+w.economy.contracts.orbital}
}
export function extendToOrbit(w,{issue,wait,driveUntil=wait,clear,save,recharge}){
 const d=w.driver
 assert.ok(!w.accounts.adjusted&&w.accounts.paid.ballistic&&d.delivered&&d.tested)
 const supplies={coilKit:10,pulser:1,rotorBank:1}
 // An eastern landing at (23,-10) leaves the unloaded collector slipping
 // on the access road near (6.14,-6.76). Use a western site for the last lift.
 const late=w.accounts.paid.division&&w.realism.preset!=='intro'
 const near=late&&w.realism.preset==='realistic'&&process.env.PASS31_NEAR==='1'
 const east=near
 const visitor=near&&w.rovers.length===5
 function service(parts,threshold){
  for(const part of parts)if(w.health.rover0.parts[part].wear>threshold){
   issue('maintain',{actor:'builder0',target:'rover0',action:'repair',part})
   wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
  }
 }
 // After the underground settlement, approach along the north edge of
 // the site to avoid the constrained road by the new habitation.
 const sites=late?[-22,-29,-36,-43,-50,-57,-64].map(x=>[x,-8]):[[-25,-27],[-25,-18],[-25,-9]]
 // On the guest route the earlier science delivery occupies the
 // western pad. Use the eastern approach from the first lift.
 if(visitor)sites.unshift([25,-12],...[32,39,46,53,60,67].map(x=>[x,-14]))
 else if(east)sites.splice(1,0,...[25,32,39,46,53,60].map(x=>[x,-14]))
 if(w.realism.preset==='intro'){
  sites.push([32,-23],[32,-14],[-35,-25])
  // The western ramp at (−35, −15) has no through route on the taught
  // guest layout. Continue along the northern edge of the eastern pads.
  if(w.fieldControl&&w.accounts.paid.coldDrive)sites.push([42,-14],[52,-14])
  else sites.push([-35,-15],[7,-34],[42,-14])
 }
 // The eastern approach also stalled on Standard at the fourth lift.
 else sites.push([-35,-15],[-35,-25],[-35,-35],[-35,-8])
 for(const l of w.lines)if(l.kind==='rope'&&l.mode!=='off')issue('dispatchLine',l.id,'mode','off')
 // Division left collector 01 in the east parking area. Bring it back
 // explicitly now the collector bought for the field test is clear.
 if(near&&d.length===100&&!d.job&&!w.order&&!w.equipment.coilKit&&clear()&&w.rovers[0].x>3){
  issue('target',0,'dock')
  recharge()
  // After the extra tour and guest flight the blade already has
  // over 60% wear before the first lift. Use delivered dock spares.
  if(visitor)service(['drive','bearings','seals','joints','wheels','blade'],.45)
  // Swap parking spaces. Leaving the new collector by the east bend
  // obstructs the only access to the southern road past the airlock.
  const last=w.rovers.length-1
  issue('configure','rover'+last,1,'all')
  issue('target',last,'point',null,{x:5,y:-8})
  wait(()=>!w.rovers[last].goal)
  assert.ok(!w.rovers[last].stalled)
  issue('configure','rover'+last,1,'off')
 }
 while(d.length<700){
  const next=d.length+100
  if(!d.job){
   // Keep the southern approach clear of the airlock and the steep
   // patch where the empty collector stalls near (-5.4,-9.6).
   const via=east&&(visitor||next>200)?{x:2,y:-10}:{x:-11,y:-12.5}
   if(late)issue('via',near?via:{x:-10,y:-2})
   if(!w.order&&!w.equipment.coilKit){
    if(w.realism.battery)recharge()
    const quote=shippingQuote(w,'large',supplies)
    assert.equal(quote.err,'')
    const site=sites.map(([x,y])=>({x,y})).find(landing=>selectSite({...w,landing},'large'))
    assert.ok(site)
    console.log('order',next,site,quote.total)
    issue('order','large',supplies,null,site)
   }
   const emptied=()=>!w.order&&clear()&&w.landers.every(l=>!Object.values(l.items).some(Boolean))
   // Six successful journeys can each need one restart at the same
   // bend. Keep the usual retry limit on every individual delivery.
   while(!emptied()){
    const kits=w.equipment.coilKit
    const r=w.rovers[0]
    const detour=()=>east&&r.stalled?.id===-4&&Math.hypot(r.x+.1,r.y+6.36)<.5
    if(!detour()){
     try{
      driveUntil(()=>emptied()||w.equipment.coilKit!==kits)
     }catch(error){
      if(!error.message.startsWith('route ')||!detour())throw error
     }
    }
    if(detour()){
     // Reach the ramp by turning onto a gentler contour first.
     // Keep the regular southern road on the loaded return.
     issue('via',{x:1,y:-6})
     issue('retry')
     driveUntil(()=>r.loading)
     issue('via',via)
    }
   }
   if(late)issue('via',null)
   assert.equal(w.equipment.coilKit,supplies.coilKit)
   if(late||d.length>=600&&w.realism.preset==='realistic'){
    // Use the original builder and spare stock at the dock. The aged
    // drive no longer takes up all the slack on the western road.
    driveUntil(()=>clear()&&Math.abs(w.rovers[0].v)<.04)
    // On the short underground route collector 01 reached 52% blade
    // wear before the 500 m lift. Service before the twelve loaded runs.
    const early=near&&(visitor||next>=500)
    const parts=early&&next===500?['drive','bearings','seals','joints','wheels']:['drive','seals','joints','wheels','bearings']
    if(early||late&&d.length>=500)parts.push('blade')
    service(parts,early ? .45 : .5)
    save('unloaded'+next)
   }
   if(w.realism.battery)recharge()
   assert.equal(driverPlan(w,{who:1}).err,'')
   issue('driver','build',{who:1})
  }
  while(late&&w.lineWork){
   const trip=w.lineWork.trip,phase=w.lineWork.phase,r=w.rovers[0]
   const nextLeg=()=>!w.lineWork||w.lineWork.trip!==trip||w.lineWork.phase!==phase
   // The worn truck can need several short advances in a single bend.
   // Test each leg separately, including the return with the builder.
   let last,stops=0
   while(!nextLeg()){
    wait(()=>nextLeg()||r.stalled)
    if(!nextLeg()&&r.stalled){
     stops=last&&Math.hypot(last.x-r.x,last.y-r.y)<.5?stops+1:1
     last={x:r.x,y:r.y}
     assert.ok(stops<=15,JSON.stringify({trip,phase,x:r.x,y:r.y}))
     issue('retry')
    }
   }
  }
  driveUntil(()=>d.length>=next&&!w.lineWork,100*D)
  save('built'+next)
 }
 const shot=orders.fast
 const forecast=shotPlan(w,shot)
 assert.equal(forecast.err,'')
 assert.ok(forecast.prediction.nominal.capture)
 console.log('forecast',forecast.structure)
 if(!d.customers.orbit)issue('driver','receiver',shot)
 wait(()=>d.customers.orbit.ready<=w.t)
 issue('driver','fire',shot)
 wait(()=>w.accounts.paid.orbital||!d.shot)
 assert.ok(d.orbital&&w.accounts.paid.orbital)
 save('orbital')
 wait(()=>!d.shot&&!d.flying?.length)
 assert.ok(d.result.caught)
 save('caught')
 console.log('PASS',w.accounts.paid.orbital,d.last.actual,d.result.caught)
}

if(process.argv[1]?.endsWith('short31.mjs')){
 const args=process.argv.slice(2)
 const level=['intro','standard','realistic'].includes(args[0])?args.shift():'intro'
 const root='logs/pass31/'+level+'/',dir=root+'short/'
 mkdirSync(dir,{recursive:true})
 const read=path=>JSON.parse(readFileSync(path+'.json'))
 const write=(name,obj)=>writeFileSync(dir+name+'.json',JSON.stringify(obj))
 const resume=args[0]
 if(resume==='--estimate'){
  const rows=[]
  for(const name of ['start','built200','built300','built400','built500','built600','built700']){
   if(!existsSync(dir+name+'.json'))break
   rows.push(estimate(restorePower(read(dir+name))))
  }
  assert.ok(rows.length)
  write('estimate',rows)
  console.table(rows)
  process.exit(0)
 }
 const w=restorePower(read(resume?dir+resume:root+'ballistic'))
 const d=w.driver,r=w.rovers[0]
 const rows=resume?read(dir+resume+'-rows'):[]
 assert.equal(w.plan.landed,4191)
 assert.ok(w.realism.preset===level&&!w.accounts.adjusted&&w.accounts.paid.ballistic&&d.delivered&&d.tested)
 function save(name){
  const row={name,length:d.length,t:w.t,day:w.t/D,credits:w.credits,share:origin(w).share,kWh:w.kwh,driverKwh:d.energy,feed:w.feed}
  rows.push(row)
  write(name,w);write(name+'-rows',rows)
  console.log(JSON.stringify(row))
 }
 function issue(cmd,...args){
  const err=executeCommand(w,{cmd,args})
  assert.equal(err,'',JSON.stringify({cmd,args,err,day:w.t/D,credits:w.credits}))
 }
 function wait(test,max=6*D){
  const deadline=w.t+max
  let tries=0,trip=w.lineWork?.trip,phase=w.lineWork?.phase
  while(!test()&&!w.tip&&w.t<deadline){
   advanceTicks(w,Math.ceil(30*Math.min(10*D,deadline-w.t)),undefined,()=>test()||w.tip||r.stalled)
   if(r.stalled&&!test()){
    // Count retries per haul. A new trip means a delivery succeeded.
    if(level!=='intro'&&(trip!==w.lineWork?.trip||phase!==w.lineWork?.phase)){
     tries=0;trip=w.lineWork?.trip;phase=w.lineWork?.phase
    }
    if(++tries>(level==='realistic'?12:4))break
    issue('retry')
   }
   if(max>10*D)console.log('day',w.t/D,'length',d.length,d.job?.phase,d.job?.trip,'grid',w.grid,w.gen,w.draw)
  }
  assert.ok(test()&&!w.tip,JSON.stringify({test:String(test),day:w.t/D,tip:w.tip,events:w.events,rover:r,work:w.lineWork?.phase}))
 }
 const clear=()=>!r.installing&&!r.recharging&&!r.loading&&!r.goal&&!r.service&&!r.load&&!r.unloading&&!r.grip
 const recharge=()=>wait(()=>clear()&&Math.abs(r.v)<.04&&(!w.realism.battery||r.kwh===1.2))
 try{
  if(!resume){assert.equal(d.length,100);save('start')}
  extendToOrbit(w,{issue,wait,save,clear,recharge})
 }catch(error){
  save('blocked')
  throw error
 }
}
