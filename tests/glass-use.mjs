import assert from 'node:assert/strict'
import {init,advanceTicks,command,request,remove,quote} from '../src/sim.mjs'
import {shippingQuote} from '../src/supply.mjs'
import {origin,contracts} from '../src/contracts.mjs'
import {production} from '../src/production-ui.mjs'
import {goals} from '../src/console-ui.mjs'
import {economy} from '../src/economy.mjs'

const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,x+' != '+y)
const factory=(realism={})=>init({tier:'heavy',items:{starter:1,builder:1,rails:1,furnace:1,feed:120,
 reactor:1,battery:1,tie:1},realism})
const finish=w=>{
 advanceTicks(w,360000,undefined,()=>!w.jobs.length)
 assert.ok(!w.tip&&!w.jobs.length&&!w.lost.length)
}
for(const preset of ['intro','standard','realistic']){
 const w=factory()
 w.economy=economy({preset})
 const q=shippingQuote(w,'small',{glassworks:1,coater:1,dopant:1,controller:5,harness:5})
 assert.equal(q.err,'')
 assert.equal(q.mass,266)
 close(q.volume,.824)
 close(q.total,preset==='intro'?204.625:170+345/7)
 for(const [id,cr] of Object.entries({glass:40,fiber:45,firstWatt:65,lunarKW:125,iceLight:90}))
  close(w.economy.contracts[id],preset==='intro'?1.2*cr:cr)
}
{
 const w=factory({structure:true}),args=[0,0,1,'',0,'frame','fiber']
 assert.equal(request(w,...args),'metal')
 w.metal.stock.brace=1
 assert.equal(request(w,...args),'')
 assert.equal(w.metal.stock.brace,0)
 assert.equal(origin(w).local,0)
 finish(w)
 assert.ok(w.cells[1].localTie&&w.cells[1].fiberTie)
 assert.equal(origin(w).local,3)
 assert.equal(remove(w,w.cells[1].id),'')
 finish(w)
 assert.equal(w.metal.stock.brace,1)
 assert.equal(w.ties,1)
 assert.equal(origin(w).local,0)
}
{
 const base=factory()
 for(let i=0;i<2;i++){
  assert.equal(request(base,base.cells[i].id,0,.6),'')
  finish(base)
 }
 for(const [item,mass] of Object.entries({pv:24.95,reflector:16,insulation:1})){
  const w=structuredClone(base),id=w.cells[2].id
  assert.equal(request(w,id,0,1,item),'metal')
  w.metal.stock[item]=1
  assert.equal(request(w,id,0,1,item),'')
  assert.equal(w.metal.stock[item],0)
  assert.equal(origin(w).local,0)
  finish(w)
  close(origin(w).local,mass)
  if(item!=='insulation'){
   w.metal.stock.pv=1
   assert.equal(quote(w,w.cells[1].id,0,1,'pv').err,'space')
  }
  if(item==='reflector')assert.equal(command(w,'aim',[id,'nowhere']),'invalid')
  else assert.equal(command(w,'aim',[id,'ice']),'missing')
  assert.equal(remove(w,id),'')
  finish(w)
  assert.equal(w.metal.stock[item],item==='pv'?2:1)
  assert.equal(origin(w).local,0)
 }
 assert.equal(command(base,'lunarOnly',['yes']),'invalid')
 assert.equal(base.lunarOnly,false)
 assert.ok(base.gen>=10&&!base.accounts.paid.firstWatt&&!base.accounts.paid.lunarKW)
 for(const [lunar,watt,kw] of [[.000999,false,false],[.001,true,false],[.99999,true,false],[1,true,true]]){
  for(const [id,result] of [['firstWatt',watt],['lunarKW',kw]])
   assert.equal(contracts.find(c=>c.id===id).done({...base,lunar}),result)
 }
 const ui={ja:true,D:(en,ja)=>ja,name:k=>k,button:(k,v)=>k+v,elapsed:String,duration:String}
 const before=JSON.stringify(base)
 for(const [metalTab,target] of [[5,'glass'],[6,'brace'],[7,'pv']]){
  const page=production(base,{...ui,metalTab})
  assert.ok(page.includes('metal:'+target))
  assert.doesNotMatch(page,/undefined|NaN|Infinity/)
 }
 assert.match(goals(base,'','',ui),/板ガラスから太陽電池を作る/)
 assert.equal(JSON.stringify(base),before)
}
console.log('PASS glass freight, braid and plant recovery, sweep clearance, lunar shares, receipts and production menus')
