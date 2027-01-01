// Finite initial stores isolate the erection path from the mining campaign.
// Use real commands for every operation, including the 30 kg proof lift.
import assert from 'node:assert/strict'
import {init,advanceTicks,command} from '../src/sim.mjs'
import {collectorFree} from '../src/line-build.mjs'
import {townQuote} from '../src/town.mjs'
import {certified} from '../src/erection.mjs'

export const rigSite={kind:'rig',x:8,y:-5}
export const rigSteps=['bench','rails','hoist','mast','mast','mast','gantry','proof']
export function stockedRig(){
 const w=init()
 w.free=true
 w.feed=114
 w.metal.stock.beam=9
 w.equipment.jackKit=1
 return w
}
export function completeOrder(w,watch){
 advanceTicks(w,300000*30,undefined,()=>{
  watch?.(w)
  return w.tip||w.rovers[0].stalled||!w.lineWork&&collectorFree(w)
 })
 assert.ok(!w.tip&&!w.lineWork&&collectorFree(w),'incomplete order '+JSON.stringify({
  phase:w.lineWork?.phase,stalled:w.rovers[0].stalled,tip:w.tip
 }))
}
export function rigOrder(w,step,watch){
 const p={...rigSite,step,course:w.workshop?.mast||0}
 const q=townQuote(w,p)
 assert.equal(q.err,'',step)
 assert.equal(command(w,'town',[p]),'',step)
 completeOrder(w,watch)
 assert.equal(w.workshop.log.at(-1).step,step)
 return q
}
let fixture
export function commissioned(){
 if(!fixture){
  const w=stockedRig()
  for(const step of rigSteps)rigOrder(w,step)
  assert.ok(certified(w.workshop))
  fixture=JSON.stringify(w)
 }
 return JSON.parse(fixture)
}
