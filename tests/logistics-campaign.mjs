// Mission from a standard touchdown. As in #21–25, replay incoming orders
// at reception, with no edits to stock, damage, prices, money or time.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {workflow,balanceRow} from './workflow.mjs'
import {metals} from './metal-campaign.mjs'
import {advanceTicks,executeCommand,restorePower,dock,plan} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {towerQuote} from '../src/ridge.mjs'
import {origin,contractIncome} from '../src/contracts.mjs'
import {NEAR_ICE} from '../src/terrain.mjs'

const level=process.argv[2]||'intro',dir='logs/logistics26/'
assert.ok(['intro','standard','realistic'].includes(level))
mkdirSync(dir,{recursive:true})
const path=tag=>dir+level+'-'+tag+'.json'
const save=(tag,obj)=>writeFileSync(path(tag),JSON.stringify(obj))
const verify=process.argv.includes('--verify')
const resume=verify?'gridLink':process.argv.find(a=>a.startsWith('--resume='))?.slice(9)
const {w,rows}=resume?JSON.parse(readFileSync(path(resume),'utf8')):workflow(level,false,(w,until,rows)=>{
 metals(w,until,rows)
 return {w,rows}
})
restorePower(w)
const r=w.rovers[0]
function issue(cmd,...args){
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,credits:w.credits}))
}
function until(done,seconds=450000){
 if(!done())advanceTicks(w,seconds*30,undefined,()=>done()||w.tip)
 assert.ok(done()&&!w.tip,JSON.stringify({wait:String(done),t:w.t,tip:w.tip,r,
  job:w.metal.job,lines:w.lines.map(l=>[l.id,l.phase,l.ready,l.status]),events:w.events}))
}
function record(stage,data={}){
 const row={...balanceRow(w,stage),demand:w.draw,gen:w.gen,bus:w.kwh,works:w.metal.energy.electric/3.6e6,
  delivered:w.delivered,feed:w.feed,tailings:w.tailings,store:w.store,local:origin(w).local,...data}
 rows.push(row)
 if(data.milestone||process.env.LINE_TRACE)console.log(level,stage,row.t,row.Cr,row.bus,w.tailings)
}
function checkpoint(tag){
 record(tag,{milestone:true})
 if(verify){
  assert.equal(tag,'autoTon')
  assert.deepEqual(JSON.parse(JSON.stringify({w,rows})),JSON.parse(readFileSync(path(tag),'utf8')))
  return
 }
 save(tag,{w,rows})
 save('history',rows)
 if(process.argv.includes('--until='+tag))process.exit(0)
}
function order(items,site){
 issue('order','small',items,null,site)
 record('order',{items})
 const delivered=()=>Object.keys(items).every(k=>w.equipment[k]>=items[k])&&!r.installing
 until(()=>!w.order,270000)
 until(()=>delivered()||r.stalled,140000)
 if(r.stalled){issue('retry');until(delivered,140000)}
}
function make(id){
 if(metalQuote(w,id).err==='slag')make('dump')
 const q=metalQuote(w,id)
 assert.equal(q.err,'',JSON.stringify({id,input:q.input,stock:w.metal.stock,feed:w.feed,tailings:w.tailings}))
 issue('metal',id)
 until(()=>!w.metal.job)
 assert.equal(w.metal.last,id)
 record(id)
}
function form(id){
 while(w.metal.stock.iron+1e-9<6.5)make(w.metal.stock.chips>1?'remelt':'melt')
 make('mold');make('ingot');make(id)
}
function rod(kg){
 while(w.metal.stock.rod+1e-9<kg)form('rod')
}
function motor(){
 if(w.metal.stock.lowSi<4.6)make('lowSi')
 make('rollCore');make('winding');make('motor')
}
const tower={x:18,y:-54,height:1,extra:0}
function prepare(){
 if(!resume)checkpoint('iron')
 if(!w.equipment.glassworks){
  order({glassworks:1,coater:1,dopant:1,controller:1,harness:1,bearing:2,chip:2,ferrite:2,driver:2,pack:2},
   w.realism.remote?{x:-8,y:-16}:null)
  checkpoint('glassworks')
 }
 make('dump');make('deep');make('glass');make('fiber');make('cloth');make('silicon')
 make('dose');make('cable');rod(6);make('pv')
 make('deep');make('deep')
 motor();motor()
 form('plate');make('rackCore')
 for(let i=0;i<3;i++)make('relayFe')
 for(let i=0;i<3;i++){
  if(w.metal.stock.aluminium<2.7)make('deep')
  make('cable')
 }
 for(const part of ['beam','beam','beam','beam','column']){
  rod(11);make(part)
 }
 assert.equal(towerQuote(w,tower,plan).err,'')
 checkpoint('stock')
}
if(!resume||['iron','glassworks'].includes(resume))prepare()
const ready=kind=>w.lines.find(l=>l.kind===kind&&l.ready)
const contracts={road:'road',rope:'iceLine',pipe:'waterLine',grid:'gridLink'}
function lay(kind,points,options={}){
 if(ready(kind))return
 until(()=>!r.service&&!r.recharging&&!r.hold&&!r.goal&&Math.abs(r.v)<.04)
 issue('line',kind,points,options)
 const id=contracts[kind]
 const l=w.lines.at(-1)
 record('start '+kind,{points,options})
 for(let attempt=0;attempt<4;attempt++){
  if(r.stalled){record('retry '+kind,{x:r.x,y:r.y});issue('retry')}
  until(()=>ready(kind)&&!r.service||r.stalled)
  if(!r.stalled)break
 }
 assert.ok(!r.stalled,JSON.stringify({kind,r,work:w.lineWork,built:l.built}))
 until(()=>w.accounts.paid[id],2400000)
 assert.equal(w.accounts.paid[id].cr,w.economy.contracts[id],id)
 checkpoint(id)
}
const basin={x:NEAR_ICE.x-2,y:NEAR_ICE.y-2}
if(!w.winter.towers.length){
 issue('tower',tower)
 until(()=>!r.service||r.stalled)
 assert.ok(w.winter.towers[0].ready&&!r.stalled,JSON.stringify({r,events:w.events}))
 checkpoint('tower')
}
lay('road',[dock,{x:-5.7,y:-2.38}])
lay('rope',[dock,{x:5.5,y:-11},basin],{core:true})
const south={x:-2.7,y:-4.5}
lay('pipe',[dock,south,{x:5.5,y:-11.5},basin],{fluid:'water',heated:true})
lay('grid',[dock,south,{x:2,y:-9},{x:tower.x,y:tower.y+2}],{overhead:false,ac:false,protect:true})

// No further commands between dispatch and the tonne crossing the hopper.
const l=ready('rope'),dispatch=(key,value)=>issue('dispatchLine',l.id,key,value)
until(()=>!w.realism.battery||r.kwh===1.2)
dispatch('survey');dispatch('survey')
dispatch('mode','full')
assert.equal(w.haulDay.length,0)
assert.ok(!w.accounts.paid.autoTon)
const remaining=()=>w.sites.filter(s=>s.line===l.id).reduce((sum,s)=>sum+s.m,0)
const start=w.t,initial=w.delivered,kwh=w.kwh,stock=remaining()
dispatch('collect',0)
record('dispatch',{sites:w.sites.filter(s=>s.line===l.id).map(s=>({...s}))})
// Reload and vary playback boundaries when verifying a recorded day.
const stop=()=>w.accounts.paid.autoTon||r.stalled||w.tip||l.fault
for(let ticks=86400*30;ticks>0&&!stop();){
 ticks-=advanceTicks(w,verify?Math.min(29919,ticks):ticks,undefined,stop)
}
assert.ok(w.accounts.paid.autoTon,JSON.stringify({t:w.t,start,l:l.queue,h:l.hopper,
 carts:l.carts,sites:w.sites,day:w.haulDay,r,events:w.events}))
assert.ok(w.t-start<=86400&&l.delivered>=1000-1e-8)
assert.ok(Math.abs(w.delivered-initial-l.delivered)<1e-6)
const inTransit=l.hopper.kg+l.carts.reduce((sum,c)=>sum+c.load,0)+r.load
assert.ok(Math.abs(stock-remaining()-inTransit-l.delivered)<1e-6)
const payments=[...Object.values(contracts),'autoTon'].map(id=>({id,...w.accounts.paid[id]}))
for(const {id,cr} of payments)assert.equal(cr,w.economy.contracts[id])
const result={level,t:w.t,days:w.t/86400,dispatch:start,seconds:w.t-start,kg:l.delivered,
 inTransit,ropeKwh:l.energy,dispatchKwh:w.kwh-kwh,bus:w.kwh,works:w.metal.energy.electric/3.6e6,
 gen:w.gen,draw:w.draw,local:origin(w).local,earth:origin(w).earth,rock:initial,
 lines:w.lines.map(({kind,length,parts,kg,local,joules})=>({kind,length,parts,kg,local,joules})),
 budget:w.economy.budget,launch:w.plan.total,freight:w.accounts.freight,income:contractIncome(w),
 awards:payments.reduce((sum,i)=>sum+i.cr,0),credits:w.credits,payments}
checkpoint('autoTon')
if(verify)assert.deepEqual(result,JSON.parse(readFileSync(path('result'),'utf8')))
else save('result',result)
console.log(JSON.stringify(result))
