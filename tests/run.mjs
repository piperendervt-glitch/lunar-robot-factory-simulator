import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {init,step,advanceTicks,quote,route,balance,loads,cell,shoes,request,remove,order,target,survey,DT,ground,specs,frameMass,ROVER,PLANT} from '../src/sim.mjs'
import * as P from '../src/physics.mjs'
import {HATCH_AREA,HINGE,LINER,hatchBeam} from '../src/hatch.mjs'
import {model} from '../src/assemblies.mjs'
import {Box3,Triangle,Vector3,PlaneGeometry,Mesh,Group,ShaderLib} from 'three'
import {applyVisibility,bakeVisibility} from '../src/visibility.mjs'
import {indirectShader} from '../src/surface.mjs'
import {foundation,grade,salvage,retreat,deckTilt,compaction,terrainNodes} from '../src/sim.mjs'
import {pressureNodes,excavate} from '../src/terrain.mjs'
import {stain} from '../src/deposition.mjs'
import {compare} from '../validation/compare.mjs'
await import('./physics.mjs')
await import('./projection.mjs')
await import('./timing.mjs')
await import('./clock.mjs')
let n=0
const ok=(condition,title)=>{assert.ok(condition,title);console.log('PASS '+(++n)+'  '+title)}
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
ok(order(w,'core')===''&&order(w,'feed')==='busy','budget and supply lane reservations')
// 3 × 24 × 3,600 = 259,200 s (formerly 432 s). Check both sides of touchdown.
run(w,259200-1);ok(w.cores===1&&w.order&&Math.abs(w.order.left-1)<1e-6,'cargo is still in transit just under three days out')
run(w,1);ok(w.cores===3&&!w.order,'second flight delivers cores at exactly three days')
stock(w,4*30+22+specs.mine.print+specs.driver.print)
let c1=build(w,0,2),c2=build(w,c1,0),c3=build(w,c2,0)
let c4=build(w,c3,0,.5)
build(w,c4,0,1,'mine')
// Only post-installation loads enter the degasser. The automatic rover may
// have stalled during the three-day wait. At 0.04 kg/s alongside a 0.05 kg/s
// sieve, 300 kg gives at least 240 kg × 8.5 µg/kg = 2.04 mg.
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
 w.order={left:2,type:'core'}
 resume(w,3)
 const [low,high]=coating('plant',machine,[[0,0,0],[0,0,.74]])
 ok(low>high,'the supply landing reaches the base of nearby equipment')
 run(w,3)
 const film=JSON.stringify([w.dust,r.dust,machine.dust,machine.plantDust])
 run(w,5)
 ok(JSON.stringify([w.dust,r.dust,machine.dust,machine.plantDust])===film,
    'no new work means neither deposition nor cleaning')
}
console.log(n+' checks complete')
