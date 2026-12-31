// Two independent decisions at the end of the standard opening sequence.
// No state edits. Reuse the snapshot only to branch from exactly the same clock.
import {workflow} from './workflow.mjs'
import {metals} from './metal-campaign.mjs'
import {driverPlan,pilot} from '../src/driver-work.mjs'
import {driverShot} from '../src/driver-physics.mjs'
import {executeCommand,advanceTicks,shippingQuote} from '../src/sim.mjs'
import {collectorFree} from '../src/line-build.mjs'
import {yearlyKg} from '../src/driver.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const dir='logs/port29/'
mkdirSync(dir,{recursive:true})
const results=workflow('standard',false,(opening,_,rows)=>{
 const attempts=[]
 for(const local of [false,true]){
  const w=structuredClone(opening)
  const until=(test,seconds=500000)=>{
   if(!test())advanceTicks(w,30*seconds,undefined,()=>test()||w.tip)
   assert.ok(test()&&!w.tip,String(test))
  }
  const cmd=(cmd,...args)=>executeCommand(w,{cmd,args})
  const plan={...pilot,az:247,local,banks:local?12:1,storage:local?'flywheel':'capacitor',switching:local?'local':'silicon'}
  const goal=driverShot({...plan,target:'escape',g:local?300:30,kg:100,seconds:3153.6})
  const buy=(tier,items,site)=>{
   assert.equal(cmd('order',tier,items,null,site),'')
   until(()=>!w.order&&Object.keys(items).every(k=>w.equipment[k]>=items[k]))
  }
  if(local){
   metals(w,until,[...rows])
   buy('large',{driverHead:1,rotorBank:8},{x:-8,y:-16})
  }else buy('large',{driverHead:1,coilKit:10,pulser:1,capBank:3},{x:6,y:-16})
  // Unloading can leave the collector at the dock recharging. Test stock once it can build.
  until(()=>collectorFree(w),240)
  const q=driverPlan(w,plan)
  assert.equal(cmd('driver','build',plan),'stock')
  const next=local?{glassworks:1}:{capBank:1}
  const price=shippingQuote(w,'small',next)
  assert.equal(cmd('order','small',next,null,null),'fund')
  const report={local,t:w.t,paid:w.accounts.paid,credits:w.credits,kwh:w.kwh,shipped:yearlyKg(w),
   imported:w.accounts.imported,goal:goal.built,missing:q.missing,parts:q.parts,shortfall:-price.remaining}
  attempts.push(report)
  console.log(report)
 }
 return attempts
})
writeFileSync(dir+'challenge.json',JSON.stringify(results,null,2))
