// Interval checks with the live field, wheel controller and power allocator.
import assert from 'node:assert/strict'
import {init,rates,dock,command,advanceTicks,restorePower,tripEstimate,SAVE_VERSION} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {sky} from '../src/physics.mjs'
import {capacity,vehicle,parkedHours,heatCapacity} from '../src/rover.mjs'
import {maintenanceQuote} from '../src/maintenance.mjs'
import {vehicleDetails,tripNote} from '../src/rover-readout.mjs'
import {docked} from '../src/realism.mjs'
import {estimates} from '../src/timing.mjs'
const near=(x,y,e=1e-7)=>assert.ok(Math.abs(x-y)<=e,x+' vs '+y)
const start=(roverSpec={},preset='intro',rover=1)=>fieldLaunch(init({tier:'heavy',
 items:{rover,reactor:1,battery:1,builder:1,spares:1},realism:{preset,remote:false},roverSpec}))
const ice={x:168,y:-244}
const atIce=w=>Object.assign(w.rovers[0],ice,{autoCharge:false})
const run=(w,s,test)=>advanceTicks(w,Math.round(30*s),undefined,test)
const ja=(a,b)=>b,en=a=>a,button=(id,label)=>id+' '+label
const details=(w,D=ja)=>vehicleDetails(w,0,{D,button})
const events=(w,type)=>w.history.filter(o=>o.id==='rover0'&&o.type===type)
for(const [size,heat,empty,bare,hours,damage,board] of [
 ['small',19.1010045761,292.9915947180,292.9914822728,42.0648613522,691698.6,1760168.87],
 ['medium',24.9482508749,292.9907599077,292.9906560865,34.5997122678,629203.533,1601139.13],
 ['large',31.57513001358,292.9904317795,292.9903439976,28.8059697999,607624.933,1546228.63]
]){
 const w=start({size}),r=atIce(w),p=rates(w).lights.rovers[0]
 near(p.surface,78.05912368631)
 near(p.heat,heat);near(p.solar,0)
 near(parkedHours(vehicle(r),r.kwh,p.surface),hours)
 run(w,Math.ceil(hours*3600)+60)
 near(r.kwh,0);near(r.x,168);near(r.y,-244)
 near(events(w,'lowBattery')[0].t,hours*3600*.8,1/30)
 near(events(w,'emptyPack')[0].t,hours*3600,1/30)
 assert.equal(events(w,'lowBattery').length,1)
 assert.match(details(w),/電池は 空です/)
 assert.match(details(w,en),/Battery empty/)
 const off=start({size,heater:false}),a=atIce(off)
 run(off,60)
 near(a.inside,bare);near(a.kwh,1.1998596491);near(rates(off).lights.rovers[0].heat,0)
 const dead=start({size}),b=atIce(dead)
 b.kwh=0
 run(dead,60);near(b.inside,empty)
 run(dead,board+60)
 assert.equal(events(dead,'coldPack').length,1)
 near(events(dead,'coldPack')[0].t,damage,.05)
 near(events(dead,'failure').find(e=>e.detail==='coldBoard').t,board,.05)
 assert.ok(b.coldPack&&b.coldBoard&&capacity(b)===.6)
 assert.equal(rates(dead).rovers[0],0)
 assert.equal(events(dead,'emptyPack').length,0)
}
{
 // A functioning panel and remaining energy cannot bypass a failed board.
 const w=start(),r=w.rovers[0]
 Object.assign(r,{coldBoard:true,coldPack:true,kwh:.5,inside:192,autoCharge:false})
 assert.equal(command(w,'target',[0,'point',null,{x:-1,y:-8}],0),'blocked')
 run(w,40)
 near(r.x,-1);near(r.y,-3.6)
 assert.ok(r.kwh>.5&&r.inside>192&&r.coldBoard)
 assert.equal(rates(w).rovers[0],0)
}
// Identical thermal circuit in all presets. The receiver stays connected
// when the player disables traction. No second receiver on the camera bus.
for(const mode of ['intro','standard','realistic']){
 const w=start({},mode),r=atIce(w)
 run(w,60)
 near(r.kwh,1.19942196051);near(r.inside,293)
 assert.equal(command(w,'configure',['rover0',1,'off']),'')
 run(w,60)
 near(r.kwh,1.19884392102);near(r.inside,293)
 assert.equal(rates(w).rovers[0],0)
}
{
 const w=start({mount:'none'}),r=w.rovers[0]
 Object.assign(r,dock)
 w.tip={x:1,y:0}
 run(w,60)
 near(r.kwh,1.19942196051);near(r.inside,293)
}
{
 const w=start(),r=atIce(w)
 w.camera=0
 run(w,60)
 near(r.kwh,1.2-(60+24.948250875)/57000)
}
for(const [x,y,t,remaining] of [[168,-244,0,.6624232752],[-3,-6,1500000,.6624232752],[-3,-6,0,1.2]]){
 const w=start(),r=w.rovers[0]
 w.t=t;w.sun=sky(t,undefined,w)
 Object.assign(r,{x,y,autoCharge:false})
 const p=rates(w).lights.rovers[0]
 if(remaining===1.2){
  near(p.heat,11.0718763);near(p.solar,218.89314153)
  assert.match(details(w),/減りません/);assert.match(details(w,en),/No drain/)
 }else{
  near(p.solar,0);near(p.heat,24.948250875)
  assert.match(details(w),/34\.6 時間/);assert.match(details(w,en),/34\.6 h/)
 }
 run(w,15.5*3600)
 near(r.kwh,remaining);near(r.inside,293)
 run(w,20.5*3600)
 if(remaining===1.2){
  near(r.kwh,1.2)
  assert.equal(events(w,'lowBattery').length,0)
 }else{
  near(r.kwh,0)
  near(events(w,'emptyPack')[0].t-t,34.5997122678*3600,1/30)
 }
}
{
 const w=start({mount:'none'}),r=w.rovers[0]
 Object.assign(r,dock)
 const load=()=>rates(w).loads.find(l=>l.id==='rover0')
 near(load().kw,.032948250875)
 run(w,3600)
 near(r.kwh,1.2);near(r.inside,293)
 assert.match(details(w),/ドックから給電中は減りません/)
 assert.match(details(w,en),/No drain while the dock supplies power/)
 assert.equal(command(w,'configure',['rover0',1,'off']),'')
 run(w,60)
 near(r.kwh,1.19942196051)
 assert.equal(estimates(w).active.find(a=>a.kind==='chargeRover').seconds,Infinity)
 assert.equal(command(w,'configure',['rover0',1,'all']),'')
 near(load().kw,.532948250875)
 run(w,60)
 near(r.kwh,1.2)
}
{
 const w=start(),r=w.rovers[0]
 Object.assign(r,dock,{kwh:.6})
 assert.equal(command(w,'configure',['rover0',1,'off']),'')
 const clock=estimates(w).active.find(a=>a.kind==='chargeRover')
 near(clock.seconds,.6*3600000/((223.087208085-32.948250875)*.9),1e-4)
}
{
 const w=start(),r=w.rovers[0]
 const e=tripEstimate(w,r,ice)
 assert.ok(e.psr&&e.stay>34&&e.stay<34.61)
 assert.match(tripNote(w,0,ice,ja,()=>e),/永久影.*時間/)
 assert.match(tripNote(w,0,ice,en,()=>e),/permanent shadow.*to empty/)
 assert.match(tripNote(w,0,dock,ja),/給電を受けずに/)
 assert.match(tripNote(w,0,dock,en),/no dock power/)
 Object.assign(r,ice,{kwh:.241})
 run(w,3600,()=>r.retreat==='dock'||!!r.goal)
 assert.equal(events(w,'lowBattery').length,1)
 assert.ok(r.retreat&&r.goal)
 run(w,3600,()=>docked(r))
 assert.ok(docked(r))
}
{
 // Even a 19% helper can respond to the player's explicit call when
 // its own auto-recharge is waiting for the occupied dock.
 const w=start({mount:'none'},'intro',2),[a,b]=w.rovers
 Object.assign(a,{x:-5,y:-5,kwh:.23})
 Object.assign(b,dock,{kwh:0})
 assert.equal(command(w,'configure',['rover1',1,'off']),'')
 run(w,.1)
 assert.equal(a.retreat,'wait')
 const job={actor:'rover0',target:'rover1',action:'jump'}
 assert.equal(command(w,'maintain',[job]),'')
 run(w,40)
 assert.ok(!a.retreat&&a.jumpOut&&b.kwh>0)
 assert.ok(Math.hypot(a.x+5,a.y+5)>1)
}
// In the cold an unheated *charged* pack can also fail. Crossing back
// above the limit doesn't replace it or create a newly charged string.
{
 const w=start({heater:false,pack:2.4}),r=atIce(w)
 r.inside=233.001
 run(w,60)
 assert.ok(r.coldPack);near(r.kwh,1.2,.001)
 Object.assign(r,dock,{inside:250});w.span=null
 run(w,3600)
 near(r.kwh,1.2);assert.equal(events(w,'coldPack').length,1)
 const job={actor:'builder0',target:'rover0',action:'refit'}
 assert.match(details(w),/rescue:0:builder0:refit/)
 near(maintenanceQuote(w,job).spares,6)
 const stock=w.spares
 assert.equal(command(w,'maintain',[job]),'')
 run(w,300,()=>w.maintenance.count===1)
 assert.equal(w.maintenance.count,1)
 near(w.spares,stock-6);near(w.maintenance.scrap.at(-1).kg,6)
 near(capacity(r),2.4);near(r.kwh,1.2)
}
{
 const w=start({mount:'none',pack:5.42},'intro',2),[a,b]=w.rovers
 Object.assign(b,{x:2,y:-6,kwh:0,coldPack:true,coldBoard:true,inside:192,autoCharge:false})
 const job={actor:'rover0',target:'rover1',action:'refit'}
 const stock=w.spares
 near(maintenanceQuote(w,job).spares,15.55)
 w.spares=0;assert.equal(command(w,'maintain',[job]),'spares')
 w.spares=stock;assert.equal(command(w,'maintain',[job]),'')
 run(w,18000,()=>w.maintenance.count===1)
 assert.equal(w.maintenance.count,1)
 assert.ok(!b.coldPack&&!b.coldBoard&&b.inside>=234)
 near(b.kwh,0);near(capacity(b),5.42)
 assert.ok(a.kwh<5.42-42*vehicle(b).mass*900/3600000)
 near(w.spares,stock-15.55);near(w.maintenance.scrap.at(-1).kg,15.55)
}
{
 const w=start({pack:2.4,size:'small',heater:false}),r=atIce(w)
 r.kwh=.76;run(w,17)
 const old=JSON.parse(JSON.stringify(w))
 old.v=32;delete old.rovers[0].inside
 const migrated=restorePower(old)
 assert.equal(SAVE_VERSION,40);assert.equal(migrated.v,40)
 assert.equal(migrated.span,null)
 const b=migrated.rovers[0]
 near(b.kwh,r.kwh);assert.equal(b.autoCharge,false);near(b.inside,293)
 assert.deepEqual(b.spec,r.spec)
 const copy=restorePower(JSON.parse(JSON.stringify(w)))
 run(w,4000)
 for(const s of [11,97,1812,2080])run(copy,s)
 assert.deepEqual(copy.rovers,w.rovers);assert.deepEqual(copy.history,w.history)
}
// One pack cannot heat a chassis from 180 to 234 K. The helper keeps the
// charge for the way home, refills at the dock and carries on.
{
 const heat=()=>{
  const w=start({mount:'none'},'intro',2),[a,b]=w.rovers
  Object.assign(b,{x:2,y:-6,kwh:0,coldPack:true,coldBoard:true,inside:180,autoCharge:false})
  assert.equal(command(w,'maintain',[{actor:'rover0',target:'rover1',action:'refit'}]),'')
  return [w,a,b]
 }
 const [w,a,b]=heat(),C=156600,visits=[]
 near(heatCapacity(b),C,1e-6)
 let low=a.kwh,phase='',begun
 run(w,86400,()=>{
  const j=w.maintenance.active
  low=Math.min(low,a.kwh)
  if(j?.phase!==phase){
   if(phase==='warm')visits.push([w.t-begun.t,b.inside-begun.inside,a.kwh])
   begun={t:w.t,inside:b.inside};phase=j?.phase
  }
  return w.maintenance.count===1
 })
 assert.equal(w.maintenance.count,1);assert.ok(!b.coldPack&&!b.coldBoard)
 // 54 K at about 17 K a visit takes four. 500 W for 1.51 h is 2.7 MJ, of
 // which the hull loses under two percent on the way.
 assert.equal(visits.length,4)
 for(const [s,rise,left] of visits.slice(0,3)){
  near(s,1.51*3600,60);near(rise,500*s/C,.35);near(left,.24,.011)
 }
 assert.ok(low>.228&&a.kwh>.24)
 // The same work in uneven steps and through a save in every stage.
 let [x]=heat(),saved=new Set
 for(const s of [97,1811,4003,2080,5003,977]){
  for(let k=0;k<4&&!x.maintenance.count;k++){
   run(x,s,()=>x.maintenance.count===1)
   saved.add(x.maintenance.active?.phase)
   x=restorePower(JSON.parse(JSON.stringify(x)))
  }
 }
 assert.ok(saved.has('warm')&&saved.has('topup'))
 near(x.t,w.t,1e-6);near(x.rovers[0].kwh,a.kwh);near(x.rovers[1].inside,b.inside)
}
{
 // Another vehicle on the dock. The heating rests until it has left.
 const w=start({mount:'none'},'intro',3),[a,b,c]=w.rovers
 Object.assign(b,{x:2,y:-6,kwh:0,coldPack:true,inside:200,autoCharge:false})
 Object.assign(c,{x:-6,y:-6,standby:true})
 const job={actor:'rover0',target:'rover1',action:'refit'}
 assert.equal(command(w,'maintain',[job]),'')
 run(w,600);assert.equal(w.maintenance.active.phase,'warm')
 Object.assign(c,dock)
 run(w,7200,()=>w.maintenance.active.waiting)
 const inside=b.inside,kwh=a.kwh
 run(w,900)
 assert.ok(w.maintenance.active.waiting&&b.inside<inside&&a.kwh<kwh)
 Object.assign(c,{x:-6,y:-6})
 run(w,120);assert.equal(w.maintenance.active.phase,'topup')
 // A chassis that is no warmer after two visits in a row is given up.
 for(let n=0;n<3;n++){
  run(w,20000,()=>w.maintenance.active?.phase==='warm'||!w.maintenance.active)
  if(!w.maintenance.active)break
  run(w,20000,()=>w.maintenance.active.phase==='topup')
  b.inside=150
 }
 assert.ok(!w.maintenance.active&&!w.maintenance.count&&b.coldPack&&!b.serviced)
 assert.equal(w.history.findLast(e=>e.type==='maintenanceBlocked').detail,'warmth')
 // A save made while the old rule had flattened the helper frees both.
 Object.assign(a,{x:dock.x,y:dock.y,kwh:1.2,load:0});delete a.tools
 w.span=null
 assert.equal(command(w,'maintain',[job]),'')
 run(w,900,()=>w.maintenance.active?.phase==='warm')
 delete w.maintenance.active.reserve;a.kwh=0;w.span=null
 run(w,120)
 assert.ok(!w.maintenance.active&&!a.service&&!b.serviced)
}
{
 // At the dock the base supplies the heat and the pack is not used.
 const w=start({mount:'none'},'intro',2),[a,b]=w.rovers
 Object.assign(b,{x:dock.x,y:dock.y-1.5,kwh:0,coldPack:true,inside:180,autoCharge:false})
 assert.equal(command(w,'maintain',[{actor:'rover0',target:'rover1',action:'refit'}]),'')
 run(w,86400,()=>w.maintenance.count===1)
 assert.equal(w.maintenance.count,1);assert.ok(a.kwh>1.19)
}
{
 // A lead ends before it flattens the vehicle that brought it.
 const w=start({mount:'none',pack:5.42},'intro',2),[a,b]=w.rovers
 a.kwh=.4;Object.assign(b,{x:2,y:-6,kwh:0,autoCharge:false})
 assert.equal(command(w,'maintain',[{actor:'rover0',target:'rover1',action:'jump'}]),'')
 run(w,7200,()=>w.maintenance.count===1)
 assert.equal(w.maintenance.count,1)
 near(a.kwh,.195,.01);assert.ok(b.kwh>.1)
}
console.log('PASS 38 parked survival, cooling, retreat, refit in several visits, forecasts and v32 migration')
