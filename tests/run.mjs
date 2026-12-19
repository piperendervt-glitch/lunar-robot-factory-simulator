import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {init,step,advanceTicks,quote,route,balance,loads,cell,shoes,request,remove,order,target,survey,DT,ground,specs,frameMass,ROVER,PLANT} from '../src/sim.mjs'
import * as P from '../src/physics.mjs'
import {HATCH_AREA,HINGE,LINER,hatchBeam} from '../src/hatch.mjs'
import {model} from '../src/assemblies.mjs'
import {mount,shellRadius} from '../src/launcher.mjs'
import {Box3,Triangle,Vector3,PlaneGeometry,Mesh,Group,ShaderLib} from 'three'
import {applyVisibility,bakeVisibility} from '../src/visibility.mjs'
import {indirectShader} from '../src/surface.mjs'
import {foundation,grade,salvage,retreat,deckTilt,compaction,terrainNodes} from '../src/sim.mjs'
import {pressureNodes,excavate} from '../src/terrain.mjs'
import {stain,supplyReach} from '../src/deposition.mjs'
import {compare} from '../validation/compare.mjs'
import {outlook,restorePower,flights,freight,freightBatch,shippingQuote,roverSlots,deposit} from '../src/sim.mjs'
import {rates,configure,START_CARGO,MANIFEST} from '../src/power.mjs'
import {mirrorBeam} from '../src/solar.mjs'
import {presets} from '../src/manifest.mjs'
await import('./physics.mjs')
await import('./first-flight.mjs')
await import('./first-plan.mjs')
await import('./first-supply.mjs')
await import('./projection.mjs')
await import('./timing.mjs')
await import('./clock.mjs')
let n=0
const ok=(condition,title)=>{assert.ok(condition,title);console.log('PASS '+(++n)+'  '+title)}
{
 // With the keel upright, +X on the ship runs up the stack. Allow 22 cm
 // for skin, ribs and faceting. Bound the octant struts by the inscribed
 // radius of the adapter's 40-sided bore, excluding the mating taper.
 const ship=model('lander-closed'),v=new Vector3()
 let shell=Infinity,adapter=Infinity,deck=Infinity
 for(const part of ship.meshes){
  const p=part.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(part.matrixWorld)
   const r=Math.hypot(v.y,v.z-1.61),z=mount.seat+v.x-mount.shoulder
   if(z<mount.seat-.026)adapter=Math.min(adapter,mount.throat*Math.cos(Math.PI/40)-r)
   deck=Math.min(deck,z-mount.deck)
   shell=Math.min(shell,shellRadius(z)-.22-r)
  }
 }
 ok(shell>.36&&adapter>.03&&deck>.499,'stowed lander clears shell ribs, adapter and upper stage deck')
}
{
 // A vertical plate sees unobstructed sky but very little ground just above
 // the centre of a large horizontal baffle. Remove the baffle for a control.
 const probe=new Mesh(new PlaneGeometry(.05,.05).toNonIndexed()),root=new Group()
 probe.rotation.x=Math.PI/2
 probe.position.z=.06
 root.add(probe)
 const clear=bakeVisibility(root,128)
 const baffle=new Mesh(new PlaneGeometry(2,2).toNonIndexed())
 root.add(baffle)
 const covered=bakeVisibility(root,128)
 assert.deepEqual(bakeVisibility(root,128),covered)
 applyVisibility([probe,baffle],covered)
 const a=probe.geometry.attributes.visibility
 ok(clear.every(v=>v===255)&&a.count===6&&a.getY(0)<.16&&a.getX(0)>.35&&a.getX(0)<.7,
    'fixed angular samples distinguish ambient and lower-hemisphere visibility')
 const shader=indirectShader(ShaderLib.standard.fragmentShader)
 ok(shader.includes('access.x * getAmbientLightIrradiance')&&shader.includes('access.y * getHemisphereLightIrradiance')&&
    shader.includes('UNROLLED_LOOP_INDEX == 1')&&shader.includes('radiance*=access.y')&&!shader.includes('reflectedLight.directDiffuse *='),
    'only indirect illumination and the second directional light (Earth) receive the bake')
}
function run(w,s){advanceTicks(w,Math.round(s/DT))}
function until(w,test,max=900){
 if(test())return 0
 const ticks=advanceTicks(w,Math.round(max/DT),[0,0],test)
 assert.ok(ticks<max/DT&&test(),`timeout after ${max} s waiting for ${test}`)
 return ticks*DT
}
// 1.5 MJ/kg divided by 8 kW gives 187.5 s/kg for an unthrottled print.
const printSeconds=kg=>187.5*kg
function build(w,a,d=0,h=1,k=''){
 let msg=request(w,a,d,h,k)
 assert.equal(msg,'',JSON.stringify({msg,a,d,h,k}))
 const {dest,cost}=w.jobs.at(-1)
 // The three-AI test below can demand over twice its available 10 kW.
 until(w,()=>!w.jobs.length,3*printSeconds(cost)+900)
 return dest.id
}
// A manual haul ends when the rover unloads. Sieving is a separate operation.
function haul(w,replan=false){
 const r=w.rovers[0]
 assert.ok(target(w,0));until(w,()=>r.dig);until(w,()=>!r.dig)
 const kg=r.load;assert.ok(kg>0)
 target(w,0,'dock');until(w,()=>!r.load||(replan&&r.stalled))
 if(replan&&r.stalled){
  // A deep cut after days of mining can strand the rover on its first
  // return route. Let it roll to rest and plan again from the new position.
  until(w,()=>!r.v&&!r.w)
  target(w,0,'dock');until(w,()=>!r.load)
 }
 return kg
}
function collect(w){
 const before=w.feed,kg=haul(w)
 until(w,()=>!w.raw,4000+1)
 assert.ok(Math.abs(w.feed-before-kg*PLANT.yield)<1e-6)
 return kg
}
const stock=(w,kg)=>{while(w.feed<kg)collect(w)}
let w=init()
ok(w.rovers.length===1&&w.sites.length===3&&w.feed===0,'opening inventory')
ok(request(w,0)==='stock'&&!w.jobs.length,'no free print')
let r=w.rovers[0],peak=0,slip=0
target(w,0);let trip=until(w,()=>{peak=Math.max(peak,r.v);return r.dig}),dug=until(w,()=>!r.dig)
ok(peak>.9&&peak<ROVER.vmax&&trip>2,'rover accelerates through wheel slip and stays under rim speed')
// Scoop 0.6 m x 0.15 m at 0.15 m/s in 1500 kg/m3 soil is 20.25 kg/s, so 200 kg takes 9.9 s.
ok(Math.abs(dug-ROVER.cap/20.25)<.2&&Math.abs(r.load-200)<1e-6,'bin fills at the scoop cutting rate')
target(w,0,'dock');until(w,()=>{slip=Math.max(slip,r.slip);return !r.load})
ok(r.sink>.0104&&r.sink<.0107&&slip>.1,'empty rover sinks 10.5 mm and a loaded one needs slip to move')
// 200 kg × 30 kJ/kg / 1.5 kW = 4,000 s (formerly 6.67 s).
let sieved=until(w,()=>!w.raw,4000+1)
ok(Math.abs(w.feed-100)<1e-6&&Math.abs(sieved-4000)<=DT,'sieve keeps half of a 200 kg load in 4,000 s')
stock(w,frameMass(1)*2+frameMass(.5))
let first=build(w,0),second=build(w,first)
const ridge=quote(w,second,0,1)
ok(ridge.warnings.includes('soil')&&ridge.err==='','a player with feed may accept the ridge warning')
ok(quote({...w,feed:0},second,0,1).err==='stock','a terrain warning does not bypass a stock shortage')
let third=build(w,second,0,.5)
ok(w.cells.length===4&&w.cells.every(c=>c.z===1.18),'short frame maintains datum')
ok(remove(w,first)==='bridge','prevent stranded branch')
ok(quote(w,first,0,1,'hotel').err==='lock','free-build lock')
stock(w,specs.belt.print+specs.coil.print+specs.fab.print+PLANT.kit)
build(w,third,0,1,'belt');build(w,second,0,1,'coil')
// 60 kg × 0.8 MJ/kg / 3.5 kW = 13,714.286 s (formerly 22.9 s).
// Count from the first tick doing assembly, after printing the 60 kg machine.
assert.equal(request(w,first,0,1,'fab'),'')
until(w,()=>w.progress>0,printSeconds(60)+900)
let made=DT+until(w,()=>w.free,13715)
until(w,()=>!w.jobs.length)
ok(w.made===1&&w.rovers.length===2&&w.credits>=125&&Math.abs(made-48000/3.5)<=DT,'end-to-end tutorial from empty inventory, assembly paced by line power')
let units=w.delivered;run(w,60)
ok(w.delivered>units,'new collector automatically retrieves material')
ok(!route(w,second),'equipment blocks transit')
ok(order(w,'small',{core:2})===''&&order(w,'large',{feed:100})==='busy','budget and supply lane reservations')
run(w,PLANT.flight-1);ok(w.cores===1&&w.order&&Math.abs(w.order.left-1)<1e-6,'cargo is still in transit one second before touchdown')
run(w,1);ok(w.cores===1&&!w.order&&w.landers[0].items.core===2,'touchdown on the first tick after the orbital flight time leaves cores aboard')
until(w,()=>w.cores===3,180)
ok(w.landers[0].items.core===0,'a collector returns both cores after the tutorial')
stock(w,4*30+22+specs.mine.print+specs.driver.print)
let c1=build(w,0,2),c2=build(w,c1,0),c3=build(w,c2,0)
let c4=build(w,c3,0,.5)
build(w,c4,0,1,'mine')
// Only post-installation loads enter the degasser. The automatic rover may
// have stalled during the three-day wait. At 0.04 kg/s alongside a 0.05 kg/s
// sieve, 300 kg gives at least 240 kg to degas. The actual grade
// of these loads must supply enough He-3 to launch one canister.
while(w.fresh<300){haul(w,true);until(w,()=>!r.v&&!r.w)}
build(w,c3,0,1,'driver')
// 0.5 × 5 kg × (2,376 m/s)^2 / 0.5 / 8 kW = 3,528.36 s before throttling.
until(w,()=>w.sent>=1,2*3528.36)
// 2 mg of He-3 is 1170 MJ of fusion heat, 162.5 kWh of electricity at 50 %.
ok(Math.abs(w.energy-162.5*w.sent)<.01&&w.score===50*w.made+163*w.sent&&w.last>0,'He-3 chain: regolith mass to launch energy to delivered kWh')
stock(w,38+22)
let c5=build(w,c2,4,1.5),c6=build(w,c5,3,.5)
ok(route(w,c6)?.includes(c5)&&cell(w,c6).z-cell(w,c6).h-cell(w,first).z>.74,'use a roof over a blocked machine')
ok(remove(w,c5)==='bridge'&&remove(w,c6)==='','release only a detachable frame')
let before=w.feed;ok(remove(w,c3)===''&&Math.abs(w.feed-before-specs.driver.print)<1e-9&&w.cores===3,'recover precision cores and print mass')
let s=init();s.feed=5000
ok(request(s,0,0)===''&&request(s,0,0)==='taken','the second builder cannot double-book a target')
ok(request(s,0,2)===''&&s.jobs[1].who!==s.jobs[0].who,'staged second job and alternate builder')
// Two 30 kg frames need 11,250 s in one furnace. Retain the 90 s travel allowance.
run(s,2);let save=JSON.parse(JSON.stringify(s));run(s,11250+90);run(save,11250+90)
assert.deepEqual(save,s);ok(s.cells.length===3&&!s.jobs.length,'save/resume determinism, including active reservations')
ok(quote(s,0,1).err==='ship','hull exclusion')
let id=build(s,s.cells[1].id,4,1.5)
for(let i=0;i<9;i++)id=build(s,id,0,1)
// The first frame hangs 18 cm clear. Root at x=.5: (30+38)*.5+30*(1.5+...+9.5) = 1519 kg m.
ok(Math.abs(loads(s).stress-1519*1.624/3600)<.001,'cantilever root moment matches the hand sum')
let tilt=balance(s);ok(tilt.ok&&tilt.pitch>0&&tilt.pitch<.01,'east overhang settles the pads towards the load')
// A tenth extension and carriage at the anchor exceed 3600 N m.
ok(quote(s,id,0,1).warnings.includes('load')&&request(s,id,0,1)==='','overload is advisory')
until(s,()=>s.debris.length>0,printSeconds(30)+900)
ok(s.broken.length&&s.lost.length===1&&s.cells.length===2,'a moving load breaks the unsupported branch, taking the carriage with it')
let dropped=s.debris[2],z0=dropped.z,v0=dropped.vz
save=JSON.parse(JSON.stringify(s));run(s,.3)
ok(!dropped.landed&&Math.abs(dropped.z-z0-.3*v0+.045*P.MOON.g)<1e-9,'falling frame follows lunar free fall')
run(s,3);run(save,3.3);assert.deepEqual(s,save)
ok(s.debris.every(d=>d.landed),'deterministic impact and persistence on the ground')
const pick=s.debris[0],feed=s.feed
ok(salvage(s,pick.id)===''&&s.feed===feed,'recovery dispatches the surviving builder')
until(s,()=>!s.jobs.length)
ok(!s.debris.includes(pick)&&s.feed===feed+pick.cost,'only a returned frame yields feed')
let y=init();y.feed=5000;y.free=true;y.cores=20;y.store=1
let a=build(y,0,3),b=build(y,a,0),c=build(y,0,2),p=build(y,c,0)
build(y,b,0,1,'ai');build(y,a,0,1,'ai');build(y,p,0,1,'ai')
// Keep the former energy integration windows of 20 × 600 and 30 × 600 s.
run(y,12000);ok(y.store<.001&&y.grid<1&&y.draw>12,'12 kW of compute on a 10 kW supply empties storage and browns out')
build(y,c,0,1,'reactor')
run(y,18000);ok(y.store>5&&y.grid===1,'a second fission unit restores the bus')
// Day and night: tracking arrays follow the Sun, the ground follows its radiative balance.
let d=init();d.feed=5000;d.free=true;d.cores=9
let e=build(d,0,3);build(d,e,0,1,'solar')
let gain=d.gen-PLANT.firm;ok(Math.abs(gain-6*.3*1.361)<.01,'6 m2 array gives 2.45 kW in full Sun')
// Noon at 552,806.68 s (formerly 921.34 s), plus the same 10 h offset.
// Half of the 2,551,443 s period is 1,275,721.5 s (formerly 2,126.2025 s).
const noon=-P.START_HOUR/(2*Math.PI)*P.MOON.synodic
run(d,noon-d.t+36000);let hot=d.temp
ok(hot>370&&hot<387&&d.rejection>9.3&&d.rejection<9.45&&d.cool===1,
   'hot ground near noon leaves about 9.37 kW, with no throttling at zero load')
{
 const dawn=P.sky(0),mid=P.sky(0,0),dusk={...dawn,x:-dawn.x}
 const q=(s,shade=true)=>P.radiator(hot,s,330,{},shade)
 const {lit,shadow}=hatchBeam(dawn.x,dawn.y,dawn.z)
 ok(shadow/lit>.74&&shadow/lit<.79&&q(dawn)-q(dawn,false)>400&&q(dusk)===q(dusk,false),
    'the ogive intercepts about 76% of the 12° morning beam and none from the west')
 ok(q(mid)===q(mid,false)&&q(mid)<q(dawn)-2000,
    'solar altitude changes available rejection at the same ground temperature')
 ok(P.radiator(hot,mid,330,{roll:.3})<q(mid),
    'the cooling calculation follows the deck attitude')
 // Apply the same weather to the three powered AI units and their reactor.
 const busy=structuredClone(y)
 busy.t=d.t;busy.temp=hot;step(busy)
 ok(busy.cool>.77&&busy.cool<.79&&Math.abs(12*busy.cool-busy.rejection)<1e-9&&busy.grid===1,
    'a 12 kW loop shares its finite heat rejection even with ample electricity')
 resume(busy,1)
 busy.t=noon+P.MOON.synodic/2;busy.temp=120;step(busy)
 ok(busy.cool===1&&busy.rejection>13.9,'the same three compute loads can run at full power at night')
}
run(d,P.MOON.synodic/2);ok(d.gen===PLANT.firm&&d.temp<130&&d.cool===1&&d.sun.vis===0&&d.rejection>13.9&&d.rejection<14,'lunar night: no solar power, cold ground, full radiator capacity')
ok(d.draw>PLANT.base+.1,'survival heaters draw power in the cold')
{
 // Check the triangles actually shipped to the renderer. Count only inward
 // liner faces, excluding end caps, backing, pipework and the nose.
 const ship=model('lander-open'),face=new Triangle(),normal=new Vector3()
 let area=0,clear=true,connected=true
 for(const [side,sign] of [['port',1],['starboard',-1]]){
  const door=ship.getObjectByName('hatch-'+side),p=door.geometry.attributes.position
  for(let i=0;i<p.count;i+=3){
   face.setFromAttributeAndIndices(p,i,i+1,i+2)
   if(![face.a,face.b,face.c].every(v=>Math.abs(Math.hypot(v.y,v.z)-LINER)<1e-6))continue
   face.getNormal(normal)
   if(normal.y*face.a.y+normal.z*face.a.z<0)area+=face.getArea()
  }
  for(let i=0;i<=100;i++){
   ship.deploy(4+i/20,0);ship.updateMatrixWorld(true)
   const box=new Box3().setFromObject(door,true)
   clear&&=(sign>0?box.min.y:-box.max.y)>-1e-6
   if(i>=65)clear&&=box.min.z>3.4
   for(const end of ['aft','fore']){
    const pin=door.localToWorld(new Vector3(HINGE[end],sign*HINGE.y,HINGE.z))
    const seat=ship.getObjectByName('hinge-'+side+'-'+end).getWorldPosition(new Vector3())
    connected&&=Math.hypot(pin.x-seat.x,pin.y-seat.y)<1e-6&&Math.abs(pin.z-seat.z)<.049
   }
  }
 }
 ok(Math.abs(area-HATCH_AREA)<1e-5,'radiating area matches the two rendered inner skins')
 ok(clear&&connected,'hinges stay seated as the moving doors clear each other and swing above the hull')
}
ok([-.06,0,.06].every(x=>shoes(x,.074,.25)>0)&&shoes(0,.26,.25)===0,'contact spacing vs unpowered joint')
let z=init();for(let i=0;i<60;i++)survey(z)
ok(z.sites.length>20&&z.sites.every(a=>z.sites.every(b=>a===b||Math.hypot(a.x-b.x,a.y-b.y)>=1.7)),'surveyed dig sites keep their spacing')
let sample=read('validation/sample.csv','utf8'),report=compare(sample)
ok(report.source==='synthetic'&&report.test===4&&!report.fitted_test_misses.length,'independent bench checker with synthetic holdout')
assert.throws(()=>compare(sample.replace('synthetic','measured')))
ok(true,'reject mixed evidence provenance')
// Construct static test fixtures in deck coordinates, then let the same solver
// as the game find the world pose. No feet or initial angles are prescribed.
function frame(w,x,y,h=1,k='',z=1.18){
 const c={id:w.uid++,x,y,z,h,k,cost:frameMass(h)}
 w.cells.push(c)
 return c
}
function resume(w,t){
 const copy=JSON.parse(JSON.stringify(w))
 run(w,t);run(copy,t)
 assert.deepEqual(copy,w)
}
{
 const w=init()
 assert.equal(order(w,'small',{core:1}),'lock')
 assert.deepEqual(Object.values(freight).map(f=>f.mass),[1,60,180,12,9,1500,55,100,160,350,145,30,60,230,20])
 w.free=true;w.credits=125
 assert.equal(rates(w).income,.24)
 const before=structuredClone(w)
 for(const [tier,items,error] of [
  ['small',{},'empty'],['small',{film:0},'empty'],['small',{feed:-1},'invalid'],
  ['small',{rover:.5},'invalid'],['small',{core:NaN},'invalid'],['small',{feed:Infinity},'invalid'],
  ['small',{other:2},'invalid'],['toString',{core:1},'invalid'],['small',{feed:'1'},'invalid'],
  ['small',{mirror:16},'volume'],['small',{rover:1,mirror:3,feed:1},'volume'],['large',{feed:1},'fund']
 ])assert.equal(order(w,tier,items),error)
 assert.deepEqual(w,before)
 assert.equal(shippingQuote(w,'small',{core:2}).goods,70)
 assert.equal(shippingQuote(w,'small',{feed:100}).goods,45)
 ok(shippingQuote(w,'small',{core:2}).remaining>0&&flights.large.cost>125,
    'first bonus covers a small launch and two cores, large vehicle needs savings')
 w.credits=5000
 assert.equal(shippingQuote(w,'small',{rover:1,mirror:3}).volume,1.5)
 assert.equal(shippingQuote(w,'small',{rover:1,mirror:3}).err,'')
 for(const [tier,kg,usd] of [['small',289,34.5e6],['medium',688,62.5e6],['large',1537,122e6]]){
  const vehicle=flights[tier]
  assert.equal(vehicle.cost,usd/700000)
  assert.ok(vehicle.cargo>kg&&vehicle.cargo<kg+1)
  assert.equal(order(w,tier,{feed:kg+1}),'mass')
  const q=shippingQuote(w,tier,{feed:kg})
  assert.equal(q.err,'')
  const a=structuredClone(w)
  a.credits=q.total-1e-8
  assert.equal(order(a,tier,{feed:kg}),'fund')
  a.credits=q.total
  assert.equal(order(a,tier,{feed:kg}),'')
  assert.equal(a.credits,0)
  assert.equal(a.order.left,PLANT.flight)
 }
 ok(!w.order&&w.credits===5000,'mass, independent volume limit, invalid quantities and exact credit boundary for all classes')
 const occupied=init()
 occupied.free=true;occupied.credits=5000
 frame(occupied,-2,-6)
 assert.equal(order(occupied,'small',{feed:100}),'')
 const {x,y}=occupied.order
 assert.ok(Math.hypot(Math.abs(x+2)-.5,Math.abs(y+6)-.5)>.6+Math.sqrt(99))
 const full=init()
 full.free=true;full.credits=5000
 for(let y=-13;y>=-26;y-=3)for(let x=-10;x<=11;x+=3)full.landers.push({x,y,items:{},tier:'small'})
 assert.equal(order(full,'small',{core:1}),'site')
 ok(!full.order&&full.credits===5000,'site selection protects new cells and never charges for an occupied landing field')
}
{
 const w=init(),r=w.rovers[0],items={feed:275,core:2,film:2,mirror:1}
 w.free=true;w.credits=500
 const q=shippingQuote(w,'medium',items)
 assert.equal(q.mass,428)
 assert.equal(q.goods,275*.45+70+50+35)
 assert.equal(order(w,'medium',items),'')
 items.feed=0
 assert.equal(w.credits,500-62.5e6/700000-q.goods)
 assert.equal(w.order.items.feed,275)
 const paid=w.credits
 assert.equal(order(w,'small',{core:1}),'busy')
 assert.equal(w.credits,paid)
 run(w,123.4)
 resume(w,PLANT.flight-123.4-DT)
 assert.equal(w.order.left,DT)
 assert.equal(w.landers.length,0)
 configure(w,'rover0',1,'off')
 step(w)
 const l=w.landers[0]
 assert.ok(l.y< -13&&l.items.feed===275&&w.events.includes('arrival'))
 assert.equal(w.order,null)
 assert.equal(order(w,'small',{core:1}),'')
 assert.ok(Math.hypot(l.x-w.order.x,l.y-w.order.y)>4)
 resume(w,60)
 assert.ok(w.cores===1&&!w.feed&&!r.load&&l.items.core===2)
 configure(w,'rover0',1,'all')
 until(w,()=>r.loading?.p>.3)
 assert.equal(l.items.core,2)
 assert.equal(w.cores,1)
 resume(w,1)
 const batch=freightBatch(l.items)
 assert.ok(batch.mass<=200&&batch.volume<=.25)
 until(w,()=>r.freight)
 assert.deepEqual(r.freight,batch.items)
 assert.equal(r.load,batch.mass)
 assert.ok(!deposit(w,0)&&!target(w,0,'rock')&&w.cores===1&&l.items.core===0&&!w.feed)
 assert.equal(grade(w,0,{x:3,y:-4,width:1,height:1,z:0}),'busy')
 resume(w,1)
 until(w,()=>w.cores===3)
 assert.equal(w.feed,batch.items.feed)
 assert.deepEqual(w.cargo,START_CARGO)
 resume(w,130)
 assert.deepEqual(w.cargo,{film:5,mirror:1})
 assert.ok(!r.load&&!r.freight&&w.feed===275&&!w.raw&&!w.fresh&&!w.delivered)
 assert.ok(!Object.values(l.items).some(Boolean)&&w.landers.length===1&&w.order.left>0)
 ok(true,'mixed cargo stays on the lander, then in powered bins until docked, across save, flight, hoist and several trips')
}
{
 const w=init()
 w.free=true;w.credits=1000;w.assembly=true
 assert.equal(order(w,'medium',{rover:2,core:1}),'')
 const slots=roverSlots(w)
 assert.equal(slots,5)
 w.order.left=1
 run(w,1)
 assert.equal(w.rovers.length,1)
 assert.equal(w.landers[0].items.rover,2)
 assert.equal(roverSlots(w),slots)
 step(w)
 const r=w.rovers[1],l=w.landers[0]
 assert.ok(r.ramp&&r.y>l.y&&r.y<l.y+.01&&!r.hold)
 resume(w,2)
 assert.ok(r.wheel>0&&r.y>l.y+.5&&w.rovers.length===2)
 until(w,()=>w.rovers.length===3)
 assert.ok(!r.ramp&&w.rovers[2].ramp&&roverSlots(w)===slots&&!l.items.rover)
 until(w,()=>w.cores===2)
 ok(w.landers[0]===l&&!w.made&&!w.score,'new collectors reserve slots through staging and drive down the ramp in sequence')
}
{
 const w=init()
 delete w.landers
 w.free=true;w.credits=12;w.order={type:'core',left:2}
 restorePower(w)
 assert.deepEqual(w.order.items,{core:2})
 assert.equal(w.credits,12)
 run(w,2)
 assert.ok(!w.order&&w.landers.length===1&&w.cores===1)
 until(w,()=>w.cores===3)
 ok(true,'v11 legacy lot keeps its original payment and remaining flight, then travels by rover')
 const far=init()
 far.free=true;far.credits=125
 assert.equal(order(far,'small',{core:1}),'')
 far.order.y=-32;far.order.left=3
 assert.ok(-far.order.y-2.9>supplyReach(1))
 run(far,3)
 ok(!far.dust.ship&&!far.dust.garage&&!far.cells[0].dust,'supply plume outside ballistic reach leaves no optical depth')
}
{
 const w=init();w.feed=500
 for(const h of [.29,.301,1.005,1.51,NaN])assert.equal(request(w,0,0,h),'height')
 for(const h of [.3,.31,1.17,1.5])assert.equal(quote(w,0,0,h).err,'')
 const q=quote(w,0,0,1.18)
 ok(q.foundation.points.length===4&&q.foundation.feet===4&&q.cost===14+16*1.18,'every centimetre is printable within the furnace envelope, using the original mass law')
 const gap=quote(w,0,0,1)
 ok(!gap.foundation.feet&&gap.foundation.points.every(p=>p.gap>.15&&p.ground===0),'the former 32 cm auto-legs cannot carry any load')
 const id=build(w,0,0,1.18)
 ok(Math.abs(deckTilt(w)-q.tilt)<1e-7&&foundation(cell(w,id),w).feet===4,'preview predicts the settled pose after the builder returns')
 w.free=true;w.cores=0
 ok(quote(w,id,0,1,'reactor').err==='cores','precision parts remain mandatory')
}
{
 const w=init();w.feed=500
 const low=build(w,0),cap=build(w,low,4,.30),high=build(w,cap,0,1)
 assert.equal(remove(w,cap),'')
 ok(quote(w,high,0).warnings.includes('rail')&&request(w,high)==='','allow departure for a reachable but stepped joint')
 until(w,()=>w.jobs[0].stuck,printSeconds(30)+60)
 const job=w.jobs[0],station=job.s
 resume(w,2)
 ok(job.s===station&&job.v===0&&!job.fixed&&Math.abs(job.len-job.s-.5*Math.hypot(1,.3)-P.RAIL.half)<1e-6,
    'a 30 cm rail step stops the leading axle at the joint, including after resume')
 assert.equal(retreat(w),'');until(w,()=>!w.jobs.length)
 ok(w.cells.length===3&&w.feed===440,'recall returns the payload without adding a frame')
}
// A synthetic 38 % cross slope beneath the four landing pads. The unmodified
// landing strip is too gentle to reach the friction limit with normal payloads.
function incline(){
 const w=init()
 for(let i=-80;i<=-12;i++)for(let j=-25;j<=25;j++)w.terrain.dz[i+1024*j]=.38*j*.1
 w.terrain.rev++;w.feed=500;w.free=true
 return w
}
{
 const w=incline(),a=frame(w,0,-1,.3)
 run(w,.5)
 ok(Math.tan(deckTilt(w))>.3&&quote(w,a.id,3,.3).warnings.includes('rail')&&request(w,a.id,3,.3)==='',
    'the settled incline exceeds the carriage adhesion limit on coplanar rails')
 until(w,()=>w.jobs[0].stuck,printSeconds(18.8)+60)
 ok(w.jobs[0].v===0&&w.cells.length===2,'excessive grade halts the carriage')
 const l=incline(),c=frame(l,0,-1,.3,'coil')
 c.plantDust=Array(8).fill(.125)
 run(l,1)
 ok(c.slide.y<-.05&&c.slide.vy<0&&!l.tip,'unsecured machinery accelerates down the deck')
 resume(l,5)
 ok(!c.k&&l.debris[0].k==='coil'&&l.debris[0].landed&&l.debris[0].y<-1.5,
    'a sliding module loses its connection and lands downhill')
 ok(!c.plantDust&&l.debris[0].plantDust.every(v=>v===.125),'dust stays on a sliding, then fallen module')
}
{
 const t=init();t.free=true;t.feed=500;t.cores=20
 assert.equal(request(t,0,2,.3),'')
 for(let i=1;i<=3;i++)frame(t,i,0,.3,'reactor')
 ok(!balance(t).ok&&quote(t,0,2,.3).warnings.includes('tip')&&!quote(t,0,2,.3).err,
    'gravity line outside the support polygon is a warning')
 run(t,.2)
 const angle=t.tip.angle,job=t.jobs[0].p,credits=t.credits
 ok(angle>0&&!t.tip.rest&&t.tip.omega>0&&t.tip.x===-1.93,'rotation begins about the forward shoes')
 resume(t,3)
 ok(t.tip.rest&&t.tip.angle>angle&&t.tip.omega===0&&t.jobs[0].p===job&&t.credits===credits&&request(t,0)==='down',
    'tip and ground strike are deterministic, and the disabled factory stays stopped')
 const eroded=init()
 run(eroded,.5)
 for(let i=-28;i<=-12;i++)for(let j=10;j<=23;j++)eroded.terrain.dz[i+1024*j]=-.38
 eroded.terrain.rev++
 run(eroded,.6)
 ok(!eroded.tip.rest&&eroded.tip.angle>.01&&eroded.tip.nx>0&&eroded.tip.ny>0,
    'losing the ground under one shoe initiates rotation about the surviving diagonal')
 resume(eroded,3)
 ok(eroded.tip.rest&&eroded.tip.angle>.05&&eroded.stress===0,'the starter frame arrests a diagonal tip without a joint overload')
}
{
 const raw=init(),cut=init()
 assert.equal(grade(cut,0,{x:3,y:-2,width:1.2,height:1.2,z:.03}),'')
 until(cut,()=>!cut.rovers[0].grade,60)
 for(const w of [raw,cut]){
  for(const [x,y] of [[1,0],[2,0],[3,0],[3,-1]])frame(w,x,y,.5)
  frame(w,3,-2,1.04)
  run(w,1)
  assert.equal(w.cells.length,6)
 }
 ok(!cut.tip&&deckTilt(cut)<deckTilt(raw)/2&&cut.stress<raw.stress,
    'the same five frames settle with less tilt and moment after grading')
}
{
 const volume=w=>Array.from(terrainNodes(w)).reduce((sum,[,,dz])=>sum+dz*.01,0)
 const mined=init(),r=mined.rovers[0],start={...r},goal={x:1.5,y:-5}
 target(mined,0,'point',null,goal)
 const old=r.path
 target(mined,0)
 const patch=mined.sites[0],prior=ground(patch.x,patch.y,mined)
 until(mined,()=>r.dig&&r.load>50)
 const copy=JSON.parse(JSON.stringify(mined))
 run(mined,10);run(copy,10)
 assert.deepEqual(copy,mined)
 ok(ground(patch.x,patch.y,mined)<prior&&Math.abs(volume(mined)*P.SOIL.rho+r.load)<1e-7,
    'excavation removes exactly the bin mass from the shared height field, including after resume')
 const probe={...mined,rovers:[start]}
 target(probe,0,'point',null,goal)
 ok(JSON.stringify(old)!==JSON.stringify(start.path),'a cut invalidates the planner elevations for the same start and goal')
 const trail=init()
 for(let i=0;i<90;i++)step(trail,[0,-1])
 const ratio=compaction(-1+.457,-4.5,trail)
 const penetration=100/P.footing(.085)
 ok(ratio>1&&ratio<1.04&&penetration/ratio<penetration&&compaction(-1,-4.5,trail)===1,
    'wheel pressure stiffens the track under a foot, leaving the centreline loose')
 const tracks=Array.from(pressureNodes(trail)),[x,y]=tracks[0],rev=trail.terrain.trackRev
 assert.deepEqual(Array.from(pressureNodes(JSON.parse(JSON.stringify(trail)))),tracks)
 excavate(trail,{x,y},.1,.08)
 ok(tracks.every(([a,b,p])=>trail.terrain.pressure[Math.round(10*a)+1024*Math.round(10*b)]===p||a===x&&b===y)
    &&trail.terrain.trackRev>rev&&!Array.from(pressureNodes(trail)).some(([a,b])=>a===x&&b===y),
    'saved wheel marks use the pressure grid and vanish only where soil moves')
 const area={x:3,y:-2,width:1.2,height:1.2,z:.03},plain=init(),full=init()
 full.rovers[0].load=ROVER.cap
 for(const world of [plain,full])assert.equal(grade(world,0,area),'')
 until(plain,()=>plain.terrain.rev>=5,60)
 const saved=JSON.parse(JSON.stringify(plain))
 let peak=0,loaded=0
 for(let i=0;i<60/DT&&plain.rovers[0].grade;i++){
  peak=Math.max(peak,plain.rovers[0].grade.cut)
  step(plain);step(saved)
 }
 assert.deepEqual(saved,plain)
 const edits=Object.values(plain.terrain.dz)
 ok(plain.events.includes('graded')&&Math.min(...edits)<-.01&&Math.max(...edits)>.01&&Math.abs(volume(plain))<1e-10,
    'a moving blade cuts and deposits equal volumes, with deterministic resume in mid-pass')
 ok(plain.rovers[0].dust.scoop>0&&plain.rovers[0].load===0,'grading deposits dust in proportion to actual displaced soil')
 until(full,()=>{
  loaded=Math.max(loaded,full.rovers[0].grade?.cut||0)
  return !full.rovers[0].grade
 },60)
 ok(loaded===ROVER.scoop.d&&peak>0&&peak<loaded&&full.rovers[0].load===ROVER.cap,
    'ballast permits a deeper cut without using up the soil in the bin')
 plain.free=true
 plain.cells.push({id:plain.uid++,x:1,y:0,z:1.18,h:1,k:'ai',cost:frameMass(1)})
 plain.aiAuto=true
 run(plain,260)
 ok(plain.aiAuto&&plain.delivered>3*PLANT.site&&plain.terrain.spent.length>=3,
    'auto-haul traverses graded terrain, exhausts the initial sites and keeps hauling')
}
// Probe the same attached vertex attribute as the renderer, without a canvas.
function coating(kind,owner,points,options){
 const values=[]
 const position={count:points.length,getX:i=>points[i][0],getY:i=>points[i][1],getZ:i=>points[i][2]}
 stain({attributes:{position,dust:{setX:(i,v)=>values[i]=v}}},kind,owner,options)
 return values
}
{
 const w=init(),r=w.rovers[0],leg={x:-1.93,y:-1.414,z:.885}
 const strut=[[0,-.276,-.785],[0,0,0]],tub=[[-.42,0,.22],[.42,0,.22],[0,0,1.1]]
 const initial=coating('leg',w,strut,leg)
 ok(!coating('leg',w,strut,{...leg,intro:1})[0]&&initial[0]>initial[1]&&
    coating('ship',w,[[-2,0,.13]])[0]>0&&!coating('rover',r,tub)[0],
    'landing jets stain the belly and feet while the stowed rover stays clean')
 const machine=frame(w,0,-1,1,'coil')
 target(w,0);until(w,()=>r.dig&&r.load>40)
 const copy=JSON.parse(JSON.stringify(w))
 for(const a of [w,copy]){
  until(a,()=>!a.rovers[0].dig)
  target(a,0,'dock');until(a,()=>!a.rovers[0].load)
 }
 assert.deepEqual(copy,w)
 const [rear,front,top]=coating('rover',r,tub)
 ok(rear>front&&front>top&&coating('wheel',r,[[.16,0,0]])[0]>0&&Math.abs(r.dust.scoop-.2)<1e-10,
    'a resumed haul reproduces wheel, rear tub and 200 kg scoop deposition')
 ok(coating('leg',w,strut,leg)[0]>initial[0]&&machine.dust[0]>machine.dust[4]&&
    coating('garage',w,[[-1.64,-2.9,.05]])[0]>0&&coating('hopper',w,[[-2.7,-1.54,1.23]])[0]>0,
    'work near the dock coats the local frame, leg, garage and grate')
 w.free=true;w.credits=125
 assert.equal(order(w,'small',{core:2}),'')
 w.order.left=2
 configure(w,'rover0',1,'off')
 resume(w,3)
 const [low,high]=coating('plant',machine,[[0,0,0],[0,0,.74]])
 ok(low>high,'the supply landing reaches the base of nearby equipment')
 run(w,3)
 const film=JSON.stringify([w.dust,r.dust,machine.dust,machine.plantDust])
 run(w,5)
 ok(JSON.stringify([w.dust,r.dust,machine.dust,machine.plantDust])===film,
    'no new work means neither deposition nor cleaning')
}
{
 const w=init()
 const before=rates(w)
 assert.equal(Object.values(MANIFEST).reduce((sum,kg)=>sum+kg),PLANT.lander)
 assert.deepEqual(w.cargo,START_CARGO)
 assert.equal(before.gen,10)
 assert.ok(Math.abs(before.draw-1.083053)<1e-6)
 assert.equal(request(w,0,0,1,'film'),'')
 run(w,22)
 ok(w.jobs[0].phase==='lock'&&w.jobs[0].q>4&&!w.jobs[0].fixed&&w.gen===10&&w.cargo.film===2,
    'first roll travels from the hold and produces no power while opening')
 resume(w,20)
 const film=rates(w).film,light=w.sun
 ok(film>.042&&film<.044&&route(w,0)&&w.gen>10&&w.feed===0,'starter roll works without feed and leaves the rail open')
 assert.equal(balance(w).mass+ROVER.mass,PLANT.lander-MANIFEST.mirror)
 const c=w.cells[0]
 c.plantDust=Array(8).fill(Math.log(2))
 assert.ok(Math.abs(rates(w).film-film/2)<1e-10)
 assert.equal(remove(w,0),'')
 assert.equal(w.cargo.film,3)
 build(w,0,0,1,'film')
 ok(Math.abs(rates(w,light).film-film/2)<1e-10,'packing and redeploying does not remove deposited dust')
 const tau=c.plantDust.slice()
 w.free=true;w.credits=125
 assert.equal(order(w,'small',{film:1}),'')
 w.order.left=2
 run(w,3)
 ok(c.plantDust.some((v,i)=>v>tau[i])&&rates(w,light).film<film/2,'supply plume deposits real optical depth on the extended sheet')
 const old=init()
 run(old,10);delete old.cargo;delete old.policy;delete old.tracking
 restorePower(old)
 ok(!old.span&&old.cargo.film===3&&!Object.keys(old.policy).length,'single-clock save gets stowed cargo without extra generation')
}
{
 const w=init({tier:'heavy',items:{...presets.standard.items,mirror:1}});w.feed=500
 assert.equal(balance(w).mass+ROVER.mass,PLANT.lander)
 const a=build(w,0),b=build(w,a,3)
 build(w,b,0,1,'mirror')
 assert.equal(quote(w,a,0,1,'mirror').err,'cargo')
 run(w,noon-w.t)
 const c=cell(w,b),sun=mirrorBeam(w,c)
 assert.equal(request(w,a,0),'')
 const r=rates(w)
 ok(sun.kw>3&&Math.abs(r.direct-sun.kw*.6)<1e-12&&Math.abs(r.draw-(1.06+.02+8-r.direct))<1e-10&&r.print===8,
    'tracking draws bus power and direct heat offsets only the electrical fraction of sintering')
 const dark=rates(w,P.sky(0,Math.PI))
 assert.equal(dark.received,0);assert.equal(dark.print,8);assert.equal(dark.direct,0)
 configure(w,'cell'+b,1,'off')
 assert.equal(rates(w).direct,0)
 configure(w,'cell'+b,1,'all')
 const limited=structuredClone(w)
 limited.store=0
 frame(limited,0,1,1,'hotel')
 configure(limited,'cell'+b,0,'all')
 configure(limited,'furnace',2,'all')
 const shed=rates(limited)
 ok(!shed.received&&shed.print===8,'a shed tracker leaves the full electric request on a high priority furnace')
 run(w,20.1);resume(w,6000)
 assert.equal(w.jobs.length,0)
 assert.equal(remove(w,b),'')
 assert.equal(w.cargo.mirror,1)
 w.free=true;w.credits=100
 for(const k of ['film','mirror']){
  const before=w.cargo[k]
  assert.equal(order(w,'small',{[k]:1}),'');run(w,PLANT.flight-1)
  assert.equal(w.cargo[k],before);run(w,1);assert.equal(w.cargo[k],before)
  until(w,()=>w.cargo[k]===before+1,120)
 }
 ok(true,'mirror recovery and additional Earth rolls and drive kits take the supply route')
}
{
 const w=init();w.feed=200
 const a=build(w,0)
 build(w,a,0,1,'block')
 assert.equal(w.feed,50)
 run(w,noon-w.t)
 const hot=cell(w,a).kelvin
 assert.ok(hot>330)
 run(w,1220000-w.t)
 const r=rates(w)
 ok(!w.sun.vis&&r.saved>0&&cell(w,a).kelvin<hot&&r.draw<1.06+2*P.heater(w.temp)/1000,
    'sintered block heats in sunlight and cools while displacing heater demand at night')
 const copy=structuredClone(w),f=outlook(w)
 assert.deepEqual(w,copy)
 assert.ok(f.seconds>P.MOON.synodic/2&&f.used<f.generation&&f.store===w.cap)
 run(w,120.3);resume(w,1234.7)
 ok(true,'night forecast crosses dawn without changing the live world, stored heat survives a partial sample')
}
{
 const w=init();w.raw=200;w.feed=100;w.store=0
 const a=frame(w,1,0,1,'ai'),b=frame(w,0,1,1,'ai')
 assert.equal(request(w,0,3),'')
 const allocation=()=>Object.fromEntries(rates(w).loads.map(l=>[l.id,l.fraction]))
 const equal=allocation()
 assert.ok(equal.furnace<1&&equal.furnace===equal.sieve&&equal.sieve===equal['cell'+a.id])
 configure(w,'furnace',2,'day')
 configure(w,'cell'+a.id,0,'all')
 const ranked=allocation()
 ok(ranked.furnace===1&&ranked.sieve>0&&ranked.sieve<1&&ranked['cell'+b.id]===ranked.sieve&&ranked['cell'+a.id]===0,
    'high rank runs in full, peers share the remainder, low rank stops first')
 run(w,10)
 assert.ok(Math.abs(w.jobs[0].p-10/5625)<1e-10)
 configure(w,'sieve',2,'night')
 const left=w.raw
 run(w,100)
 assert.equal(w.raw,left)
 resume(w,75.5)
 assert.equal(rates(w,P.sky(0,Math.PI)).print,0)
 assert.equal(rates(w,P.sky(0,Math.PI)).sieve,1.5)
 ok(true,'a scheduled stop suspends the process itself and survives a reload')
}
{
 const w=init()
 target(w,0);run(w,.2);configure(w,'rover0',1,'off')
 const x=w.rovers[0].x
 let intervals=0
 advanceTicks(w,120*30,undefined,()=>{intervals++})
 assert.ok(intervals<10&&w.rovers[0].x===x)
 configure(w,'rover0',1,'all')
 run(w,20)
 ok(w.rovers[0].load===200&&!w.rovers[0].stalled,'off-shift time is excluded from stall detection')
}
{
 const w=init()
 run(w,1184020)
 assert.ok(w.sun.vis>0)
 w.feed=60;request(w,0);configure(w,'furnace',1,'day')
 advanceTicks(w,60*30,undefined,()=>!w.sun.vis)
 const p=w.jobs[0].p
 assert.ok(p>0&&p<1)
 resume(w,3600)
 assert.equal(w.jobs[0].p,p)
 advanceTicks(w,15*86400*30,undefined,()=>w.sun.vis>0)
 run(w,10)
 ok(w.jobs[0].p>p,'sunset holds a part on the furnace bed until dawn')
}
{
 const w=init();w.free=true;w.assembly=true;w.feed=60
 frame(w,1,0,1,'belt');frame(w,0,1,1,'coil')
 const fab=frame(w,0,-1,1,'fab')
 configure(w,'cell'+fab.id,1,'off');run(w,60)
 assert.equal(w.feed,60);assert.equal(w.progress,0)
 configure(w,'cell'+fab.id,1,'all');run(w,60)
 ok(w.feed===0&&Math.abs(w.progress-60*3500/48e6)<1e-10,'assembly waits for every scheduled machine and reserves feed only on start')
}
{
 const w=init()
 w.t=298680;w.sun=P.sky(w.t);w.temp=340;w.store=0;w.raw=200
 w.cells[0].k='film'
 for(let x=1;x<=2;x++){frame(w,x,0,1,'film');frame(w,x,-1,1,'ai')}
 target(w,0);configure(w,'rover0',0,'all')
 const bulk=structuredClone(w)
 run(bulk,10)
 for(let i=0;i<300;i++)step(w)
 assert.deepEqual(bulk,w)
 ok(true,'returning solar power restarts a shed drive identically at all speeds')
}
{
 const w=init()
 w.feed=60;w.raw=200;request(w,0)
 const previous=structuredClone(w),forecast=outlook(w)
 assert.deepEqual(w,previous)
 // No other generators. Projection includes 45 MJ sintering and 6 MJ sieving.
 const idle=outlook(init())
 assert.ok(Math.abs(forecast.generation-10*forecast.seconds/3600)<1e-7)
 ok(Math.abs(forecast.used-idle.used-51/3.6)<.01&&forecast.store===20,
    'forecast stops charging finite work at completion, clips storage and leaves ongoing work untouched')
}
{
 const {composition,cutPpb,MIX_DEPTH}=await import('../src/geology.mjs')
 // At seed 0 and the origin both phases vanish. Equal 5 cm slices
 // yield (11 + .65 × 11) / 2 = 9.075 ppb.
 const base=init({...presets.standard,seed:0})
 assert.deepEqual(composition(base,0,0,0),{he3:11,water:70,fe:14,ti:5})
 const deep=composition(base,0,0,MIX_DEPTH)
 assert.deepEqual(deep,{he3:11*.65,water:35,fe:15,ti:5.5})
 assert.ok(Math.abs(cutPpb(base,0,0,.1,.2)-9.075)<1e-12)
 const old=init(),expected=composition(old,0,0,0)
 delete old.seed
 assert.deepEqual(composition(restorePower(old),0,0,0),expected)
 ok(expected.he3!==11,'seeded near-surface and buried grades survive reload, with a default for old saves')

 const w=init(),r=w.rovers[0],[a,b]=w.sites
 w.free=true
 frame(w,1,0,1,'mine')
 configure(w,'sieve',1,'off')
 // A broad previous cut exposes deeper material at B without
 // closing the route. Split one bin between the two sites.
 excavate(w,b,900,2)
 assert.ok(ground(b.x,b.y)-ground(b.x,b.y,w)>MIX_DEPTH)
 assert.ok(target(w,0,'rock',a.id))
 until(w,()=>r.dig&&r.load>=50)
 const first=r.load,shallow=composition(w,a.x,a.y,0).he3,buried=composition(w,b.x,b.y,.2).he3
 assert.ok(target(w,0,'rock',b.id))
 until(w,()=>r.load===200&&!r.dig)
 const weighted=first*shallow+(200-first)*buried
 assert.ok(Math.abs(r.ppb-weighted/200)<1e-10)
 target(w,0,'dock');until(w,()=>!r.load)
 assert.ok(Math.abs(w.freshPpb-weighted/200)<1e-10)
 // An unlabelled 100 kg legacy load adds 1,000 kg·ppb. At 4 kW
 // the release rate is .04 kg/s × concentration × .85 µg/kg/ppb.
 r.load=100
 assert.ok(deposit(w,0))
 const mg=(weighted+1000)*.85/1000
 w.he=1.99
 const toBatch=advanceTicks(w,60*30,undefined,()=>w.he>=2)
 assert.equal(toBatch,Math.ceil(.01/(.04*mg/300)*30))
 run(w,10.1);resume(w,7500)
 ok(!w.fresh&&Math.abs(w.he-1.99-mg)<1e-10,'mixed-depth excavation sets the batch threshold and recovered He-3 across a save')
}
{
 const {impactForecast}=await import('../src/sim.mjs')
 const {composition,MIX_DEPTH}=await import('../src/geology.mjs')
 const base=(science=1)=>init({tier:'large',items:{rover:1,solar:1,battery:1,science}})
 const reload=w=>restorePower(JSON.parse(JSON.stringify(w)))
 const aim={x:16,y:-4},items={feed:1}
 let w=base()
 const before=structuredClone(w),small=shippingQuote(w,'small',items,aim)
 assert.ok(small.stage.required>small.stage.available)
 assert.equal(order(w,'small',items,aim),'propellant')
 assert.equal(order(w,'medium',items,{x:NaN,y:1}),'aim')
 assert.deepEqual(w,before)
 assert.equal(order(before,'medium',items),'')
 assert.ok(!before.order.stage)
 const q=shippingQuote(w,'medium',items,aim),forecast=impactForecast(w,q.stage)
 assert.equal(forecast.reason,'')
 for(const type of ['base','rover','pv'])assert.ok(forecast.risk[type]<q.stage.reach)
 assert.equal(order(w,'medium',items,aim),'')
 ok(w.credits===before.credits,'default disposal, atomic fuel and target rejection, optional impact inside the predicted hazard radius')

 const stage=w.order.stage,contact=Math.ceil(stage.time*30),bulk=structuredClone(w)
 const original=[0,1].map(d=>composition(w,aim.x,aim.y,d))
 const z=ground(aim.x,aim.y,w),clean=rates(w).gen
 advanceTicks(w,contact-1)
 assert.ok(!w.impacts.length&&w.order.stage&&w.terrain.rev===0)
 w=reload(w);step(w)
 const crater=w.impacts[0]
 assert.equal(w.t,stage.t)
 assert.equal(crater.t,stage.t)
 assert.ok(!w.order.stage&&w.order.left>0&&w.events.includes('impact'))
 assert.ok(Math.abs(ground(aim.x,aim.y,w)-z+crater.depth)<1e-10)
 // An old hill may stand taller than the relaxed rim. Test its average
 // rise around the perimeter and integrate all the changed grid nodes.
 let rise=0,volume=0
 for(let i=0;i<36;i++){
  const x=aim.x+crater.radius*Math.cos(i*Math.PI/18),y=aim.y+crater.radius*Math.sin(i*Math.PI/18)
  rise+=ground(x,y,w)-ground(x,y)
 }
 assert.ok(rise/36>1)
 const {terrainDelta}=await import('../src/terrain.mjs')
 for(let i=-150;i<=150;i++)for(let j=-150;j<=150;j++)volume+=.01*terrainDelta(aim.x+i/10,aim.y+j/10,w)
 assert.ok(Math.abs(volume*P.SOIL.rho+crater.ejecta*crater.escaped)<1e-6)
 w=reload(w);advanceTicks(w,5)
 assert.ok(!w.impacts[0].observation)
 step(w)
 const layers=w.impacts[0].observation.layers
 assert.deepEqual(layers.map(l=>[l.from,l.to]),[[0,MIX_DEPTH],[MIX_DEPTH,crater.depth]])
 for(const [i,layer] of layers.entries()){
  const rock=composition(w,aim.x,aim.y,(layer.from+layer.to)/2)
  assert.deepEqual(rock,original[i])
  for(const [key,trueValue] of Object.entries(rock)){
   const {value,error}=layer[key]
   assert.ok(value!==trueValue&&Math.abs(value-trueValue)<=error)
  }
 }
 ok(!w.damage&&!w.rovers[0].dust,'scheduled impact deforms the shared surface, then a timed exposure estimates both original layers within its errors')

 // The rover is closer than the base. Save after the first annulus reaches it.
 const end=Math.ceil(crater.fallTime*30)+1
 until(w,()=>w.rovers[0].damage,crater.fallTime)
 assert.ok(!w.damage)
 w=reload(w)
 for(let i=Math.round((w.t-stage.t)*30);i<end;i++)step(w)
 advanceTicks(bulk,contact+end)
 assert.deepEqual(w,bulk)
 const r=w.rovers[0]
 assert.ok(w.damage>0&&w.dust.ship.every(t=>t>0)&&r.damage>0&&r.dust.scoop>0)
 for(const panel of [w.arrays[0],w.arrays[1]])assert.ok(panel.damage>0&&panel.plantDust.every(t=>t>0))
 assert.ok(rates(w).gen<clean)
 assert.deepEqual(w.sites,before.sites)
 ok(!r.load&&!w.feed&&!w.raw&&!w.fresh&&!w.he&&!w.delivered,'ballistic fallout coats and damages equipment without yielding ore, identical across bulk and resumed single ticks')
 run(w,w.order.left)
 assert.ok(!w.order&&w.landers[0].items.feed===1&&w.impacts.length===1)
 until(w,()=>w.feed===1,180)
 ok(!w.raw&&!w.delivered,'the same flight still lands and delivers only its purchased cargo')

 for(const reason of ['camera','offline','dark','obscured','distant']){
  const a=base(reason==='camera'?0:1)
  if(reason==='dark'){a.t=960000;a.sun=P.sky(a.t)}
  const point=reason==='obscured'?{x:-24,y:3}:reason==='distant'?{x:5000,y:0}:aim
  assert.equal(order(a,'medium',reason==='camera'?{science:1}:items,point),'')
  // The camera on this flight arrives too late. An installed camera
  // can also lose power after launch, even if the quote was favourable.
  if(reason==='offline')configure(a,'science',1,'off')
  advanceTicks(a,Math.round((a.order.stage.t-a.t)*30)+6)
  assert.deepEqual(a.impacts[0].observation,{reason})
 }
 ok(true,'no spectrum without an installed powered camera, sunlight, line of sight and sufficient range')
 const far=base(),point={x:3200,y:-4}
 assert.equal(order(far,'medium',items,point),'')
 const remote=far.order.stage
 assert.deepEqual(impactForecast(far,remote).risk,{})
 advanceTicks(far,Math.round(remote.t*30)+Math.ceil(remote.fallTime*30)+1)
 assert.ok(!far.damage&&!far.arrays&&!far.rovers[0].dust)
 ok(far.impacts[0].observation.layers.length===2&&!far.terrain.rev&&ground(point.x,point.y,far)===ground(point.x,point.y),
    'a visible impact beyond the grid and fallout range records a profile without modifying the field or coating equipment')

 // A second strike at a previous cut samples the buried grade only.
 // Rebuild both compact terrain records from JSON without a raster.
 const twice=base()
 assert.equal(order(twice,'large',{core:1},aim),'')
 run(twice,twice.order.left)
 const first=structuredClone(twice.impacts[0])
 assert.equal(order(twice,'large',{core:1},aim),'')
 run(twice,twice.order.stage.t-twice.t+1)
 const second=twice.impacts[1],copy=reload(twice)
 assert.deepEqual(twice.impacts[0],first)
 assert.equal(second.observation.layers.length,1)
 assert.ok(Math.abs(second.top-first.depth)<1e-10)
 const grade=second.observation.layers[0].he3
 assert.ok(Math.abs(grade.value-original[1].he3)<=grade.error)
 for(const p of [aim,...twice.sites,...twice.rovers])
  assert.equal(ground(p.x,p.y,twice),ground(p.x,p.y,copy))
 ok(twice.terrain.impacts.length===2,'repeat impacts preserve the archive and sample the already exposed layer')
}
console.log(n+' checks complete')
