import assert from 'node:assert/strict'
import {init,command,balance,request,step,advanceTicks,PLANT,rates,restorePower} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {firstQuote,presets,outcomes} from '../src/manifest.mjs'
import {roverSpec,roverModel,roverPresets} from '../src/rover.mjs'
import {shippingQuote} from '../src/supply.mjs'
import {estimates} from '../src/timing.mjs'

const close=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const restore=w=>restorePower(JSON.parse(JSON.stringify(w)))
function wait(w,limit,test){
 advanceTicks(w,limit*30,[0,0],test)
 assert.ok(test(),`T+${w.t}: ${test}, ${JSON.stringify(w.rovers)}`)
}

// A first flight with no assembled vehicle. All feed and precision parts
// arrive on this ship. Build three frames and a real conveyor-winder-fab line.
const base=fieldLaunch(init({tier:'heavy',items:{
 reactor:1,sieve:1,furnace:1,rails:1,starter:1,builder:1,parts:1,spares:1,feed:304
}}))
function build(id,h=1,k=''){
 assert.equal(request(base,id,0,h,k),'')
 const j=base.jobs[0]
 wait(base,20000,()=>!base.jobs.length)
 return j.dest.id
}
const i=build(0),j=build(i),k=build(j,.5)
build(k,1,'belt');build(j,1,'coil');build(i,1,'fab')
assert.equal(base.rovers.length,0)
close(base.feed,304-30-30-22-30-45-60)
close(base.spares,230+120-16-41-50)

// Independent mass, packed volume, price (104.5 Cr per 180 kg at Intro)
// and time at 3.5 kW, including the first charge at 90% efficiency.
// MJ = .4 × local kit kg + .2 × imported parts kg + 4 × pack kWh.
// Keep the original 37 builds in addition to the job-specific choices.
// The new splits are 60 + 117, 60 + 138.1 and 85 + 125 kg.
for(const [name,spec,kg,kit,volume,price,seconds] of [
 ['default',roverSpec(),180,60,1.2,104.5,15085.714286],
 ['ice37',roverSpec({size:'large',pack:5.42,mount:'track',area:.6,pmax:800}),248.1,85,1.6,144.03583333,25228.571429],
 ['haul37',roverSpec({size:'large',width:0,cap:300,pack:2.4,pmax:800}),225,85,1.6,130.625,20457.142857],
 ['near',roverPresets.near,177,60,1.2,102.75833333,14228.571429],
 ['ice',roverPresets.ice,198.1,60,1.2,115.00805556,20942.857143],
 ['haul',roverPresets.haul,210,85,1.6,121.91666667,17542.857143],
 ['small',roverSpec({size:'small',mount:'none'}),145.5,45,.9,84.47083333,12257.142857]
]){
 const model=roverModel(spec)
 close(model.mass,kg);close(model.kit,kit);close(model.parts,kg-kit)
 const plan={tier:'heavy',items:{rover:2,battery:1,reactor:1},roverSpec:spec}
 const q=firstQuote(plan.tier,plan.items,{},spec),first=init(plan)
 close(q.mass,1600+2*kg);close(q.volume,2.16+2*volume);close(q.goods,240*.95+2*price)
 close(balance(first).mass+2*kg,q.landed)
 assert.equal(outcomes(plan.items,false,{},spec)[0].ok,!!spec.width)
 assert.deepEqual(first.rovers[1].spec,spec)
 const ship=init(presets.minimum),s=shippingQuote(ship,'medium',{rover:1},null,spec)
 close(s.mass,kg);close(s.volume,volume);close(s.goods,price)
 if(volume>1.5)assert.equal(shippingQuote(ship,'small',{rover:1},null,spec).err,'volume')
 assert.equal(command(ship,'order',['medium',{rover:1},null,null,spec]),'')
 close(ship.credits,s.remaining)
 const landed=restore(ship)
 advanceTicks(landed,PLANT.flight*30);step(landed)
 assert.ok(landed.rovers[0].ramp)
 assert.deepEqual(landed.rovers[0].spec,spec)
 close(landed.accounts.imported-ship.accounts.imported,kg)

 const a=restore(base)
 assert.equal(command(a,'roverSpec',[spec]),'')
 assert.equal(command(a,'assemble',[true]),'')
 assert.equal(rates({...a,spares:kg-kit-.1}).lineKw,0)
 close(rates(a).lineKw,3.5)
 close(estimates(a).assembly,seconds,1e-5)
 step(a)
 assert.equal(command(a,'roverSpec',[roverSpec()]),'busy')
 close(a.spares,base.spares-(kg-kit));close(a.feed,base.feed-kit)
 const w=restore(a)
 wait(w,Math.ceil(seconds)+1,()=>w.rovers.length)
 const r=w.rovers[0]
 assert.deepEqual(r.spec,spec)
 close(w.finish-base.t,seconds,1/30+1e-6)
 close(r.kwh,spec.pack)
 close(r.local,0)
 assert.equal(command(w,'target',[0,'point',null,{x:-1,y:-7.5}],0),'')
 wait(w,80,()=>!r.hold&&!r.goal)
 close(r.y,-7.5,.09)
 assert.equal(command(w,'operate',[0,'cut'],0),spec.width?'':'missing')
 if(spec.width){
  wait(w,180,()=>!r.operation&&!r.lowered&&!r.lift)
  close(r.load,spec.cap)
  assert.equal(command(w,'operate',[0,'unload'],0),'')
  wait(w,180,()=>!r.operation&&!r.unloading&&!r.tipping)
  close(r.load,0)
  close(w.raw,spec.cap)
 }else{
  close(r.load,0)
  const prior=w.feed
  assert.equal(command(w,'order',['medium',{feed:300},null,null]),'')
  assert.equal(command(w,'haul',['once']),'')
  wait(w,Math.ceil(PLANT.flight)+180,()=>r.freight)
  close(r.load,300)
  wait(w,180,()=>!r.freight)
  close(w.feed,prior+300)
 }
 console.log('PASS',name,'rover: first flight, supply, assembly, resume and field use',kg,'kg',w.finish-base.t,'s')
}
