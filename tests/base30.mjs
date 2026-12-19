// Continue the stock manifest of town-campaign without changing the world.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {restorePower,executeCommand,advanceTicks,survey} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {origin} from '../src/contracts.mjs'
import {packing} from '../src/supply.mjs'
const preset=process.argv[2]||'intro',stage=process.argv[3],dir='logs/deep30/'
mkdirSync(dir,{recursive:true})
const name=id=>dir+preset+'-'+id+'.json'
const read=file=>JSON.parse(readFileSync(file))
export const w=restorePower(stage?read(name(stage)):read('logs/town27/'+preset+'-ready.json').w)
const r=w.rovers[0]
export const save=id=>{
 writeFileSync(name(id),JSON.stringify(w))
 console.log(id,w.t,w.kwh,w.credits,w.accounts.imported,origin(w),w.oxygen,w.tailings,w.metal.stock.plate)
}
export function issue(cmd,...args){
 const err=executeCommand(w,{cmd,args})
 assert.ok(!err,JSON.stringify({cmd,args,err,t:w.t}))
}
export function wait(test,seconds=5e5){
 if(!test())advanceTicks(w,seconds*30,undefined,()=>test()||w.tip)
 if(!test()){
  save('blocked')
  console.log(w.events,w.history.slice(-4),r,w.lineWork,w.metal.job)
  throw Error(String(test))
 }
}
export const clear=()=>!r.installing&&!r.recharging&&!r.loading&&!r.goal&&!r.service&&!r.load&&!r.unloading&&!r.grip
if(!stage||stage==='ore'||stage==='supplied'){
 if(!stage){
  assert.equal(w.plan.landed,4191)
  while(w.tailings<1750){
   wait(clear)
   let site
   if(w.realism.remote&&w.tailings>1170){
    site=w.sites.find(a=>a.x<3&&a.m>0)
    if(!site)do{site=survey(w,r);assert.ok(site)}while(site.x>=3)
   }
   issue('target',0,'rock',site?.id)
   wait(()=>r.stalled||!r.goal&&!r.dig&&r.load)
   for(let i=0;r.stalled&&i<3;i++){
    console.log('retry',r.x,r.y,r.stalled)
    issue('retry')
    wait(()=>r.stalled||!r.goal&&!r.dig&&r.load)
   }
   if(r.stalled)save('stalled')
   assert.ok(!r.stalled)
   issue('return')
   wait(()=>r.stalled||clear()&&!w.raw)
   if(r.stalled){issue('retry');wait(()=>clear()&&!w.raw)}
   console.log('ore',w.t,w.tailings)
  }
  save('ore')
 }
 if(stage!=='supplied'){
  const cargo={ebm:1,glassworks:1,earthDock:2,seal:4,earthWater:2,earthPatch:2,earthBorer:1}
  console.log(packing(cargo,w.economy))
  issue('order','medium',cargo,null,{x:-14,y:-29})
  issue('configure','extractor',1,'all')
  wait(()=>w.oxygen>=27)
  issue('configure','extractor',1,'off')
  wait(()=>!w.order)
  wait(()=>r.stalled||clear()&&w.landers.every(l=>!Object.values(l.items).some(Boolean)))
  assert.ok(w.equipment.earthBorer)
  save('supplied')
 }
 const make=id=>{
  if(metalQuote(w,id).err==='slag')make('dump')
  issue('metal',id)
  wait(()=>!w.metal.job)
 }
 for(let i=0;i<3;i++)make('darkGlass')
 while(w.metal.stock.plate<167){
  if(w.metal.stock.iron<6.5)make('melt')
  make('mold');make('ingot');make('plate')
  console.log('plate',w.t,w.metal.stock.plate,w.tailings)
 }
 make('radiator');make('radiator')
 save('parts')
}
