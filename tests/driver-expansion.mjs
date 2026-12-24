// Retry the 30 g export line using the earnings of the operating spaceport.
// Run port29-campaign.mjs standard --shots first. Never edit its checkpoint.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower,shippingQuote} from '../src/sim.mjs'
import {collectorFree} from '../src/line-build.mjs'
import {driverPlan,pilot} from '../src/driver-work.mjs'
import {yearlyKg,shotPlan} from '../src/driver.mjs'

const dir='logs/port29/',resume=process.argv[2]
const w=restorePower(JSON.parse(readFileSync(dir+(resume?'expansion-'+resume:'standard-port-reused')+'.json')))
assert.ok(w.accounts.paid.hydroReuse)
const plan={...pilot,az:247,storage:'capacitor',supports:2}
const issue=(cmd,...args)=>executeCommand(w,{cmd,args})
const r=w.rovers[0],save=k=>writeFileSync(dir+'expansion-'+k+'.json',JSON.stringify(w))
function wait(f){
 if(!f())advanceTicks(w,30*2e6,undefined,()=>f()||w.tip||r.stalled)
 if(!f()||w.tip){
  save('blocked')
  throw Error(JSON.stringify({waiting:String(f),t:w.t,tip:w.tip,rover:r.stalled,goal:r.goal,work:w.lineWork?.phase,job:w.driver?.job?.phase}))
 }
}
function buy(tier,items,x,y){
 const q=shippingQuote(w,tier,items)
 const err=issue('order',tier,items,null,{x,y})
 console.log(tier,x,y,err||'booked',w.credits,q.remaining,w.t/86400)
 assert.equal(err,'')
 wait(()=>!w.order)
 assert.ok(w.landers.some(l=>l.x===x&&l.y===y))
 wait(()=>w.landers.every(l=>!Object.values(l.items).some(Boolean))&&collectorFree(w))
}
const load={coilKit:10,pulser:1,capBank:4}
if(!resume){
 buy('large',{...load,driverHead:1,capBank:3},10,-16)
 save('stock')
}
if(!w.driver){
 if(w.equipment.capBank<4)buy('small',{capBank:1,feeder:4},-3,-10)
 save('first')
 assert.equal(issue('driver','build',plan),'')
 wait(()=>w.driver.length===100&&!w.lineWork)
 assert.equal(issue('driver','fire',{target:'test'}),'')
 wait(()=>!w.driver.shot)
 assert.ok(w.driver.tested)
 save('trial')
}
if(w.driver.length===100){
 if(!w.equipment.coilKit)buy('large',load,18,-16)
 save('second')
 console.log(driverPlan(w,plan).err,w.t/86400)
 assert.equal(issue('driver','build',plan),'')
 wait(()=>w.driver.length===200&&!w.lineWork)
 save('built')
}
const next=shippingQuote(w,'large',load)
assert.equal(issue('order','large',load,null,{x:24,y:-16}),'fund')
assert.equal(shotPlan(w,{target:'escape',kg:100}).err,'length')
const result={days:w.t/86400,kwh:w.kwh,meters:w.driver.length,driverKwh:w.driver.energy,credits:w.credits,shortfall:-next.remaining,shipped:yearlyKg(w)}
console.log(result)
writeFileSync(dir+'expansion.json',JSON.stringify(result,null,2))
