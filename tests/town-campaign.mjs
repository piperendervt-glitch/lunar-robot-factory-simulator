// Start at the standard touchdown. Repeatable surface orders, after radio
// reception, as for the #21 foundry benchmark. Checkpoints only save time.
import {workflow,balanceRow} from './workflow.mjs'
import {metals} from './metal-campaign.mjs'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower,shippingQuote} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {packing} from '../src/supply.mjs'
import {townQuote} from '../src/town.mjs'
import {readiness} from '../src/habitat.mjs'
import assert from 'node:assert/strict'
const level=process.argv[2]||'intro',dir='logs/town27/'
mkdirSync(dir,{recursive:true})
const save=(name,obj)=>writeFileSync(dir+level+'-'+name+'.json',JSON.stringify(obj))
const load=name=>JSON.parse(readFileSync(dir+level+'-'+name+'.json','utf8'))
function foundry(w,until,rows){
 metals(w,until,rows)
 const kg=packing({mre:1,extruder:1,lathe:1},w.economy).mass
 assert.equal(kg,490)
 const record={w,rows,kg,flights:1}
 save('foundry',record)
 return record
}
const run=process.argv[3]?load(process.argv[3]):workflow(level,false,foundry)
const w=restorePower(run.w),r=w.rovers[0]
function issue(cmd,...args){
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,Cr:w.credits}))
}
function at(stage){
 const row={...balanceRow(w,stage),flights:run.flights,kg:run.kg,tailings:w.tailings}
 run.rows.push(row);console.log(row)
 save(stage,run)
}
function wait(test,seconds=500000){
 if(!test())advanceTicks(w,seconds*30,undefined,()=>test()||w.tip)
 if(!test()){
  save('stuck',run)
  console.log(w.t,w.events,w.rovers,w.history.slice(-6),w.lineWork,w.metal.job)
  throw Error(String(test))
 }
}
function order(tier,items,site){
 issue('order',tier,items,null,site)
 run.flights++;run.kg+=packing(items,w.economy).mass
}
const clear=()=>!r.installing&&!r.recharging&&!r.loading&&!r.goal&&!r.service&&!r.load
function deliver(){
 wait(()=>!w.order)
 for(let i=0;i<5;i++){
  wait(()=>r.stalled||clear()&&w.landers.every(l=>!Object.values(l.items).some(Boolean)))
  if(!r.stalled)return
  issue('retry')
 }
 throw Error('route')
}
const past=name=>run.rows.some(r=>r.stage===name)
if(!past('supply')){
 issue('configure','extractor',1,'off')
 order('small',{tank:1,extractor:1,processor:2,precision:1,earthWater:1,earthPatch:2},w.realism.remote?{x:18,y:-40}:null)
 issue('target',0,'point',null,{x:-7,y:-2.5})
 deliver()
 at('supply')
}
if(!past('quarry')){
 issue('target',0,'point',null,{x:-7,y:-2.5})
 issue('configure','rover1',1,'all')
 wait(()=>(level==='intro'?w.delivered>=9500:w.tailings>4650)||w.rovers[1].stalled)
 issue('standby',1,true)
 wait(()=>!w.rovers[1].load&&!w.rovers[1].goal&&!w.rovers[1].dig)
 issue('target',1,'point',null,{x:6,y:-3})
 wait(()=>!w.rovers[1].goal&&!w.raw)
 at('quarry')
}
function build(p){
 wait(clear)
 const q=townQuote(w,p)
 assert.equal(q.err,'',JSON.stringify({p,err:q.err,parts:q.parts,missing:q.missing,tailings:w.tailings,rovers:w.rovers}))
 issue('town',p)
 for(let i=0;i<4;i++){
  wait(()=>!w.lineWork||r.stalled)
  if(!r.stalled)break
  issue('retry')
 }
 assert.ok(!w.lineWork,JSON.stringify({r,j:w.lineWork}))
 assert.ok(!w.buildings.some(b=>b.broken),JSON.stringify(w.buildings.filter(b=>b.broken)))
}
if(!past('stock')){
 if(!past('hangar')){
  build({kind:'hangar',x:7,y:-13,rot:2})
  at('hangar')
 }
 if(!past('store')){
  build({kind:'store',x:11,y:-13,rot:2,sand:.08})
  at('store')
 }
 build({kind:'stow',x:11,y:-13,processor:2,precision:1})
 assert.ok(w.accounts.paid.stockpile)
 at('stock')
}
const xs=[-10,-8,-6,-4,-2],y=-21
function make(id){
 if(metalQuote(w,id).err==='slag')make('dump')
 issue('metal',id)
 wait(()=>!w.metal.job)
}
if(!past('plate')){
 issue('configure','rover1',1,'off')
 order('small',{earthPod:1,earthDock:1,earthWindow:1,earthPatch:3},{x:16,y:-31})
 if(w.metal.stock.iron<6.5)make('melt')
 make('mold');make('ingot');make('plate')
 issue('configure','extractor',1,'all')
 wait(()=>w.oxygen>=21)
 issue('configure','extractor',1,'off')
 deliver()
 at('plate')
}
function deploy(i){
 build({kind:['pod','tunnel','pod','pod','lock'][i],mode:'oxygen',x:xs[i],y,rot:0,patch:true,window:i===0})
 const h=w.habitats.at(-1)
 issue('habitat',h.id,'start')
}
function test(){
 for(const h of w.habitats){
  wait(()=>h.tested||h.hole)
  if(h.hole){issue('habitat',h.id,'patch');wait(()=>h.tested)}
 }
}
if(!past('seal')){
 deploy(0);test()
 assert.ok(w.accounts.paid.airtight)
 at('seal')
}
if(!past('link')){
 const kits={earthPod:2,earthDock:4,earthTunnel:1,earthLock:1}
 if(w.credits<shippingQuote(w,'medium',kits).total)wait(()=>w.accounts.paid.night)
 order('medium',kits,{x:-18,y:-36})
 deliver()
 for(let i=1;i<5;i++){deploy(i);test()}
 at('link')
}
for(const [i,x] of xs.entries())if(!past('cover'+i)){
 build({kind:'shield',x,y,sand:.125})
 at('cover'+i)
}
console.log(readiness(w))
wait(()=>w.accounts.paid.ready)
assert.ok(readiness(w).ready)
assert.deepEqual(['hangar','stockpile','airtight','town','ready'].filter(id=>!w.accounts.paid[id]),[])
assert.equal(run.flights,4)
assert.ok(Math.abs(run.kg-1518.09)<1e-7)
assert.ok(!w.accounts.adjusted&&w.plan.landed===4191&&w.credits>=0)
at('ready')
save('table',run.rows)
