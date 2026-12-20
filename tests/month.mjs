// Reproduce one polar month with the standard cargo and Realistic tariffs.
// Inputs go through the exact same command packets as the surface controls.
// Usage: node tests/month.mjs [old|new] [--snapshots]
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,advanceTicks,command,parking} from '../src/sim.mjs'
import {MOON} from '../src/physics.mjs'
import {presets} from '../src/manifest.mjs'
import {contractIncome} from '../src/contracts.mjs'

const old={wear:false,life:false,radio:false,radiation:false,meteor:false,charged:false,failures:false}
const near={x:-3,y:-12,volt:2000},pad={x:-20,y:-30}
const round=n=>Number(n.toFixed(3))
function snapshot(w,name){
 if(!process.argv.includes('--snapshots'))return
 mkdirSync('logs/astra15',{recursive:true})
 writeFileSync('logs/astra15/'+name+'.json',JSON.stringify(w))
}
function month(mode){
 const w=init({...presets.standard,seed:554,realism:{preset:'realistic',...(mode==='old'?old:{})}})
 const rover=w.rovers[0]
 console.log(mode,'seed',w.seed,'reactor',near,'supply',pad)
 const log=stage=>{
  const cr=w.economy.budget-w.plan.total+contractIncome(w)+w.port.earned+w.computeCredits-w.accounts.freight
  assert.ok(Math.abs(cr-w.credits)<1e-6)
  const row={stage,t:round(w.t),credits:round(w.credits),delivered:w.delivered,feed:round(w.feed),spares:w.spares}
  console.log(JSON.stringify(row))
 }
 const until=(test,limit=120000)=>{
  if(!test())advanceTicks(w,Math.min(limit*30,Math.round((MOON.synodic-w.t)*30)),undefined,()=>test()||w.tip)
  if(!test())throw new Error('timeout '+test+' '+JSON.stringify({t:w.t,rovers:w.rovers,jobs:w.jobs,events:w.history.slice(-4)}))
 }
 function send(cmd,args,vehicle=null){
  assert.equal(command(w,cmd,args,vehicle),'',cmd)
  if(w.radio){
   until(()=>!w.radio.queue.length,MOON.synodic)
   const last=w.history.findLast(h=>h.type==='command'||h.type==='commandFailed')
   assert.equal(last.type,'command',JSON.stringify(last))
  }
 }
 function haul(i){
  send('target',[0,'rock',w.sites.find(s=>s.m>=200).id],0)
  until(()=>rover.dig)
  const start=w.t
  until(()=>!rover.dig)
  assert.equal(rover.load,200)
  if(i===1)console.log('dig seconds',round(w.t-start))
  send('target',[0,'dock'],0)
  until(()=>!rover.load)
  log('haul '+i)
  until(()=>!w.raw)
  log('sieved '+i)
 }
 function build(id,h=1,kind=''){
  send('request',[id,0,h,kind])
  const j=w.jobs[0]
  until(()=>j.fixed)
  log(kind||'frame '+j.dest.id)
  until(()=>!w.jobs.length)
  return j.dest.id
 }
 log('launch')
 send('reactor',['deploy',near],0)
 until(()=>w.fission.ready)
 log('connected')
 send('reactor',['start'])
 until(()=>!w.fission.work)
 log('back at dock')
 haul(1)
 const a=build(0)
 haul(2)
 haul(3)
 send('reactor',['shield'],0)
 until(()=>!w.fission.work)
 log('reactor shield')
 if(w.realism.wear){
  for(const action of ['inspect','clean']){
   send('maintain',[{actor:'builder0',target:'rover0',action,part:'blade'}])
   until(()=>!w.maintenance?.active&&!w.maintenance?.queue.length)
   assert.equal(w.history.at(-1).type,'maintained')
   log(action)
  }
 }
 const b=build(a),c=build(b,.5)
 build(c,1,'belt');build(b,1,'coil');build(a,1,'fab')
 until(()=>w.made===1)
 log('collector 2')
 send('order',['small',{core:2},null,pad])
 log('order')
 send('target',[0,'point',null,parking],0)
 until(()=>!w.order,300000)
 log('landing')
 assert.equal(w.landers.length,1)
 until(()=>w.cores===3)
 log('delivery')
 const second=w.rovers[1]
 until(()=>!rover.recharging)
 send('target',[0,'point',null,parking],0)
 until(()=>!rover.goal)
 // Send up to four retries from the operator. No private rewrites of the
 // route or the wheels. Send the first rover out once with a replacement.
 let retries=0,replaced=false
 while(w.t<MOON.synodic){
  if(!second.stalled)advanceTicks(w,Math.round((MOON.synodic-w.t)*30),undefined,
   ()=>!!second.stalled||!!w.health?.rover1?.failed)
  if(w.t===MOON.synodic)break
  if(w.health?.rover1?.failed){
   if(replaced)break
   log('blade failed')
   console.log('failed at',round(second.x),round(second.y),second.load)
   snapshot(w,'broken')
   send('maintain',[{actor:'rover0',target:'rover1',action:'replace',part:'blade'}],0)
   let captured=false
   until(()=>{
    const job=w.maintenance.active
    if(!captured&&job?.phase==='work'&&job.progress>=.45){
     snapshot(w,'field')
     captured=true
    }
    return !job&&!w.maintenance.queue.length||rover.stalled
   },3600)
   log('field service')
   if(w.health.rover1.failed)break
   replaced=true
  }else{
   if(retries++===4)break
   console.log('retry',round(w.t),second.stalled,round(second.x),round(second.y),w.delivered)
   send('retry',[],1)
  }
 }
 advanceTicks(w,Math.round((MOON.synodic-w.t)*30))
 assert.equal(w.t,MOON.synodic)
 log('end')
 const service=w.maintenance
 console.log(JSON.stringify({mode,counts:w.history.reduce((n,h)=>{n[h.type]=(n[h.type]||0)+1;return n},{}),
  failures:w.history.filter(h=>h.type==='failure'),maintenance:w.history.filter(h=>h.type==='maintained'),
  impacts:w.history.filter(h=>h.type==='meteor'),warnings:w.history.filter(h=>h.type==='wearWarning'),
  spent:{seconds:service?.seconds||0,spares:service?.spares||0,cores:service?.cores||0,feed:service?.feed||0},
  stalled:w.rovers.map(r=>!!r.stalled),reactorShield:w.fission.shield,coreGy:w.coreDose,
  outages:w.history.filter(h=>h.type==='linkDown'||h.type==='linkUp'),radiatorDamage:w.radiatorDamage||0,
  maxWear:Object.fromEntries(Object.entries(w.health||{}).map(([k,h])=>[k,round(h.worst)])),
  budget:w.economy.budget,initialCost:w.plan.total,contractIncome:contractIncome(w),shipping:w.accounts.freight,
  sales:w.computeCredits+w.port.earned,closing:w.credits}))
}
const requested=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
for(const mode of ['old','new'])if(!requested||requested===mode)month(mode)
