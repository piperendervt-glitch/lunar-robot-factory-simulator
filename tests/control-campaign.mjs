// End-to-end replay, from a standard initial load. Like the #21–23
// benchmarks, commands are timed at reception, including in Realistic.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {workflow,balanceRow} from './workflow.mjs'
import {metals} from './metal-campaign.mjs'
import {advanceTicks,executeCommand,rates,restorePower,parking} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {relaySpec} from '../src/element-physics.mjs'

const level=process.argv[2]||'intro',dir='logs/controls25/'
assert.ok(['intro','standard','realistic'].includes(level))
const stages=['sense','trip','align','regulate','coldDrive']
mkdirSync(dir,{recursive:true})
const save=(name,value)=>writeFileSync(dir+level+'-'+name+'.json',JSON.stringify(value))
const load=name=>JSON.parse(readFileSync(dir+level+'-'+name+'.json','utf8'))
function issue(w,cmd,...args){
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,credits:w.credits}))
}
function land(w,until,rows){
 metals(w,until,rows)
 save('metal',{w,rows})
 return supply(w,until,rows)
}
function supply(w,until,rows){
 const items={glassworks:1,bearing:2,driver:2,chip:3,cameraKit:1,lubricant:2,
  seal:1,pack:1,ferrite:1,inverterKit:1,tester:1}
 issue(w,'order','small',items,null,w.realism.remote?{x:-8,y:-16}:null)
 rows.push(balanceRow(w,'components order'))
 until(()=>!w.order,270000)
 const delivered=()=>Object.keys(items).every(k=>w.equipment[k]===items[k])&&!w.rovers[0].installing
 until(()=>delivered()||w.rovers[0].stalled,140000)
 if(w.rovers[0].stalled){issue(w,'retry');until(delivered,140000)}
 rows.push(balanceRow(w,'components delivery'))
 save('landed',{w,rows})
 return {w,rows}
}
function replay(){
 if(process.argv.includes('--resume'))return load('landed')
 if(process.argv.includes('--metal')){
  const {w,rows}=load('metal')
  restorePower(w)
  return supply(w,(done,limit)=>waitFor(w,done,limit),rows)
 }
 return workflow(level,false,land)
}
const {w,rows}=replay()
restorePower(w)
const cmd=(name,...args)=>issue(w,name,...args)
const shot=name=>save(name,w)
function record(label){
 const row={...balanceRow(w,label),electric:w.metal.energy.electric/3.6e6}
 rows.push(row)
 console.log(label,row.t,row.Cr)
 save('history',rows)
}
const until=(done,limit)=>waitFor(w,done,limit)
function waitFor(w,done,limit=400000){
 if(!done())advanceTicks(w,limit*30,undefined,()=>done()||w.tip)
 assert.ok(done()&&!w.tip,JSON.stringify({done:String(done),t:w.t,job:w.metal.job,tip:w.tip,rovers:w.rovers,events:w.events}))
}
function make(id){
 if(metalQuote(w,id).err==='slag')make('dump')
 const q=metalQuote(w,id)
 assert.equal(q.err,'',JSON.stringify({id,input:q.input,stock:w.metal.stock,feed:w.feed,tailings:w.tailings}))
 cmd('metal',id)
 until(()=>!w.metal.job)
 assert.equal(w.metal.last,id)
 record(id)
}
function milestone(id){
 const entry=w.accounts.paid[id]
 assert.equal(entry?.cr,w.economy.contracts[id],id)
 assert.equal(entry.t,w.t,id+' receipt timestamp')
 record(id)
 shot(id)
}
function iron(kg){
 while(w.metal.stock.iron+1e-9<kg)make(w.metal.stock.aluminium<2?'deep':'melt')
}
function cast(key){
 iron(6.5);make('mold');make('ingot');make(key)
}
function motor(){
 if(w.metal.stock.lowSi<4.6)make('lowSi')
 make('rollCore')
 if(w.metal.stock.aluminium<1)make('deep')
 make('winding');make('motor')
 iron(4.3);make('mold');make('gearsSolid')
}

// Branch after the B rack. Keep the same stock, ore and live power
// schedule in each trial, and never merge these results into the flight.
function materialTrials(){
 for(const [route,expected] of [['rollCore','pulse'],['blendCore','integral'],['chillCore','fail']]){
  const trial=restorePower(JSON.parse(JSON.stringify(w)))
  const run=id=>{
   if(metalQuote(trial,id).err==='slag')run('dump')
   issue(trial,'metal',id)
   waitFor(trial,()=>!trial.metal.job)
  }
  if(route!=='chillCore')run('lowSi')
  if(route!=='rollCore')run('mold')
  run(route);run('steelTest')
  assert.equal(trial.metal.steelTest.grade,expected)
  save(route,trial)
  if(expected!=='fail'){
   run('rackCoreFe')
   assert.ok(trial.metal.coreAligned)
   save(route+'-aligned',trial)
  }
 }
}

make('dump');make('deep');make('darkGlass');make('insulators');make('fiber')
make('lvdtChip');milestone('sense')
make('lvdtChip');make('relayFe');make('fitFe')
cmd('switch','relay','set');advanceTicks(w,1)
cmd('switch','relay','arm')
cmd('request',0,2,1.18)
until(()=>w.accounts.paid.trip,60)
milestone('trip')
if(level==='intro'){
 // Keep the trip record and existing wear. Do not force the switch counter.
 const copy=restorePower(JSON.parse(JSON.stringify(w)))
 const relay=copy.metal.interlock,spec=relaySpec(relay.part,relay.serial)
 const last=Math.min(spec.jamAt,spec.life)
 issue(copy,'switch','relay','disarm')
 issue(copy,'switch','relay','cycle')
 advanceTicks(copy,last-relay.count+10)
 const failed=copy.metal.interlock
 assert.equal(failed.count,last)
 assert.equal(failed.failure,last===spec.jamAt?'stuck':'worn')
 assert.ok(Math.abs(failed.J-spec.joules*last)<1e-6)
 assert.equal(w.metal.interlock.count,2)
 save('contact-life',copy)
}
assert.equal(rates(w).print,0)
cmd('switch','relay','disarm')
motor();cast('plate')
make('triode');make('rackB')
if(level==='intro')materialTrials()
make('rackCore');milestone('align')
cmd('order','small',{ebm:1},null,w.realism.remote?{x:18,y:-40}:null)
record('printer order')
cast('rod')
if(w.metal.stock.aluminium<2)make('deep')
make('inverter');make('fitInverter')
cmd('switch','target','furnace')
cmd('switch','relay','set')
until(()=>w.accounts.paid.regulate,60)
milestone('regulate')
until(()=>!w.jobs.length,40000)
const {J,work,heat}=w.metal.converter
assert.ok(work>0&&heat>0&&Math.abs(J-work-heat)<.1)
cmd('switch','target','off')
motor();make('hardware')
cast('wire');cast('wire')
until(()=>w.equipment.ebm===1||w.rovers[0].stalled)
if(w.rovers[0].stalled){cmd('retry');until(()=>w.equipment.ebm===1)}
until(()=>!w.rovers[0].installing)
cmd('target',0,'point',null,parking)
until(()=>!w.rovers[0].goal)
make('wheel')
cmd('design','control','core');cmd('design','sensor','lvdtChip')
make('lRover')
until(()=>w.rovers.length===3)
cmd('target',2,'point',null,{x:-1,y:-5})
until(()=>w.accounts.paid.coldDrive,120)
milestone('coldDrive')
const collector=w.rovers[2]
assert.ok(collector.travelled&&collector.machine.watts>0&&collector.machine.heater===0)
assert.equal(collector.machine.pickups.length,2)
assert.equal(collector.machine.motorCores.length,2)
const payments=stages.map(id=>({id,...w.accounts.paid[id],balance:rows.find(r=>r.stage===id).Cr}))
assert.ok(payments.every((r,i)=>!i||r.t>payments[i-1].t))
console.table(payments)
save('payments',payments)
