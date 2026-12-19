// From an unmodified first launch. Fleet > Collector 02 > Hold after
// delivery still lets the onboard controller return with a full bucket.
// No Earth or local return command can be delivered from the crater floor.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,parking,command,advanceTicks} from '../src/sim.mjs'
import {buyRelay} from '../src/radio.mjs'
import {canAssign} from '../src/dispatch-ui.mjs'
import {ICE_BASIN} from '../src/terrain.mjs'
import {beginTrial,YEAR_TICKS} from '../src/winter-trial.mjs'
import {archive,annual} from '../src/winter-record.mjs'

const dir='logs/winter24/'
mkdirSync(dir,{recursive:true})
const items={rover:2,battery:4,solar:2,starter:1,rfc:1,gasTank:7,mast:1,sieve:1}
const w=init({tier:'large',items,realism:{preset:'realistic'}})
const [first,r]=w.rovers
function wait(fn,seconds=70000){
 const bad=()=>w.tip||r.stalled||first.stalled||w.health.rover1?.failed
 if(!fn())advanceTicks(w,seconds*30,undefined,()=>fn()||bad())
 if(!fn()||bad())throw Error(JSON.stringify({wait:String(fn),t:w.t,grid:w.grid,local:w.radio.local,
  first,r,health:w.health.rover1,events:w.events.slice(-8),ice:w.ice,gas:w.winter.gas}))
}
function issue(cmd,args,i=null){
 if(cmd==='target')assert.ok(canAssign(w,i))
 assert.equal(command(w,cmd,args,i),'')
 wait(()=>!w.radio.queue.length)
 const q=w.history.findLast(a=>a.type==='command'||a.type==='commandFailed')
 assert.equal(q.type,'command',JSON.stringify(q))
}
console.log('launch',w.plan.landed,w.plan.total,w.credits,w.realism.preset,w.seed)
assert.equal(buyRelay(w),'')
issue('standby',[1,true],1)
issue('target',[0,'point',null,parking],0)
issue('configure',['base',2,'all'])
issue('configure',['heater',2,'all'])
issue('winter',['fuel','cycle'])
issue('winter',['recover',true])
let landed=0
for(let trip=1;trip<=9;trip++){
 wait(()=>!r.recharging&&r.kwh>=1.19)
 issue('target',[1,'ice',null,null],1)
 const {x,y}=r.goal
 assert.ok(Math.hypot(x-ICE_BASIN.x,y-ICE_BASIN.y)<=2)
 wait(()=>r.dig)
 const local=w.radio.local[1]
 wait(()=>r.goal?.id===-1&&r.load>0)
 const load=r.load,ice=r.ice
 landed+=ice
 wait(()=>!r.load&&!w.raw)
 console.log('trip',trip,JSON.stringify({x,y,local,load,ice,landed,t:w.t,pack:r.kwh,water:w.winter.water,gas:w.winter.gas}))
 assert.ok(Math.abs(w.winter.iceUsed+w.ice-landed)<1e-6)
}
issue('lamp',['all',false])
wait(()=>w.store===80&&w.ice+w.winter.water<.001,900000)
writeFileSync(dir+'psr24-start.json',JSON.stringify(w))
console.log('start',w.t,w.store,w.winter.gas,w.credits,w.health.rover1.failed)
if(!process.argv.includes('--setup')){
 assert.equal(beginTrial(w),'')
 advanceTicks(w,YEAR_TICKS)
 const q=w.trial
 assert.ok(q.done)
 console.log('finish',JSON.stringify({loss:q.loss,generated:q.generated,used:q.used,missing:q.missing,
  lowest:q.lowest,level:q.level,contact:q.contact,months:q.months.map(m=>m.contact)}))
 writeFileSync(dir+'psr24.md',archive(w))
 writeFileSync(dir+'psr24-end.json',JSON.stringify(w))
 if(process.argv.includes('--verify')){
  const prediction=annual(JSON.parse(w.journal.initial))
  for(const key of ['points','months','missing','loss','first','lowest','contact'])assert.deepEqual(prediction[key],q[key])
  console.log('exact forecast agreement')
 }
}
