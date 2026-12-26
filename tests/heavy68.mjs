import assert from 'node:assert/strict'
import './heavy-production68.mjs'
import './heavy-view68.mjs'
import {init,restorePower,command,advanceTicks} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {ground,terrainDelta,terrainState,lastEdit} from '../src/terrain.mjs'
import {earthwork,moveEarth,earthHeight,face} from '../src/earthworks.mjs'
import {SOIL,horizon} from '../src/physics.mjs'
import {heavyCargo} from '../src/town-cargo.mjs'
import {EXCAVATOR,initializeChassis,rolling,gradeLimit,chargePoint,travel} from '../src/heavy.mjs'
import {heavyImports} from '../src/heavy-build.mjs'
import {heavyEstimate} from '../src/heavy-work.mjs'
import {SHOP,initializeShop,shopRejection,shopLoss} from '../src/heavy-shop.mjs'
import {parkBoxCapacity} from '../src/park-parts.mjs'
import {seatPark} from '../src/park.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {splitCharge} from '../src/metallurgy.mjs'
import {heavyContact} from '../src/heavy-space.mjs'
import {CHARGE_EFF} from '../src/rover.mjs'

const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,a+' differs from '+b+' by more than '+tol)
const copy=w=>JSON.parse(JSON.stringify(w))
const order=(w,p)=>assert.equal(command(w,'heavy',[{id:60,...p}]),'')
const rig=(x=38,y=36)=>initializeChassis({kind:'excavator',id:60,x,y})
const shop=()=>{const t={kind:'shop',id:61,x:54,y:28,ready:true};initializeShop(t);return t}
const checkLoad=t=>{
 close(t.cutKg,t.load+t.ballast+t.placedKg)
 close(t.kwh,EXCAVATOR.pack+t.charged-t.used)
 assert.ok(t.kwh>=0&&t.load>=0&&t.load<=12000+1e-7)
}
for(const [mass,mm,kPa,pull,drag,grade] of [[10002,34,18.5,7.5,1.5,.57],[22002,57,31.4,16.6,4.3,.55],
 [18002,50,27.5,13.6,3.3,.56],[30002,70,38.6,22.5,6.5,.54]]){
 const q=rolling(mass)
 close(q.z*1000,mm,.6);close(q.pressure/1000,kPa,.1)
 close(q.pull/1000,pull,.08);close(q.resistance/1000,drag,.06)
 close(gradeLimit(mass),grade,.004)
}
{
 const m=EXCAVATOR
 close(Math.PI*.9**2*3.5,8.9,.01)
 close(Math.PI*.9**2*3.5*.45*SOIL.rho,m.limit/2,20)
 close(m.work*m.limit/3.6e6,8.3,.04);close(m.work*m.limit/(m.cut*1000),500)
 for(const [d,tons] of [[100,910],[300,530]]){
  const seconds=m.work*m.limit/(m.cut*1000)+2*d/m.speed+m.limit/m.discharge
  close(m.limit*86.4/seconds,tons,5)
 }
 const feed=SHOP.kw*1000*86400/SHOP.meltJ
 close(feed,3200);close(splitCharge(feed,14,0).iron,413,.21)
 close(9000/(feed*.129)*25,545,.1)
}
{
 const w=init({...presets.minimum,realism:{preset:'standard'}})
 order(w,{work:'build',kind:'excavator',x:31,y:20})
 assert.equal(heavyImports(w).rows.pack.need,84)
 assert.equal(w.heavy[0].ready,false)
 assert.equal(w.heavy[0].installedKg,0)
}
{
 const w=fieldLaunch(init({...presets.minimum,realism:{preset:'standard'}})),t=rig()
 w.heavy.push(t)
 order(w,{work:'drive',throttle:1})
 advanceTicks(w,30)
 close(t.metres,0)
 advanceTicks(w,30)
 assert.ok(t.metres>0)
}
for(const kind of ['park','shop']){
 const w=init(),t=rig(76,58),store=kind==='shop'?shop():seatPark(w,{kind:'pv',id:'p1',x:60,y:36,
  k:'pv',ready:true,soil:0,panels:40,cell:'earth',metres:100,kg:769})
 w.heavy.push(t)
 if(kind==='shop')w.heavy.push(store)
 else w.park.units.push(store)
 const p={work:'dig',x:79,y:60,width:2,height:2,shape:'rect',depth:.4,dump:{[kind]:store.id}}
 const q=heavyEstimate(w,p)
 if(kind==='park')assert.equal(q.capacity,parkBoxCapacity)
 order(w,p)
 advanceTicks(w,30000,undefined,()=>t.last||t.fault)
 assert.ok(t.last,kind+' '+t.phase+' '+t.fault)
 close(store.soil,q.kg);checkLoad(t)
}
{
 const w=init(),prior=copy(w)
 delete prior.heavy
 for(const k of Object.keys(heavyCargo)){
  delete prior.equipment[k];delete prior.economy.prices[k];delete prior.plan.items[k]
 }
 assert.equal(w.v,40)
 assert.deepEqual(copy(restorePower(prior)),copy(w))
}
{
 // Independent integration at the same 10 cm lattice as a scoop. A
 // compact, 50 m circle has no hidden dz entries, even after a reload.
 const w={terrain:terrainState()},x=80,y=100
 const e=earthwork({shape:'circle',x,y,width:50,depth:1.6,angle:35})
 assert.equal(earthwork({shape:'rect',x:1e50,y,width:20,height:5,depth:1}),null)
 assert.equal(earthwork({shape:'berm',x,y,width:20,height:5,depth:1,angle:36}),null)
 const sum=()=>{
  let kg=0
  for(let i=-250;i<=250;i++)for(let j=-250;j<=250;j++)
   kg-=earthHeight(e,x+i/10,y+j/10)*SOIL.rho/100
  close(kg,e.kg,1e-5)
 }
 moveEarth(w,e,.19*e.total)
 assert.ok(earthHeight(e,x-20,y)<0)
 close(earthHeight(e,x+20,y),0)
 assert.ok(lastEdit(w.terrain));sum()
 moveEarth(w,e,e.total);sum()
 close(ground(x,y,w)-ground(x,y),-1.6);close(terrainDelta(x+25,y,w),0)
 close(terrainDelta(x+24,y,w),-Math.tan(SOIL.phi))
 assert.equal(Object.keys(w.terrain.dz).length,0)
 assert.ok(JSON.stringify(w.terrain).length<512)
 close(ground(x,y,w),ground(x,y,copy(w)))
 const a=earthwork({x:10,y,width:20,height:20,depth:2,shape:'ramp'})
 moveEarth(w,a,a.total);close(earthHeight(a,10,y-5),-.5);close(earthHeight(a,10,y+5),-1.5)
 const b=earthwork({x:140,y,shape:'berm',width:20,height:10,rise:2,angle:25},true)
 const z=ground(140,y-9,w)+.2,h=horizon(140,y-9,z,0,w)
 moveEarth(w,b,b.total);close(terrainDelta(140,y,w),2);close(terrainDelta(140,y-5,w),0)
 assert.ok(horizon(140,y-9,z,0,w)>h)
 assert.equal(face(b).i,b.lanes-1)
}
{
 // Verify a real trip including an interrupted cut and an interrupted
 // unloading stroke. Only the initial, commissioned chassis is a fixture.
 const w=init(),t=rig()
 w.heavy.push(t)
 const p={work:'dig',x:38,y:45,width:4,height:4,depth:.65,shape:'rect',
  dump:{x:55,y:45,width:6,height:8,rise:.9,shape:'berm'}}
 const q=heavyEstimate(w,p)
 assert.ok(q.kg>0&&q.capacity>=q.kg&&q.kwh>0)
 order(w,p)
 advanceTicks(w,30000,undefined,()=>t.load>1000)
 assert.ok(t.load>1000);checkLoad(t)
 advanceTicks(w,7)
 const a=restorePower(copy(w)),b=restorePower(copy(w))
 for(let k=0;k<693;k++)advanceTicks(a,1)
 advanceTicks(b,693)
 assert.deepEqual(a,b)
 const finish=a=>{
  const t=a.heavy[0]
  advanceTicks(a,90000,undefined,()=>t.placedKg>400)
  assert.ok(t.load&&t.placedKg);checkLoad(t)
  close(a.terrain.works[0].kg,t.cutKg);close(a.terrain.works[1].kg,t.placedKg)
 }
 finish(w)
 const again=restorePower(copy(w))
 for(const a of [w,again]){
  const t=a.heavy[0]
  advanceTicks(a,90000,undefined,()=>t.last)
  close(t.placedKg,q.kg);close(t.load,0);checkLoad(t)
  assert.ok(t.used>t.cutKg*EXCAVATOR.work/3.6e6&&t.metres>20)
  assert.ok(Object.values(a.terrain.pressure).some(pa=>pa>18000))
 }
 assert.deepEqual(copy(w),copy(again))
}
{
 const w=init(),t=rig(10,0)
 w.heavy.push(t)
 order(w,{work:'drive',throttle:0,turn:0,lift:0,spin:1})
 advanceTicks(w,30*35)
 assert.ok(t.load>600);checkLoad(t)
 order(w,{work:'ballast',kg:500});advanceTicks(w,330)
 close(t.ballast,500);checkLoad(t)
 order(w,{work:'charge'})
 advanceTicks(w,150)
 assert.equal(chargePoint(w,t),'base')
 assert.ok(t.gridKwh>0&&w.kwh>=t.gridKwh)
 close(t.charged,CHARGE_EFF*t.gridKwh)
 checkLoad(t)
 assert.equal(heavyContact(w,10,2.7,.55),t)
 assert.ok(!heavyContact(w,10,2.9,.55))
}
{
 const w=init(),t=rig(41,30),s=shop()
 w.heavy.push(s,t)
 assert.equal(command(w,'heavy',[{work:'charge',id:t.id}]),'range')
 order(w,{work:'drive',throttle:1})
 advanceTicks(w,60*30)
 assert.equal(t.fault,'collision');assert.ok(t.x<s.x-9)
 const stop=load=>{
  const a=rig(100,100)
  a.v=.5;a.load=load
  for(let i=0;i<200&&a.v;i++)travel(w,a,0,0,1/30)
  return a.metres
 }
 assert.ok(stop(12000)>stop(0))
}
{
 const w=init(),t=shop()
 w.heavy.push(t);t.T=SHOP.hot;t.soil=3200
 order(w,{id:t.id,work:'smelt',kg:3200})
 advanceTicks(w,30*20)
 const through=(200-shopLoss(SHOP.hot))*20000/SHOP.meltJ
 close(t.processed,through)
 close(t.stock.iron+t.oxygen+t.slag,through)
 assert.ok(t.anode<1&&t.energy.panel<=shopRejection*20000)
 order(w,{id:t.id,work:'pause'})
 const prior=t.T
 advanceTicks(w,30*120)
 assert.ok(t.T<prior)
 close(t.processed,through)
 const e=t.energy
 close(e.electric-e.cable-e.panel-e.liner-e.electrolysis,SHOP.capacity*(t.T-SHOP.hot),1e-5)
}
console.log('PASS 68 heavy chassis, power and heat, swept soil, freight, legacy save and mid-trip replay')
