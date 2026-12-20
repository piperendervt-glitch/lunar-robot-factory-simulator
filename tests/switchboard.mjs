import assert from 'node:assert/strict'
import {init,advanceTicks,command,request,rates,step,restorePower} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {bill,readPosition,exchangePart} from '../src/machines.mjs'
import {relaySpec} from '../src/element-physics.mjs'
import {newRelay} from '../src/switchboard.mjs'
import {origin} from '../src/contracts.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {dock} from '../src/realism.mjs'
import {maintenanceQuote} from '../src/maintenance.mjs'
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
const cmd=(w,key,...args)=>assert.equal(command(w,key,args),'',key+' '+args)
const clone=w=>restorePower(JSON.parse(JSON.stringify(w)))
const bench=()=>{
 const w=init({tier:'heavy',items:{starter:1,builder:2,rails:1,reactor:1,furnace:1,battery:1}})
 w.equipment.mre=w.equipment.lathe=1
 w.feed=120
 return w
}
function finish(w,test,seconds=300){
 advanceTicks(w,seconds*30,undefined,test)
 assert.ok(test())
}
function mount(w,id){
 cmd(w,'metal',id)
 finish(w,()=>!w.metal.job)
}
function same(w,n){
 const slow=clone(w),fast=clone(w)
 for(let i=0;i<n;i++)step(slow)
 advanceTicks(fast,Math.floor(n/2))
 const saved=clone(fast)
 advanceTicks(saved,n-Math.floor(n/2))
 advanceTicks(w,n)
 assert.deepEqual(clone(slow),clone(w))
 assert.deepEqual(clone(saved),clone(w))
}
{
 const w=bench()
 assert.equal(command(w,'switch',['relay','set']),'missing')
 assert.equal(metalQuote(w,'fitFe').err,'metal')
 const base=origin(w).local
 w.metal.stock.relayFe=1
 cmd(w,'metal','fitFe')
 assert.equal(command(w,'switch',['relay','set']),'busy')
 finish(w,()=>!w.metal.job)
 eq(origin(w).local-base,.11)
 assert.equal(w.metal.stock.relayFe,0)
 cmd(w,'switch','relay','set')
 configure(w,'trip',1,'off')
 advanceTicks(w,60)
 assert.equal(w.metal.interlock.count,0)
 configure(w,'trip',1,'all')
 const initial=rates(w).draw
 step(w)
 eq((initial-rates(w).draw)*1000/30,w.metal.interlock.J)
 w.metal.stock.relayEarth=1
 assert.equal(metalQuote(w,'fitEarth').err,'busy')
 assert.equal(request(w,0,2,1.18),'')
 advanceTicks(w,4)
 assert.equal(rates(w).print,8,'no autonomous trip')
 cmd(w,'switch','relay','arm')
 // Remove station power and all software commands after arming.
 configure(w,'base',1,'off')
 step(w)
 assert.equal(w.metal.interlock.pending,'trip')
 same(w,30)
 assert.equal(w.metal.interlock.closed,false)
 assert.ok(w.accounts.paid.trip)
 eq(w.metal.interlock.J,relaySpec().joules*2)
 assert.equal(rates(w).print,0)
 const p=w.jobs[0].p
 advanceTicks(w,200)
 assert.equal(w.jobs[0].p,p)
 cmd(w,'switch','relay','disarm')
 cmd(w,'switch','relay','set')
 step(w)
 assert.equal(rates(w).print,8)
}
{
 const w=bench()
 w.metal.interlock=newRelay('relayFe',19)
 cmd(w,'switch','relay','cycle')
 same(w,67)
 assert.equal(w.metal.interlock.count,67)
 const r=w.metal.interlock,spec=relaySpec(r.part,r.serial)
 r.count=Math.min(spec.jamAt,spec.life)-2
 advanceTicks(w,15)
 assert.equal(w.metal.interlock.count,Math.min(spec.jamAt,spec.life))
 assert.ok(w.metal.interlock.failure)
 assert.equal(command(w,'switch',['relay','set']),'failed')
 w.metal.stock.relayEarth=1
 mount(w,'fitEarth')
 eq(w.metal.switchScrap,.11)
 assert.equal(w.metal.interlock.count,0)
}
{
 const w=bench()
 w.metal.stock.inverter=1
 mount(w,'fitInverter')
 assert.equal(command(w,'switch',['current',80]),'invalid')
 assert.equal(command(w,'switch',['target','logic']),'invalid')
 cmd(w,'switch','target','furnace')
 advanceTicks(w,10)
 assert.ok(!w.accounts.paid.regulate)
 assert.equal(request(w,0,2,1.18),'')
 configure(w,'furnace',1,'off')
 step(w)
 assert.ok(!w.accounts.paid.regulate)
 configure(w,'furnace',1,'all')
 eq(rates(w).print,5.12)
 same(w,93)
 assert.ok(w.accounts.paid.regulate)
 const a=w.metal.converter
 eq(a.J,a.heat+a.work);eq(a.work,5120*93/30)
 cmd(w,'switch','current',0)
 eq(rates(w).print,0)
}
{
 const w=init({tier:'heavy',items:{rover:1,battery:1,reactor:1},realism:{battery:true}})
 const r=w.rovers[0]
 Object.assign(r,dock,{kwh:.5,spec:{...r.spec,mount:'none'}})
 w.metal.regulator={part:'inverter',current:.05,target:'charge'}
 const bus=rates(w)
 eq(bus.regulated.out,.125)
 same(w,90)
 eq(r.kwh,.5+.125*.9*3/3600)
 eq(w.metal.converter.work,375)
 assert.ok(!w.accounts.paid.regulate)
}
{
 const w=bench()
 w.metal.regulator={part:'inverter',current:.05,target:'motor'}
 w.metal.stock.laminations=w.metal.stock.winding=w.equipment.bearing=1
 cmd(w,'metal','motor')
 finish(w,()=>w.metal.job.stage==='spin',10000)
 const q=rates(w)
 eq(q.metal.use,q.regulated.out)
 eq(q.metal.use,w.metal.job.steps[1].kw*.25)
 same(w,60)
 eq(w.metal.job.p,2/240)
 assert.ok(!w.accounts.paid.regulate)
}
{
 const w=bench(),m=bill('lBuilder',{sensor:'lvdtChip',control:'core'})
 w.metal.builders[1]=m;w.metal.proven.lBuilder=m.local
 m.iron=-.8
 const job={action:'calibrate',actor:'builder0',target:'builder1'}
 assert.equal(maintenanceQuote(w,job).err,'')
 const prior=Math.abs(readPosition(m,w.temp).mm)
 cmd(w,'maintain',job)
 configure(w,'builder0',1,'off')
 advanceTicks(w,60)
 assert.ok(!m.calibration)
 configure(w,'builder0',1,'all')
 finish(w,()=>w.maintenance.count===1)
 assert.ok(Math.abs(readPosition(m,w.temp).mm)<prior)
 m.controlWear=m.wear=1
 assert.equal(exchangePart(m),'chip')
 w.equipment.chip=1
 cmd(w,'maintain',{...job,action:'local',part:'chip'})
 finish(w,()=>w.maintenance.count===2)
 assert.ok(!m.calibration)
 assert.equal(w.equipment.chip,0)
 eq(w.maintenance.scrap.at(-1).kg,.05)
}
{
 const w=bench(),m=bill('lBuilder',{contact:'relayFe'})
 w.metal.builders[1]=m;w.metal.proven.lBuilder=m.local
 assert.equal(request(w,0,2,1.18,'',1),'')
 finish(w,()=>w.jobs[0]?.phase==='grip',12000)
 const input=()=>rates(w).loads.find(l=>l.id==='builder1').kw
 eq(input(),0)
 cmd(w,'contact','builder',1,'set')
 eq(input(),relaySpec().joules*.03)
 step(w)
 eq(input(),.3005)
 assert.ok(rates(w).builder>0)
}
console.log('PASS wired stop, relay life, metered AC delivery, charging, motor and chip service')
