import assert from 'node:assert/strict'
import {init,advanceTicks,command,dock,step,restorePower,rates} from '../src/sim.mjs'
import {origin} from '../src/contracts.mjs'
import {annualChips,earthQuote} from '../src/offload.mjs'
import {divisionHTML} from '../src/compute-ui.mjs'
import {divisionScene} from './compute30-scene.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {motor} from '../src/drives.mjs'
import {earthTick} from '../src/earth.mjs'
import {stockStep} from '../src/chip-store.mjs'
import {maintenanceQuote} from '../src/maintenance.mjs'
import {stopReason} from '../src/playback.mjs'

const copy=w=>JSON.parse(JSON.stringify(w))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
const world=()=>init({tier:'heavy',items:{reactor:1,battery:1,starter:1,rails:1,builder:1,rover:1,processor:3,rack:1}})
const request=(w,job,index=0)=>command(w,'offload',[job,index])
const wait=(w,n)=>advanceTicks(w,n*30)
function identical(w,n){
 const batch=copy(w),normal=copy(w)
 advanceTicks(batch,n)
 for(let i=0;i<n;i++)step(normal)
 advanceTicks(w,31)
 const resumed=restorePower(copy(w))
 advanceTicks(resumed,n-31)
 assert.deepEqual(copy(resumed),copy(batch))
 assert.deepEqual(copy(normal),copy(batch))
 return batch
}
{
 const w=world(),cash=w.credits
 assert.equal(request(w,'image'),'noFrame')
 assert.equal(request(w,'timetable'),'noFlow')
 assert.equal(request(w,'route',3),'unavailable')
 assert.equal(request(w,'route'),'')
 assert.equal(request(w,'design'),'busy')
 near(w.credits,cash-.1075)
 assert.equal(rates(w).packetMbps,10)
 assert.equal(rates(w).compute,0)
 const a=identical(w,242)
 assert.equal(a.offload.results,undefined)
 assert.equal(a.offload.job.phase,'back')
 step(a)
 assert.equal(a.offload.results.route.received,8.1)
 assert.ok(a.offload.results.route.path.length)
 assert.equal(stopReason(a.events,{}),'earthResult')
 assert.ok(rates(a).compute>0)
 assert.equal(request(a,'lean'),'spares')
 a.rovers[0].x+=1
 assert.equal(request(a,'lean'),'stalePlan')
 a.credits=0
 assert.equal(request(a,'route'),'fund')
}
{
 const w=world()
 assert.equal(request(w,'design'),'')
 wait(w,1)
 w.earthHorizon=1;w.span=null
 const left=w.offload.job.left
 wait(w,100)
 assert.equal(w.offload.job.left,left)
 w.earthHorizon=-1
 command(w,'configure',['radio',1,'off'])
 wait(w,90)
 assert.equal(w.offload.job.left,left)
 command(w,'configure',['radio',1,'all'])
 wait(w,20)
 assert.equal(w.offload.results.design.mass,210)
 assert.ok(w.offload.results.design.missing)
 assert.equal(request(w,'image'),'noFrame')
 command(w,'camera',[0])
 assert.equal(request(w,'image'),'')
 wait(w,5)
 assert.ok(w.offload.results.image.pairs>0)
 const cash=w.credits
 assert.equal(request(w,'design'),'')
 assert.equal(request(w,'cancel'),'')
 near(w.credits,cash-.225)
 assert.equal(w.offload.job,undefined)
 w.earthHorizon=1
 assert.equal(request(w,'design'),'noDataLink')
 near(w.credits,cash-.225)
 assert.equal(w.offload.job,undefined)
}
{
 const w=init({tier:'heavy',items:{rover:1,battery:1},realism:{earthOnly:true,radio:true}})
 const before=w.credits
 assert.equal(request(w,'route'),'')
 near(w.credits,before)
 advanceTicks(w,39)
 near(w.credits,before-.1075)
 const rate=rates(w)
 assert.equal(rate.loads.find(l=>l.id==='radio').kw,.1)
 wait(w,5)
 earthTick(w,{at:0,end:0},10)
 for(const {body} of w.downlink.queue)if(body.offload){
  assert.ok(!body.offload.results&&!body.offload.job.packet&&!body.offload.job.answer)
 }
 wait(w,10)
 assert.ok(w.offload.results.route.received)
 assert.equal(w.offload.results.route.received-w.offload.results.route.sent,8.1)
}
{
 const w=init()
 // Already commissioned, measured hopper feed of 200 kg in 600 s.
 const line=lineQuote(w,'rail',[dock,{x:-2.7,y:-15}],{})
 Object.assign(line,{ready:true,received:200,commissioned:0,drive:motor(),probes:line.points,
  carts:[{s:1.35,dir:1,load:0,ice:0,phase:'depart',kwh:0,run:0}]})
 w.lines.push(line)
 wait(w,600)
 assert.equal(request(w,'timetable',line.id),'')
 wait(w,10)
 assert.equal(w.offload.results.timetable.period,300)
 assert.equal(line.mode,'off')
 assert.equal(request(w,'schedule'),'')
 assert.equal(line.mode,'timed')
 assert.equal(line.period,300)
}
{
 const w=world(),job={target:'core',actor:'builder0',action:'decision',part:'field'}
 assert.equal(maintenanceQuote(w,job).seconds,24)
 assert.equal(command(w,'maintain',[job]),'')
 step(w)
 assert.equal(w.equipment.processor,2)
 assert.equal(command(w,'cancelMaintenance'),'')
 assert.equal(w.equipment.processor,3)
 assert.equal(annualChips(w),0)
 for(let i=0;i<2;i++){
  assert.equal(command(w,'maintain',[job]),'')
  wait(w,25)
  assert.equal(annualChips(w),25*(i+1))
 }
 near(w.maintenance.scrap[0].kg,.025)
 assert.equal(w.chipStore.dock.length,1)
 w.chipStore.dock[0].dose=10
 stockStep(w)
 assert.equal(annualChips(w),75)
 assert.equal(w.equipment.processor,0)
}
for(const preset of ['intro','standard','realistic']){
 const w=divisionScene(preset)
 assert.ok(w.metal.thermostat.closed&&origin(w).local>=.11-1e-9)
 assert.equal(w.offload.armed,true)
 assert.equal(annualChips(w),50)
 near(w.offload.linkCost+w.offload.cpuCost,.365004)
 const a=identical(w,180)
 assert.ok(a.offload.outage?.worked)
 assert.equal(a.offload.survived,undefined)
 assert.ok(rates(a).control.rover)
 assert.equal(rates(a).earthMbps,0)
 // Isolate the fourth receipt. A previous contract is a prerequisite,
 // not part of this two-hour operations drill. Do not inject its income.
 a.accounts.paid.deepYear={t:3500,cr:0}
 advanceTicks(a,7200*30-Math.round(a.t*30))
 assert.equal(a.accounts.paid.division,undefined)
 const before=a.credits
 step(a)
 near(a.offload.survived,7200+1/30)
 const reward={intro:420,standard:350,realistic:437.5}[preset]
 assert.deepEqual(a.accounts.paid.division,{t:a.offload.survived,cr:reward})
 near(a.credits,before+reward)
 console.log('Earth control drill',preset,'t',a.t,'Cr',before,'+',reward,'=',a.credits,'kWh',a.kwh)
 wait(a,4)
 near(a.credits,before+reward)
 assert.equal(a.offload.outage,undefined)
 if(preset==='intro')assert.equal(a.delivered,200)
 else assert.ok(a.rovers[0].load>=170)
 for(const ja of [false,true]){
  const ui={D:(en,jp)=>ja?jp:en,button:(key,label)=>key+label}
  const html=divisionHTML(a,ui)
  assert.ok(!/undefined|NaN|Infinity/.test(html))
  assert.ok(html.includes('50 g'))
 }
}
{
 const w=divisionScene('intro','lean')
 assert.equal(annualChips(w),25)
 wait(w,10)
 const {x,y}=w.rovers[0]
 wait(w,120)
 assert.deepEqual([w.rovers[0].x,w.rovers[0].y],[x,y])
 assert.ok(rates(w).control.field&&!rates(w).control.rover)
 assert.ok(rates(w).loads.find(l=>l.id==='heater').kw>0)
 assert.equal(command(w,'switch',['heater','reset']),'')
 step(w)
 assert.equal(rates(w).loads.find(l=>l.id==='heater').fraction,0)
 wait(w,3500)
 assert.equal(w.offload.survived,undefined)
 assert.equal(w.delivered,200)
}
{
 const a=divisionScene()
 command(a,'configure',['field',1,'off'])
 wait(a,10)
 assert.equal(rates(a).control.field,false)
 assert.equal(a.offload.armed,false)
 command(a,'configure',['field',1,'all'])
 a.offload.cards[0].dose=10
 assert.equal(rates(a).control.rover,false)
 assert.ok(rates(a).loads.find(l=>l.id==='heater').fraction)
 assert.equal(request(a,'native'),'')
 assert.ok(rates(a).rovers[0]>0)
 assert.equal(earthQuote('design',4,1,10).ticks,300+39+240+15+39)
}
console.log('PASS paid Earth jobs, service contention, local fallback, all-preset flare, chip ledger and replay')
