import assert from 'node:assert/strict'
import {init,rates,dock,command,step,advanceTicks,restorePower,target,tripEstimate} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {sky,wheel,MOON} from '../src/physics.mjs'
import {deckGround} from '../src/building-space.mjs'
import {vehicle,roverSpec,roverPreview,roverPresets} from '../src/rover.mjs'
import {roverSolar} from '../src/rover-field.mjs'
import {roadSoil} from '../src/traverse.mjs'
import {ICE_BASIN,roadFactor,ground,STRIDE} from '../src/terrain.mjs'
import {docked} from '../src/realism.mjs'

const close=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y)
const start=(roverSpec={},rover=1,preset='intro')=>fieldLaunch(init({tier:'heavy',items:{rover,reactor:1,battery:1},
 realism:{preset,battery:false,remote:false},roverSpec}))
const roundTrip=w=>restorePower(JSON.parse(JSON.stringify(w)))
const wait=(w,t,done)=>{
 advanceTicks(w,30*t,undefined,done)
 assert.ok(done(),JSON.stringify({t:w.t,done:String(done),r:w.rovers}))
}
for(const preset of ['intro','standard','realistic']){
 const w=start({mount:'none'},1,preset),r=w.rovers[0]
 assert.equal(w.realism.battery,true)
 r.kwh=0
 assert.ok(target(w,0,'point',null,{x:3,y:-5}))
 advanceTicks(w,1800)
 close(r.x,-1);close(r.y,-3.6);close(r.kwh,0)
 assert.equal(rates(w).loads.find(o=>o.id==='rover0').kw,0)
 Object.assign(r,dock,{goal:null,path:null})
 w.span=null
 advanceTicks(w,1800)
 close(r.kwh,.0075)
}
for(const [mount,watts,stored] of [['side',223.02619,.302851169],['top',3.15023,.299477228],['track',163.32,.301835576]]){
 // Unmodified landing attitude, one minute at the actual pole. Integrate
 // the two sampled powers independently (first drive tick + parked span).
 const w=start({mount}),r=w.rovers[0]
 r.kwh=.3
 step(w)
 const first=r.solar
 advanceTicks(w,1799)
 close(r.solar,watts,1e-4);close(r.kwh,stored)
 const net=(first+1799*r.solar)/1800-(mount==='track'?8:0)-8-24.948250875
 close(r.kwh,.3+(net<0?net/.95:net*.9)/60000)
 const dirty=roverSolar(w,{...r,dust:{front:1,rear:1}},w.sun)
 close(dirty,roverSolar(w,r,w.sun)/Math.E)
 const dark=start({mount}),b=dark.rovers[0]
 Object.assign(b,ICE_BASIN,{kwh:.3})
 advanceTicks(dark,30*3600)
 close(b.kwh,.3-.032948250875/.95);close(b.solar,0)
 for(const t of [1,200000,1500000])close(roverSolar(dark,b,sky(t,undefined,dark)),0)
 assert.equal(roverSolar(w,r,sky(1500000,undefined,w)),0)
}
for(const pack of [.6,1.2,2.4]){
 const w=start({pack,mount:'none',heater:false}),r=w.rovers[0]
 assert.equal(command(w,'camera',[0]),'')
 const ticks=30*3600*pack*1000*.95/60
 advanceTicks(w,Math.round(ticks)-30)
 close(r.kwh,60/(.95*3.6e6))
 advanceTicks(w,31)
 assert.equal(r.kwh,0)
 assert.equal(w.history.filter(e=>e.type==='lowBattery'&&e.id==='rover0').length,1)
 assert.equal(rates(w).camera,0)
}
// Surveyed 10 cm nodes defining a controlled slope under all six tyres.
// Five seconds of commanded drive from rest. Test both sides of the
// theoretical traction limit, without invoking automatic route selection.
for(const size of ['small','medium','large']){
 const spec=roverSpec({size}),preview=roverPreview(spec)
 for(const q of [0,preview.grade-.03,preview.grade+.03]){
  const w=start(spec),r=w.rovers[0]
  Object.assign(r,{x:-40,y:-50,load:spec.cap,a:0})
  for(let i=-430;i<=-300;i++)for(let j=-510;j<=-490;j++)
   w.terrain.dz[i+j*STRIDE]=(i/10+40)*q-ground(i/10,j/10)
  w.terrain.rev++
  advanceTicks(w,150,[1,0])
  const m=vehicle(r),W=(m.mass+spec.cap)*MOON.g/(6*Math.hypot(1,q))
  const rolling=wheel(W,1,m.D,m.b)
  close(r.sink,rolling.z,1e-8)
  if(!q){
   close(r.v,preview.speed,.04)
   close(r.sink,preview.sink)
  }else if(q<preview.grade)assert.ok(r.v>.1&&r.x> -39.6)
  else assert.ok(r.x< -39.9&&r.pull<6*(rolling.Rc+q*W))
 }
}
for(const size of ['small','medium','large']){
 const w=start({size,mount:'none',heater:false,lamps:false}),r=w.rovers[0],m=vehicle(r)
 const home={x:2,y:-6},far={x:2,y:-22}
 Object.assign(r,home,{a:-Math.PI/2})
 const q=tripEstimate(w,r,far)
 assert.ok(q.distance>=16&&Number.isFinite(q.out+q.back))
 let joules=0
 for(const [point,load] of [[far,0],[home,m.cap]]){
  // Test mass supplied as ballast at the turn. Integrate each mechanical
  // tick from measured wheel force, rim speed and controller draw.
  r.load=load
  assert.ok(target(w,0,'point',null,point))
  let n=0
  while(r.goal||r.v||r.w){
   assert.ok(++n<6000)
   const force=r.pull||0
   joules+=(60+Math.max(0,r.w*force)/.8)/30
   const x=r.x,y=r.y,soil=roadSoil(roadFactor(w,x,y))
   step(w)
   if(!r.goal)continue
   const dx=.3*Math.cos(r.a),dy=.3*Math.sin(r.a)
   const grade=(deckGround(x+dx,y+dy,w)-deckGround(x-dx,y-dy,w))/.6
   const W=(m.mass+load)*MOON.g/6/Math.hypot(1,grade)
   const c=wheel(W,r.slip,m.D,m.b,soil)
   close(c.z,r.sink);close(c.H*6,r.pull)
  }
  assert.ok(!r.stalled)
 }
 const wh=1000*(m.pack-r.kwh)
 close(wh,joules/(3600*.95),1e-6)
 console.log('PASS loaded return',size,'drive estimate Wh',q.out+q.back,'measured Wh',wh)
}
{
 const w=start(),r=w.rovers[0]
 r.kwh=.401
 w.v=31;w.realism.battery=false
 delete r.spec;delete r.autoCharge;delete r.solar;delete w.plan.roverSpec;delete w.roverSpec
 const a=roundTrip(w),b=roundTrip(a)
 assert.equal(a.v,37);assert.equal(a.realism.battery,true)
 assert.deepEqual(a.rovers[0].spec,roverSpec())
 close(a.rovers[0].kwh,.401)
 assert.equal(a.rovers[0].autoCharge,true)
 assert.equal(a.plan.landed,w.plan.landed)
 for(const o of [a,b])assert.ok(target(o,0,'point',null,{x:-1,y:-10}))
 advanceTicks(a,1200)
 for(let i=0;i<1200;i++)step(b)
 assert.deepEqual(a,b)
 delete r.kwh
 close(roundTrip(w).rovers[0].kwh,1.2)
}
// At 25%, a 600 Wh rover has enough for the outbound leg but not
// the loaded return. Replaying a route checks this before the 20% alert.
for(const enabled of [true,false]){
 const w=start({pack:.6,mount:'none'}),r=w.rovers[0],p={x:0,y:-2100}
 r.kwh=.15
 const forecast=tripEstimate(w,r,p)
 assert.ok(forecast.short&&!forecast.stranded)
 w.teaching={run:{i:0,pc:0,laps:0,repeat:false},tape:[{op:'move',...p,path:[]}],laps:0}
 assert.equal(command(w,'autoCharge',[0,enabled]),'')
 step(w);step(w)
 assert.ok(!r.lowBattery&&r.kwh>.12)
 if(enabled){
  assert.equal(r.retreat,'dock')
  assert.equal(r.pausedTrip.goal.y,p.y)
  assert.equal(r.goal.y,dock.y)
 }else{
  assert.ok(!r.retreat)
  assert.equal(r.goal.y,p.y)
 }
}
function playback(enabled){
 const w=start({mount:'none'}),r=w.rovers[0]
 r.kwh=.235
 w.teaching={run:{i:0,pc:0,laps:0,repeat:false},tape:[{op:'move',x:-1,y:-6,path:[]}],laps:0}
 assert.equal(command(w,'autoCharge',[0,enabled]),'')
 step(w)
 return w
}
{
 const w=playback(true),r=w.rovers[0]
 assert.equal(r.retreat,'dock')
 wait(w,60,()=>r.retreat==='wait')
 assert.ok(docked(r))
 const copy=roundTrip(w)
 for(const o of [w,copy])wait(o,7200,()=>!o.teaching.run)
 assert.deepEqual(w,copy)
 assert.equal(w.teaching.last.reason,'done')
 assert.ok(r.kwh>.95&&Math.abs(r.y+6)<.08)
 const manual=playback(false)
 assert.ok(!manual.rovers[0].retreat)
 wait(manual,60,()=>!manual.teaching.run)
 assert.ok(manual.rovers[0].kwh<.235)
}
{
 // The dock is occupied. Move a poorly oriented rover to a reachable
 // lit position, then verify an actual net increase while waiting.
 const w=start({},2),[a,r]=w.rovers
 Object.assign(a,dock)
 Object.assign(r,{x:4,y:-9,a:1.05,kwh:.23})
 w.teaching={run:{i:1,pc:0,laps:0,repeat:false},tape:[{op:'move',x:2,y:-4,path:[]}],laps:0}
 assert.ok(rates(w).lights.rovers[1].solar<1)
 step(w)
 assert.equal(r.retreat,'sun')
 advanceTicks(w,6000)
 assert.equal(r.retreat,'wait')
 assert.ok(r.kwh>.23&&r.solar>200&&r.y< -10&&!docked(r))
}
{
 // Simulate an occupied intake and a loaded freighter waiting for it.
 const w=start({mount:'none'},2),[a,b]=w.rovers
 w.landers.push({tier:'small',items:{},x:1.5,y:-15})
 Object.assign(a,dock)
 Object.assign(b,{x:1.5,y:-5,kwh:.239,freight:{feed:1},load:1,waitDock:{index:0}})
 advanceTicks(w,30*86400)
 assert.equal(b.retreat,'wait')
 close(b.kwh,0)
 assert.ok(w.events.includes('emptyPack'))
 assert.equal(command(w,'maintain',[{action:'jump',actor:'rover0',target:'rover1'}],0),'')
 wait(w,3000,()=>w.maintenance.count===1)
 assert.ok(target(w,0,'point',null,{x:-7,y:-3.5}))
 wait(w,120,()=>!b.freight)
 assert.equal(b.load,0);assert.ok(b.kwh>0)
}
{
 const w=start({mount:'none'},2),[a,b]=w.rovers
 Object.assign(b,{x:1.5,y:-5,kwh:0})
 assert.equal(command(w,'maintain',[{action:'jump',actor:'rover0',target:'rover1'}],0),'')
 wait(w,120,()=>b.jumpIn===0)
 const lost=(293-b.inside)*vehicle(b).mass*900
 assert.ok(lost>0)
 wait(w,2700,()=>w.maintenance.count===1)
 // The donor supplies 0.30 kWh. The patient reheats after contact
 // and consumes the standby load for all but the first empty tick.
 const joules=lost+24.948250875*2400+8*(2400-1/30)
 close(b.inside,293)
 close(b.kwh,.3-joules/(.95*3.6e6),1e-6)
 assert.ok(a.kwh<1.2-.3/(.9*.95))
 assert.ok(target(w,1,'point',null,{x:2,y:-7}))
 wait(w,60,()=>!b.goal)
 assert.ok(!b.stalled&&b.y< -6)
}
{
 // An Earth-built second vehicle arrives on the ramp with its own spec.
 // Reuse a sampled movement from 01. No manual edits to either vehicle.
 const w=start({size:'small',mount:'none'})
 const issue=(cmd,...args)=>assert.equal(command(w,cmd,args),'')
 issue('teach','record0')
 issue('target',0,'point',null,{x:-1,y:-8})
 wait(w,60,()=>!w.rovers[0].goal)
 step(w)
 issue('teach','savePath')
 issue('target',0,'point',null,{x:-7,y:-4})
 wait(w,60,()=>!w.rovers[0].goal)
 issue('order','medium',{rover:1},null,null,roverPresets.ice)
 issue('haul','once')
 wait(w,300000,()=>w.rovers[1]&&!w.rovers[1].ramp)
 const resumed=roundTrip(w),[a,b]=resumed.rovers
 assert.equal(a.spec.cap,150);assert.equal(a.spec.pack,1.2)
 assert.deepEqual(b.spec,roverPresets.ice)
 assert.equal(command(resumed,'teach',['once1'],1),'')
 wait(resumed,240,()=>!resumed.teaching.run)
 assert.equal(resumed.teaching.last.reason,'done')
 assert.ok(Math.hypot(b.x+1,b.y+8)<.16)
 assert.ok(!a.solar&&b.solar>0)
}
console.log('PASS 37 onboard energy, real Sun, dark endurance, automatic and manual routing, dock queue, rescue and migration')
