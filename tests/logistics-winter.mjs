// Branch from the *same* commissioned installation as logistics-campaign.
// Stock, tank contents, wear, orbital phase and weather are all live.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower,command} from '../src/sim.mjs'
import {buyRelay} from '../src/radio.mjs'
import {beginTrial,YEAR_TICKS} from '../src/winter-trial.mjs'
import {archive,readArchive,annual,matches} from '../src/winter-record.mjs'
import {balanceRow} from './workflow.mjs'

const dir='logs/logistics26/',variant=process.argv[2]||'setup'
const load=tag=>JSON.parse(readFileSync(dir+tag+'.json','utf8'))
const save=(tag,value)=>writeFileSync(dir+tag+'.json',JSON.stringify(value))
assert.ok(['setup','rover','grid','rope','both'].includes(variant))
const name='winter-'+variant
if(process.argv.includes('--verify')){
 const {initial,inputs,trial}=readArchive(readFileSync(dir+name+'.md','utf8'))
 const result=annual(initial,{inputs,replay:true})
 assert.ok(matches(trial,result),'Recorded trial did not replay exactly')
 console.log(variant,'exact replay',trial.level,trial.end-trial.start)
 process.exit(0)
}
const stage=Number(process.argv.find(a=>a.startsWith('--trip='))?.slice(7)||0)
const w=restorePower(variant==='setup'?(stage?load('winter-trip'+stage):load('realistic-gridLink').w):load('winter-start'))
const r=w.rovers[0],line=kind=>w.lines.find(l=>l.kind===kind)
function issue(cmd,...args){
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,credits:w.credits}))
}
function until(done,seconds=400000){
 const end=w.t+seconds
 for(let attempt=0;attempt<4&&!done();attempt++){
  if(r.stalled)issue('retry')
  advanceTicks(w,Math.round(30*(end-w.t)),undefined,()=>done()||w.tip||r.stalled)
 }
 assert.ok(done()&&!w.tip,JSON.stringify({wait:String(done),t:w.t,r,events:w.events}))
}

if(variant==='setup'){
 if(!stage){
  // A large freighter supplies the same storage technology as challenge 24.
  const cargo={battery:3,solar:2,rfc:1,gasTank:7,mast:1}
  issue('order','large',cargo,null,{x:0,y:-30})
  until(()=>!w.order)
  until(()=>Object.keys(cargo).every(k=>w.equipment[k]===cargo[k]+w.plan.items[k])&&!r.installing)
  console.log('fitted',balanceRow(w,'winter'))
  assert.equal(buyRelay(w),'')
  issue('configure','base',2,'all')
  issue('configure','heater',2,'all')
  issue('lamp','all',false)
  issue('winter','fuel','cycle')
  issue('winter','recover',true)
 }
 for(let i=stage;i<9;i++){
  save('winter-trip'+i,w)
  until(()=>!r.recharging&&r.kwh===1.2)
  issue('target',0,'nearIce')
  until(()=>!r.goal&&!r.dig&&r.load>0)
  assert.ok(w.radio.local[0])
  // The direct route stalled with 170 kg near (12.4, -5.8).
  // These waypoints south of the obstruction are operator orders.
  for(const p of i>=5?[{x:16,y:-14},{x:9,y:-11.5},{x:5.5,y:-11}]:[{x:9,y:-11.5}]){
   issue('target',0,'point',null,p)
   until(()=>!r.goal&&!r.stalled)
  }
  issue('return')
  until(()=>!r.load&&!w.raw)
  console.log('ice',i+1,w.t,w.ice+w.winter.iceUsed)
 }
 until(()=>r.kwh===1.2&&w.store===80&&w.ice+w.winter.water<1e-7,1000000)
 issue('reactor','stop')
 save('winter-start',w)
 console.log('winter',w.t,w.credits,w.winter.gas,w.store,line('grid').grid)
 process.exit(0)
}

// Two factors, four runs. Each uses the same seasons, assets, stored gas,
// and one dry ore dispatch per measurement period. All commands *during*
// the year go through the radio queue and are embedded in the replay.
const useRope=variant==='rope'||variant==='both'
const feeder=variant==='grid'||variant==='both'
const grid=line('grid'),rope=line('rope')
assert.ok(rope.tare>0&&rope.ready&&grid.ready)
issue('grid',grid.id,feeder?'connect':'bypass')
issue('dispatchLine',rope.id,'mode',useRope?'timed':'off')
const initial=w.delivered,watts=w.lunarKwh,wear=w.health.rover0.parts.wheels.used
const base=grid.delivered
assert.equal(beginTrial(w),'')
const trial=w.trial,tick=()=>Math.round(w.t*30)
const monthly=YEAR_TICKS/12
const runUntil=(done,ticks)=>{
 if(!done()&&ticks>0)advanceTicks(w,Math.min(ticks,trial.end-tick()),undefined,done)
 return done()
}
// Timeout, a lost packet or a failed surface command is an experimental
// outcome. An exception in the simulator must still fail this run.
class DispatchFailure extends Error{}
function send(cmd,args,rover=null){
 assert.equal(command(w,cmd,args,rover),'')
 if(!runUntil(()=>!w.radio.queue.length,86400*30))throw new DispatchFailure('no acknowledgement '+cmd)
 const last=w.history.findLast(e=>e.type==='command'||e.type==='commandFailed')
 if(last?.type!=='command')throw new DispatchFailure(JSON.stringify(last))
}
function wait(done){
 for(let i=0;i<4;i++){
  if(r.stalled)send('retry',[],0)
  runUntil(()=>done()||!!r.stalled,86400*30)
  if(done())return
 }
 throw new DispatchFailure('stopped vehicle')
}
const locate=()=>w.sites.find(s=>s.line===rope.id&&s.m>0)
function shipment(){
 if(!locate())send('dispatchLine',[rope.id,'survey'])
 if(useRope){
  const kg=rope.received||0
  send('dispatchLine',[rope.id,'collect',0],0)
  wait(()=>rope.received>kg)
  send('dispatchLine',[rope.id,'collect',-1],0)
 }else{
  send('target',[0,'rock',locate().id],0)
  wait(()=>!r.goal&&!r.dig&&r.load>0)
 }
 send('target',[0,'point',null,{x:9,y:-11.5}],0)
 wait(()=>!r.goal)
 send('target',[0,'dock'],0)
 wait(()=>!r.load&&!r.goal)
}
const history=[]
let stopped
for(let period=0;period<12;period++){
 const end=trial.start+(period+1)*monthly
 const start=w.t,before=w.delivered
 if(!stopped&&runUntil(()=>w.sun.vis>.5&&w.radio.mbps>0&&r.kwh>=1.19,end-tick()-86400*30)){
  try{shipment()}catch(e){
   if(!(e instanceof DispatchFailure))throw e
   stopped={message:e.message,t:w.t,x:r.x,y:r.y}
   console.log(variant,stopped)
  }
 }
 if(tick()<end)advanceTicks(w,end-tick())
 history.push({period:period+1,t:w.t,start,kg:w.delivered-before,missing:trial.missing,
  grid:grid.fault,store:w.store,gas:w.winter.gas})
 console.log(variant,period+1,w.t,w.delivered-before,trial.missing,grid.fault)
}
assert.ok(trial.done)
assert.equal(trial.end-trial.start,YEAR_TICKS)
assert.equal(trial.months.length,12)
const result={variant,level:trial.level,loss:trial.loss,production:trial.production,
 productive:trial.months.filter(m=>m.production>=1).length,periods:trial.months,
 generated:trial.generated,used:trial.used,missing:trial.missing,lowest:trial.lowest,
 lunar:w.lunarKwh-watts,delivered:w.delivered-initial,carried:rope.delivered,
 travel:w.health.rover0.parts.wheels.used-wear,drive:rope.energy,feeder:grid.delivered-base,
 fault:grid.fault,tripped:!grid.grid.relay.closed,commands:w.journal.inputs.length,stopped,history}
console.log(JSON.stringify(result))
const markdown=archive(w)
assert.deepEqual(readArchive(markdown).inputs,w.journal.inputs)
save(name,result)
writeFileSync(dir+name+'.md',markdown)
