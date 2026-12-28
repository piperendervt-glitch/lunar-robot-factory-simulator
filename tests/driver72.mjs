// A larger mass driver: the same line with a wider bore. Ten tonnes to
// escape speed, the work of laying it, and the rail that breaks when its
// supports are too few.
import assert from 'node:assert/strict'
import {init,executeCommand,advanceTicks,restorePower,ground} from '../src/sim.mjs'
import {driverScene} from './driver-scenes.mjs'
import {driverPlan,segmentBill,driverMass} from '../src/driver-work.mjs'
import {shotPlan,driverRate,driverInterval,driverStep,charger} from '../src/driver.mjs'
import {legFor,loadingSeconds,loadedKg,packing,haul,cask,PACK} from '../src/driver-load.mjs'
import {driverSection,driverShoulder,driverFootprint,driverPoint} from '../src/driver-physics.mjs'
import {driverSupport} from '../src/driver-structure.mjs'
import {fitKg,headKg,frameKg} from '../src/driver-profile.mjs'

const close=(a,b,tol,why='')=>assert.ok(Math.abs(a-b)<=tol,why+' '+a+' differs from '+b)
const issue=(w,...args)=>executeCommand(w,{cmd:'driver',args})
{
 // By hand for 2.8 m, four times the first bore: a bed of 3 t × 16 = 48 t
 // per 100 m, coils × 16, the erector and the cradle frame × 64.
 const seg={cut:0,fill:0,pier:0,high:0,deep:0},line={banks:1,supports:1,feeds:1,storage:'flywheel',switching:'silicon'}
 const a=segmentBill(seg,line,true),b=segmentBill(seg,{...line,bore:4},true)
 assert.deepEqual(segmentBill(seg,{...line,bore:1},true),a)
 assert.deepEqual([a.base,b.base,b.parts.coilKit,b.parts.driverHead],[3000,48000,160,64])
 close(b.kg,160*99+64*130+125,1e-9);assert.equal(b.trips,Math.ceil((160*99+125)/6400))
 assert.deepEqual([fitKg({bore:4}),headKg({bore:4}),frameKg({bore:4}),fitKg({})],[9600,8320,640,150])
 // Bed 8 m wide on the ground: a cut of 1 m is 8 m³ per metre.
 close(driverSection(3,1,1,4).cut,8,1e-12);close(driverSection(5,1,1,4).fill,8,1e-12)
 assert.equal(driverShoulder(3,2),driverShoulder(3,2,1))
 // The same pier height carries far more: Euler load with the area
 // squared, its own weight only with the area.
 const load={down:0,horizontal:0},thin=driverSupport(30,300,load),thick=driverSupport(30,4800,load,0,0,1,4)
 close(thin.buckling/thick.buckling,16,1e-6)
 assert.ok(driverSupport(60,300,load).stress>1&&driverSupport(60,4800,load,0,0,1,4).stress<.6)
}
// Runs the line on a regulated supply, event by event on the 30 Hz grid.
function rated(w,supply,done){
 const d=w.driver
 while(!done()){
  const kw=legFor(d)?.kw||0
  const span={rates:{print:8,loads:[{id:'driver',kw,fraction:kw?Math.min(1,supply/kw):1},{id:'builder0',fraction:1},{id:'builder1',fraction:1}]}}
  let left=Infinity
  driverInterval(w,span,t=>{left=Math.min(t,left)})
  assert.ok(Number.isFinite(left))
  const ticks=Math.max(1,Math.ceil(left*30))
  w.t=(Math.round(w.t*30)+ticks)/30
  driverStep(w,span,ticks/30,true,()=>{})
 }
 w.span=null
}
{
 // Laid by the robots: crates by rover to the start, then the erector.
 const w=init(),p={x:17,y:-14,az:38,pitch:0,bore:4,feeds:1,banks:4,supports:2,fillHeight:2,switching:'silicon',storage:'flywheel',gap:4,follow:false}
 w.free=true
 assert.equal(driverPlan(w,{...p,y:-7}).err,'range')
 for(const bore of [0,1.5,-1])assert.equal(driverPlan(w,{...p,bore}).err,'range')
 const q=driverPlan(w,p)
 assert.equal(q.err,'stock')
 for(const [k,n] of Object.entries(q.parts)){
  const stock=Object.hasOwn(w.metal.stock,k)?w.metal.stock:w.equipment
  stock[k]+=n
 }
 assert.equal(issue(w,'build',p),'')
 assert.equal(w.driver.bore,4);assert.equal(w.driver.bucket,640)
 advanceTicks(w,30*200000,undefined,()=>!w.lineWork||w.rovers[0].stalled)
 assert.ok(!w.lineWork,JSON.stringify(w.rovers[0].stalled))
 const start=w.t,energy=w.driver.energy
 assert.equal(w.driver.job.phase,'out');assert.equal(legFor(w.driver).kw,.6*64)
 rated(w,200,()=>!w.driver.job)
 const seg=w.driver.sections[0]
 assert.equal(w.driver.length,100);assert.ok(!seg.broken)
 // 96 kW fire the 58 t of the bed and its supports in under two weeks.
 close((w.t-start)/3600,seg.work/96,1.5);assert.ok(w.driver.energy-energy>seg.work)
 assert.ok(!('bore' in init()))
 // Rovers keep clear of the wider bed.
 const m=driverPoint(w,w.driver,50),a=38*Math.PI/180
 assert.ok(driverFootprint(w,m.x+3.8*Math.cos(a),m.y-3.8*Math.sin(a),.1))
 // The belt never waits, so 10 t are aboard in little over an hour.
 const d=w.driver,kg=10139,seconds=loadingSeconds(d,kg)
 close(seconds,PACK*103+haul(d)/.25,1e-9)
 assert.equal(loadedKg(d,kg,seconds+1e-6),kg);assert.equal(loadedKg(d,kg,seconds-1),10100)
 for(let t=0;t<102*PACK;t+=17)assert.ok(!packing(d,{phase:'load',kg,elapsed:t}).idle)
}
const design={x:17,y:-14,z0:ground(17,-14),follow:true,rc:2100,levelAt:2900,pitch:-2,bore:4,bucket:2500,banks:270,feeds:4}
{
 const w=driverScene(3200,38,{...design,supports:30}),d=w.driver
 w.free=true;w.feed=10000+cask(10000)
 const p={target:'escape',kg:10000,g:99.25,receiverUnits:34},q=shotPlan(w,p)
 assert.equal(q.err,'');assert.equal(q.structure.first,null)
 assert.ok(q.structure.high>25&&q.structure.stress<.85)
 w.credits=1e5
 assert.equal(issue(w,'receiver',p),'')
 w.t=d.customers.escape.ready
 assert.ok(!shotPlan(w,p).overload)
 assert.equal(charger(d),512)
 const kwh=d.energy,start=w.t,rate=driverRate(w,d,q,512)
 assert.equal(issue(w,'fire',p),'')
 rated(w,512,()=>!d.shot)
 assert.equal(d.shots,1);assert.ok(!d.failures)
 close(w.t-start,rate.cycle,.2)
 assert.ok(d.energy-kwh>q.energy&&d.energy-kwh<1.2*q.energy)
 rated(w,512,()=>!d.flying.length)
 assert.ok(d.result.caught&&d.result.flight.escape);assert.equal(d.received,10000);assert.ok(Math.abs(w.feed)<1e-6)
 // Half the mass in kinetic energy per kWh: 10.1 t and 2.46 t of cradle
 // at 2,380 m/s hold 9.9 MWh.
 close(q.kinetic,.5*(q.kg+q.bucket)*2380**2/3.6e6,1e-6)
}
{
 // Ten supports fewer. The order is accepted, and the rail breaks.
 const w=driverScene(3200,38,{...design,supports:20}),d=w.driver
 w.free=true;w.feed=10000+cask(10000)
 const p={target:'escape',kg:10000,g:99.25},q=shotPlan(w,p)
 assert.equal(q.err,'');assert.ok(q.structure.first)
 assert.equal(issue(w,'fire',p),'')
 rated(w,512,()=>!d.shot)
 assert.ok(d.sections.some(s=>s.broken));assert.equal(d.blocked,'broken')
 assert.equal(d.bucket,0);close(d.lost,10000,1e-6);assert.equal(d.received,0)
 // The thin line at the same supports fares no better with a tenth of it.
 const old=driverScene(3200,38,{...design,y:-12,z0:ground(17,-12),bore:undefined,bucket:300,banks:30,supports:20})
 old.feed=1100
 assert.ok(shotPlan(old,{target:'escape',kg:1000,g:99.25}).structure.first)
}
{
 // Saved while charging, the wide line goes on exactly as it would have.
 const w=driverScene(300,38,{x:17,y:-14,z0:ground(17,-14),bore:2,bucket:200,supports:12,banks:60,feeds:2,fillHeight:800})
 w.free=true;w.feed=1000;w.driver.casks=[cask(1000)]
 assert.equal(issue(w,'fire',{target:'test',kg:1000,g:30,speed:60}),'')
 advanceTicks(w,30*600)
 assert.equal(w.driver.shot.phase,'charge')
 const copy=()=>JSON.parse(JSON.stringify(w)),a=copy(),b=restorePower(copy())
 for(const v of [a,b])advanceTicks(v,30*1500)
 assert.ok(!a.driver.shot&&a.driver.shots===1&&b.driver.bore===2)
 assert.deepEqual(JSON.stringify(b.driver),JSON.stringify(a.driver))
}
console.log('PASS 72 larger mass driver: 10 t to escape speed, laying, loading and breaking')
