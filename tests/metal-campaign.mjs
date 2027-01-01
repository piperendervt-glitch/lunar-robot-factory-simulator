// Surface commands after reception, as in the first-flight economy benchmark.
import assert from 'node:assert/strict'
import {workflow,balanceRow} from './workflow.mjs'
import {command,executeCommand,PLANT,parking} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {levels} from '../src/realism.mjs'

const withRadio=process.argv.includes('--radio')
export function send(w,until,action,...args){
 const n=w.history.length
 assert.equal(command(w,action,args,action==='target'?0:null),'')
 until(()=>!w.radio.queue.length,2600000)
 assert.ok(w.history.slice(n).some(e=>e.type==='command'&&e.id===action),action+' at '+w.t)
}

export function metals(w,until,history){
 const record=stage=>{
  const {Cr,t}=balanceRow(w,stage)
  const {electric}=w.metal.energy
  if(process.env.METAL_TRACE)console.log(stage,t,Cr,w.metal.job?.stage,w.radio?.mbps,w.grid)
  history.push({stage,t,Cr,kWh:(electric/3.6e6).toFixed(4),bus:w.kwh.toFixed(3),store:w.store.toFixed(3)})
 }
 const issue=(action,...args)=>{
  if(w.radio&&withRadio)return send(w,until,action,...args)
  assert.equal(executeCommand(w,{cmd:action,args}),'',action+' '+args.join(',')+' at '+w.t)
 }
 const buy={mre:1,extruder:1,lathe:1}
 record('assembly')
 issue('order','medium',buy,null,null)
 record('order')
 issue('target',0,'point',null,parking)
 until(()=>w.delivered>=1540-1e-6&&w.rovers[1].dig&&w.rovers[1].x>3,60000)
 issue('configure','rover1',1,'off')
 until(()=>!w.order,Math.ceil(PLANT.flight))
 record('landed')
 until(()=>Object.keys(buy).every(k=>w.equipment[k])&&!w.rovers[0].installing,150000)
 // Commissioning requires the rover to bring in all seven skids.
 for(const [k,n] of Object.entries({mre:4,extruder:2,lathe:1})){
  const log=w.freightRig[k]
  assert.equal(log.crates.length,n)
  for(const c of log.crates){
   assert.ok(c.received-c.loaded>=PLANT.place-1e-7)
   assert.ok(c.installed-c.received>=PLANT.place-1e-7)
  }
 }
 record('installed')
 for(const id of ['melt','mold','ingot','rod','tie']){
  const q=metalQuote(w,id)
  assert.equal(q.err,'',JSON.stringify(q))
  issue('metal',id)
  if(id==='melt'){
   until(()=>!!w.accounts.paid.iron,150000)
   record('iron')
  }
  until(()=>!w.metal.job,200000)
  record(id)
 }
 assert.equal(w.metal.stock.tie,1)
 assert.equal(w.metal.tiesMade,1)
 assert.ok(w.accounts.paid.lunarTie&&w.accounts.paid.foundry)
 return history
}

if(process.argv[1]?.endsWith('metal-campaign.mjs')){
 for(const preset of process.argv[2]?[process.argv[2]]:Object.keys(levels)){
  console.log(preset)
  const history=workflow(preset,false,metals,withRadio?send:null)
  if(!withRadio){
   const [t,Cr,bus]={
    intro:['391881.9','576.631250','367.026'],
    standard:['568561.1','281.178571','432.256'],
    realistic:['568561.0','271.178571','432.256']
   }[preset]
   const tie=history.at(-1)
   assert.deepEqual([tie.t,tie.Cr,tie.bus,tie.kWh],[t,Cr,bus,'115.9817'])
  }
  console.table(history.map(({stage,t,Cr,kWh='',bus='',store=''})=>({stage,t,Cr,kWh,bus,store})))
 }
}
