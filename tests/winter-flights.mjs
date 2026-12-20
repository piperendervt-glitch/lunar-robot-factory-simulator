// Actual, unadjusted missions. Run tower24-flight first. No inventory edits.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {buyRelay} from '../src/radio.mjs'
import {beginTrial,YEAR_TICKS} from '../src/winter-trial.mjs'
import {archive,annual} from '../src/winter-record.mjs'
const dir='logs/winter24/'
mkdirSync(dir,{recursive:true})
const id=process.argv[2]||'fuel'
assert.ok(['tower','sand','fuel','fuel9','fuelPSR'].includes(id))
const fuel=id.startsWith('fuel')
const items={rover:1,battery:4,solar:2,starter:1,...(fuel?
 {rfc:1,gasTank:8,mast:1,sieve:1}:{furnace:1,sieve:1,rails:1,builder:1,sandBath:1})}
const w=id==='tower'?JSON.parse(readFileSync(dir+'tower-start.json','utf8')):
 init({tier:'heavy',items,realism:{preset:'realistic'}})
const r=w.rovers[0]
function until(fn,seconds=70000){
 if(!fn())advanceTicks(w,seconds*30,undefined,()=>fn()||w.tip||r.stalled)
 assert.ok(fn()&&!w.tip&&!r.stalled,JSON.stringify({wait:String(fn),t:w.t,grid:w.grid,local:w.radio.local,r,events:w.events}))
}
function issue(cmd,args,i=null){
 assert.equal(command(w,cmd,args,i),'')
 until(()=>!w.radio.queue.length)
 assert.equal(w.history.findLast(a=>a.type==='command'||a.type==='commandFailed').type,'command')
}
if(id!=='tower'){
 assert.equal(buyRelay(w),'')
 issue('configure',['base',2,'all'])
 issue('configure',['heater',2,'all'])
 if(id!=='fuelPSR')issue('lamp',['all',false])
 if(fuel){
  issue('winter',['fuel','cycle'])
  issue('winter',['recover',true])
 }else issue('winter',['sand','cycle'])
 for(let n=0;n<(id==='fuel9'||id==='fuelPSR'?9:fuel?8:3);n++){
  until(()=>r.kwh>=1.19)
  issue('target',[0,id==='fuelPSR'?'ice':fuel?'nearIce':'rock'],0)
  until(()=>!r.goal&&!r.dig&&r.load>0)
  if(id==='fuelPSR'){
   // A single vehicle cannot be commanded back across this ridge.
   assert.ok(r.load>0&&!w.radio.local[0])
   assert.equal(command(w,'return',[],0),'')
   advanceTicks(w,70000*30)
   assert.ok(w.radio.queue.length&&!w.radio.local[0]&&r.ice>0)
   console.log('No local link. Loaded vehicle still waiting for the return order.',r.x,r.y,r.ice)
   break
  }
  issue('return',[],0)
  until(()=>!r.load&&!w.raw)
  console.log(n,w.t,w.feed,w.tailings,w.winter.iceUsed,w.ice)
 }
 if(id==='fuelPSR')process.exit(0)
 if(id==='sand'){
  issue('request',[0,2,.8])
  until(()=>!w.jobs.length)
  issue('request',[w.cells.at(-1).id,0,1,'block'])
  until(()=>!w.jobs.length)
  assert.equal(w.cells.at(-1).k,'block')
 }
 until(()=>w.store===80&&(fuel?w.ice+w.winter.water<.001:w.winter.bathKwh>47.99),900000)
 writeFileSync(dir+id+'-start.json',JSON.stringify(w))
}
console.log('start',id,w.t,w.store,w.winter.gas,w.winter.bathKwh)
if(!process.argv.includes('--setup')){
 assert.equal(beginTrial(w),'')
 advanceTicks(w,YEAR_TICKS)
 const q=w.trial
 console.log('finish',id,q.loss,q.generated,q.used,q.missing,q.lowest,q.level,q.contact)
 writeFileSync(dir+id+'.md',archive(w))
 writeFileSync(dir+id+'-end.json',JSON.stringify(w))
 if(process.argv.includes('--verify')){
  const forecast=annual(JSON.parse(w.journal.initial))
  for(const key of ['points','months','missing','loss','first','lowest','contact'])assert.deepEqual(forecast[key],q[key])
  console.log('exact forecast agreement')
 }
}
