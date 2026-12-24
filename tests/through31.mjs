// One world from standard touchdown. Commands are timed at lunar receipt,
// following workflow / metals. Only these runs' own checkpoints may resume.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {capacity} from '../src/rover.mjs'
import {workflow} from './workflow.mjs'
import {teachTrip} from './teach-trip.mjs'
import {metals} from './metal-campaign.mjs'
import {opticalFactory} from './glass-campaign.mjs'
import {advanceTicks,executeCommand,restorePower,quote,shippingQuote,dock} from '../src/sim.mjs'
import {origin} from '../src/contracts.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {NEAR_ICE} from '../src/terrain.mjs'
import {townQuote} from '../src/town.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {shelter} from '../src/building-space.mjs'
import {readiness} from '../src/habitat.mjs'
import {crewQuote} from '../src/crew.mjs'
import {buyRelay} from '../src/radio.mjs'
import {flareNotice} from '../src/safety.mjs'
import {demonstrations} from './other31.mjs'
import {extendToOrbit} from './short31.mjs'
const all=process.env.PASS31_ALL==='1'
// Preserve the former comparison directory for older checkpoints.
// From v32 both campaign variants use onboard energy.
const pack=process.env.PASS36_PACK==='1'
const [level='intro',resume]=process.argv.slice(2),D=86400
const dir=(process.env.PASS31_DIR||'logs/pass31')+'/'+level+(pack?'-battery':'')+'/'
mkdirSync(dir,{recursive:true})
const write=(name,data)=>writeFileSync(dir+name+'.json',JSON.stringify(data))
const read=name=>JSON.parse(readFileSync(dir+name+'.json'))
const rows=resume?read(resume+'-rows'):[]
let latest=rows.at(-1)?.id
function observe(w){
 if(latest===w.accounts.latest)return
 latest=w.accounts.latest
 for(const [id,{t,cr}] of Object.entries(w.accounts.paid))if(!rows.some(r=>r.id===id)){
  const row={id,t,cr,credits:w.credits,share:origin(w).share,kwh:w.kwh,feed:w.feed,tail:w.tailings}
  console.log(level,id,t/D,w.credits,row.share)
  rows.push(row)
 }
 write('ledger',rows)
}

function stage(w,name){
 console.log(name,w.t/D,w.credits,w.feed,w.tailings)
 write(name,w);write(name+'-rows',rows)
 if(process.env.PASS31_STOP===name)process.exit(0)
}
const w=resume?restorePower(read(resume)):workflow(level,false,world=>{
 assert.equal(world.teaching.laps,world.realism.excavate?1:2)
 assert.equal(executeCommand(world,{cmd:'standby',args:[1,false]}),'')
 assert.equal(executeCommand(world,{cmd:'haul',args:['repeat']}),'')
 stage(world,'factory')
 return world
},null,observe,teachTrip,pack?{battery:true}:{})
if(pack)assert.ok(w.realism.battery)
assert.equal(w.plan.landed,4191)
assert.equal(w.realism.preset,level)
assert.ok(!w.accounts.adjusted)
const r=w.rovers[0],e=w.equipment
function issue(cmd,...args){
 const err=executeCommand(w,{cmd,args})
 if(err)throw Error(JSON.stringify({cmd,args,err,t:w.t/D,cr:w.credits}))
}
function wait(test,max=500000){
 if(!test())advanceTicks(w,max*30,undefined,()=>{observe(w);return test()||w.tip})
 if(!test()||w.tip)throw Error(JSON.stringify({test:String(test),day:w.t/D,events:w.events,stuck:r.stalled,tip:w.tip,job:w.metal.job,goal:r.goal}))
}
const clear=()=>!r.installing&&!r.recharging&&!r.loading&&!r.goal&&!r.service&&!r.load&&!r.unloading&&!r.grip
function save(name){stage(w,name)}
process.on('uncaughtException',err=>{save('blocked');console.error(err);process.exitCode=1})

function driveUntil(test,seconds,vehicle=0){
 const truck=w.rovers[vehicle]
 // Count repeated attempts at the same obstruction during one task.
 let prev,stops=0
 for(let i=0;i<40;i++){
  wait(()=>test()||truck.stalled,seconds)
  if(test())return
  stops=prev&&Math.hypot(prev.x-truck.x,prev.y-truck.y)<.1?stops+1:1
  prev={x:truck.x,y:truck.y}
  if(stops>5)break
  console.log('retry',w.t/D,vehicle,truck.x,truck.y,e.coilKit)
  assert.equal(executeCommand(w,{cmd:'retry',rover:vehicle,args:[]}),'')
 }
 throw Error('route '+truck.x+','+truck.y)
}
function order(items,x,y,tier='small',attempt=1,aim=null,designs){
 // After the ropeway opens, the direct eastbound path crosses a lip
 // at (2.13, -6.98) left by the third manual dig. Choose the western
 // approach for these shipments, then clear the freight waypoint.
 const detour=w.realism.excavate&&w.accounts.paid.autoTon&&x>0
 if(detour)issue('via',{x:-3,y:-12})
 const q=shippingQuote(w,tier,items,aim,designs)
 assert.equal(q.err,'',JSON.stringify(q))
 issue('order',tier,items,aim,{x,y},designs)
 wait(()=>!w.order)
 // The first medium habitation delivery on Realistic was lost. Pay for a
 // fresh flight, keeping the loss on the books and the clock running.
 if(level==='realistic'&&!w.landers.some(l=>l.x===x&&l.y===y)&&attempt<3){
  save('lost'+Math.floor(w.t)+'-'+attempt)
  return order(items,x,y,tier,attempt+1,aim,designs)
 }
 assert.ok(w.landers.some(l=>l.x===x&&l.y===y),'flight lost')
 driveUntil(()=>clear()&&w.landers.every(l=>!Object.values(l.items).some(Boolean)))
 if(detour)issue('via',null)
}
function mine(tail){
 wait(clear)
 // 02 can lose its controller while parked. Direct 01 one load at
 // a time, bringing it back to the dock after every pass.
 if(w.rovers[1].coldBoard){
  wait(()=>!w.raw)
  while(w.tailings<tail){
   issue('target',0,'rock')
   driveUntil(()=>r.load>0&&!r.goal&&!r.dig)
   issue('target',0,'dock')
   driveUntil(()=>clear()&&!w.raw&&r.kwh===capacity(r))
  }
  return
 }
 const i=1,park={x:6,y:-3},firstPass=!paid.autoTon&&level==='intro'
 // At the first Intro quarry the Sun has returned and 02 can start
 // directly. On later shifts send 01 with the lead before freeing the dock.
 if(!firstPass&&w.rovers[i].kwh<.1){
  issue('maintain',{actor:'rover0',target:'rover'+i,action:'jump'})
  wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
  assert.ok(w.rovers[i].kwh>=.1)
  console.log('quarry boost',w.t/D,r.kwh,w.rovers[i].kwh)
 }
 if(!firstPass)issue('autoCharge',0,false)
 issue('target',0,'point',null,{x:-7,y:-2.5})
 wait(clear)
 issue('standby',i,false)
 issue('configure','rover'+i,1,'all')
 const a=w.rovers[i]
 driveUntil(()=>w.tailings+w.raw/2>=tail,800000,i)
 issue('standby',i,true)
 driveUntil(()=>!a.load&&!a.dig&&!a.goal&&!a.unloading,500000,i)
 if(firstPass){
  issue('target',i,'point',null,park)
  wait(()=>!a.goal&&!w.raw)
  issue('configure','rover'+i,1,'off')
  assert.ok(w.tailings>=tail-1e-6)
  return
 }
 wait(()=>!a.retreat&&!a.recharging)
 if(r.kwh<.1){
  issue('maintain',{actor:'rover'+i,target:'rover0',action:'jump'})
  wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
  console.log('return boost',w.t/D,r.kwh,a.kwh)
  assert.ok(r.kwh>.1)
 }
 issue('autoCharge',i,false)
 issue('target',i,'point',null,park)
 wait(()=>!a.goal&&!a.v&&!a.w)
 assert.ok(!a.stalled)
 issue('configure','rover'+i,1,'off')
 issue('autoCharge',i,true)
 issue('target',0,'dock')
 wait(()=>clear()&&!r.v&&r.kwh===capacity(r)&&!w.raw)
 issue('autoCharge',0,true)
 assert.ok(w.tailings>=tail-1e-6)
}
function make(id){
 const q=metalQuote(w,id)
 if(q.err==='slag')make('dump')
 else if(q.err==='anode')make('anode')
 else assert.equal(q.err,'',JSON.stringify({id,input:q.input,stock:w.metal.stock,feed:w.feed,tail:w.tailings}))
 issue('metal',id)
 wait(()=>!w.metal.job)
 assert.equal(w.metal.last,id)
}
function iron(kg){
 while(w.metal.stock.iron+1e-9<kg)make(w.metal.stock.aluminium<2?'deep':w.metal.stock.chips>=7?'remelt':'melt')
}
function form(id){iron(6.5);make('mold');make('ingot');make(id)}
function engine(){
 if(w.metal.stock.plate<metalQuote(w,'laminations').input.plate)form('plate')
 make('laminations')
 if(w.metal.stock.aluminium<1)make('deep')
 make('winding');make('motor')
 iron(4.3);make('mold');make('gearsSolid')
}
function hardware(){
 if(w.metal.stock.rod<2.2)form('rod')
 make('hardware')
}
function build(id,face,h,k=''){
 const q=quote(w,id,face,h,k)
 assert.equal(q.err,'',JSON.stringify({id,face,h,k,err:q.err}))
 issue('request',id,face,h,k)
 const j=w.jobs[0]
 wait(()=>!w.jobs.length||j.stuck)
 assert.ok(!j.stuck&&!w.debris.length)
 return j.dest.id
}
const paid=w.accounts.paid
// The first factory is a useful recovery point after the long reactor
// deployment and teaching run. Keep the metal campaign on the same ledger.
if(!paid.lunarTie){
 metals(w,wait,[])
 save('tie')
}
if(!paid.iceLight){
 opticalFactory(w,wait,[],w.realism.remote?{x:-8,y:-16}:null,false)
 save('mirror')
}
if(!paid.motor){
 if(!e.ebm){
  mine(2150)
  save('quarry')
  order({ebm:1,bearing:6,sensor:6,driver:6,chip:4,cameraKit:1,lubricant:6,seal:4,pack:1,electrode:2,lining:2,parcel:1},16,-15)
  save('printer')
 }
 make('dump');make('deep');make('darkGlass');make('insulators')
 engine()
 make('triode')
 if(w.metal.stock.plate<2)form('plate')
 make('rackB')
 save('motor')
}
if(!paid.localRover){
 engine();hardware();form('wire');form('wire');make('wheel')
 issue('target',0,'point',null,{x:-7,y:-2.5})
 wait(clear)
 make('lRover')
 wait(()=>w.rovers[2]&&!w.rovers[2].hold)
 issue('target',2,'point',null,{x:-5,y:-3.4})
 wait(()=>paid.localRover)
 const b=w.rovers[2]
 wait(()=>!b.load&&!b.goal&&!b.dig&&!b.unloading)
 assert.ok(!b.stalled&&b.standby)
 save('collector')
}
if(!paid.secondMre){
 engine();hardware();make('lMre')
 build(15,0,1,'lMre')
 wait(()=>paid.secondMre)
 save('electrolysis')
}
if(!paid.closure){
 if(!e.nozzle){
  const truck=w.rovers[2]
  if(level!=='intro'&&Math.abs(truck.x+8)>1){
   issue('target',2,'point',null,{x:-8,y:-5})
   wait(()=>!truck.goal)
   assert.ok(!truck.stalled)
  }
  if(level!=='intro')issue('configure','rover2',1,'off')
  order({bearing:10,sensor:9,driver:10,chip:10,cameraKit:1,lubricant:9,seal:7,lining:2,electrode:1,nozzle:1,
   ferrite:3,pack:2,inverterKit:1,tester:1,anode:1},-15,-25)
  save('parts')
 }
 for(const id of ['lBelt','lBuilder','lCoil','lLathe','lCast','lEbm','lGlass']){
  if(w.metal.proven[id])continue
  engine();hardware()
  if(id==='lLathe')make('tool')
  issue('design','control',id==='lBelt'?'B':'chip')
  make(id)
  save(id)
 }
 assert.ok(paid.closure)
 save('closure')
}

const stock=()=>w.metal.stock
const tower={x:18,y:-54,height:1,extra:0}
function rod(kg){while(stock().rod+1e-9<kg)form('rod')}
function motor(){
 if(stock().lowSi<4.6)make('lowSi')
 make('rollCore')
 if(stock().aluminium<1)make('deep')
 make('winding');make('motor')
}
if(!w.winter.towers.length){
 if(!stock().pv){
  if(w.metal.slag)make('dump')
  make('deep');make('glass');make('fiber')
  if(!stock().dose)make('dose')
  make('cable');rod(6);make('pv')
  save('panel')
 }
 if(!stock().column){
  make('deep');make('deep')
  motor();motor()
  form('plate');make('rackCore')
  for(let i=0;i<3;i++)make('relayFe')
  for(let i=0;i<3;i++){
   if(stock().aluminium<2.7)make('deep')
   make('cable')
  }
  for(const part of ['beam','beam','beam','beam','column']){rod(11);make(part)}
  save('towerParts')
 }
 wait(clear)
 const b=w.rovers[2]
 issue('target',0,'point',null,{x:-7,y:-2.5})
 wait(()=>clear()&&!b.load&&!b.waitDock&&!b.installing&&!b.goal&&!b.unloading&&!b.recharging)
 if(b.y> -5&&Math.abs(b.x+8)>1){
  if(level!=='intro')issue('configure','rover2',1,'all')
  issue('target',2,'point',null,{x:-5,y:-6})
  wait(()=>!b.goal)
  if(level!=='intro')issue('configure','rover2',1,'off')
 }
 issue('tower',tower)
 driveUntil(()=>!r.service)
 assert.ok(w.winter.towers[0].ready)
 save('tower')
}
const ready=kind=>w.lines.find(l=>l.kind===kind&&l.ready)
function lay(kind,points,options={}){
 if(ready(kind))return
 wait(()=>clear()&&Math.abs(r.v)<.04)
 issue('line',kind,points,options)
 driveUntil(()=>ready(kind)&&!r.service)
 const id={road:'road',rope:'iceLine',pipe:'waterLine',grid:'gridLink'}[kind]
 wait(()=>paid[id],2600000)
 save(id)
}
const basin={x:NEAR_ICE.x-2,y:NEAR_ICE.y-2},south={x:-2.7,y:-4.5}
lay('road',[dock,{x:-5.7,y:-2.38}])
lay('rope',[dock,{x:5.5,y:-11},basin],{core:true})
lay('pipe',[dock,south,{x:5.5,y:-11.5},basin],{fluid:'water',heated:true})
lay('grid',[dock,south,{x:2,y:-9},{x:tower.x,y:tower.y+2}],{overhead:false,ac:false,protect:true})
if(!paid.autoTon){
 const l=ready('rope'),dispatch=(k,v)=>issue('dispatchLine',l.id,k,v)
 wait(()=>!w.realism.battery||r.kwh===capacity(r))
 dispatch('survey');dispatch('survey')
 const start=w.t
 dispatch('mode','full');dispatch('collect',0)
 // A charger-bound collector can spin at the old quarry rim. Release
 // it, skirt the cut and assign the same hopper again. Keep the clock.
 for(let i=0;i<5&&!paid.autoTon;i++){
  wait(()=>paid.autoTon||r.stalled,D)
  if(r.stalled)issue('retry')
 }
 if(!paid.autoTon){
  assert.ok(!r.load&&r.goal?.id===-5)
  dispatch('collect',-1)
  issue('target',0,'point',null,{x:5,y:-8})
  driveUntil(()=>clear()&&!r.stalled,600)
  dispatch('collect',0)
  driveUntil(()=>paid.autoTon,D)
 }
 assert.ok(w.t-start<=D)
 save('autoTon')
 dispatch('collect',-1)
 if(w.realism.battery){
  issue('target',0,'point',null,{x:5,y:-8})
  driveUntil(()=>!r.goal&&!r.stalled,600)
 }
 issue('return')
 driveUntil(clear)
 save('logistics')
}
function town(p){
 wait(clear)
 const q=townQuote(w,p)
 if(q.err)throw Error(JSON.stringify({p,err:q.err,missing:q.missing,parts:q.parts}))
 issue('town',p)
 driveUntil(()=>!w.lineWork,1600000)
 assert.ok(!w.buildings.some(b=>b.broken))
}
function seal(h){
 const act=a=>issue('habitat',h.id,a)
 if(h.shell){act('heatOnly');wait(()=>h.kelvin>=284)}
 act('start');wait(()=>h.tested||h.hole)
 if(h.hole){act('patch');wait(()=>h.tested)}
}
if(!paid.hangar){
 if(!e.tank){
  issue('configure','rover2',1,'off')
  issue('configure','extractor',1,'off')
  order({tank:1,extractor:1,processor:2,precision:1,earthWater:2,earthPatch:2},24,-27,'medium')
  save('lifeSupport')
 }
 if(w.tailings<4650&&!(all&&e.science)){
  // Collector 02 has already cut 4.36 t. Fit a sintered blade before
  // the next 6.8 t of soil, while collector 01 and the kiln are free.
  if(w.realism.wear&&!w.health.rover1.parts.blade.serial){
   wait(()=>clear()&&Math.abs(r.v)<.04)
   issue('maintain',{actor:'rover0',target:'rover1',action:'forge',part:'blade'})
   wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
   assert.ok(w.health.rover1.parts.blade.serial)
   save('newBlade')
  }
  mine(4650)
  save('mined')
 }
 if(all)demonstrations(w,{order,save,wait,issue,driveUntil,clear,make,mine,form,rod,hardware,motor,iron})
 town({kind:'hangar',x:all?9:7,y:all?-17:-13,rot:2})
 save('hangar')
}
if(!paid.stockpile){
 town({kind:'store',x:11,y:-15,rot:2,sand:.08})
 town({kind:'stow',x:11,y:-15,processor:2,precision:1})
 assert.ok(paid.stockpile)
 save('stockpile')
}
const xs=[-10,-8,-6,-4,-2],y=-21
if(!paid.airtight){
 if(!e.earthPod){
  const spare=w.rovers[3]
  if(all&&w.realism.drive&&spare&&Math.hypot(spare.x-dock.x,spare.y-dock.y)<2){
   issue('configure','rover3',1,'all')
   issue('target',3,'point',null,{x:-19,y:-3})
   wait(()=>!spare.goal)
   assert.ok(!spare.stalled)
   issue('configure','rover3',1,'off')
   save('dockAccess')
  }
  order({earthPod:1,earthDock:1,earthWindow:1,earthPatch:3},16,-31)
  if(stock().plate<6)form('plate')
  issue('configure','extractor',1,'all')
  wait(()=>w.oxygen>=26)
  issue('configure','extractor',1,'off')
  save('pod')
 }
 town({kind:'pod',mode:'oxygen',x:xs[0],y,rot:0,patch:true,window:true})
 seal(w.habitats[0])
 assert.ok(paid.airtight)
 save('airtight')
}
if(!paid.ready){
 if(w.habitats.length===1&&!e.earthLock){
  order({earthPod:2,earthDock:4,earthTunnel:1,earthLock:1},-18,-36,'medium')
  save('pods')
 }
 for(let i=w.habitats.length;i<5;i++){
  town({kind:['pod','tunnel','pod','pod','lock'][i],mode:'oxygen',x:xs[i],y,rot:0,patch:true})
  seal(w.habitats[i])
  save('room'+i)
 }
 for(const x of xs)if(!shelter(w,x,y)?.sand){
  town({kind:'shield',x,y,sand:.125})
  if(level!=='intro')save('shield'+xs.indexOf(x))
 }
 // Subscribe from Earth when the direct link is below the horizon.
 if(w.radio&&!w.radio.owned&&!readiness(w).checks.radio)assert.equal(buyRelay(w),'')
 console.log(readiness(w))
 wait(()=>paid.ready)
 save('ready')
}
// End of settlement

function pause(seconds){
 const t=w.t+seconds
 wait(()=>w.t>=t-1e-8,Math.ceil(seconds))
}
function book(count,days,lock){
 issue('crew','plan',{count,days,lock,backup:true,recycle:true,shift:8})
 const q=crewQuote(w)
 console.log('crew',q.err,w.t/D,q.cost,q.capacity,readiness(w,{...w.crew.plan,...q}).checks)
 issue('crew','book')
}
function visit(rooms,year){
 const paidOff=()=>year?paid.deepYear:paid.suitService
 // A 30-day tour may have no particle warning at all. On the alternate
 // realistic route, bring the team home on schedule before another tour.
 const tourEnd=()=>all&&level==='realistic'&&!year&&w.crew.quiet>=30*D
 const launch=()=>book(year?4:2,year?98:30,rooms.find(h=>h.kind==='lock').id)
 const refuge=rooms.filter(h=>h.kind==='pod').at(-1).id
 if(!w.crew.people.length){
  launch()
  wait(()=>w.crew.transfer?.blocked||w.crew.people.length&&!w.crew.transfer,12*D)
  assert.ok(!w.crew.transfer)
  save(year?'under':'arrival')
 }
 const due=()=>!w.crew.flight&&!w.crew.transfer&&w.t>=w.crew.ship.arrived+83*D
 const storm=()=>flareNotice(w)&&!w.crew.transfer&&!w.crew.sheltering
 const backup=()=>rooms.find(h=>h.scrubber>=.8)
 const inspect=()=>rooms.some(h=>h.wear>=.5)
 const eva=()=>!w.crew.replacements&&(paid.sheltered||!year)
 const start=w.t
 while(!paidOff()){
  wait(()=>paidOff()||tourEnd()||storm()||due()||backup()||inspect()||eva()||w.crew.reports.length,100*D)
  assert.equal(w.crew.reports.length,0)
  if(storm()){
   issue('crew','shelter',refuge)
   wait(()=>!w.crew.transfer,300)
   wait(()=>!flareNotice(w),6000)
   issue('crew','resume');wait(()=>!w.crew.transfer,300)
  }
  if(backup())issue('safety','backup',backup().id)
  if(inspect()){
   const edges=rooms.slice(1).map((h,i)=>[h.id,rooms[i].id])
   for(const [a,b] of edges){issue('habitat',a,'open',b);pause(3)}
   for(const h of rooms)issue('safety','inspect',h.id)
   wait(()=>rooms.every(h=>!h.inspection),1200)
   for(const [a,b] of edges){issue('habitat',a,'close',b);pause(3)}
  }
  if(eva()){
   // Keep the spare-parts pickup clear of the rover and the EVA path.
   if(level==='intro'){
    issue('target',0,'point',null,{x:-6,y:-4})
    driveUntil(clear)
   }
   issue('eva','prepare');wait(()=>w.crew.eva?.phase==='ready',12000)
   issue('eva','exit');wait(()=>w.crew.eva?.phase==='outside',120)
   issue('eva','assign',{action:'replace',target:'rover0',part:'blade'})
   wait(()=>w.crew.replacements>0,1200)
   issue('eva','return');wait(()=>!w.crew.eva,7200)
   if(level==='intro'){
    issue('target',0,'dock')
    driveUntil(clear)
   }
   save('eva')
  }
  if(due()){launch();save('shift'+w.crew.missions)}
  assert.ok(w.t-start<(year?367:45)*D)
  if(tourEnd()&&!w.crew.transfer&&!w.crew.sheltering)break
 }
}
if(!paid.suitService){
 do{
  visit(w.habitats,false)
  save(paid.suitService?'month':'tour'+w.crew.missions)
  issue('crew','return')
  wait(()=>!w.crew.people.length&&!w.crew.transfer&&!w.crew.ship)
  pause(10)
  save(paid.suitService?'home':'returned'+w.crew.missions)
 }while(all&&level==='realistic'&&!paid.suitService&&w.crew.missions<4)
 assert.ok(paid.suitService)
}
// End of first rotation

const p=w.port,site={x:-8,y:w.realism.remote?-16:-13.5}
const terminal=(key,o={})=>issue('spaceport',key,o)
const service=key=>issue('service',key,null)
const recharge=()=>driveUntil(()=>clear()&&Math.abs(r.v)<.04&&(!w.realism.battery||r.kwh===capacity(r)))
function surveyIce(){
 // Fit six sites round the near pit without touching the ropeway at
 // (22,-13). Five loaded trips to the richer east rim then suffice.
 const pits=[[24,-11],[23.85,-12.99],[25.49,-12.34],[25.97,-10.64],[24.91,-9.22],
  [23.14,-9.19],[22.04,-10.58],[171,-246.5],[171,-244.7]]
 for(const [i,[x,y]] of pits.entries()){
  const here=p=>p.x===x&&p.y===y
  if(w.ice>=276||w.terrain.spent.some(here))continue
  if(!w.sites.some(here))terminal('survey',{x,y})
  const pit=w.sites.find(here)
  const aisle=()=>{
   if(i<7)return
   issue('target',0,'point',null,{x:2,y:-30})
   driveUntil(()=>!r.goal&&!r.stalled)
  }
  while(pit.m>0&&w.ice<276){
   aisle()
   issue('target',0,'rock',pit.id)
   driveUntil(()=>r.load>0&&!r.goal&&!r.dig)
   aisle()
   issue('target',0,'dock');driveUntil(()=>!r.load);recharge()
   console.log('frozen',i,w.ice,w.t/D)
   if(i>=7)save('far'+i+'-'+Math.floor(pit.m))
  }
  save('pit'+i)
 }
 assert.ok(w.ice>=276)
}
if(!paid.hydroReuse){
 if(!e.earthCooler){
  if(w.realism.drive)issue('via',{x:-11,y:-12.5})
  order({earthCooler:1,earthCold:1,earthSeam:1,earthHydro:1,...(e.cable?{}:{cable:1})},-14,-16)
  if(w.realism.drive)issue('via',null)
  recharge();save('portParts')
 }
 // The hangar leaves too little room for servicing the visitor pad.
 // Use a separate cargo apron and send an actual flight to it.
 // On tracks with inertia, avoid a tight turn past the corner of the
 // airlock on the return trip. The apron fits between the two landers.
 const apron=w.realism.drive?{x:-2,y:-15}:{x:-10,y:-31}
 if(!w.aprons?.[0]?.paved){
  issue('service','freightPrint',apron);wait(()=>w.aprons[0].ready)
  issue('service','freightLay',apron);driveUntil(()=>!p.work);recharge()
  save('pad')
 }
 if(!w.aprons[0].sealed){
  terminal('seal',{pad:0});driveUntil(()=>!p.work);recharge()
  save('sealed')
 }
 if(!paid.cleanPad){
  const load={seal:12,earthPatch:6,earthWater:2}
  if(w.realism.wear)load.spares=1
  order(load,apron.x,apron.y)
  assert.ok(paid.cleanPad)
  save('cleanPad')
 }
 if(!w.landers.find(l=>l.x===site.x&&l.y===site.y)?.hydro){
  terminal('retrofit',site);driveUntil(()=>!p.work);recharge()
  save('converted')
 }
 if(!p.cryo){
  if(w.realism.drive){
   recharge()
   for(const part of ['wheels','bearings'])if(w.health.rover0.parts[part].wear>.6){
    issue('maintain',{actor:'builder0',target:'rover0',action:'replace',part})
    wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
   }
   // The extra wheel and controller trials used an extra 1.7 t of
   // sieved material. Use the spares just delivered on the sealed pad.
   if(all&&w.realism.wear&&w.health.sieve.parts.mesh.wear>.75){
    const before=w.spares
    issue('maintain',{actor:'builder0',target:'sieve',action:'replace',part:'mesh'})
    wait(()=>!w.maintenance.active&&!w.maintenance.queue.length)
    assert.equal(w.spares,before-4)
    save('freshMesh')
   }
   surveyIce()
  }else for(const type of ['nearIce','ice']){
   const count=type==='nearIce'?7:3
   for(let i=0;i<count&&w.ice<276;i++){
    if(type==='nearIce'&&i>=3){
     const sign=i%2?1:-1
     const q={x:NEAR_ICE.x+sign,y:NEAR_ICE.y+(i<5?-1.8:1.8)}
     if(executeCommand(w,{cmd:'spaceport',args:['survey',q]}))continue
    }
    for(let j=0;j<3;j++){
     issue('target',0,type)
     driveUntil(()=>r.load>0&&!r.goal&&!r.dig)
     issue('target',0,'dock');driveUntil(()=>!r.load);recharge()
    }
    console.log(type,i,w.ice,w.t/D)
   }
  }
  save('ice')
  wait(()=>paid.cleanPad)
  terminal('liquefy')
  wait(()=>p.cryo.hydrogen>=27.6&&p.cryo.oxygen>=215,2400000)
  terminal('liquefy')
  save('liquid')
 }
 terminal('fuel',site)
 driveUntil(()=>p.own?.ready)
 service('disconnect');driveUntil(()=>!p.work)
 service('fly')
 issue('order','small',{feed:1},null,site)
 wait(()=>!w.order);assert.ok(paid.hydroReuse)
 driveUntil(clear);save('reused')
}
// End of spaceport

// From here the buried conveyor needs one corner around the parked lander.
const alignment={x:-2,y:-27,az:176,pitch:2.5,who:1,supports:2}
if(!paid.ballistic){
 if(!w.driver){
  if(!e.pulser){
   // The second builder (60 kg) fits alongside the undivided 130 kg erector.
   recharge()
   // The conveyor goes round whatever this base has put in its way.
   order({coilKit:10,driverHead:1,feeder:driverPlan(w,alignment).feeders.length,pulser:1,rotorBank:1},all?6:10,all?-26:-24,'large')
   recharge()
   save('erector')
  }
  issue('driver','build',alignment)
  driveUntil(()=>w.driver.length===100&&!w.lineWork,2200000)
  save('track')
 }
 if(!paid.driverTest){
  issue('driver','fire',{target:'test'})
  wait(()=>!w.driver.shot)
  assert.ok(paid.driverTest)
  save('trial')
 }
 const shot={target:'surface',range:10010}
 if(!w.driver.net){
  issue('driver','receiver',shot)
  wait(()=>w.driver.net?.units)
  assert.ok(w.driver.net)
  save('receiver')
 }
 issue('driver','fire',shot)
 wait(()=>!w.driver.shot&&!w.driver.flying?.length)
 assert.ok(paid.ballistic)
 save('ballistic')
}
// End of trial
import {underground} from './settle31.mjs'
underground(w,{issue,wait,save,town,seal,order,make,form,mine,visit,clear,driveUntil})
if((all||process.env.PASS31_ORBIT==='1')&&!paid.orbital){
 const who=w.rovers.findIndex((v,i)=>i&&Math.hypot(v.x-dock.x,v.y-dock.y)<1.5)
 if(who>0){
  // 01 has waited east of the dock throughout the communications test.
  // Drive out with the paid replacement parts before freeing the berth.
  if(level==='intro'&&r.x>3&&(r.coldPack||r.kwh<.1)){
   const service=action=>{
    const count=w.maintenance.count
    issue('maintain',{actor:'rover'+who,target:'rover0',action})
    wait(()=>!w.maintenance.active&&!w.maintenance.queue.length,60000)
    assert.equal(w.maintenance.count,count+1)
    save('east-'+action)
   }
   if(r.coldPack||r.coldBoard)service('refit')
   if(r.kwh<.1)service('jump')
   assert.ok(r.kwh>.1&&!r.coldBoard)
  }
  issue('target',who,'point',null,all&&level==='intro'?{x:-8,y:-2.5}:{x:1,y:-6})
  wait(()=>!w.rovers[who].goal)
  assert.ok(!w.rovers[who].stalled)
  issue('configure','rover'+who,1,'off')
  save('cleared')
 }
 const fourth=w.rovers[3]
 if(level==='standard'&&fourth&&Math.hypot(fourth.x+19,fourth.y+3)<.5){
  // The transfer cabin has departed. Vacate the northern cargo route
  // before ordering the next coils from Earth.
  issue('configure','rover3',1,'all')
  issue('target',3,'point',null,{x:-17,y:-6})
  driveUntil(()=>!fourth.goal&&!fourth.v&&!fourth.stalled,1200,3)
  issue('configure','rover3',1,'off')
  save('freightLane')
 }
 // The division test left vehicle 01 parked in the east. It cannot
 // charge from the hopper there. Clear the berth before calling it in.
 if(level==='intro'&&w.realism.battery&&w.driver.length===100&&r.x>3&&clear()){
  issue('target',0,'dock')
  recharge()
  save('charged')
 }
 extendToOrbit(w,{issue,wait,save,driveUntil,clear,recharge})
 if(all){
  assert.equal(Object.keys(w.accounts.paid).length,53)
  assert.equal(new Set(rows.map(row=>row.id)).size,53)
  assert.ok(w.driver.result.caught)
 }
}
