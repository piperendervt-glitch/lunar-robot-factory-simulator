// Long engineering run with a stocked dock, Intro robots and a regulated
// external supply. Isolate the rated civil works and launcher from the
// rest of the settlement during decades of excavation. No direct edits
// to the track, train, cart, bank, receiver, payload or flight state.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {init,executeCommand,advanceTicks,restorePower} from '../src/sim.mjs'
import {collectorFree} from '../src/line-build.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {driverInterval,driverStep,driverRate,shotPlan,charger} from '../src/driver.mjs'
import {legFor,cask} from '../src/driver-load.mjs'
import {E_SINTER} from '../src/physics.mjs'

const dir='logs/driver43/'
mkdirSync(dir,{recursive:true})
const resume=process.argv.includes('--resume')&&JSON.parse(readFileSync(dir+'bench.json','utf8'))
const w=resume?restorePower(resume.w):init(),rows=resume?.rows||[]
if(!resume){w.free=true;w.feed=4300+[10,300,1000,3000].reduce((kg,n)=>kg+cask(n),0);w.credits=5000}
const save=key=>writeFileSync(dir+key+'.json',JSON.stringify(w))
const line={x:17,y:-12,az:34,pitch:-1,follow:true,rc:9000,levelAt:2800,fillHeight:61,feeds:1,supports:6,banks:8}
let supply=resume.supply||8,trips=resume.trips||0
const checkpoint=()=>writeFileSync(dir+'bench.json',JSON.stringify({w,rows,trips,supply}))
function issue(...args){
 const err=executeCommand(w,{cmd:'driver',args})
 assert.equal(err,'',JSON.stringify({err,args}))
}
// At every change of load advance to the next event on the 30 Hz grid.
function ratedUntil(done){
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
function build(p){
 if(!collectorFree(w))advanceTicks(w,30*10000,undefined,()=>collectorFree(w))
 const q=driverPlan(w,p)
 // Source crates at dock as boundary inputs for each order. The real
 // collector and builder must still fit, load, travel, unload and return.
 for(const [k,n] of Object.entries(q.parts)){
  const stock=Object.hasOwn(w.metal.stock,k)?w.metal.stock:w.equipment
  stock[k]+=n
 }
 issue('build',p)
 const d=w.driver
 trips+=w.lineWork.trips
 advanceTicks(w,30*100000,undefined,()=>!w.lineWork||w.rovers[0].stalled)
 assert.ok(!w.lineWork&&!w.tip,'haul at '+q.at+' '+JSON.stringify(w.rovers[0].stalled))
 ratedUntil(()=>!d.job)
 assert.ok(!d.sections.some(s=>s.broken),JSON.stringify(d.failures))
 checkpoint()
 if(p.work!=='bucket')console.log('work',d.length,q.at,q.work,d.sections[q.at/100].banks,trips,w.t/86400)
}
function run(kg){
 const d=w.driver,trial=kg===10
 const p=trial?{target:'test'}:{target:'escape',kg,g:100}
 if(!trial){
  const extra=Math.ceil((kg+cask(kg))/300)-(d.customers.escape?.units||0)-(d.customers.escape?.incoming?.units||0)
  if(extra)issue('receiver',{...p,receiverUnits:extra})
  const c=d.customers.escape
  advanceTicks(w,Math.ceil(((c.incoming||c).ready-w.t)*30))
 }
 const q=shotPlan(w,p),rate=driverRate(w,d,q,supply)
 assert.equal(charger(d),supply)
 assert.equal(q.err,'')
 assert.ok(!q.overload&&!q.structure.first)
 const start=w.t,energy=d.energy
 issue('fire',p)
 ratedUntil(()=>!d.shot)
 const elapsed=w.t-start-(trial?cask(kg)*E_SINTER/8000:0) // the test keeps its shell
 assert.ok(Math.abs(elapsed-rate.cycle)<.2,elapsed+' vs '+rate.cycle)
 if(trial)assert.ok(d.tested)
 else{
  ratedUntil(()=>!d.flying.length)
  assert.ok(d.result.caught&&d.result.flight.escape)
 }
 const row={kg,length:d.length,banks:d.sections[0].banks,supports:d.sections[0].supports,
  bucket:d.bucket,kw:supply,speed:q.speed,metres:q.length,brake:q.brake,energy:q.energy,peakMW:q.peak/1000,
  installed:q.capacity,charge:rate.charge,interval:elapsed,perDay:rate.perDay,stress:q.structure.stress,
  lift:q.lifts,consumption:d.energy-energy,day:w.t/86400,trips}
 console.log(row)
 rows.push(row);save('scale-'+kg)
 checkpoint()
 writeFileSync(dir+'scale.json',JSON.stringify(rows,null,2))
}
for(let n=1;n<=32;n++){
 if((w.driver?.length||0)<100*n)build(n<=3?{...line,banks:1,supports:2}:line)
 if(n===3&&!rows.length)run(10)
}
if(rows.length===1){
 for(let at=0;at<300;at+=100)if(w.driver.sections[at/100].banks<8)build({work:'upgrade',at,banks:8,supports:6})
 if(w.driver.bucket!==32)build({work:'bucket',bucket:32})
 run(300)
}
for(const [kg,banks,supports,bucket,power] of [[1000,25,16,103,16],[3000,74,44,304,40]]){
 if(rows.some(r=>r.kg===kg))continue
 supply=power
 if(w.driver.bucket!==bucket)build({work:'bucket',bucket})
 for(let at=0;at<3200;at+=100)if(w.driver.sections[at/100].banks<banks)build({work:'upgrade',at,banks,supports,feeds:power/8})
 run(kg)
}
assert.equal(w.driver.received,4300)
assert.ok(Math.abs(w.feed)<1e-6)
console.log('PASS 300 m → 3.2 km · launch, storage, power, load and capture')
