// node tests/seed50-through.mjs [--save] [--trial]
// Start with the unmodified advanced title save every time. Only commands
// and the simulation clock change the world. --save also writes snapshots
// immediately after each new production line is connected.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {startWorld} from '../src/starts/index.mjs'
import {advanceTicks,command,quote,shippingQuote,rates} from '../src/sim.mjs'
import {lineIds as machines,bill,lineBill} from '../src/machines.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {origin} from '../src/contracts.mjs'
import {growthReport} from '../src/growth.mjs'

const root='logs/seed50/through',day=86400
mkdirSync('logs/seed50',{recursive:true})
const save=(name,o)=>writeFileSync(root+'-'+name+'.json',JSON.stringify(o))
const w=await startWorld('advanced')
const history=[],orders=[],commands=[]
const byMass=machines.slice().sort((a,b)=>bill(b).mass-bill(a).mass)
const initialStock=Object.fromEntries(machines.map(k=>[k,w.metal.stock[k]||0]))
const elapsed={main:{},second:{},overlap:0}
const date=()=>w.t/day
assert.equal(w.realism.preset,'intro')
assert.ok(!w.accounts.adjusted)
function state(name){
 const {local,earth}=origin(w)
 const shops=[w,...w.factories||[]],bus=rates(w)
 const row={name,day:date(),gen:bus.gen,rovers:w.rovers.length,earth,local,installed:w.cells.length,
  report:growthReport(w,bus),
  kWh:shops.map(f=>f.metal.energy.electric/3.6e6),elapsed:structuredClone(elapsed),
  waitTicks:shops.map(f=>({...f.waitLog?.totals})),sample:w.growth?.samples.at(-1)?.slice(),
  anode:w.metal.anode,spentAnodes:w.metal.spentAnodes,stress:w.stress,
  delivered:w.delivered,feed:w.feed,tailings:w.tailings,cr:w.credits,commands:commands.length}
 console.log(name,row.day,row.gen,row.earth,row.cr)
 history.push(row)
 if(process.argv.includes('--save')&&name.startsWith('factory'))save(name,{w,history,orders,commands})
 save('log',{history,orders,commands,samples:w.growth?.samples})
}
function issue(cmd,...args){
 const err=command(w,cmd,args)
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:date()}))
 commands.push([w.t,cmd,...args])
}
const r=w.rovers[0]
// Independent durations at the solver's actual boundaries, in seconds.
// One manual order at a time on each line. An idle line has no pending
// production instruction, including while the operator is building cells.
function add(log,key,seconds){log[key]=(log[key]||0)+seconds}
function until(test,limit=5*day){
 const f=w.factories?.[0]
 let last=w.t,main=w.metal.job,second=f?.metal.job,travel=f?.transfer
 if(!test())advanceTicks(w,Math.ceil(limit*30),undefined,()=>{
  const dt=w.t-last
  add(elapsed.main,main?.stage||'idle',dt)
  if(f)add(elapsed.second,travel>0?'transfer':second?.stage||'idle',dt)
  if(second&&main)elapsed.overlap+=dt
  last=w.t;main=w.metal.job;second=f?.metal.job;travel=f?.transfer
  return test()||w.tip||r.stalled||w.jobs[0]?.stuck
 })
 if(!test()||w.tip)throw Error(JSON.stringify({test:String(test),t:date(),tip:w.tip,stalled:r.stalled,
  job:w.jobs[0],metal:w.metal.job?.id,truck:[r.x,r.y,r.goal,r.load,r.installing],events:w.events}))
}
const clear=()=>!r.installing&&!r.recharging&&!r.loading&&!r.goal&&!r.service&&!r.load&&!r.unloading&&!r.grip
function supply(){
 const items={bearing:12,sensor:12,driver:12,chip:12,lubricant:12,seal:12,lining:4,electrode:2,nozzle:1,cameraKit:1}
 const q=shippingQuote(w,'small',items)
 assert.equal(q.err,'',JSON.stringify(q))
 assert.ok(Math.abs(q.mass-lineBill(w).earth)<1e-8)
 const funds=w.credits,imported=w.accounts.imported
 // The distant third default ramp stranded the hauler during planning.
 if(orders.length===2)issue('order','small',items,null,{x:1,y:-9})
 else issue('order','small',items)
 assert.equal(w.credits,funds-q.total)
 orders.push({t:w.t,items,mass:q.mass,cost:q.total,x:w.order.x,y:w.order.y})
 until(()=>!w.order)
 until(()=>clear()&&w.landers.every(l=>!Object.values(l.items).some(Boolean)),3600)
 assert.ok(Math.abs(w.accounts.imported-imported-q.mass)<1e-7)
}
function quarry(){
 const before=w.delivered
 issue('target',0,'rock')
 until(()=>r.load>0&&!r.goal&&!r.dig,3600)
 issue('target',0,'dock')
 until(()=>clear()&&!w.raw,12000)
 assert.ok(w.delivered>before)
}
function make(id){
 const q=metalQuote(w,id)
 if(q.err==='slag')make('dump')
 else if(q.err==='anode')make('anode')
 else if(q.err==='nozzle')make('nozzle')
 else assert.equal(q.err,'',JSON.stringify({id,q,stock:w.metal.stock,t:date()}))
 issue('metal',id)
 until(()=>!w.metal.job,14*day)
 assert.equal(w.metal.last,id)
}
const stock=()=>w.metal.stock
function iron(kg){
 while(stock().iron+1e-9<kg)make(stock().aluminium<2?'deep':stock().chips>=6?'remelt':'melt')
}
function shape(id){
 iron(6.5)
 make('mold');make('ingot');make(id)
}
function unit(id,second){
 while(stock().lowSi+1e-9<metalQuote(w,'rollCore').input.lowSi)make('lowSi')
 make('rollCore')
 if(stock().aluminium<1)make('deep')
 if(stock().fiber<.5)make('fiber')
 make('winding');make('motor')
 iron(4.3);make('mold');make('gearsSolid')
 if(stock().rod<2.2)shape('rod')
 make('hardware')
 if(bill(id).input.tool){
  if(stock().wire<1.25)shape('wire')
  make('tool')
 }
 if(second){
  until(()=>!second.metal.job,20*day)
  issue('factory','order',second.id,id)
 }else make(id)
}
function build(anchor,face,h,k=''){
 const q=quote(w,anchor,face,h,k)
 assert.equal(q.err,'',JSON.stringify(q))
 assert.ok(!q.warnings.some(s=>s!=='soil'),JSON.stringify(q))
 issue('request',anchor,face,h,k)
 const j=w.jobs[0]
 until(()=>!w.jobs.length,day)
 assert.ok(!w.debris.length)
 return j.dest.id
}
const cell=(x,y)=>w.cells.find(c=>c.x===x&&c.y===y)
function frame(anchor,face){
 const q=quote(w,anchor,face,1)
 assert.equal(q.err,'',JSON.stringify(q))
 const {x,y}=q.dest
 const near=Math.round((1+q.foundation.low)*100)
 const choices=[]
 for(let cm=near-2;cm<=near+3;cm++){
  const trial=quote(w,anchor,face,cm/100)
  if(!trial.err)choices.push(trial)
 }
 const height=choices.sort((a,b)=>a.load-b.load||Math.abs(a.foundation.low)-Math.abs(b.foundation.low))[0].h
 const id=build(anchor,face,height)
 assert.equal(cell(x,y).id,id)
 return id
}
function connect(line){
 const ids=Object.fromEntries(machines.map(k=>[k,w.cells.find(c=>c.k===k&&!c.factory&&c.id!==15)?.id]))
 const assembled=Object.values(ids).map(id=>w.cells.find(c=>c.id===id).machine)
 assert.ok(Math.abs(assembled.reduce((n,m)=>n+m.earth,0)-lineBill(w).earth)<1e-8)
 issue('factory','connect',0,ids)
 assert.equal(w.factories.length,line-1)
 assert.ok(w.cells.every(c=>!c.factory||c.machine&&c.machine.wear<1))
 state('factory'+line)
}
state('start')
quarry();state('quarry')
supply();state('parts2')
let next=cell(0,1).id
for(let y=2;y<=9;y++)next=frame(next,2)
for(let i=1;i<=3;i++)next=frame(next,1)
for(let y=3;y<=8;y++)frame(frame(cell(0,y).id,1),1)
state('floor2')
for(const id of machines)unit(id)
state('made2')
// The planned payload bends the joint above the original deck. Return
// the empty west row to stock and print longer legs before fitting it.
for(let y=3;y<=8;y++){
 const {id,h}=cell(-2,y)
 issue('remove',id)
 build(cell(-1,y).id,1,Math.round((h+.02)*100)/100)
}
for(const [i,k] of byMass.entries())build(cell(-2+i%2,3+Math.floor(i/2)).id,0,1,k)
// The world of the title's trial: one complete set installed, not yet split.
if(process.argv.includes('--trial')){save('ready2',{w,commands});process.exit()}
connect(2)

// Reserve one set of components per machine before either shop starts it.
// Existing spares stay on the shelf. The original electrolysis helper in
// cell 15 is never moved or assigned to any of the new lines.
supply();state('parts3')
const second=w.factories[0]
for(const [i,k] of machines.entries()){
 unit(k,second)
 unit(k)
 if(i===3){supply();state('parts4')}
}
until(()=>!second.metal.job,20*day)
for(const id of machines)assert.equal(stock()[id],initialStock[id]+2,id)
assert.ok(elapsed.overlap>0&&second.metal.energy.electric>0)
state('made34')

// Frame heights in metres from the foundation and joint previews at
// this specific base. Seat both outer and inner machines from the aisle.
function pair(anchor,i,h1,h2){
 const near=build(anchor,0,h1)
 const far=build(near,0,h2)
 build(far,0,1,byMass[2*i])
 build(near,0,1,byMass[2*i+1])
}
const north=[[.98,1.01],[.94,.97],[1.28,1.14],[1.50,1.48],[1.49,1.34],[1.27,1.28]]
for(const [i,[h1,h2]] of north.entries())pair(cell(0,3+i).id,i,h1,h2)
connect(3)
const south=[[0,1.18,1.01],[1.16,1.18,1.11],[1.18,1.23,1.22],
 [1.30,1.33,1.32],[1.40,1.39,1.33],[1.21,1.26,1.34]]
let anchor=cell(0,-1).id
for(const [i,[aisle,h1,h2]] of south.entries()){
 if(i)anchor=build(anchor,3,aisle)
 pair(anchor,i,h1,h2)
}
connect(4)
for(const id of machines)assert.equal(stock()[id],initialStock[id],id)
const [first,two,three,four]=history.filter(r=>r.name==='start'||r.name.startsWith('factory'))
assert.deepEqual([first,two,three,four].map(r=>r.report.quantities[0].value),[1,2,3,4])
assert.ok(Math.abs(two.day-first.day-two.report.quantities[0].measured)<1e-9)
assert.ok(Math.abs(four.day-two.day-four.report.quantities[0].measured)<1e-9)
assert.equal(Math.round(elapsed.main.idle*30),four.waitTicks[0].idle)
assert.equal(Math.round(elapsed.second.idle*30),four.waitTicks[1].idle)
