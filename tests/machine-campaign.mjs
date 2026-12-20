// Reproduce from a standard touchdown. Like #21/22 the benchmark submits
// received instructions, including in Realistic. No automatic inventory fills.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {workflow,balanceRow} from './workflow.mjs'
import {metals} from './metal-campaign.mjs'
import {advanceTicks,executeCommand,quote,rates,restorePower} from '../src/sim.mjs'
import {metalQuote,linerLoss,METAL} from '../src/metallurgy.mjs'
import {replication} from '../src/machines.mjs'

const level=process.argv[2]||'intro',dir='logs/machine23/'
mkdirSync(dir,{recursive:true})
const save=(file,w)=>writeFileSync(dir+file+'.json',JSON.stringify(w))
const reload=file=>JSON.parse(readFileSync(dir+file+'.json','utf8'))
const checkpoint=level+'-landed'
function land(w,until,history){
 metals(w,until,history)
 const freight={glassworks:1,bearing:5,sensor:5,driver:5,chip:3,cameraKit:1,lubricant:5,
  seal:4,pack:1,electrode:2,lining:2}
 const cmd=(cmd,...args)=>assert.equal(executeCommand(w,{cmd,args}),'',cmd)
 cmd('order','small',freight,null,null)
 history.push(balanceRow(w,'machine order'))
 until(()=>!w.order,270000)
 until(()=>Object.keys(freight).every(k=>w.equipment[k]===freight[k])&&!w.rovers[0].installing,140000)
 history.push(balanceRow(w,'machine delivery'))
 console.log(history.at(-1))
 save(checkpoint,{w,history})
 return {w,history}
}
const extended=process.argv.includes('--extend')
const {w,history}=extended?{w:reload(level+'-complete'),history:reload(level).slice(0,reload(level).findIndex(r=>r.stage==='throughput')+1)}:
 process.argv.includes('--resume')?reload(checkpoint):workflow(level,false,land)
if(!process.argv.includes('--land'))run(restorePower(w),history)
function run(w,rows){
 let single=0
 const photo=name=>{if(level==='intro')save(name,w)}
 const issue=(cmd,...args)=>{
  const err=executeCommand(w,{cmd,args})
  assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,credits:w.credits}))
 }
 function record(stage,measurements={}){
  const r=replication(w),row={...balanceRow(w,stage),bus:w.kwh,draw:w.draw,gen:w.gen,
   metal:w.metal.energy.electric/3.6e6,store:w.store,...r,...measurements}
  rows.push(row)
  console.log(stage,row.t,row.Cr,row.bus.toFixed(2),r.closure,w.sun.vis,w.feed,w.tailings)
  save(level,rows)
 }
 function until(fn,limit=500000){
  if(!fn())advanceTicks(w,limit*30,undefined,()=>fn()||w.tip)
  assert.ok(fn()&&!w.tip,JSON.stringify({fn:String(fn),job:w.metal.job,events:w.events,tip:w.tip,rovers:w.rovers,draw:w.draw,t:w.t}))
 }
 function make(id,take){
  const q=metalQuote(w,id)
  if(q.err==='slag')make('dump')
  else assert.equal(q.err,'',JSON.stringify({id,err:q.err,input:q.input,stock:w.metal.stock,e:w.equipment,tail:w.tailings,feed:w.feed}))
  issue('metal',id)
  if(!single&&id==='melt'&&!w.metal.proven.lMre){
   until(()=>w.metal.job.stage==='melt'&&w.metal.job.p>0)
   const start=w.metal.processed
   advanceTicks(w,1800)
   single=(w.metal.processed-start)*60
   record('baseline',{single})
  }
  if(take){
   until(()=>w.metal.job?.stage===take[1]&&w.metal.job.p>.42)
   photo(take[0])
  }
  until(()=>!w.metal.job)
  assert.equal(w.metal.last,id)
  record(id)
 }
 function iron(kg){
  while(w.metal.stock.iron+1e-9<kg)make(w.metal.stock.aluminium<2?'deep':'melt')
 }
 function form(id){
  iron(6.5);make('mold');make('ingot');make(id)
 }
 function engine(first){
  if(w.metal.stock.plate<4.4)form('plate')
  make('laminations')
  if(w.metal.stock.aluminium<1)make('deep')
  make('winding');make('motor',first&&['motor','spin'])
  iron(4.3);make('mold');make('gearsSolid')
 }
 function hardware(){
  if(w.metal.stock.rod<2.2)form('rod')
  make('hardware')
 }
 if(!extended){
 make('dump');make('deep');make('darkGlass');make('insulators');make('fiber')
 engine(true);photo('motor-gears')
 make('triode')
 if(w.metal.stock.plate<2)form('plate')
 make('rackB',['rack','control'])
 issue('order','small',{ebm:1},null,w.realism.remote?{x:18,y:-40}:null)
 record('printer order')
 engine();hardware()
 form('wire');form('wire')
 until(()=>w.equipment.ebm===1||w.rovers[0].stalled)
 if(w.rovers[0].stalled){issue('retry');until(()=>w.equipment.ebm===1)}
 make('wheel')
 make('lRover')
 until(()=>w.accounts.paid.localRover)
 record('road');photo('rover')
 issue('target',0,'point',null,{x:-7,y:-2.5})
 until(()=>w.delivered>=1940-1e-6,80000)
 issue('configure','rover2',1,'off')
 function build(id,d,h,k=''){
  const q=quote(w,id,d,h,k)
  console.log('support',q.warnings,q.load)
  issue('request',id,d,h,k)
  const j=w.jobs[0]
  until(()=>!w.jobs.length||j.stuck,40000)
  assert.ok(!j.stuck&&!w.debris.length,JSON.stringify({j,lost:w.lost,events:w.events}))
  record(k?'install '+k:'frame')
  return j.dest.id
 }
 const rail=build(0,2,1.18)
 const side=build(rail,0,1.18)
 for(let i=0;i<2;i++){
  engine();hardware();make('lMre')
  build(i?rail:side,0,1,'lMre')
  photo(i?'double':'furnace')
 }
 assert.ok(w.accounts.paid.secondMre)
 if(w.metal.slag>25)make('dump')
 issue('metal','melt')
 until(()=>w.metal.job?.stage==='melt'&&w.metal.job.p>0)
 const kg=w.metal.processed,t=w.t
 advanceTicks(w,1800)
 const throughput=(w.metal.processed-kg)*3600/(w.t-t)
 console.log('measured kg/h',throughput,rates(w).metal)
 assert.ok(Math.abs(single-3600*1000*(METAL.heater-linerLoss(METAL.hot))/5.4e6)<1e-7)
 assert.ok(throughput>=2*single&&replication(w).measured)
 console.log({single,throughput})
 for(const id of ['motor','triode','control','localRover','secondMre'])assert.equal(w.accounts.paid[id]?.cr,w.economy.contracts[id])
 const {electric,charged,radiated,electrolysis}=w.metal.energy
 const stored=(w.metal.T-300)*(METAL.liner+w.metal.stock.iron*METAL.cp)+(w.metal.bed-300)*METAL.bed
 assert.ok(Math.abs(electric-charged-radiated-electrolysis-stored)<.1,JSON.stringify(w.metal.energy))
 record('throughput',{single,throughput})
 save(level+'-complete',w)
 }
 if(!extended&&!process.argv.includes('--closure'))return
 // The extra settings below are player orders, never simulations of
 // reserved future stock. Clear the intake before sending another ship.
 until(()=>!w.metal.job)
 issue('configure','rover2',1,'all')
 until(()=>w.delivered>=3920-1e-6||w.rovers[2].stalled,110000)
 record('mined')
 issue('standby',2,true)
 until(()=>!w.rovers[2].load&&!w.rovers[2].dig&&!w.rovers[2].goal,40000)
 issue('target',2,'point',null,{x:-5,y:-3.4})
 until(()=>!w.rovers[2].goal)
 const extras={bearing:7,sensor:7,driver:7,chip:6,cameraKit:1,lubricant:7,seal:7,
  lining:2,electrode:1,nozzle:1}
 issue('order','small',extras,null,w.realism.remote?{x:28,y:-45}:null)
 record('replication order')
 until(()=>!w.order&&w.equipment.nozzle===1&&!w.rovers[0].installing,400000)
 if(w.delivered<3600){
  issue('target',0,'point',null,{x:-7,y:-2.5})
  until(()=>!w.rovers[0].goal)
  issue('configure','rover1',1,'all')
  until(()=>w.delivered>=3800||w.rovers[1].stalled,100000)
  issue('configure','rover1',1,'off')
  record('resume 02')
 }
 for(const id of ['lBelt','lBuilder','lCoil','lLathe','lCast','lEbm','lGlass']){
  engine();hardware()
  if(id==='lLathe')make('tool')
  issue('design','control',id==='lBelt'?'B':'chip')
  make(id)
 }
 assert.ok(w.accounts.paid.closure&&replication(w).closure>.9)
 const e=w.metal.energy
 const stored=(w.metal.T-300)*(METAL.liner+w.metal.stock.iron*METAL.cp)+(w.metal.bed-300)*METAL.bed
 assert.ok(Math.abs(e.electric-e.charged-e.radiated-e.electrolysis-stored)<.1,JSON.stringify(e))
 save(level+'-closure',w)
}
