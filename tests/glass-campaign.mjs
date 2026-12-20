// Standard first flight and the same received-command convention as #21.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {workflow,balanceRow} from './workflow.mjs'
import {metals,send} from './metal-campaign.mjs'
import {advanceTicks,command,executeCommand,quote,restorePower} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {levels} from '../src/realism.mjs'

const dir='logs/glass22'
const debug=process.env.GLASS_TRACE
const radio=process.argv.includes('--radio')
const cameras=process.argv.includes('--shots')
export function opticalFactory(w,until,history,landing=null,report=true){
 const level=w.realism.preset+(radio&&w.radio?'-radio':'')
 function record(stage){
  const row={...balanceRow(w,stage),demand:w.draw.toFixed(6),generation:w.gen.toFixed(6),bus:w.kwh.toFixed(3),works:(w.metal.energy.electric/3.6e6).toFixed(3),
   lunar:w.lunar.toFixed(6),store:w.store.toFixed(3)}
  if(debug)console.log(stage,row.t,row.Cr,row.bus,row.lunar,w.sun.vis,w.stress)
  history.push(row)
 }
 function snapshot(name){
  if(!cameras&&!(process.argv.includes('--record')&&['power','mirror','contract'].includes(name)))return
  mkdirSync(dir,{recursive:true})
  writeFileSync(dir+'/'+(cameras?'':level+'-')+name+'.json',JSON.stringify(w))
 }
 function issue(cmd,...args){
  if(radio&&w.radio)return send(w,until,cmd,...args)
  const err=executeCommand(w,{cmd,args})
  assert.equal(err,'',JSON.stringify({cmd,args,t:w.t,stock:w.metal.stock,err}))
 }
 const payload={glassworks:1,coater:1,dopant:1,controller:5,harness:5}
 issue('order','small',payload,null,landing)
 record('glass flight')
 until(()=>!w.order,270000)
 assert.ok(w.landers.at(-1).items.glassworks)
 until(()=>Object.keys(payload).every(k=>w.equipment[k]===payload[k])&&!w.rovers[0].installing,160000)
 record('unloaded')
 const start=w.metal.energy.electric
 function make(id,photo,stage,fraction){
  const q=metalQuote(w,id)
  if(q.err==='slag')make('dump')
  issue('metal',id)
  if(photo){
   until(()=>w.metal.job?.stage===stage&&w.metal.job.p>=fraction,200000)
   snapshot(photo)
  }
  until(()=>!w.metal.job,200000)
  assert.equal(w.metal.last,id)
  record(id)
 }
 const build=(id,d,h,k='')=>{
  const q=quote(w,id,d,h,k)
  if(debug)console.log('Request',id,d,h,k,q.load,q.warnings,q.err)
  issue('request',id,d,h,k)
  const j=w.jobs[0]
  until(()=>!w.jobs.length||j.stuck||w.tip,22000)
  assert.ok(!j.stuck&&!w.tip&&w.cells.some(c=>c.id===j.dest.id&&c.k===k),JSON.stringify({j,events:w.events,failure:w.failure}))
  record(k?'install '+k:'frame '+j.dest.x+','+j.dest.y)
  return j.dest.id
 }
 make('dump')
 make('deep')
 make('glass','glass','vitrify',.91)
 make('fiber','fiber','draw',.58)
 make('cloth')
 make('silicon')
 make('dose')
 const array=i=>{
  if(i){make('deep');make('glass')}
  make(i?'jacket':'cable')
  make('mold');make('ingot');make('rod')
  make('pv',i?null:'coat','coat',.55)
 }
 array(0)
 const rail=[build(0,2,1.18)]
 for(const h of [1.18,.98,.69,.66,.78,.99,1.10,1.11])rail.push(build(rail.at(-1),0,h))
 const sites=[build(rail[2],2,1.03),build(rail[5],2,.94),build(rail[8],2,1.10)]
 const mirror=build(build(rail[5],3,.74),3,.79)
 build(sites[0],0,1,'pv')
 for(let i=1;i<sites.length;i++){
  array(i)
  build(sites[i],0,1,'pv')
 }
 const works=(w.metal.energy.electric-start)/3.6e6
 assert.equal(w.cells.filter(c=>c.k==='pv').length,3)
 assert.ok(!w.debris.length&&!w.lost.length)
 assert.ok(works>600&&works<660)
 until(()=>w.lunar>=1,2700000)
 assert.ok(w.accounts.paid.lunarKW)
 if(radio&&w.radio){
  // Branch before the long outage. Do not strand the mirror campaign.
  record('1 kW')
  snapshot('contract')
  const saved=w
  w=restorePower(JSON.parse(JSON.stringify(saved)))
  assert.equal(command(w,'lunarOnly',[true]),'')
  advanceTicks(w,30*2700000,undefined,()=>w.lunarOnly&&w.gen===w.lunar&&w.lunar>=1)
  assert.ok(w.lunarOnly&&w.gen===w.lunar&&w.gen>=1)
  console.log('isolated',w.t,w.gen,w.draw,w.store,w.grid)
  snapshot('power')
  assert.ok(w.store===0&&!w.radio.power)
  assert.equal(command(w,'lunarOnly',[false]),'')
  advanceTicks(w,30*2600000,undefined,()=>!w.radio.queue.length)
  assert.ok(w.lunarOnly&&w.radio.queue.some(c=>c.cmd==='lunarOnly'))
  console.log('reconnection still queued',w.t)
  w=saved
 }else{
  issue('lunarOnly',true)
  until(()=>w.gen===w.lunar&&w.lunar>=1,2700000)
  assert.ok(w.gen===w.lunar&&w.gen>=1&&w.lunarOnly)
  record('1 kW')
  console.log('grid',w.gen,w.draw,w.store,w.lunarKwh)
  snapshot('power')
  issue('lunarOnly',false)
 }
 make('deep');make('darkGlass');make('blank');make('mold');make('ingot');make('rod');make('reflector')
 build(mirror,0,1,'reflector')
 issue('aim',mirror,'ice')
 until(()=>w.iceBeam>0&&w.accounts.paid.iceLight,2700000)
 record('ice')
 if(report){
  mkdirSync(dir,{recursive:true})
  writeFileSync(dir+'/'+level+'.json',JSON.stringify(history,null,1))
 }
 snapshot('mirror')
 let t=0
 for(const k of ['glass','fiber','firstWatt','lunarKW','iceLight']){
  const paid=w.accounts.paid[k]
  assert.ok(paid&&paid.t>t,k)
  assert.equal(paid.cr,w.economy.contracts[k])
  t=paid.t
 }
 console.log(level,{works,iceKW:w.iceBeam,paid:w.accounts.paid})
 return history
}
if(process.argv[1]?.endsWith('glass-campaign.mjs')){
 for(const level of process.argv[2]&&!process.argv[2].startsWith('-')?[process.argv[2]]:Object.keys(levels)){
  const history=workflow(level,false,(w,until,rows)=>{
   metals(w,until,rows)
   return opticalFactory(w,until,rows)
  },radio?send:null)
  console.table(history)
 }
}
