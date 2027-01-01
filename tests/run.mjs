import assert from 'node:assert/strict'
import './driver-view.mjs'
import './driver.mjs'
import './terrain43.mjs'
import './driver-ui43.mjs'
import './driver43.mjs'
import './port29.mjs'
import './ryugu-surface.mjs'
import './ryugu-obstacles.mjs'
import './ryugu.mjs'
await import('./start40.mjs')
await import('./plans40.mjs')
await import('./ryugu46.mjs')
await import('./clock41.mjs')
await import('./ryugu-craft41.mjs')
await import('./pods41.mjs')
await import('./route41.mjs')
import './plant24.mjs'
import './page.mjs'
import './park67.mjs'
import './heavy68.mjs'
import './mapping100.mjs'
import './mapping-ui100.mjs'
import './mapping-view100.mjs'
import './known100.mjs'
import './mapping-fault100.mjs'
import './mapping-play100.mjs'
import './mapping-works100.mjs'
import './mapping-network100.mjs'
import './mapping-earthwork100.mjs'
import './mapping-relay100.mjs'
import './tender-view100.mjs'
import './rough-view100.mjs'
import './heavy-clearance68.mjs'
import './heavy69.mjs'
import './port70.mjs'
import './nuclear80.mjs'
import './fusion81.mjs'
import './fusion-view81.mjs'
import './tower70.mjs'
import './driver72.mjs'
import './port-view70.mjs'
import './nuclear-view80.mjs'
import './base71.mjs'
import './base71-crew.mjs'
import './base-view71.mjs'
import './save68.mjs'
import './earth-surface68.mjs'
import './line-grid.mjs'
import './road26.mjs'
import './line-view.mjs'
import './pipe26.mjs'
import './logistics.mjs'
import './view24.mjs'
import './terrain24.mjs'
import './terrain19.mjs'
import './track-slices.mjs'
await import('./surface-lights.mjs')
import './rough100.mjs'
import './mobility19.mjs'
import './plant19.mjs'
import './metallurgy.mjs'
import './metal-use.mjs'
import './metal-view.mjs'
import './glass-process.mjs'
import './glass-use.mjs'
import './solar22.mjs'
import './view22.mjs'
import './machine-duty.mjs'
import './machines.mjs'
import './steel.mjs'
import './elements.mjs'
import './experiments.mjs'
import './switchboard.mjs'
import './machine-power.mjs'
import './machine-ui.mjs'
import './machine-view.mjs'
import './production-ui.mjs'
import './ui-picking.mjs'
import './console-ui.mjs'
import './icons45.mjs'
import {readFileSync as read} from 'node:fs'
import {parking,chassis,init,step,advanceTicks,quote,route,balance,loads,cell,shoes,request,remove as detach,order,target,survey,DT,ground,specs,frameMass,ROVER,PLANT} from '../src/sim.mjs'
import * as P from '../src/physics.mjs'
import {HATCH_AREA,HINGE,LINER,hatchBeam} from '../src/hatch.mjs'
import {model} from '../src/assemblies.mjs'
import {mount,shellRadius} from '../src/launcher.mjs'
import {Box3,Triangle,Vector3,PlaneGeometry,Mesh,Group,ShaderLib,DataUtils} from 'three'
import {applyVisibility,bakeVisibility} from '../src/visibility.mjs'
import {indirectShader} from '../src/surface.mjs'
import {lunarDisk,lunar} from '../src/regolith.mjs'
import {terrainMesh} from '../src/ground-grid.mjs'
{
 const {mesh,xy}=terrainMesh(),faces=mesh.index.array
 let area=0
 for(let i=0;i<faces.length;i+=3){
  const a=2*faces[i],b=2*faces[i+1],c=2*faces[i+2]
  const twice=(xy[b]-xy[a])*(xy[c+1]-xy[a+1])-(xy[b+1]-xy[a+1])*(xy[c]-xy[a])
  assert.ok(twice>0)
  area+=twice/2
 }
 assert.ok(Math.abs(area-1536**2)<1e-5)
 assert.ok(xy.some((x,i)=>!(i%2)&&x===-300&&xy[i+1]===-400))
}
import {levels as qualities,preset as displayPreset,preferences,framePacer,automatic} from '../src/graphics.mjs'
{
 assert.deepEqual([40,25,16.67,9].map(automatic),qualities)
 assert.equal(preferences({preset:'custom',level:'medium',scale:1}).scale,50)
 assert.equal(preferences({preset:'custom',level:'low',scale:300}).scale,200)
 assert.equal(preferences({preset:'custom',level:'high',cap:-1}).cap,60)
 for(const key of ['dof','grain','stats','adaptive','earth','ao','soft']){
  for(const state of [true,false])
   assert.equal(preferences({preset:'custom',level:'low',[key]:state})[key],state)
 }
 let selected
 const pacer=framePacer()
 pacer.start()
 for(let i=0;i<24;i++)pacer.tick(20*i+1,displayPreset('low'),{choose(k){selected=k}})
 assert.equal(selected,'medium')
 {
  // The slow-rendering notice follows the typical frame. One long frame
  // moves the mean past the limit but not the typical frame.
  const seen=[],g={...displayPreset('photoreal'),cap:0},p=framePacer()
  let t=1
  p.tick(t,g,{report(){}})
  for(const ms of [...Array(29).fill(33.3),300,...Array(30).fill(50)])p.tick(t+=ms,g,{report(mean,typical){seen.push([mean,typical])}})
  assert.equal(seen.length,2)
  assert.ok(seen[0][0]>41.7&&Math.abs(seen[0][1]-33.3)<1e-6)
  assert.ok(Math.abs(seen[1][0]-50)<1e-6&&Math.abs(seen[1][1]-50)<1e-6)
 }
 const saves=[]
 for(const level of qualities){
  const g=displayPreset(level),p=framePacer()
  assert.deepEqual(preferences(JSON.parse(JSON.stringify(g))),g)
  const world=init()
  target(world,0)
  let frames=0
  for(let i=0;i<600;i++){
   if(p.tick(i*1000/120,g,{report(){}}))frames++
   if(i%4===0)advanceTicks(world,1)
  }
  assert.equal(frames,(g.cap||120)*5)
  saves.push(JSON.stringify(world))
 }
 assert.equal(new Set(saves).size,1)
}
import {solarShader,penumbra,contactField,basinShadows} from '../src/shadows.mjs'
{
 const sh={fragmentShader:indirectShader(ShaderLib.standard.fragmentShader),uniforms:{}}
 solarShader(sh)
 assert.ok(sh.fragmentShader.includes('directLight.color*=solarVisibility()'))
 assert.ok(sh.fragmentShader.includes('directionalShadowMap[1]'))
 assert.ok(Math.abs(penumbra(300)-penumbra(30)*10)<1e-12)
 const field=contactField(),world=init()
 field.bind(sh)
 field.update(world,{x:0,y:0},[],true)
 assert.ok(sh.uniforms.uFeet.value.image.data.some(v=>v>100))
 field.update(world,{x:0,y:0},[],false)
 assert.ok(sh.uniforms.uFeet.value.image.data.every(v=>!v))
 const basin=basinShadows(),centre={x:24,y:-11}
 basin.bind(sh)
 assert.ok(sh.fragmentShader.includes('min(solarVisibility(),ridgeDisc(vWorld))'))
 basin.update(world,centre,true)
 const height=sh.uniforms.uBasin.value,v=height.version
 assert.ok(sh.uniforms.uBeam.value.w>.004)
 basin.update(world,centre,false)
 assert.equal(height.version,v)
 world.terrain.rev++
 basin.update(world,centre,true)
 assert.ok(height.version>v)
 // Compare every half-float with a fresh height field. Worker commits
 // replace terrain on excavation but retain the pressure map.
 const checkShadows=()=>{
  basin.update(world,centre,true)
  const {width:n,data}=height.image
  const reference=Uint16Array.from(data,(_,k)=>DataUtils.toHalfFloat(
   ground(centre.x+(k%n-100)/2,centre.y+(Math.floor(k/n)-100)/2,world)))
  assert.deepEqual(data,reference)
 }
 excavate(world,{x:1.45,y:-3.58},200,.9)
 world.terrain={...world.terrain}
 checkShadows()
 basin.update(world,{x:-35,y:0},true)
 excavate(world,centre,85,.9)
 excavate(world,{x:-22,y:8},85,.9)
 checkShadows()
 impactGround(world,{...centre,radius:2,depth:.5,escaped:.1})
 checkShadows()
 world.terrain=init().terrain
 checkShadows()
 basin.update(world,{x:-35,y:0},true)
 assert.equal(sh.uniforms.uBeam.value.w,0)
}
{
 const values=[0,1,5,10,20,40].map(a=>lunarDisk(.45,.45,Math.cos(a*Math.PI/180)))
 assert.ok(values.every((v,i)=>!i||v<values[i-1]))
 for(const painted of [false,true]){
  const shader=lunar(ShaderLib.standard.fragmentShader,painted)
  assert.ok(shader.includes('mix(dotNL,disk,dustFraction)'))
  assert.equal(shader.includes('vExposure.z*uEnable.y'),painted)
 }
}
import {foundation,grade,salvage,retreat,deckTilt,compaction,terrainNodes} from '../src/sim.mjs'
import {STRIDE,pressureNodes,excavate,impactGround} from '../src/terrain.mjs'
import {stain,supplyReach} from '../src/deposition.mjs'
import {compare} from '../validation/compare.mjs'
import {outlook,restorePower,flights,freight,freightBatch,shippingQuote,roverInventory,deposit} from '../src/sim.mjs'
import {rates,configure,START_CARGO,MANIFEST} from '../src/power.mjs'
import {mirrorBeam} from '../src/solar.mjs'
import {presets} from '../src/manifest.mjs'
import {origin,contractIncome,spareMass} from '../src/contracts.mjs'
import {launchCost} from '../src/economy.mjs'
await import('./physics.mjs')
await import('./actuation.mjs')
await import('./predict.mjs')
await import('./remote-view.mjs')
await import('./teleop.mjs')
await import('./radio.mjs')
await import('./reliability.mjs')
await import('./maintenance.mjs')
{
 const {draw}=await import('../src/incidents.mjs')
 const {command,SAVE_VERSION}=await import('../src/sim.mjs')
 const {stopReason}=await import('../src/playback.mjs')
 // Independent outcomes on the same ordinal, drawn once on a saved time grid.
 for(const type of ['launchLost','landingLost','arrival']){
  let seed=0
  while((draw(seed,'launch',1)<.02?'launchLost':draw(seed,'landing',1)<.07?'landingLost':'arrival')!==type)seed++
  const w=init({tier:'medium',items:{},seed,realism:{failures:true}})
  assert.equal(w.v,SAVE_VERSION)
  assert.ok(!w.history.length&&!w.flights)
  const balance=w.credits,q=shippingQuote(w,'small',{core:1})
  assert.equal(command(w,'order',['small',{core:1},null,null]),'')
  const replay=JSON.parse(JSON.stringify(w))
  const ticks=Math.ceil(30*PLANT.flight)
  advanceTicks(w,ticks)
  advanceTicks(replay,1)
  const second=JSON.parse(JSON.stringify(replay))
  advanceTicks(second,ticks-1)
  assert.equal(JSON.stringify(w),JSON.stringify(second))
  assert.equal(w.order,null)
  assert.equal(w.credits,balance-q.total)
  assert.equal(w.accounts.freight,q.total)
  assert.equal(w.cores,0)
  assert.equal(w.landers.length,Number(type==='arrival'))
  assert.equal(w.flights.landed.small||0,w.landers.length)
  if(type==='arrival')assert.equal(w.landers[0].items.core,1)
  else{
   assert.equal(w.history[0].type,type)
   assert.equal(w.history[0].cargo.core,1)
   assert.equal(w.history[0].value,q.total)
   assert.equal(stopReason(w.events,{}),type)
  }
 }
 for(const type of ['failure','upset','recovered','particles','meteor','chargedDust','wearWarning','flare','flareEnd',
  'linkDown','linkUp','localDown','localUp','commandFailed','maintenanceBlocked','maintained','maintenanceCancelled']){
  assert.equal(stopReason([type],{}),type)
  assert.equal(stopReason([type],{incident:true,link:true,maintenance:true}),undefined)
 }
}
await import('./masonry-view.mjs')
await import('./stock-cuts.mjs')
await import('./erection.mjs')
await import('./erection-view.mjs')
await import('./architecture.mjs')
await import('./habitat.mjs')
await import('./crew.mjs')
await import('./safety.mjs')
await import('./eva.mjs')
await import('./residency.mjs')
await import('./helmet.mjs')
await import('./walk86.mjs')
await import('./walk87.mjs')
await import('./walk88.mjs')
await import('./walk89.mjs')
await import('./walk90.mjs')
await import('./walk93.mjs')
await import('./walk94.mjs')
await import('./walk96.mjs')
await import('./vr-recenter.mjs')
await import('./xr-frames.mjs')
await import('./headset-entry.mjs')
await import('./chip-store.mjs')
await import('./town-view.mjs')
await import('./view30.mjs')
await import('./safety30.mjs')
await import('./compute30.mjs')
await import('./deep.mjs')
await import('./driver31.mjs')
await import('./lines31.mjs')
await import('./crew31.mjs')
await import('./save31.mjs')
await import('./terrain31.mjs')
await import('./cache31.mjs')
await import('./guide31.mjs')
await import('./first-flight.mjs')
await import('./first-plan.mjs')
await import('./first-supply.mjs')
await import('./projection.mjs')
await import('./timing.mjs')
await import('./clock.mjs')
await import('./worker.mjs')
await import('./polar.mjs')
await import('./landing.mjs')
await import('./reactor.mjs')
// The six long independent replays run in their own workers while the
// mechanics tests run here. Await the complete comparison below.
const campaigns=import('./balance.mjs')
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
// Taking a piece off is a builder's trip on every setting. The checks
// with structural physics follow that trip themselves.
function remove(w,id){
 const err=detach(w,id)
 if(!err&&!w.realism.structure)until(w,()=>!w.jobs.length,3600)
 return err
}
function build(w,a,d=0,h=1,k=''){
 let msg=request(w,a,d,h,k)
 assert.equal(msg,'',JSON.stringify({msg,a,d,h,k}))
 const {dest,cost}=w.jobs.at(-1)
 // The concurrent-load test below can demand over twice its available 10 kW.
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
ok(quote(w,first,0,1,'battery').err==='lock','free-build lock')
stock(w,specs.belt.print+specs.coil.print+specs.fab.print+PLANT.kit)
build(w,third,0,1,'belt');build(w,second,0,1,'coil')
// (60 kg × 0.8 MJ/kg + 4.8 MJ initial charge) / 3.5 kW = 15,085.714 s.
// Count from the first tick doing assembly, after printing the 60 kg machine.
assert.equal(request(w,first,0,1,'fab'),'')
until(w,()=>w.progress>0,printSeconds(60)+900)
let made=DT+until(w,()=>w.free,15086)
until(w,()=>!w.jobs.length)
ok(w.made===1&&w.rovers.length===2&&w.credits>=125&&Math.abs(made-52800/3.5)<=DT,'end-to-end tutorial from empty inventory, assembly paced by line power')
// Move 01 out of the intake before 02 arrives with its first load.
assert.ok(target(w,0,'point',null,parking))
let units=w.delivered;run(w,60)
ok(w.delivered>units,'new collector automatically retrieves material')
ok(!route(w,second),'equipment blocks transit')
ok(order(w,'small',{core:2,spares:1})===''&&order(w,'large',{feed:100})==='busy','budget and supply lane reservations')
run(w,PLANT.flight-1);ok(w.cores===1&&w.order&&Math.abs(w.order.left-1)<1e-6,'cargo is still in transit one second before touchdown')
run(w,1);ok(w.cores===1&&!w.order&&w.landers[0].items.core===2,'touchdown on the first tick after the orbital flight time leaves cores aboard')
until(w,()=>w.cores===3,180)
ok(w.landers[0].items.core===0,'a collector returns both cores after the tutorial')
until(w,()=>w.spares>=120,180)
stock(w,4*30+22+specs.block.print+specs.battery.print)
let c1=build(w,0,2),c2=build(w,c1,0),c3=build(w,c2,0)
let c4=build(w,c3,0,.5)
build(w,c4,0,1,'block')
const spareStock=w.spares
build(w,c3,0,1,'battery')
ok(w.spares===spareStock-70&&w.cores===2&&rates(w).cap===52,'a new battery uses imported cells, precision core and printed housing')
stock(w,38+22)
let c5=build(w,c2,4,1.5),c6=build(w,c5,3,.5)
ok(route(w,c6)?.includes(c5)&&cell(w,c6).z-cell(w,c6).h-cell(w,first).z>.74,'use a roof over a blocked machine')
ok(remove(w,c5)==='bridge'&&remove(w,c6)==='','release only a detachable frame')
let before=w.feed;ok(remove(w,c3)===''&&w.feed-before>specs.battery.print-1e-9&&w.cores===3&&w.spares===spareStock,'recover precision cores, spares and print mass')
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
let y=init();y.feed=5000;y.free=true;y.cores=20;y.spares=2000
let a=build(y,0,3),b=build(y,a,0),c=build(y,0,2),p=build(y,c,0)
build(y,b,0,1,'belt');build(y,a,0,1,'coil');build(y,p,0,1,'fab')
Object.assign(y.equipment,{extractor:1,tank:1,rack:1})
Object.assign(y,{tailings:200,assembly:true,store:1,span:null})
// Keep the former energy integration windows of 20 × 600 and 30 × 600 s.
run(y,12000);ok(y.store<.001&&y.grid<1&&y.draw>12&&!rates(y).compute,'over 12 kW of demand on a 10 kW supply empties storage and suspends paid compute')
build(y,c,0,1,'reactor')
run(y,18000);ok(y.store>5&&y.grid===1,'a second fission unit restores the bus')
// Day and night: tracking arrays follow the Sun, the ground follows its radiative balance.
let d=init();d.feed=5000;d.free=true;d.cores=9
let e=build(d,0,3);build(d,e,0,1,'solar')
let gain=d.gen-PLANT.firm;ok(Math.abs(gain-6*.3*1.361)<.01,'6 m2 array gives 2.45 kW in full Sun')
// Polar summer culminates near 2 degrees. Keep the former equatorial
// reference as an independent laboratory heat-load test.
const noon=-P.START_HOUR/(2*Math.PI)*P.MOON.synodic
run(d,noon-d.t+36000)
const hot=385
ok(d.temp>172&&d.temp<174&&d.rejection>13&&d.rejection<13.2&&d.cool===1,
   'polar summer leaves more radiator margin than a 385 K slab')
{
 const el=12*Math.PI/180
 const dawn={x:Math.cos(el),y:0,z:Math.sin(el),vis:1},mid={x:0,y:0,z:1,vis:1},dusk={...dawn,x:-dawn.x}
 const testP=P.radiator(hot,mid)/1000
 assert.ok(testP>9.3&&testP<9.45)
 const q=(s,shade=true)=>P.radiator(hot,s,330,{},shade)
 const {lit,shadow}=hatchBeam(dawn.x,dawn.y,dawn.z)
 ok(shadow/lit>.74&&shadow/lit<.79&&q(dawn)-q(dawn,false)>400&&q(dusk)===q(dusk,false),
    'the ogive intercepts about 76% of the 12° morning beam and none from the west')
 ok(q(mid)===q(mid,false)&&q(mid)<q(dawn)-2000,
    'solar altitude changes available rejection at the same ground temperature')
 ok(P.radiator(hot,mid,330,{roll:.3})<q(mid),
    'the cooling calculation follows the deck attitude')
 // Apply the same weather to the line, extractor and compute rack.
 const busy=structuredClone(y)
 busy.assembly=true;busy.progress=.5;busy.span=null
 busy.t=d.t;busy.temp=hot;busy.sun=mid
 const lab=rates(busy,mid,hot)
 assert.ok(lab.cool>.80&&lab.cool<.83&&Math.abs(11.5*lab.cool-lab.rejection)<1e-9&&lab.grid===1&&!lab.compute)
 busy.temp=d.temp;busy.sun=P.sky(busy.t);step(busy)
 ok(busy.cool===1&&busy.rejection>11.5&&busy.grid===1&&rates(busy).compute===4,
    'an 11.5 kW loop saturates with high overhead sun, but runs with the polar sun')
 resume(busy,1)
 busy.t=1500000;busy.span=null;busy.temp=120;busy.sun=P.sky(busy.t);step(busy)
 ok(busy.cool===1&&busy.rejection>13.9&&!rates(busy).compute&&rates(busy).lineKw===3.5,
    'the cold night allows a full assembly line but no paid compute')
}
run(d,1540000-d.t);ok(d.gen===PLANT.firm&&d.temp<130&&d.cool===1&&d.sun.vis===0&&d.rejection>13.9&&d.rejection<14,'lunar night: no solar power, cold ground, full radiator capacity')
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
 const {shapes,fitProgress}=await import('../src/masonry.mjs')
 const {estimates}=await import('../src/timing.mjs')
 const {stopReason}=await import('../src/playback.mjs')
 const yard=(preset='standard',seed=554,tie=1)=>init({tier:'heavy',seed,realism:{preset,remote:false},
  items:{rails:1,starter:1,furnace:1,builder:2,reactor:1,feed:600,tie}})
 const orderPart=(w,id,shape,tie=false,dir=0,h=.5)=>{
  assert.equal(request(w,id,dir,h,'',-1,shape,tie),'')
  return w.jobs[0]
 }
 const deliver=(w,...args)=>{
  const j=orderPart(w,...args)
  until(w,()=>!w.jobs.length,50000)
  return j.dest.id
 }
 const a=yard(),before=structuredClone(a),legacy=yard('intro')
 assert.equal(quote(legacy,0,0,1,'','column').err,'blocked')
 assert.equal(quote(legacy,0,0).fit,undefined)
 assert.equal(quote(yard('standard',554,0),0,0,1,'','frame',true).err,'tie')
 const unsupported=quote(a,0,0,.70,'','arch')
 assert.ok(!unsupported.err&&unsupported.critical.open&&unsupported.critical.safety===0&&unsupported.warnings.includes('load'))
 assert.equal(Object.keys(shapes).length,8)
 for(const [key,{base,perM}] of Object.entries(shapes)){
  const q=quote(a,0,0,.75,'',key)
  assert.equal(q.err,'')
  assert.equal(q.cost,base+.75*perM)
  assert.deepEqual(q.dest.links,[0])
  assert.equal(q.dest.factor,1)
  assert.ok(q.critical&&q.fit.seconds===24&&q.fit.drive<q.fit.limit)
 }
 assert.deepEqual(a,before)
 assert.deepEqual(freightBatch({tie:2,feed:300}).items,{tie:2,feed:194})
 assert.equal(shippingQuote(a,'small',{tie:2}).goods,8)
 ok(true,'eight printable sections, matching Earth cargo and preview without mutation or reservation')
 const shipment=init({tier:'heavy',items:{rover:1,starter:1,builder:1,furnace:1,rails:1,feed:100,reactor:1},
  realism:{preset:'standard',remote:false}})
 const imported=shipment.accounts.imported
 assert.equal(order(shipment,'small',{tie:2}),'')
 until(shipment,()=>!!shipment.rovers[0].freight,270000)
 assert.equal(shipment.ties,0)
 assert.equal(shipment.rovers[0].load,6)
 until(shipment,()=>shipment.ties===2)
 assert.equal(shipment.accounts.imported,imported+6)
 const deck=deliver(shipment,0,'column',false,0,.4)
 const under=orderPart(shipment,deck,'column',false,5,.4)
 assert.equal(under.access,0)
 until(shipment,()=>!shipment.jobs.length,12000)
 // The low column also engages the side of the starter. Both pairs
 // of keys have to be installed before either route becomes live.
 assert.deepEqual(cell(shipment,under.dest.id).links,[deck,0])
 assert.deepEqual(under.faces,[4,1])
 assert.equal(under.fit.seconds,46)
 assert.equal(remove(shipment,under.dest.id),'')
 assert.equal(shipment.jobs[0].access,0)
 until(shipment,()=>!shipment.jobs.length)
 assert.equal(shipment.feed,62.4)
 ok(true,'a rover carries Earth ties to the dock and the arm inserts and withdraws through the open side bay')
 const opts=quote(a,0,0,.5,'','column',true),eta=estimates(a,opts)
 const j=orderPart(a,0,'column',true)
 assert.equal(a.ties,0)
 assert.equal(a.packedFeed,558)
 assert.equal(balance(a).mass,a.plan.landed)
 assert.equal(request(a,0,2,.5,'',-1,'lintel',true),'tie')
 until(a,()=>j.phase==='lock'&&fitProgress(j).insert>0,10000)
 assert.equal(a.cells.length,1)
 assert.equal(balance(a).mass,a.plan.landed)
 configure(a,'builder0',1,'off')
 const frozen=j.q
 run(a,60)
 assert.equal(j.q,frozen)
 configure(a,'builder0',1,'all')
 until(a,()=>fitProgress(j).drive>.25)
 assert.equal(rates(a).loads.find(l=>l.id==='builder0').kw,.3)
 resume(a,5)
 assert.equal(a.cells.length,1)
 until(a,()=>fitProgress(j).tighten>.8)
 assert.equal(a.cells.length,1)
 until(a,()=>j.fixed)
 assert.ok(Math.abs(a.t-60-eta.print-eta.place)<.15)
 assert.equal(a.cells.length,2)
 assert.equal(a.cells[1].reference,a.temp)
 until(a,()=>!a.jobs.length)
 assert.equal(balance(a).mass,a.plan.landed)
 assert.equal(origin(a).local,0)
 assert.equal(remove(a,j.dest.id),'')
 assert.equal(a.ties,0)
 assert.equal(a.cells.length,2)
 until(a,()=>a.jobs[0].fixed)
 assert.equal(a.cells.length,1)
 assert.equal(a.ties,0)
 until(a,()=>!a.jobs.length)
 assert.equal(a.ties,1)
 assert.equal(a.packedFeed,600)
 assert.equal(balance(a).mass,a.plan.landed)
 ok(true,'wrist power, tenon, keys and preload precede support, reverse trip precedes material recovery')
 const tight=yard('realistic',1907)
 const jammed=orderPart(tight,0,'lintel',true)
 assert.ok(jammed.fit.insert>jammed.fit.limit&&jammed.warnings.includes('jam'))
 until(tight,()=>jammed.stuck,10000)
 assert.equal(stopReason(['jam'],{}),'jam')
 assert.equal(tight.cells.length,1)
 resume(tight,2)
 assert.equal(retreat(tight),'')
 until(tight,()=>!tight.jobs.length)
 assert.equal(tight.ties,1)
 assert.equal(tight.feed,600)
 assert.notEqual(quote(tight,0,0,.5,'','lintel').fit.clearance,jammed.fit.clearance)
 const slack=yard('realistic',1589)
 const loose=orderPart(slack,0,'column')
 assert.ok(loose.fit.loose&&loose.warnings.includes('loose'))
 assert.notEqual(loose.dest.factor,1)
 until(slack,()=>!slack.jobs.length,10000)
 assert.equal(slack.cells.at(-1).loose,true)
 const cold=slack.members[0].thermal
 // At this south-polar site the first 30,000 s warm the core by
 // less than 0.1 K. Cross a full 1 K skin-temperature sample.
 run(slack,150000)
 assert.notEqual(slack.members[0].thermal,cold)
 ok(true,'batch strength and gap persist, jam waits for recall and the settled deck is checked on thermal change')
 const bridge=yard()
 const left=deliver(bridge,0,'buttress',false,0,1.18)
 let id=deliver(bridge,left,'frame',false,2)
 id=deliver(bridge,id,'frame')
 id=deliver(bridge,id,'frame')
 const right=deliver(bridge,id,'column',false,3,.69)
 const span=deliver(bridge,left,'arch',false,0,.70)
 assert.equal(cell(bridge,left).z,cell(bridge,right).z)
 assert.ok(cell(bridge,left).feet&&cell(bridge,right).feet)
 assert.equal(cell(bridge,span).feet,0)
 assert.ok(bridge.members.find(m=>m.id===span).thrust>0)
 assert.ok(route(bridge,right).includes(span))
 const touching=structuredClone(bridge)
 cell(touching,span).links=[]
 assert.equal(route(touching,span),null)
 ok(true,'different height abutments, common rail plane, keyed arch, thrust and no implicit links')
 for(const tied of [false,true]){
  const w=yard()
  let id=0
  for(let i=0;i<3;i++)id=deliver(w,id,'lintel',tied&&!i)
  const q=quote(w,id,0,.5,'','lintel')
  assert.equal(q.critical.id,w.cells[1].id)
  assert.equal(q.critical.side,'top')
  // A hypothetical placement at the full extension has the largest
  // moment. On the bare row strength is crossed even before release.
  assert.equal(q.criticalStage,'placed')
  assert.equal(q.warnings.includes('load'),!tied)
  assert.equal(q.critical.safety<1,!tied)
  deliver(w,id,'lintel')
  if(tied){
   assert.ok(!w.failure&&w.cells.length===5&&w.ties===0)
   assert.equal(balance(w).mass,w.plan.landed)
  }else{
   assert.ok(w.failure.mode==='bending'&&w.failure.tension>4e6)
   assert.equal(w.lost.length,1)
   assert.equal(w.cells.length,1)
   const part=w.debris.find(d=>d.cracked)
   assert.ok(part&&!part.landed&&part.shape==='lintel')
   assert.equal(w.debris.reduce((sum,d)=>sum+d.cost,0),4*42)
   until(w,()=>w.debris.every(d=>d.landed))
   assert.equal(quote(w,0,0,1).err,'taken')
   assert.equal(salvage(w,part.id),'')
   until(w,()=>!w.jobs.length)
   assert.equal(w.packedFeed,600-3*42)
   assert.equal(w.feed,w.packedFeed)
  }
 }
 ok(true,'fourth lintel breaks under the moving builder, reachable fragments return once, root rods permit the same reach')
 // Contact fixture. Release two 42 kg lintels over a third, top first
 // in the list. Only the keyed member can be used as a rail.
 const pile=yard(),base=deliver(pile,0,'lintel'),tare=balance(pile).mass
 const piece=z=>({x:1,y:0,z,h:.5,k:'',shape:'lintel',cost:42,vx:0,vy:0,vz:0,roll:0,pitch:0,id:pile.uid++,landed:false})
 pile.debris.push(piece(3),piece(2.2))
 run(pile,2)
 assert.ok(pile.debris.every(d=>d.landed&&d.support===base))
 assert.equal(pile.debris[0].below,pile.debris[1].id)
 assert.equal(balance(pile).mass,tare+84)
 assert.ok(Math.abs(pile.members[0].moment-3*34.104)<.2)
 assert.equal(quote(pile,base,0,1,'block').err,'taken')
 assert.equal(remove(pile,base),'')
 until(pile,()=>pile.jobs[0]?.fixed)
 assert.ok(pile.debris.every(d=>!d.landed&&d.support==null&&d.vz<0))
 run(pile,2)
 assert.ok(pile.debris.every(d=>d.landed&&d.support==null))
 assert.equal(pile.debris[0].z-pile.debris[1].z,.5)
 assert.equal(balance(pile).mass,tare)
 ok(true,'loose stacked parts load their support, obstruct equipment and fall again when it is removed')
}
{
 const w=init()
 assert.equal(order(w,'small',{core:1}),'lock')
 assert.deepEqual(Object.values(freight).map(f=>f.mass),[1,60,180,12,9,1500,55,100,160,350,145,30,60,230,20,25,70,180,90,80,65,75,80,10,12,260,140,180,90,8,150,100,1,2,1,2,1,.5,.05,.5,1,.01,.1,.5,6,8,.1,8,1,8,.015,.01,2,48,200,300,150,150,120,90,60,80,120,40,60,110,180,45,35,300,300,300,240,100,14,180,175,300,300,200,180,150,340,165,100,60,120,195,207,400,200,250,250,400,10,120,57,70,26,60,75,95,2.15,40,120,30,10,10,8,20,49,10,20,10,24,6,8,12,92,1,130,42,99,25,100,100,98,86,42,3,6,92,150,55,28,90,6,30,12,1,.025,.04,120,3])
 w.free=true;w.credits=150
 assert.equal(rates(w).income,0)
 const before=structuredClone(w)
 for(const [tier,items,error] of [
  ['small',{},'empty'],['small',{film:0},'empty'],['small',{feed:-1},'invalid'],
  ['small',{rover:.5},'invalid'],['small',{core:NaN},'invalid'],['small',{feed:Infinity},'invalid'],
  ['small',{other:2},'invalid'],['toString',{core:1},'invalid'],['small',{feed:'1'},'invalid'],
  ['small',{mirror:16},'volume'],['small',{rover:1,mirror:3,feed:1},'volume'],['large',{feed:1},'fund']
 ])assert.equal(order(w,tier,items),error)
 assert.deepEqual(w,before)
 assert.equal(shippingQuote(w,'small',{core:2}).goods,66.5)
 assert.equal(shippingQuote(w,'small',{feed:100}).goods,42.75)
 ok(shippingQuote(w,'small',{core:2}).remaining>0&&launchCost(flights.large,w.economy)>150,
    'local robot contract covers a small launch and two cores, large vehicle needs savings')
 w.credits=5000
 assert.equal(shippingQuote(w,'small',{rover:1,mirror:3}).volume,1.5)
 assert.equal(shippingQuote(w,'small',{rover:1,mirror:3}).err,'')
 for(const [tier,kg,usd] of [['small',289,34.5e6],['medium',688,62.5e6],['large',1537,122e6]]){
  const vehicle=flights[tier]
  assert.equal(launchCost(vehicle,w.economy),usd/800000)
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
 assert.equal(q.goods,(275*.45+70+50+35)*.95)
 assert.equal(order(w,'medium',items),'')
 items.feed=0
 assert.equal(w.credits,500-62.5e6/800000-q.goods)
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
 assert.ok(!r.load&&!r.freight&&w.feed===275&&!w.raw&&!w.tailings&&!w.delivered)
 assert.ok(!Object.values(l.items).some(Boolean)&&w.landers.length===1&&w.order.left>0)
 ok(true,'mixed cargo stays on the lander, then in powered bins until docked, across save, flight, hoist and several trips')
}
{
 const w=init()
 w.free=true;w.credits=1000;w.assembly=true
 assert.equal(order(w,'medium',{rover:2,core:1}),'')
 const count=roverInventory(w).total
 assert.equal(count,4)
 assert.equal(roverInventory(w).inFlight,2)
 w.order.left=1
 run(w,1)
 assert.equal(w.rovers.length,1)
 assert.equal(w.landers[0].items.rover,2)
 assert.equal(roverInventory(w).total,count)
 assert.equal(roverInventory(w).packed,2)
 step(w)
 const r=w.rovers[1],l=w.landers[0]
 assert.ok(r.ramp&&r.y>l.y&&r.y<l.y+.01&&!r.hold)
 resume(w,2)
 assert.ok(r.wheel>0&&r.y>l.y+.5&&w.rovers.length===2)
 until(w,()=>w.rovers.length===3)
 assert.ok(!r.ramp&&w.rovers[2].ramp&&roverInventory(w).total===count&&!l.items.rover)
 assert.equal(roverInventory(w).deployed,3)
 until(w,()=>w.cores===2)
 ok(w.landers[0]===l&&!w.made&&origin(w).share===0,'new collectors stay counted through staging and drive down the ramp in sequence')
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
 for(let i=-80;i<=-12;i++)for(let j=-25;j<=25;j++)w.terrain.dz[i+STRIDE*j]=.38*j*.1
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
 for(let i=-28;i<=-12;i++)for(let j=10;j<=23;j++)eroded.terrain.dz[i+STRIDE*j]=-.38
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
 ok(tracks.every(([a,b,p])=>trail.terrain.pressure[Math.round(10*a)+STRIDE*Math.round(10*b)]===p||a===x&&b===y)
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
 const {roadSoil}=await import('../src/traverse.mjs')
 const {roadFactor}=await import('../src/terrain.mjs')
 const road=roadFactor(plain,area.x,area.y)
 const tyre=s=>P.wheel(100,.3,ROVER.D,ROVER.b,roadSoil(s))
 ok(road===1&&tyre(road).z<tyre(0).z&&tyre(road).Rc<tyre(0).Rc,'swept track reduces both sinkage and rolling resistance')
 ok(plain.rovers[0].dust.scoop>0&&plain.rovers[0].load===0,'grading deposits dust in proportion to actual displaced soil')
 until(full,()=>{
  loaded=Math.max(loaded,full.rovers[0].grade?.cut||0)
  return !full.rovers[0].grade
 },60)
 ok(loaded===ROVER.scoop.d&&peak>0&&peak<loaded&&full.rovers[0].load===ROVER.cap,
    'ballast permits a deeper cut without using up the soil in the bin')
 plain.free=true
 plain.equipment.rack=1
 plain.aiAuto=true
 run(plain,260)
 // Include a dock charge before expecting a load beyond the first three sites.
 assert.ok(plain.delivered>=3*PLANT.site-1e-6)
 until(plain,()=>plain.delivered>3*PLANT.site,60)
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
 const {wheels,tool}=model('rover').parts
 const wheel=wheels[0].geometry,bucket=tool.geometry,r={dust:{rear:.15,front:0,scoop:.1}}
 const draw=()=>{stain(wheel,'wheel',r);stain(bucket,'scoop',r)}
 draw()
 const w=wheel.attributes.dust,b=bucket.attributes.dust
 const versions=[w.version,b.version],bytes=w.array.slice()
 r.dust.scoop+=.1
 draw()
 assert.deepEqual([w.version,b.version],[versions[0],versions[1]+1])
 assert.deepEqual(w.array,bytes)
 r.dust.front+=.1
 draw()
 assert.deepEqual([w.version,b.version],[versions[0]+1,versions[1]+1])
 assert.notDeepEqual(w.array,bytes)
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
 assert.ok(Math.abs(before.draw-(1+P.heater(w.temp)/1000))<1e-10)
 assert.equal(request(w,0,0,1,'film'),'')
 run(w,22)
 ok(w.jobs[0].phase==='lock'&&w.jobs[0].q>4&&!w.jobs[0].fixed&&w.gen===10&&w.cargo.film===2,
    'first roll travels from the hold and produces no power while opening')
 resume(w,20)
 const film=rates(w).film,light=w.sun
 ok(film>.006&&film<.008&&route(w,0)&&w.gen>10&&w.feed===0,'starter roll works without feed and leaves the rail open')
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
 ok(sun.kw>3&&Math.abs(r.direct-sun.kw*.6)<1e-12&&Math.abs(r.draw-(1+.02+8-r.direct+w.cells.length*P.heater(w.temp)/1000))<1e-10&&r.print===8,
    'tracking draws bus power and direct heat offsets only the electrical fraction of sintering')
 const dark=rates(w,P.sky(1500000))
 assert.equal(dark.received,0);assert.equal(dark.print,8);assert.equal(dark.direct,0)
 configure(w,'cell'+b,1,'off')
 assert.equal(rates(w).direct,0)
 configure(w,'cell'+b,1,'all')
 const limited=structuredClone(w)
 limited.store=0
 limited.equipment.rack=1
 configure(limited,'cell'+b,0,'all')
 configure(limited,'furnace',2,'all')
 const shed=rates(limited)
 ok(!shed.received&&shed.print===8,'a shed tracker leaves the full electric request on a high priority furnace')
 run(w,20.1);resume(w,6000)
 assert.equal(w.jobs.length,0)
 assert.equal(remove(w,b),'')
 assert.equal(w.cargo.mirror,1)
 // Pay for both flights up front. Waiting for delivery earns no subsidy.
 w.free=true;w.credits=2*launchCost(flights.small,w.economy)+57+1e-10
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
 assert.ok(hot>250&&hot<260&&hot>w.temp)
 run(w,1500000-w.t)
 const r=rates(w)
 // 01 has retreated to the dock by night. Account for its receiver
 // and insulated 2 m² casing separately from the two frame heaters.
 const standby=(8+P.heater(w.rovers[0].surface,2,293))/1000
 assert.ok(Math.abs(r.loads.find(l=>l.id==='rover0').kw-standby)<1e-10)
 const baseline=1+standby+2*P.heater(w.temp)/1000
 assert.ok(Math.abs(baseline-r.draw-r.saved/1000)<1e-10)
 ok(!w.sun.vis&&r.saved>0&&cell(w,a).kelvin<hot&&r.draw<baseline,
    'sintered block heats in sunlight and cools while displacing heater demand at night')
 const copy=structuredClone(w),f=outlook(w)
 assert.deepEqual(w,copy)
 assert.ok(f.seconds>0&&P.sky(w.t+f.seconds).vis===0&&P.sky(w.t+f.seconds-DT).vis>0&&f.used<f.generation&&f.store===w.cap)
 run(w,120.3);resume(w,1234.7)
 ok(true,'night forecast crosses dawn without changing the live world, stored heat survives a partial sample')
}
{
 const w=init();w.raw=200;w.feed=100;w.store=0
 const a=frame(w,1,0,1,'mill'),b=frame(w,0,1,1,'mill')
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
 configure(w,'cell'+a.id,0,'night')
 configure(w,'cell'+b.id,1,'night')
 const left=w.raw
 run(w,100)
 assert.equal(w.raw,left)
 resume(w,75.5)
 assert.equal(rates(w,P.sky(1500000)).print,0)
 assert.equal(rates(w,P.sky(1500000)).sieve,3.5)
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
 run(w,P.nextLightChange(0,w)-30)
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
 ok(w.feed===0&&Math.abs(w.progress-60*3500/52.8e6)<1e-10,'assembly waits for every scheduled machine and reserves feed only on start')
}
{
 const w=init()
 // The trackers emerge over the surveyed horizon at t=1,715,950 s.
 // A shed base branch cannot stop an off-dock drive with its own pack.
 w.t=1715945;w.sun=P.sky(w.t);w.temp=120;w.store=0
 Object.assign(w.equipment,{reactor:0,solar:1});step(w);w.store=0;w.span=null
 target(w,0);configure(w,'rover0',0,'all')
 assert.equal(rates(w).rovers[0],1)
 assert.equal(rates(w).loads.find(l=>l.id==='rover0').kw,0)
 const bulk=structuredClone(w)
 run(bulk,10)
 for(let i=0;i<300;i++)step(w)
 assert.deepEqual(bulk,w)
 assert.ok(rates(w).rovers[0]>0&&!w.rovers[0].suspended)
 ok(true,'the rover keeps driving through base sunrise identically at all speeds')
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
 const w=init({tier:'heavy',items:{reactor:1,rack:1}})
 const cash=w.credits
 assert.equal(rates(w).link,10)
 run(w,3600)
 assert.ok(Math.abs(w.credits-cash-9.6/700000)<1e-10&&Math.abs(w.computeCredits-9.6/700000)<1e-12)
 assert.ok(Math.abs(w.computeKwh-4)<1e-12)
 for(const id of ['radio','base','rack']){
  configure(w,id,1,'off')
  const paid=w.credits
  run(w,60)
  assert.equal(w.credits,paid)
  configure(w,id,1,'all')
 }
 assert.equal(rates(w,P.sky(1500000)).compute,0)
 w.earthDir=[0,0,-1]
 assert.equal(rates(w).link,0)
 w.earthDir=[-.65,0,.76] // above horizon but masked by a deployed door
 assert.equal(rates(w).link,0)
 delete w.earthDir
 assert.equal(rates(w).compute,4)
 w.port.guest={connected:true,arrived:w.t}
 assert.equal(rates(w).guestMbps,2)
 assert.equal(rates(w).compute,3.2)
 w.port.guest=null
 w.aiAuto=true
 assert.equal(rates(w).compute,3)
 w.aiAuto=false
 w.damage=.55
 assert.ok(rates(w).grid<1&&!rates(w).income)
 ok(true,'rack earns only for work delivered over a clear powered link with bandwidth left after guest use')
}
{
 const w=init({tier:'heavy',items:{rover:1,extractor:1,tank:1,solar:2,battery:2,sieve:1},realism:{preset:'realistic'}})
 const r=w.rovers[0]
 assert.ok(target(w,0,'ice'))
 until(w,()=>r.dig&&r.load===100,4000)
 const {workLight}=await import('../src/traverse.mjs')
 for(const supply of [0,.5,1])assert.equal(workLight(w,r,supply),supply)
 until(w,()=>r.load===200,3000)
 const frozen=r.ice
 assert.equal(workLight(w,r,1),0)
 assert.equal(workLight(w,{x:1,y:0,goal:{}},1),0)
 assert.ok(frozen>13.12&&frozen<13.13&&r.kwh<1.1&&r.aux>40&&w.ice===0)
 assert.ok(target(w,0,'dock'))
 until(w,()=>!r.load,2300)
 assert.equal(w.ice,frozen)
 assert.ok(Math.abs(w.delivered+frozen-200)<1e-8)
 w.feedIce=true;w.span=null
 run(w,5000)
 assert.ok(w.water>0&&w.ice>0&&!w.hydrogen&&!w.oxygen)
 const saved=restorePower(JSON.parse(JSON.stringify(w)))
 for(const a of [w,saved]){
  run(a,80000)
  assert.equal(a.ice+a.water,0)
  assert.ok(Math.abs(a.hydrogen+a.hydrogenBoiled-frozen/9)<1e-8)
  assert.ok(Math.abs(a.oxygen+a.boiled-8*frozen/9)<1e-8)
 }
 ok(true,'polar cargo, heater, sealed ice, stored water and electrolysis conserve mass across reload')
}
{
 const w=init({tier:'heavy',items:{rover:1,reactor:1}}),r=w.rovers[0]
 w.landing={x:-2,y:-40}
 w.freightRoute={mode:'hold',via:{x:-4,y:-18}}
 assert.equal(order(w,'medium',{feed:300}),'')
 run(w,PLANT.flight+1)
 assert.ok(!r.goal&&w.landers[0].items.feed===300)
 w.freightRoute.mode='once';w.span=null
 run(w,1)
 assert.ok(r.path.some(p=>p.via))
 until(w,()=>r.freight)
 assert.ok(r.path.some(p=>p.via))
 run(w,300)
 assert.equal(w.feed,200)
 assert.equal(w.landers[0].items.feed,100)
 w.freightRoute.mode='repeat';w.span=null
 until(w,()=>w.feed===300)
 ok(true,'cargo waits on the lander, follows the waypoint both ways and resumes on command')
}
{
 const w=init({tier:'heavy',items:{reactor:1,extractor:1,tank:1}})
 w.feedIce=true
 run(w,3600)
 assert.ok(!w.oxygen&&!w.hydrogen&&!w.ice)
 w.ice=9
 run(w,56250)
 assert.ok(w.ice<1e-9&&w.hydrogenBoiled>0&&w.boiled>0)
 assert.ok(Math.abs(w.oxygen+w.boiled-8)<1e-9&&Math.abs(w.hydrogen+w.hydrogenBoiled-1)<1e-9)
 const g=init({tier:'heavy',items:{reactor:1,extractor:1}})
 g.tailings=10
 run(g,6000)
 assert.equal(g.tailings,10)
 assert.equal(g.oxygen,0)
 g.equipment.tank=1;g.oxygen=250
 assert.equal(rates(g).extractor,0)
 run(g,86400)
 assert.ok(g.oxygen<=250&&g.boiled>0&&g.tailings>0&&g.tailings<10)
 assert.ok(Math.abs(g.oxygen+g.boiled+g.slag+g.tailings-260)<1e-8)
 ok(true,'no gas without stock and tanks, independent boil-off, full-tank and ice inlet mass conservation')
}
{
 const w=init({tier:'heavy',items:{reactor:1,rover:1,sieve:1}})
 collect(w)
 assert.equal(order(w,'small',{extractor:1,tank:1}),'')
 run(w,PLANT.flight)
 until(w,()=>w.unpacked.extractor===.5)
 assert.ok(!w.equipment.extractor&&w.tailings===100)
 until(w,()=>w.unpacked.tank===.5)
 assert.ok(w.equipment.extractor&&!w.equipment.tank&&!w.oxygenMade&&!rates(w).extractor)
 until(w,()=>w.equipment.tank)
 assert.equal(rates(w).extractor,4)
 assert.equal(order(w,'small',{rack:1}),'')
 run(w,PLANT.flight)
 assert.ok(!w.tailings&&w.oxygen>10&&w.accounts.paid.oxygen&&!w.computeCredits)
 until(w,()=>w.equipment.rack)
 const balance=w.credits
 assert.ok(!w.computeCredits&&rates(w).compute===4)
 run(w,900)
 assert.ok(Math.abs(w.computeKwh-1)<1e-10&&Math.abs(w.credits-balance-2.4/700000)<1e-10)
 ok(true,'a collector hauls two extractor crates, two tank crates and a rack from real flights before any service is billed')
}
{
 const {composition,cutOre,MIX_DEPTH}=await import('../src/geology.mjs')
 // At seed 0 and the origin both phases vanish. Equal 5 cm slices
 // yield (10 + 11) / 2 = 10.5% ilmenite.
 const base=init({...presets.standard,seed:0})
 assert.deepEqual(composition(base,0,0,0),{ore:10,water:70,fe:14,ti:5})
 const deep=composition(base,0,0,MIX_DEPTH)
 assert.deepEqual(deep,{ore:11,water:35,fe:15,ti:5.5})
 assert.ok(Math.abs(cutOre(base,0,0,.1,.2)-10.5)<1e-12)
 const old=init(),expected=composition(old,0,0,0)
 delete old.seed
 assert.deepEqual(composition(restorePower(old),0,0,0),expected)
 ok(expected.ore!==10,'seeded near-surface and buried grades survive reload, with a default for old saves')

 const w=init({tier:'heavy',items:{rover:1,sieve:1,reactor:1,extractor:1,tank:1}}),r=w.rovers[0],[a,b]=w.sites
 configure(w,'sieve',1,'off')
 // A broad previous cut exposes deeper material at B without
 // closing the route. Split one bin between the two sites.
 excavate(w,b,900,2)
 assert.ok(ground(b.x,b.y)-ground(b.x,b.y,w)>MIX_DEPTH)
 assert.ok(target(w,0,'rock',a.id))
 until(w,()=>r.dig&&r.load>=50)
 const first=r.load,shallow=composition(w,a.x,a.y,0).ore,buried=composition(w,b.x,b.y,.2).ore
 assert.ok(target(w,0,'rock',b.id))
 until(w,()=>r.load===200&&!r.dig)
 const weighted=first*shallow+(200-first)*buried
 assert.ok(Math.abs(r.ore-weighted/200)<1e-10)
 target(w,0,'dock');until(w,()=>!r.load)
 assert.ok(Math.abs(w.rawOre-weighted/200)<1e-10)
 // Mix 100 kg at 10% into the hopper. The 300 kg charge gives 150 kg
 // of feed and 150 kg of rejects. At 4 kW, 1 kg takes 1500 seconds.
 r.load=100
 assert.ok(deposit(w,0))
 const ore=(weighted+1000)/300,yieldKg=.1+.001*ore
 run(w,120)
 assert.ok(!w.oxygenMade&&!w.tailings&&w.raw===300)
 configure(w,'extractor',1,'off')
 configure(w,'sieve',1,'all')
 run(w,6000)
 assert.ok(!w.raw&&Math.abs(w.tailings-150)<1e-9&&Math.abs(w.tailingsOre-ore)<1e-9)
 configure(w,'extractor',1,'all')
 const toBatch=advanceTicks(w,16000*30,undefined,()=>w.oxygenMade>=1)
 assert.equal(toBatch,Math.ceil(1500/yieldKg*30))
 assert.ok(w.accounts.paid.oxygen)
 run(w,10.1);resume(w,225000)
 assert.ok(w.boiled>0&&Math.abs(w.slag+w.feed+w.oxygen+w.boiled-300)<1e-8)
 ok(w.tailings<1e-9&&Math.abs(w.oxygenMade-150*yieldKg)<1e-9,
    'mixed-depth excavation sets the actual 1 kg milestone, slag mass and liquid oxygen yield across a save')
}
{
 const {impactForecast}=await import('../src/sim.mjs')
 const {composition,MIX_DEPTH}=await import('../src/geology.mjs')
 const base=(science=1)=>init({tier:'large',items:{rover:1,solar:1,battery:1,science}})
 const reload=w=>restorePower(JSON.parse(JSON.stringify(w)))
 const aim={x:16,y:-4},items={feed:1}
 let w=base()
 const before=structuredClone(w),small=shippingQuote(w,'small',items,aim)
 // The polar approach now allows the small stage to hit this target.
 // Exercise the same rejection path with a test tank whose venting
 // area is four times nominal. Restore it before testing the flight.
 assert.ok(small.stage.required<small.stage.available)
 assert.equal(order(structuredClone(w),'small',items,aim),'')
 const launcher=P.FIRST_ROCKETS.small,scale=launcher.scale
 try{
  launcher.scale=2*scale
  const depleted=shippingQuote(w,'small',items,aim)
  assert.ok(depleted.stage.required>depleted.stage.available)
  assert.equal(order(w,'small',items,aim),'propellant')
 }finally{launcher.scale=scale}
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
 ok(!r.load&&!w.feed&&!w.raw&&!w.tailings&&!w.oxygen&&!w.delivered,'ballistic fallout coats and damages equipment without yielding ore, identical across bulk and resumed single ticks')
 run(w,w.order.left)
 assert.ok(!w.order&&w.landers[0].items.feed===1&&w.impacts.length===1)
 until(w,()=>w.feed===1,180)
 ok(!w.raw&&!w.delivered,'the same flight still lands and delivers only its purchased cargo')

 for(const reason of ['camera','offline','dark','obscured','distant']){
  // Winter shadows can outlast the pack. Use a powered camera so the
  // darkness assertion isolates illumination of the ejecta column.
  const a=reason==='dark'?init({tier:'heavy',items:{science:1,reactor:1}}):base(reason==='camera'?0:1)
  if(reason==='dark'){a.t=.45*P.MOON.year;a.sun=P.sky(a.t)}
  const point=reason==='obscured'?{x:-24,y:3}:reason==='distant'?{x:5000,y:0}:aim
  assert.equal(order(a,'medium',reason==='camera'?{science:1}:items,point),'')
  // The camera on this flight arrives too late. An installed camera
  // can also lose power after launch, even if the quote was favourable.
  if(reason==='offline')configure(a,'science',1,'off')
  advanceTicks(a,Math.round((a.order.stage.t-a.t)*30)+6)
  assert.deepEqual(a.impacts[0].observation,{reason})
 }
 ok(true,'no spectrum without an installed powered camera, sunlight, line of sight and sufficient range')
 const point={x:3200,y:-4}
 // The surveyed profile drops about 777 m to the old target. The rim
 // blocks its ejecta. Use the station's reference plane as an additional
 // optical control, flying exactly the same trajectory in both worlds.
 for(const reference of [false,true]){
  const far=base()
  if(reference)far.terrain.estimated=true
  assert.equal(order(far,'medium',items,point),'')
  const remote=far.order.stage
  assert.deepEqual(impactForecast(far,remote),{risk:{},reason:reference?'':'obscured'})
  advanceTicks(far,Math.round(remote.t*30)+Math.ceil(remote.fallTime*30)+1)
  assert.ok(!far.damage&&!far.arrays&&!far.rovers[0].dust)
  assert.ok(!far.terrain.rev&&ground(point.x,point.y,far)===(reference?0:ground(point.x,point.y)))
  if(reference)assert.equal(far.impacts[0].observation.layers.length,2)
  else assert.deepEqual(far.impacts[0].observation,{reason:'obscured'})
 }
 ok(true,'a distant impact records both layers when visible, stays hidden behind the real ridge and never alters the field or coats equipment')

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
 const grade=second.observation.layers[0].ore
 assert.ok(Math.abs(grade.value-original[1].ore)<=grade.error)
 for(const p of [aim,...twice.sites,...twice.rovers])
  assert.equal(ground(p.x,p.y,twice),ground(p.x,p.y,copy))
 ok(twice.terrain.impacts.length===2,'repeat impacts preserve the archive and sample the already exposed layer')
}
{
 const {realism,features,PACK,dock}=await import('../src/realism.mjs')
 const {estimates}=await import('../src/timing.mjs')
 const {stopReason}=await import('../src/playback.mjs')
 const world=(preset='realistic',flags)=>init({...presets.standard,roverSpec:{mount:'none'},realism:realism(preset,flags)})
 const live=world(),classic=init(),standard=world('standard')
 for(const key in features){
  assert.equal(classic.realism[key],false)
  // Rough terrain is explicitly opt-in even on the realistic preset.
  assert.equal(live.realism[key],key!=='rough')
  if(key==='rough')assert.ok(world('realistic',{rough:true}).terrain.rough)
  assert.equal(standard.realism[key],features[key].standard)
  const custom=world('realistic',{[key]:false})
  assert.deepEqual(JSON.parse(JSON.stringify(custom)).realism,{...live.realism,[key]:false})
  assert.equal(custom.credits,live.credits)
 }
 ok(live.credits<standard.credits&&standard.credits<classic.credits,
  'preset economies change carryover independently of individual work rates')

 const r=live.rovers[0]
 assert.ok(target(live,0))
 let peak=0
 until(live,()=>{peak=Math.max(peak,r.w);return r.dig})
 assert.ok(peak<=.18&&peak>.14&&r.kwh<PACK)
 const before=r.kwh,heat=r.aux
 assert.ok(heat>0)
 const copy=w=>JSON.parse(JSON.stringify(w))
 const individual=copy(live)
 for(let tick=0;tick<3030;tick++)step(individual)
 run(live,99)
 assert.equal(r.load,0)
 const resumed=copy(live)
 run(live,2);run(resumed,2)
 assert.deepEqual(copy(resumed),copy(live))
 assert.deepEqual(copy(individual),copy(live))
 assert.equal(r.load,5)
 assert.ok(Math.abs(estimates(live).active[0].seconds-3899)<1e-8)
 configure(live,'rover0',1,'off')
 const partial=r.stroke,energy=r.kwh
 // The breaker suspends excavation, but the receiver and thermostat
 // stay on the cells. This patch stays at its dark equilibrium.
 const reserve=8+P.heater(r.surface,2,293),waiting=reserve*8000/(.95*3.6e6)
 run(live,8000)
 assert.equal(r.stroke,partial);assert.ok(Math.abs(energy-r.kwh-waiting)<1e-10)
 configure(live,'rover0',1,'all')
 const loaded=advanceTicks(live,4000*30,undefined,w=>stopReason(w.events,{}))
 assert.equal(loaded,3899*30)
 assert.equal(stopReason(live.events,{}),'pickup')
 assert.ok(Math.abs(before-r.kwh-waiting-(160+heat)*4000/(.95*3.6e6))<1e-10)
 ok(r.load===200,'real strokes preserve time, material and energy across stops, saves and acceleration')
 assert.ok(target(live,0,'dock'))
 until(live,()=>r.unloading)
 assert.equal(estimates(live).active.find(a=>a.kind==='unload').seconds,80)
 configure(live,'rover0',1,'off')
 run(live,90)
 assert.equal(r.unloading,80)
 configure(live,'rover0',1,'all')
 run(live,79)
 assert.equal(live.raw,0)
 assert.equal(r.load,200)
 assert.equal(deposit(live,0),true)
 assert.equal(r.unloading,1)
 run(live,1)
 assert.equal(live.raw,200)
 assert.equal(r.load,0)
 const empty=r.kwh
 // The new approach changes the time spent on each thermal patch.
 // At the dock a tiny shortfall can remain below the 293 K set point.
 const {vehicle}=await import('../src/rover.mjs')
 assert.ok(r.surface<r.inside&&r.inside<=293)
 const topUp=Math.min(P.heater(0,2),vehicle(r).mass*P.BLOCK.cp*(293-r.inside)/60)
 const dockAux=(8+P.heater(r.surface,2,r.inside)+topUp)/1000
 assert.ok(Math.abs(rates(live).loads.find(l=>l.id==='rover0').kw-.5-dockAux)<1e-10)
 run(live,720)
 assert.ok(Math.abs(r.kwh-empty-.09)<1e-10)
 run(live,4080)
 ok(r.kwh===PACK&&live.raw===0&&live.feed===100,'dock powers the unload and charges the vehicle while sieving')
 const spent=world(),truck=spent.rovers[0]
 truck.kwh=1/3.6e6
 target(spent,0)
 run(spent,120)
 assert.equal(truck.kwh,0)
 assert.equal(stopReason(spent.events,{}),'emptyPack')
 assert.equal(truck.load,0)
 assert.equal(truck.v,0)
 assert.equal(truck.w,0)
 ok(Math.hypot(truck.x-dock.x,truck.y-dock.y)>1.12,'a stranded vehicle cannot draw power from the distant dock')

 const shifts=world(),driver=shifts.rovers[0],helper=structuredClone(driver)
 Object.assign(helper,dock,{load:5,kwh:1})
 shifts.rovers.push(helper)
 assert.equal(deposit(shifts,1),true)
 run(shifts,80)
 assert.ok(helper.recharging&&!helper.load)
 run(shifts,120)
 assert.equal(shifts.raw,0)
 assert.equal(stopReason(shifts.events,{}),undefined)
 run(shifts,1480)
 assert.equal(helper.kwh,PACK)
 assert.equal(helper.recharging,undefined)
 run(shifts,25)
 ok(helper.dig&&!helper.recharging&&helper.kwh<PACK,
  'automatic hopper and charging cycles keep acceleration active before the next trip')

 const yard=world()
 assert.equal(grade(yard,0,{x:3,y:-2,width:1.2,height:1.2,z:.03}),'')
 const seconds=estimates(yard).active[0].seconds
 until(yard,()=>!yard.rovers[0].grade)
 ok(yard.events.includes('graded')&&yard.t>160&&Math.abs(seconds-yard.t)<10,'low-speed blade feed agrees with the slip controller')

 const {workflow}=await import('./workflow.mjs')
 const result=workflow('realistic')
 assert.ok(result.dig===4000&&result.intervals<200&&result.haul>result.deployed+4100)
 ok(result.firstFrame>14000&&result.collector>84000&&result.delivered>result.collector+PLANT.flight,
  'realistic haul, sintering, rail installation, assembly, supply flight and dock delivery')
}
{
 const {service}=await import('../src/sim.mjs')
 const {SERVICE}=await import('../src/services.mjs')
 const slopeWorld=init(),q=slopeWorld.port
 const node=Math.round(q.x*10)+STRIDE*Math.round(q.y*10)
 slopeWorld.terrain.dz[node]=.48
 assert.equal(service(slopeWorld,'pave'),'steep')
 const w=init(),p=w.port,r=w.rovers[0]
 w.free=true;w.credits=500
 const act=(k,error='')=>assert.equal(service(w,k),error,k)
 act('book','unpaved')
 act('pave','feed')
 w.feed=180;w.packedFeed=18
 act('pave');act('pave','busy')
 assert.equal(w.feed,0);assert.equal(w.packedFeed,0)
 configure(w,'furnace',1,'off');run(w,60)
 assert.equal(p.work.joules,270e6)
 configure(w,'furnace',1,'all');run(w,33750)
 assert.ok(p.ready&&!p.paved&&!p.tiles)
 act('lay')
 until(w,()=>r.load===180)
 assert.ok(!target(w,0)&&!deposit(w,0))
 until(w,()=>p.tiles===1)
 assert.equal(r.load,160)
 resume(w,3)
 until(w,()=>p.paved&&!p.work)
 assert.equal(p.localKg,162)
 assert.ok(!r.load&&p.tiles===9&&origin(w).local===162)
 const credit=w.credits
 act('book');act('book','occupied')
 run(w,PLANT.flight-1)
 assert.equal(p.guest.left,1);assert.equal(w.credits,credit)
 resume(w,1)
 assert.equal(p.visits,1);assert.equal(w.credits,credit+18)
 assert.ok(p.guest.detector+p.guest.methane+p.guest.reserve<flights.small.cargo)
 act('connect','cable')
 w.equipment.cable=1
 const recall=structuredClone(w)
 assert.equal(service(recall,'connect'),'')
 until(recall,()=>recall.port.line?.length>3)
 assert.equal(service(recall,'recall'),'')
 until(recall,()=>!recall.port.work)
 assert.ok(!recall.port.line&&!recall.port.receiver&&!recall.rovers[0].service)
 act('connect')
 until(w,()=>p.line?.length>3)
 configure(w,'rover0',1,'off');run(w,90)
 assert.ok(!p.guest.connected&&!p.kwh&&!p.gb)
 configure(w,'rover0',1,'all')
 until(w,()=>p.guest.connected)
 assert.ok(p.line.length>30&&p.receiver==='guest')
 run(w,86400)
 assert.ok(Math.abs(p.gb-21.6)<1e-7&&Math.abs(p.kwh-24)<1e-7&&Math.abs(p.earned-20.712)<1e-7)
 configure(w,'radio',1,'off')
 const gb=p.gb,days=p.days
 run(w,3600);assert.equal(p.gb,gb);assert.equal(p.days,days)
 configure(w,'radio',1,'all');configure(w,'guestPower',1,'off')
 const kwh=p.kwh
 run(w,3600);assert.equal(p.kwh,kwh);assert.equal(p.gb,gb)
 configure(w,'guestPower',1,'all')
 until(w,()=>!w.sun.vis,1300000)
 const heat=p.heat
 run(w,3600)
 assert.ok(Math.abs(p.heat-heat-.5)<1e-8)
 configure(w,'guestHeat',1,'off')
 const serviceDays=p.days,paid=p.earned
 run(w,3600);assert.equal(p.days,serviceDays)
 assert.ok(Math.abs(p.earned-paid-.036)<1e-8)
 configure(w,'guestHeat',1,'all')
 const expired=structuredClone(w)
 run(expired,Math.ceil(expired.port.guest.arrived+SERVICE.duration-expired.t)+1)
 const frozen=expired.port.earned
 run(expired,3600)
 assert.ok(expired.port.guest.connected&&expired.port.earned===frozen&&!rates(expired).guestMbps)
 assert.equal(service(expired,'depart'),'notReady')
 const outage=structuredClone(w)
 outage.port.damage=true;outage.span=null
 outage.equipment.tank=1;outage.oxygen=10
 const unpaid=outage.port.earned
 assert.equal(service(outage,'sell'),'')
 run(outage,100)
 assert.ok(outage.port.earned===unpaid&&!outage.port.sold&&Math.abs(outage.port.donated-1)<1e-8)
 act('sell','lox')
 w.equipment.tank=1;w.oxygen=70
 act('sell');act('sell','busy')
 configure(w,'guestPump',1,'off');run(w,60)
 assert.equal(p.sold,0)
 configure(w,'guestPump',1,'all')
 run(w,123);resume(w,7)
 assert.ok(Math.abs(p.sold-1.3)<1e-8)
 act('pause');const held=p.sold
 run(w,120);assert.equal(p.sold,held)
 act('sell');until(w,()=>!p.pumping,5200)
 assert.ok(Math.abs(p.sold-SERVICE.sale)<1e-8&&p.guest.oxygen===SERVICE.sale)
 assert.ok(Math.abs(w.oxygen+w.boiled+p.sold-70)<1e-7)
 act('sell','notReady');act('depart','busy')
 act('disconnect')
 until(w,()=>!p.work)
 assert.ok(!p.receiver&&!p.line&&!p.guest.connected)
 act('depart');run(w,7)
 assert.ok(!p.guest&&p.paved)
 const first=w.accounts.paid.pad
 p.damage=true
 act('book','damaged')
 w.feed=180;act('pave');run(w,33751);act('lay')
 until(w,()=>!p.work)
 assert.ok(!p.damage&&p.buried===180&&p.localKg===180&&w.accounts.paid.pad===first)
 ok(true,'paid physical visit, power, heat and radio outages, transfer, departure, and repair without duplicate awards')
}
{
 const {service}=await import('../src/sim.mjs')
 const {roundTrip}=await import('../src/services.mjs')
 const w=init(),p=w.port
 w.free=true;w.credits=500
 const cargo={feed:100}
 const full=shippingQuote(w,'small',cargo)
 assert.equal(order(w,'small',{cable:1,tank:1,methane:1}),'')
 until(w,()=>w.equipment.cable&&w.equipment.tank&&w.equipment.methane&&!w.rovers[0].installing&&!w.rovers[0].recharging,270000)
 const pod=w.landers[0]
 assert.equal(service(w,'reuse'),'lox')
 w.oxygen=240
 assert.equal(service(w,'reuse'),'')
 until(w,()=>p.pumping)
 assert.ok(!w.equipment.methane&&p.empty===1&&!p.own.methane)
 run(w,350)
 assert.ok(Math.abs(p.own.methane-1)<1e-8&&Math.abs(p.own.oxygen-3.5)<1e-8)
 assert.equal(service(w,'fly'),'notReady')
 until(w,()=>p.own.ready,21000)
 assert.equal(p.own.oxygen,roundTrip().oxygen)
 assert.equal(p.own.methane,roundTrip().methane)
 assert.ok(!p.sold&&!p.earned&&Math.abs(w.oxygen+w.boiled+p.transferred-240)<1e-6)
 assert.equal(service(w,'disconnect'),'');until(w,()=>!p.work)
 assert.equal(shippingQuote(w,'small',cargo).discount,0)
 assert.equal(service(w,'fly'),'')
 assert.equal(shippingQuote(w,'medium',cargo).discount,0)
 const q=shippingQuote(w,'small',cargo)
 assert.ok(Math.abs(q.total-full.total+8.89779845*7/8)<1e-7)
 const before=w.credits
 assert.equal(order(w,'small',cargo),'')
 assert.ok(!p.reuse&&!p.own&&!w.landers.length&&w.credits===before-q.total)
 assert.equal(w.order.x,pod.x);assert.equal(w.order.y,pod.y)
 resume(w,5)
 run(w,PLANT.flight-5)
 assert.ok(!w.order&&w.landers.length===1&&w.landers[0].items.feed===100)
 assert.equal(shippingQuote(w,'small',cargo).discount,0)
 ok(true,'one physical ascent, oxidizer and methane consumed, exactly one discounted flight and one returning vehicle')
}
{
 const w=init(),initial=w.credits
 w.free=true
 run(w,3*86400)
 assert.equal(w.credits,initial)
 assert.equal(w.accounts.online,3*86400*30)
 assert.equal(contractIncome(w),0)
 assert.equal(origin(w).share,0)
 ok(!w.made,'three idle days of full power generate no income or local hardware')
 collect(w)
 assert.equal(contractIncome(w),42)
 const first=build(w,0)
 assert.equal(contractIncome(w),96)
 assert.equal(origin(w).local,30)
 assert.equal(remove(w,first),'')
 assert.equal(origin(w).local,0)
 const second=build(w,0)
 const base=balance(w).mass
 build(w,second,0,1,'belt')
 assert.equal(w.spares,230-spareMass('belt'))
 assert.equal(balance(w).mass,base+30)
 assert.equal(origin(w).local,60)
 assert.equal(remove(w,second),'')
 assert.equal(w.spares,230)
 assert.equal(origin(w).local,30)
 const copy=restorePower(JSON.parse(JSON.stringify(w)))
 run(copy,3600)
 assert.equal(copy.credits,initial+96)
 ok(contractIncome(copy)===96,'recovery and reconstruction conserve spare mass and never re-award a milestone')
}
{
 const w=init({tier:'large',items:{starter:1,rails:1,builder:1,furnace:1,feed:90,core:1,solar:2,battery:2}})
 const id=build(w,0)
 assert.equal(quote(w,id,0,1,'battery').err,'spares')
 assert.equal(origin(w).local,0)
 assert.equal(remove(w,id),'')
 assert.equal(w.packedFeed,90)
 const rebuilt=build(w,0)
 assert.equal(w.packedFeed,60)
 assert.equal(w.accounts.paid.frame,undefined)
 assert.equal(origin(w).local,0)
 assert.equal(remove(w,rebuilt),'')
 ok(w.packedFeed===90,'Earth feed stays imported through repeated assembly and recovery')
}
{
 const w=init()
 until(w,()=>!w.sun.vis,1300000)
 const outage=structuredClone(w)
 configure(outage,'heater',1,'off')
 step(outage)
 configure(outage,'heater',1,'all')
 until(outage,()=>outage.sun.vis,1400000)
 assert.equal(contractIncome(outage),0)
 until(w,()=>w.sun.vis,1400000)
 assert.equal(contractIncome(w),96)
 run(w,P.MOON.synodic)
 ok(contractIncome(w)===96,'night proof spans both crossings, rejects even a one-tick outage and pays only once')
}
{
 await campaigns
 ok(true,'all six campaigns reconcile the documented prices, payments and balances')
}
{
 const w=init({tier:'large',items:{rover:2,solar:1}})
 const [a,b]=w.rovers
 configure(w,'rover1',1,'off')
 // Use a gentle strip. Farther west a steep ridge prevents reversing.
 Object.assign(a,{x:1,y:-6,a:0})
 Object.assign(b,{x:3,y:-6})
 const clearance=()=>Math.hypot(a.x-b.x,a.y-b.y)
 advanceTicks(w,90,[1,0])
 assert.ok(clearance()>=chassis&&clearance()<chassis+.06)
 assert.equal(a.v,0)
 advanceTicks(w,120,[-1,0])
 ok(clearance()>2,'a parked vehicle stops a manual approach and leaves room to drive away')
}
{
 const {packCatalogue,catalogue,skyMatrix,SIDEREAL_MONTH}=await import('../src/stars.mjs')
 const {LMC,SMC}=await import('../src/galaxy.mjs')
 const {Matrix3}=await import('three')
 const source=read(new URL('../tools/stars/bsc5.dat',import.meta.url),'ascii')
 const packed=Buffer.from(packCatalogue(source)).toString('base64'),stars=catalogue(packed)
 const v=stars.map(s=>s.mag)
 ok(stars.length===9096&&packed.length===97024&&Math.min(...v)===-1.46&&Math.max(...v)===7.96,
  'Yale BSC5 keeps all 9096 measured V entries, including faint companions, in 97024 base64 bytes')
 assert.throws(()=>packCatalogue(''),/bsc5.dat/)
 const neutral=stars.filter(s=>s.bv===null)
 ok(neutral.length===310&&neutral.every(s=>s.rgb.every(x=>x===1))&&
  stars.every(s=>Math.abs(Math.hypot(...s.dir)-1)<1e-12&&s.rgb.every(x=>x>0&&Number.isFinite(x))),
  'all BSC directions and colours valid, blank B−V neutral')
 const hr=source.split(/\r?\n/).filter(line=>line.slice(102,107).trim()).map(line=>Number(line.slice(0,4)))
 const rad=Math.PI/180
 for(const [id,h,m,s,d,a,b,V,bv] of [
  [2491,6,45,8.9,-16,42,58,-1.46,0],[2326,6,23,57.1,-52,41,45,-.72,.15],
  [4730,12,26,35.9,-63,5,57,1.33,-.24],[5459,14,39,35.9,-60,50,7,-.01,.71]
 ]){
  const star=stars[hr.indexOf(id)]
  ok(Math.abs(star.ra/rad-15*(h+m/60+s/3600))<1e-9&&Math.abs(star.dec/rad-(d-a/60-b/3600))<1e-9&&
   star.mag===V&&star.bv===bv,'HR '+id+' J2000 position, V and B−V survive packing')
 }
 const local=(t,dir)=>new Vector3(...dir).applyMatrix3(new Matrix3().set(...skyMatrix(t)))
 const eps=23.4393*rad
 for(let k=0;k<8;k++){
  const t=k*P.MOON.year/8,a=(45*k-90)*rad,{x,y,z}=P.sky(t)
  const sun=[Math.cos(a),Math.sin(a)*Math.cos(eps),Math.sin(a)*Math.sin(eps)]
  // At odd eighths the neglected right ascension term is i²/4.
  // For i = 1.54°, 1.54² π/720 = 0.010348° to first order.
  const expected=k%2?1.54**2*Math.PI/720:0
  assert.ok(Math.abs(local(t,sun).angleTo(new Vector3(x,y,z))/rad-expected)<.000002)
 }
 ok(true,'seasonal Sun reproduces the 1.54 degree obliquity correction at eight ecliptic phases')
 const {flightFrame}=await import('../src/opening.mjs')
 const {flightMatrix}=await import('../src/star-view.mjs')
 for(const t of [0,46.5,75.99]){
  const f=flightFrame(t),sun=new Vector3(...f.sunlight),pole=new Vector3(...f.lunarAxis)
  const m=flightMatrix(sun,pole),tilt=eps-P.MOON.tilt
  assert.ok(new Vector3(0,-Math.cos(eps),-Math.sin(eps)).applyMatrix3(m).distanceTo(sun)<1e-12)
  assert.ok(new Vector3(0,-Math.sin(tilt),Math.cos(tilt)).applyMatrix3(m).distanceTo(pole)<1e-12)
 }
 ok(true,'opening J2000 stars align with solar direction and lunar spin at pad, coast and descent')
 const elevation=(t,cloud)=>Math.asin(local(t,cloud.centre).z)/rad
 ok(Math.abs(elevation(0,LMC)-86.2816)<.0001&&Math.abs(elevation(0,SMC)-65.9089)<.0001&&
  [0,1,2,3].every(k=>elevation(k*SIDEREAL_MONTH/4,LMC)>85&&elevation(k*SIDEREAL_MONTH/4,SMC)>65),
  'Large Magellanic Cloud near zenith and Small Cloud high throughout a sidereal rotation')
 const world=init()
 advanceTicks(world,37)
 const saved=JSON.stringify(world),copy=JSON.parse(saved)
 const dir=stars[hr.indexOf(2491)].dir,start=local(world.t,dir)
 ok(start.equals(local(copy.t,dir))&&start.distanceTo(local(world.t+SIDEREAL_MONTH,dir))<1e-12&&
  start.distanceTo(local(world.t+P.MOON.synodic,dir))>.3&&JSON.stringify(world)===saved,
  'stars repeat on the sidereal month and resume at the saved world time without changing state')
}
{
 const {galactic,LMC,SMC}=await import('../src/galaxy.mjs')
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
 for(const [i,row] of galactic.entries())for(const [j,b] of galactic.entries())
  assert.ok(Math.abs(dot(row,b)-Number(i===j))<2e-8)
 for(const [cloud,l,b] of [[LMC,280.47,-32.89],[SMC,302.80,-44.30]]){
  const [x,y,z]=galactic.map(row=>dot(row,cloud.centre))
  assert.ok(Math.abs(360+Math.atan2(y,x)*180/Math.PI-l)<.01)
  assert.ok(Math.abs(Math.asin(z)*180/Math.PI-b)<.01)
  assert.ok(Math.abs(dot(cloud.major,cloud.centre))+Math.abs(dot(cloud.minor,cloud.centre))<1e-12)
 }
 ok(true,'Galactic rotation and Magellanic Cloud centres in the southern Galactic hemisphere')
}
{
 const {switchLamp,switchCamera}=await import('../src/lighting.mjs')
 const {estimates}=await import('../src/timing.mjs')
 const w=init()
 const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,x+' != '+y)
 assert.equal(switchLamp(w,'work',true,1),false)
 assert.equal(switchCamera(w,1),false)
 assert.equal(rates(w).lights.watts,40)
 run(w,5)
 const initial=rates(w).draw
 switchLamp(w,'all',false)
 assert.equal(w.span,null)
 close(rates(w).draw,initial-.04)
 switchLamp(w,'head',true)
 close(rates(w).lights.watts,15)
 const input=rates(w).draw
 switchLamp(w,'work',true)
 close(rates(w).draw,input)
 close(rates(w).lights.rovers[0].aux,30+24.94825087492806)
 switchLamp(w,'base',true)
 close(rates(w).lights.watts,70)
 configure(w,'base',1,'off')
 close(rates(w).lights.watts,30)
 configure(w,'rover0',1,'off')
 close(rates(w).lights.watts,0)
 ok(w.rovers[0].lights.work,'manual lamp inputs obey individual switches and upstream breakers')

 const fleet=init({tier:'large',items:{rover:2,solar:1}})
 switchLamp(fleet,'all',false)
 switchLamp(fleet,'work',true,1)
 assert.equal(rates(fleet).lights.rovers[0].work,0)
 assert.equal(rates(fleet).lights.rovers[1].work,1)
 const shipment=init(presets.minimum)
 switchLamp(shipment,'all',false)
 assert.equal(order(shipment,'small',{rover:1}),'')
 run(shipment,PLANT.flight+1)
 assert.deepEqual(shipment.rovers[0].lights,{head:false,work:false})
 switchLamp(fleet,'all','linked')
 ok(fleet.rovers.every(a=>a.lights.head==='linked'&&a.lights.work==='linked'),'fleet switch covers later deliveries without overriding per-vehicle commands')

 const battery=(heater=false)=>init({...presets.standard,roverSpec:{mount:'none',heater},realism:{preset:'realistic'}})
 const b=battery(),r=b.rovers[0]
 switchLamp(b,'all',true)
 switchCamera(b,0)
 run(b,7)
 const copy=restorePower(JSON.parse(JSON.stringify(b)))
 run(b,3593);run(copy,3593)
 assert.deepEqual(copy,b)
 close(r.kwh,1.2-.09/.95)
 assert.equal(rates(b).camera,1)
 switchCamera(b,-1)
 run(b,3600)
 close(r.kwh,1.2-.128/.95)
 switchLamp(b,'all',false)
 run(b,3600)
 close(r.kwh,1.2-.136/.95)
 switchCamera(b,0)
 switchLamp(b,'work',true)
 r.kwh=1.25/(.95*3.6e6) // half a tick at 75 W
 close(rates(b).lights.rovers[0].work,.5)
 step(b)
 close(r.kwh,0)
 close(rates(b).lights.watts,0)
 ok(!rates(b).camera&&b.events.includes('emptyPack'),'a parked mast and forced lamps drain the pack through a save and go dark on depletion')

 const auto=init({tier:'heavy',roverSpec:{mount:'none',heater:false},items:{rover:1,rack:1,reactor:1},realism:{preset:'realistic',remote:false}})
 auto.aiAuto=true
 const robot=auto.rovers[0]
 until(auto,()=>robot.stroke>0)
 const energy=robot.kwh,stroke=robot.stroke
 switchLamp(auto,'all',false)
 configure(auto,'rack',1,'off')
 run(auto,3600)
 close(robot.stroke,stroke)
 close(robot.kwh,energy-.008/.95)
 switchLamp(auto,'work',true)
 switchCamera(auto,0)
 run(auto,3600)
 close(robot.stroke,stroke)
 close(robot.kwh,energy-.083/.95)
 switchLamp(auto,'work','linked')
 switchCamera(auto,-1)
 assert.equal(rates(auto).lights.watts,0)
 configure(auto,'rack',1,'all')
 run(auto,1)
 ok(robot.stroke>stroke,'a suspended AI stroke draws standby or manually enabled lamps and camera power, then resumes')

 const ice=battery(true),truck=ice.rovers[0]
 assert.ok(target(ice,0,'ice'))
 until(ice,()=>truck.goal&&rates(ice).lights.rovers[0].head===1)
 const dim=structuredClone(ice)
 switchLamp(dim,'head',false)
 assert.equal(rates(dim).rovers[0],.5)
 assert.equal(rates(ice).rovers[0],1)
 // The A-site ice route is about 310 m, or 1,950 s at realistic speed.
 until(ice,()=>truck.dig&&truck.stroke>0,2300)
 const lit=rates(ice).lights.rovers[0],eta=estimates(ice).active[0].seconds
 assert.equal(lit.work,1)
 switchLamp(ice,'all',false)
 const dark=rates(ice).lights.rovers[0]
 close(lit.aux-dark.aux,15)
 close(estimates(ice).active[0].seconds,2*eta)
 const mass=truck.load+truck.stroke
 run(ice,100)
 close(truck.load+truck.stroke,mass+2.5)
 assert.equal(rates(ice).lights.watts,0)
 switchLamp(ice,'work',true)
 run(ice,100)
 close(truck.load+truck.stroke,mass+7.5)
 ok(rates(ice).lights.rovers[0].head===0,'dark travel and digging slow down independently, with matching ETA and no automatic relighting')
}
{
 const {histogram,exposureTarget,adapt,defaultOptics,response,optics,mapLuminance,sensorBin}=await import('../src/exposure.mjs')
 const {starFlux}=await import('../src/stars.mjs')
 const {surfaceBrightness}=await import('../src/galaxy.mjs')
 const peak=optics(720,37).peak
 const image=(area,y)=>Uint8Array.from({length:64*36*4},(_,i)=>i/4<64*36*area?sensorBin(y):0)
 const target=(area,y)=>exposureTarget(histogram(image(area,y)))
 const day=target(.8,.014),dusk=target(.2,.014),lamps=target(.2,.0002),dark=target(1,1e-9)
 const detect=(ev,mag,settings={})=>mapLuminance(peak*starFlux(mag),0,response(ev,{...defaultOptics,...settings},peak))
 const threshold=.001
 assert.ok(day<dusk&&dusk<lamps&&lamps<dark)
 assert.ok(detect(day,0,{photo:true})<threshold&&detect(day,-1.46,{photo:true})<threshold)
 assert.ok(detect(day,1.5)>threshold&&detect(day,0)<.02&&detect(day,3)<threshold)
 assert.ok(detect(day,3,{limit:3})>threshold&&detect(day,1.5,{limit:0})<threshold)
 assert.ok(detect(dark,6.5)>.1&&detect(dark,6.5,{photo:true})>.1&&detect(lamps,6.5)<detect(dark,6.5)/10)
 const fog=surfaceBrightness(21.5)
 assert.ok(mapLuminance(fog,fog,response(day,defaultOptics,peak))<threshold)
 assert.ok(mapLuminance(fog,fog,response(dark,defaultOptics,peak))>.01)
 ok(true,'the same tone curve hides faint stars in sun, preserves bright points in eye mode and shows sixth magnitude and diffuse light in shadow')
 assert.ok(adapt(dark,day,.8)<day+.2&&adapt(day,dark,.8)<dark/2)
 assert.ok(adapt(lamps,dark,8)>dark-1)
 const centre=image(0,0),corner=centre.slice()
 for(let j=0;j<8;j++)for(let i=0;i<8;i++)
  centre[4*((14+j)*64+28+i)]=corner[4*(j*64+i)]=240
 assert.ok(exposureTarget(histogram(centre))<exposureTarget(histogram(corner)))
 assert.ok(exposureTarget(histogram(image(0,0)),1)<dark/2)
 const a=init(),copy=JSON.parse(JSON.stringify(a))
 let ev=day
 for(let i=0;i<100;i++){ev=adapt(ev,dark,.1);detect(ev,5);step(a)}
 advanceTicks(copy,100)
 assert.deepEqual(a,copy)
 ok(true,'exposure follows display time, respects centre weighting and leaves the saved simulation unchanged')
}
await import('./finish.mjs')
await import('./finish19.mjs')
await import('./winter24.mjs')
console.log(n+' checks complete')
await import('./collector33.mjs')
{
 const {rubbleBands,gravelShader,surveyDetail,surfaceDetail}=await import('../src/gravel.mjs')
 // The same relief runs on the physical mesh and the horizon. Filter
 // by a pixel's footprint only, without the previous range switch.
 for(const {pitch,fill} of rubbleBands)
  assert.ok(surveyDetail.includes('grainPatch(g/'+pitch+','+fill+',0.,footprint/'+pitch+')'))
 assert.ok(gravelShader.includes('blur/radius')&&surfaceDetail.includes('fwidth(vWorld.xy)'))
 assert.ok(!/vViewPosition|cameraPosition|length\(vWorld\.xy/.test(surfaceDetail+surveyDetail))
 console.log('PASS 33 · world-locked optical rubble and crater fields use pixel footprints')
}
await import('./energy33.mjs')
await import('./teaching33.mjs')

await import('./field33.mjs')
await import('./surface34.mjs')
await import('./control34.mjs')
await import('./sound-loops.mjs')
await import('./cinema34.mjs')

await import('./atlas35.mjs')

await import('./dig35.mjs')

await import('./flight35.mjs')
await import('./explore35.mjs')
await import('./region36.mjs')
await import('./hud37.mjs')
await import('./rover37-view.mjs')
await import('./rover37-config.mjs')
await import('./rover38-config.mjs')
await import('./rover38.mjs')
await import('./rover37.mjs')
await import('./rover37-limits.mjs')
await import('./surface36.mjs')
await import('./construction36.mjs')
await import('./screens36.mjs')
await import('./controls42.mjs')
await import('./field-scenarios42.mjs')
await import('./voice42.mjs')
await import('./ryugu42.mjs')
await import('./time42.mjs')
await import('./haul44.mjs')
await import('./routes44.mjs')
await import('./pace44-replay.mjs')
await import('./pace44-counts.mjs')
await import('./starts44.mjs')
await import('./luna47.mjs')
await import('./photo49.mjs')
await import('./photo-finish49.mjs')
await import('./photo-soil49.mjs')
await import('./seed50.mjs')
await import('./seed50-power.mjs')
await import('./seed50-parallel.mjs')
await import('./seed50-builders.mjs')
await import('./seed50-fleet.mjs')
await import('./seed55.mjs')
await import('./surface-chart.mjs')
await import('./material51.mjs')
await import('./panel-layout53.mjs')
await import('./finish53-regression.mjs')
await import('./weather52-settings.mjs')
await import('./weather52-deposits.mjs')
await import('./weather52.mjs')
await import('./ray54.mjs')
await import('./review56.mjs')
await import('./perf57.mjs')
await import('./live57.mjs')
await import('./frames97.mjs')
await import('./screens92.mjs')
await import('./loading98.mjs')
await import('./review58.mjs')
await import('./guide59.mjs')
await import('./easy60.mjs')
await import('./freight-rig.mjs')
await import('./auto-foundry.mjs')
await import('./auto-bay.mjs')
await import('./auto-base.mjs')
await import('./auto-road.mjs')
await import('./auto-colony.mjs')
await import('./auto-landing.mjs')
await import('./auto-solar.mjs')
await import('./auto-worker.mjs')
await import('./auto-presets.mjs')
await import('./auto-project.mjs')
await import('./auto-ui.mjs')
await import('./future-project.mjs')
await import('./future-build-site.mjs')
await import('./project-ui.mjs')
await import('./carriage61.mjs')
await import('./yard61.mjs')
await import('./loading61.mjs')
await import('./receiving61.mjs')
await import('./suit62.mjs')
await import('./suit82.mjs')
await import('./suit82b.mjs')
await import('./suit82d.mjs')
await import('./suit-tailor.mjs')
await import('./suit-tapes.mjs')
await import('./suit-wear.mjs')
await import('./suit-pack.mjs')
await import('./suit-ports.mjs')
await import('./suit-hoses.mjs')
await import('./suit-keepers.mjs')
await import('./suit-leg.mjs')
await import('./suit83.mjs')
await import('./suit84.mjs')
await import('./suit85.mjs')
await import('./vr63.mjs')
await import('./breath64.mjs')
await import('./steady65.mjs')
await import('./stones65.mjs')
await import('./photo71.mjs')
await import('./photo74.mjs')
await import('./photo75.mjs')
await import('./debug66.mjs')
await import('./future72.mjs')
await import('./future72b.mjs')
await import('./future72-survey.mjs')
await import('./future-room-light.mjs')
await import('./future72d-airlock.mjs')
await import('./future-sign-road.mjs')
await import('./future-signs.mjs')
await import('./future-film-tone.mjs')
await import('./future72d-landing.mjs')
await import('./future72d-factory.mjs')
await import('./future72d-ground.mjs')
await import('./future72f-lock.mjs')
await import('./future72f-dust.mjs')
await import('./future72f-terraces.mjs')
await import('./future72f-walls.mjs')
await import('./future72f-apron.mjs')
await import('./future72g-control.mjs')
await import('./future72g-crops.mjs')
await import('./future72g-depot.mjs')
await import('./future72g-dust-sky.mjs')
await import('./future72g-links.mjs')
await import('./future72g-print.mjs')
await import('./future72g-return.mjs')
await import('./future72g-service.mjs')
await import('./future72i-light.mjs')
await import('./future72i-stock.mjs')
await import('./future72j-print.mjs')
await import('./future72j-scatter.mjs')
await import('./future72j-soil.mjs')
await import('./future72k-sensor.mjs')
await import('./future72k-walls.mjs')
await import('./future72k-hall.mjs')
await import('./future72k-crops.mjs')
await import('./future72k-soil.mjs')
await import('./future72k-scatter.mjs')
await import('./future72k-pack.mjs')
await import('./future72l-soil.mjs')
await import('./future72l-shadows.mjs')
await import('./future72l-sky.mjs')
await import('./future72l-digger.mjs')
await import('./future72m-works.mjs')
await import('./future72m-ejecta.mjs')
await import('./future72m-grade.mjs')
await import('./future72m-crops.mjs')
await import('./future72m-shadows.mjs')
await import('./future72m-frustum.mjs')
await import('./future72m-blocks.mjs')
await import('./future72n-beds.mjs')
await import('./future72n-crop.mjs')
await import('./future72n-dust.mjs')
await import('./future72n-machines.mjs')
await import('./future72n-site.mjs')
await import('./future72n-steady.mjs')
await import('./future72n-clearance.mjs')
await import('./future72n-sun-edge.mjs')
await import('./future72o-optics.mjs')
await import('./future72o-cabin.mjs')
await import('./future72o-walls.mjs')
await import('./future72p-grid.mjs')
await import('./future72p-posts.mjs')
await import('./future72p-planes.mjs')
await import('./future72p-cabin.mjs')
await import('./future72p-edge.mjs')
await import('./future72p-wheel.mjs')
await import('./future72p-film.mjs')
await import('./future72q-lock.mjs')
await import('./future72q-motion.mjs')
await import('./future72q-rig.mjs')
await import('./future72q-dust.mjs')
await import('./future72q-deposit.mjs')
await import('./future72r-cabrig.mjs')
await import('./future72r-sleeve.mjs')
await import('./future72t-scatter.mjs')
await import('./future72t-light.mjs')
await import('./future72t-collar.mjs')
await import('./future72u-path.mjs')
await import('./future72u-walk.mjs')
await import('./future72u-people.mjs')
await import('./future-crew-motion.mjs')
await import('./visit-riders.mjs')
await import('./future72v-trail.mjs')
await import('./future72r-gravel.mjs')
await import('./future72r-window.mjs')
await import('./future72r-sun.mjs')
await import('./future72r-shaders.mjs')
await import('./future72r-batches.mjs')
await import('./future72r-sign-back.mjs')
await import('./future72r-pack.mjs')
await import('./future72r-sash.mjs')
await import('./future72r-prints.mjs')
await import('./future72r-grille.mjs')
await import('./future72r-edge.mjs')
await import('./future72r-board.mjs')
await import('./future72r-boarder.mjs')
await import('./future72r-stages.mjs')
await import('./future72r-bulkhead.mjs')
await import('./future72r-vessel.mjs')
await import('./future72w-powder.mjs')
await import('./future72w-motion.mjs')
await import('./future72w-sign.mjs')
await import('./future72w-buffer.mjs')
await import('./future72w-departure.mjs')
await import('./future72x-print.mjs')
await import('./future72x-machine.mjs')
await import('./future72x-panels.mjs')
await import('./future72x-emitters.mjs')
await import('./future72x-meter.mjs')
await import('./future72x-optics.mjs')
await import('./future72x-glass.mjs')
await import('./future72x-display.mjs')
await import('./future72y-far.mjs')
await import('./future72y-visor.mjs')
await import('./future72y-car.mjs')
await import('./future72y-ice.mjs')
await import('./future72j-sensor.mjs')
await import('./future72j-sight.mjs')
await import('./lander85.mjs')
await import('./trial87.mjs')
await import('./trial-day.mjs')
await import('./arrival-path.mjs')
await import('./shuttle99.mjs')
await import('./play88.mjs')
await import('./trial-rooms.mjs')
await import('./cabin1-interior.mjs')
await import('./cabin2-finish.mjs')
await import('./photoperf9-entry.mjs')
await import('./photoperf9-solar.mjs')
await import('./control-window.mjs')
await import('./photoperf9-adaptation.mjs')
await import('./photoperf9-dome.mjs')
await import('./photoperf4-settings.mjs')
await import('./photoperf4-picture.mjs')
await import('./photoperf5-seat.mjs')
await import('./photoperf5-cloth.mjs')
await import('./photoperf5-geometry.mjs')
await import('./indoor87.mjs')
await import('./helmet87.mjs')
await import('./rooms94.mjs')
await import('./hud95.mjs')
await import('./scan.mjs')
await import('./challenge.mjs')
await import('./checks96.mjs')
await import('./earth-env.mjs')
await import('./rover-link.mjs')
await import('./rover-failsafe.mjs')
await import('./rover-serial.mjs')
await import('./rover-fit.mjs')
await import('./rover-bridge.mjs')
// Run the comparison requiring the original survey after the self-contained
// checks. Missing or mismatched survey data still fails the entire suite.
await import('./ryugu-shape.mjs')
await import('./photoperf-f1-opening.mjs')
await import('./photoperf-f1-arms.mjs')
await import('./photoperf-f1-hud.mjs')
await import('./photoperf6-lock.mjs')
await import('./photoperf6-body.mjs')
await import('./photoperf6-arrival.mjs')
await import('./photoperf6b-entry.mjs')
await import('./photoperf6b-neck.mjs')
await import('./photoperf6b-light.mjs')
await import('./photoperf7-record.mjs')
await import('./photoperf7-film.mjs')
await import('./vlog-film.mjs')
await import('./vlog-replay.mjs')
await import('./vlog-motion.mjs')
await import('./future-returns.mjs')
await import('./photoperf7-shadow.mjs')
await import('./photoperf7b-shadow.mjs')
await import('./photoperf7b-dust.mjs')
await import('./photoperf7c-shadow.mjs')
await import('./photoperf8-bed.mjs')
await import('./photoperf8-scatter.mjs')
await import('./photoperf8-deposit.mjs')
await import('./photoperf8-batches.mjs')
await import('./photoperf8-wall-runs.mjs')
await import('./wall-runs-skip.mjs')
await import('./photoperf8-entry.mjs')
await import('./photoperf8-transfers.mjs')
await import('./arrival-sound.mjs')
await import('./arrival-vision.mjs')
await import('./vr-ground.mjs')
await import('./shuttle-depth.mjs')
await import('./docking-notice.mjs')
await import('./vr-fingers.mjs')
await import('./vr-turns.mjs')
await import('./vr-traffic.mjs')
await import('./vr-machine-eye.mjs')
await import('./vr-terrain-lod.mjs')
await import('./vr-terrain-quality.mjs')
await import('./vr-near-surface.mjs')
await import('./vr-glints.mjs')
await import('./vr-eye-pass.mjs')
await import('./vr-cabin-first.mjs')
await import('./vr-crop-light.mjs')
await import('./vr-stock-metal.mjs')
await import('./visit-wall-depth.mjs')
await import('./vr-ground-updates.mjs')
await import('./visit-penumbra.mjs')
await import('./trial-passages.mjs')
await import('./xr-diagnostics.mjs')
await import('./xr-report.mjs')
await import('./cinematic.mjs')
await import('./cinematic-optics.mjs')
await import('./cinematic-soil.mjs')
await import('./mission-soil.mjs')
await import('./cinematic-hardware.mjs')
await import('./instanced-hardware.mjs')
await import('./cinematic-machines.mjs')
await import('./cinematic-ryugu.mjs')
await import('./launcher-stock.mjs')
await import('./cinematic-ocean.mjs')
await import('./cinematic-orbit.mjs')
await import('./cinematic-lander.mjs')
await import('./cinematic-flight.mjs')
await import('./cinematic-gait.mjs')
