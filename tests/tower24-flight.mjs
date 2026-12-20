// Mission from touchdown. Only --fixture injects stock, for the camera.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,command,advanceTicks,plan,rates} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {towerYear,towerQuote} from '../src/ridge.mjs'
import {buyRelay} from '../src/radio.mjs'
import {origin} from '../src/contracts.mjs'

const fixture=process.argv.includes('--fixture')
const preset=process.argv.includes('--intro')?'intro':'realistic'
const position={x:18,y:-54,height:fixture?8:4,extra:0}
const items={solar:2,battery:4,rover:1,sieve:1,mre:1,extruder:1,lathe:1,
 glassworks:1,coater:1,dopant:1,controller:1,harness:1,starter:1}
const w=init({tier:'heavy',items,realism:{preset}}),r=w.rovers[0]
const dir='logs/winter24/'
mkdirSync(dir,{recursive:true})
const snapshot=name=>writeFileSync(dir+name+'.json',JSON.stringify(w))
function report(label){
 console.log(label,w.t.toFixed(1),'s',w.delivered.toFixed(1),'kg',w.store.toFixed(2),'kWh',w.credits.toFixed(2),'Cr')
}
function until(fn,limit=3e6){
 if(!fn())advanceTicks(w,limit*30,undefined,()=>fn()||w.tip||r.stalled)
 if(!fn()||w.tip||r.stalled)throw Error(JSON.stringify({fn:String(fn),t:w.t,events:w.events,
  job:w.metal.job,health:w.health?.rover0,grid:w.grid,r,tailings:w.tailings}))
}
function issue(cmd,...args){
 assert.equal(command(w,cmd,args,['target','tower'].includes(cmd)?0:null),'',cmd)
 if(w.radio){
  until(()=>!w.radio.queue.length)
  const last=w.history.findLast(a=>a.type==='command'||a.type==='commandFailed')
  assert.ok(last?.type==='command'&&last.id===cmd,JSON.stringify({cmd,args,t:w.t,last}))
 }
}
function mine(){
 until(()=>r.kwh==null||r.kwh>=1.19)
 issue('target',0,'rock')
 until(()=>!r.dig&&!r.goal&&r.load>0)
 issue('target',0,'dock')
 until(()=>!r.load&&!w.raw)
 report('sieved')
}
function make(id){
 const q=metalQuote(w,id)
 while(q.input.tailings>w.tailings+1e-9)mine()
 if(metalQuote(w,id).err==='slag')make('dump')
 const err=metalQuote(w,id).err
 assert.equal(err,'',JSON.stringify({id,t:w.t,err,input:q.input,stock:w.metal.stock}))
 issue('metal',id)
 until(()=>!w.metal.job)
 assert.equal(w.metal.last,id)
 report(id)
}
function rod(kg){
 while(w.metal.stock.rod<kg-1e-9){
  while(w.metal.stock.iron<6.5)make(w.metal.stock.chips>=5?'remelt':'melt')
  make('mold');make('ingot');make('rod')
 }
}
function fly(){
 if(w.radio)assert.equal(buyRelay(w),'')
 if(fixture)Object.assign(w.metal.stock,towerQuote(w,position).parts)
 else{
  issue('configure','base',2,'all')
  make('deep');make('glass');make('fiber');make('cloth');make('silicon')
  make('dose');make('cable')
  rod(6);make('pv')
  for(const part of ['beam','column'])for(let i=0;i<(part==='beam'?4:position.height);i++){
   rod(11);make(part)
  }
  for(let i=0;i<position.extra;i++){make('deep');make('cable')}
 }
 const q=towerQuote(w,position,plan)
 console.log(q,towerYear(w,position))
 assert.equal(q.err,'')
 issue('tower',position)
 until(()=>!r.service)
 const t=w.winter.towers[0]
 assert.ok(t.ready)
 const panel=rates(w).pv[t.id]
 report('tower ready')
 console.log({position,cable:t.length,panel,origin:origin(w),metalKwh:w.metal.energy.electric/3.6e6})
 snapshot(fixture?'tower-fixture':'tower-start')
}
try{fly()}catch(e){
 report('failure')
 snapshot(fixture?'tower-fixture-failed':'tower-failed')
 throw e
}
