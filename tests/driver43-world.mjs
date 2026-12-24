// Continuous Intro run. Boundary inputs: stock the dock with raw feed,
// spares and each quoted parts list. Only normal player commands change
// construction, generation, charging, launches, the receiver or the clock.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs'
import {init,executeCommand,advanceTicks,restorePower,quote,rates} from '../src/sim.mjs'
import {collectorFree} from '../src/line-build.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {shotPlan,charger} from '../src/driver.mjs'
import {parallelFeeds,cask} from '../src/driver-load.mjs'

const dir='logs/driver43/',day=86400,start=performance.now()
mkdirSync(dir,{recursive:true})
const load=process.argv.includes('--resume')
const state=load?JSON.parse(readFileSync(dir+'world.json','utf8')):{rows:[],jobs:[],plants:[],stock:{},trips:0,wait:0}
const {rows,jobs,plants,stock}=state
const w=state.w=load?restorePower(state.w):init({tier:'heavy',items:{
 reactor:1,battery:1,rover:1,builder:1,starter:1,rails:1,furnace:1,parts:1,core:4
},realism:{preset:'intro'}})
if(!load){
 // 4,300 kg payload, 260 kg for extra generation and the cargo shells.
 w.feed=4560+[10,300,1000,3000].reduce((kg,n)=>kg+cask(n),0)
 w.spares+=1200
 w.credits=5000
}
const save=name=>writeFileSync(dir+'world-'+name+'.json',JSON.stringify(w))
const checkpoint=()=>writeFileSync(dir+'world.json',JSON.stringify(state))
const log=(...a)=>console.log(((performance.now()-start)/1000).toFixed(1)+'s',(w.t/day).toFixed(4)+'d',...a)
const cmd=(cmd,...args)=>{
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err}))
}
const issue=(...args)=>cmd('driver',...args)
const until=(test,days=500)=>{
 if(!test())advanceTicks(w,Math.round(30*days*day),undefined,()=>test()||w.tip||w.rovers[0].stalled)
 assert.ok(!w.tip&&!w.rovers[0].stalled&&test(),JSON.stringify({day:w.t/day,test:String(test),
  tip:w.tip,stalled:w.rovers[0].stalled,leg:w.driver?.job?.phase,temp:w.temp,load:w.draw,power:w.gen}))
}
const alignment={x:17,y:-12,az:38,pitch:-2,follow:true,rc:2100,levelAt:2900,fillHeight:1,feeds:1}
function work(p){
 until(()=>collectorFree(w),2)
 const q=driverPlan(w,p)
 for(const [k,n] of Object.entries(q.parts)){
  const inventory=Object.hasOwn(w.metal.stock,k)?w.metal.stock:w.equipment
  inventory[k]+=n
  stock[k]=(stock[k]||0)+n
 }
 const begin=w.t
 issue('build',p)
 const d=w.driver
 state.trips+=w.lineWork.trips
 const order={at:q.at,work:q.work,begin,trips:w.lineWork.trips,parts:q.parts}
 until(()=>!w.lineWork,4)
 order.hauled=w.t
 // Operator procedure for this run only. On tall piers a cold erection
 // followed by summer warming can buckle the column. Hold the final
 // withdrawal until the deck is warm enough to remove the shoring.
 if(q.work==='extend'&&q.seg.pier&&q.seg.high>15){
  until(()=>d.job?.phase==='back'&&d.job.trip+1===d.job.trips)
  const minimum=q.seg.high>23?165:q.seg.high>19?145:120
  if(w.temp<minimum){
   const before=w.t
   cmd('configure','driver',1,'off')
   until(()=>w.temp>=minimum)
   cmd('configure','driver',1,'all')
   order.hold=w.t-before
   state.wait+=order.hold
  }
 }
 until(()=>!d.job)
 assert.ok(!d.sections.some(s=>s.broken),JSON.stringify(d.failures))
 Object.assign(order,{end:w.t,K:w.temp,high:q.seg.high,banks:q.seg.banks,supports:q.seg.supports})
 jobs.push(order)
 log(jobs.length,q.work,q.at,'→',d.length,'m',q.seg.banks,'banks',w.temp.toFixed(1)+'K',state.trips,'hauls')
 checkpoint()
}
function power(kg){
 if(plants.some(p=>p.kg===kg))return
 const begin=w.t
 const install=(id,dir,k='')=>{
  const q=quote(w,id,dir,1,k)
  assert.deepEqual(q.warnings,[])
  cmd('request',id,dir,1,k)
  const next=w.jobs.at(-1).dest.id
  until(()=>!w.jobs.length,3)
  assert.ok(!w.broken.length)
  return next
 }
 if(kg===1000){
  for(const dir of [3,2])install(install(install(0,dir),dir),0,'solar')
 }else install(w.cells.find(c=>c.x===0&&c.y===1).id,0,'reactor')
 const plant={kg,begin,end:w.t,gen:w.gen,cells:w.cells.map(c=>[c.id,c.x,c.y,c.k])}
 log('power',plant)
 plants.push(plant)
 checkpoint()
}
function fly(kg){
 const d=w.driver,trial=kg===10
 const p=trial?{target:'test'}:{target:'escape',kg,g:99.25}
 if(!trial){
  const c=d.customers.escape
  const count=Math.ceil((kg+cask(kg))/300)-(c?.units||0)-(c?.incoming?.units||0)
  if(count>0)issue('receiver',{...p,receiverUnits:count})
  until(()=>(d.customers.escape.incoming||d.customers.escape).ready<=w.t,5)
 }
 const q=shotPlan(w,p)
 assert.equal(q.err,'')
 assert.ok(!q.overload&&!q.structure.first,JSON.stringify(q.structure.first))
 const row={kg,length:d.length,day:w.t/day,K:w.temp,gen:w.gen,feeds:parallelFeeds(d),banks:d.sections[0].banks,
  supports:d.sections[0].supports,bucket:d.bucket,energy:q.energy,peak:q.peak,capacity:q.capacity,
  total:q.total,lifts:q.lifts,stress:q.structure.stress,trips:state.trips}
 const before=d.energy
 issue('fire',p)
 until(()=>d.shot?.phase==='charge',2)
 row.startCharge=w.t
 assert.equal(rates(w).loads.find(a=>a.id==='driver').kw,charger(d))
 until(()=>!!d.shot?.launch||!d.shot)
 assert.ok(d.shot&&!d.shot.structure.first,JSON.stringify(d.failures))
 Object.assign(row,{pulse:w.t/day,chargeHours:(w.t-row.startCharge)/3600,actual:d.shot.actual,
  pulseK:w.temp,load:d.shot.structure.stress,usage:d.energy-before})
 until(()=>!d.shot,2)
 if(trial)assert.ok(d.tested)
 else{
  until(()=>!d.flying?.length,5)
  assert.ok(d.result?.caught&&d.result.flight.escape)
 }
 row.end=w.t/day
 log('shipment',row)
 rows.push(row)
 save(kg)
 checkpoint()
 writeFileSync(dir+'world-rows.json',JSON.stringify({rows,plants,stock,jobs,stateTrips:state.trips,wait:state.wait},null,2))
}
function run(){
 log('start',jobs.length,rows.length,w.gen,w.plan.landed)
 for(let n=1;n<=32;n++){
  if((w.driver?.length||0)<100*n)work({...alignment,banks:n<=3?1:9,supports:n<=3?2:12})
  if(n===3&&!rows.length)fly(10)
 }
 for(const [kg,bucket,banks,supports,feeds] of [[300,77,10,13,1],[1000,251,29,42,2],[3000,745,82,114,3]]){
  if(rows.some(r=>r.kg===kg))continue
  if(w.driver.bucket!==bucket)work({work:'bucket',bucket})
  for(let at=0;at<3200;at+=100)if(w.driver.sections[at/100].banks<banks)work({work:'upgrade',at,banks,supports,feeds})
  if(kg>300)power(kg)
  fly(kg)
 }
 assert.equal(w.driver.received,4300)
 assert.ok(Math.abs(w.feed)<1e-6)
 assert.equal(w.spares,200)
 assert.equal(w.cores,0)
 log('PASS 300 m to 3.2 km in a single settlement, 4.3 t received')
}
try{run()}catch(e){log('failure',e.message);save('failure');throw e}
