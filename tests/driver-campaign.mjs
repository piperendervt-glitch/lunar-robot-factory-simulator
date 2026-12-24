// Start at touchdown. Commands here model reception on the lunar side.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {workflow} from './workflow.mjs'
import {advanceTicks,executeCommand,restorePower} from '../src/sim.mjs'
import {origin} from '../src/contracts.mjs'

const level=process.argv[2]||'intro',dir='logs/port29/'
mkdirSync(dir,{recursive:true})
const viaPort=process.argv.includes('--via-port')
const path=tag=>dir+level+(viaPort?'-linked-':'-')+tag+'.json'
const resume=process.argv.find(a=>a.startsWith('--resume='))?.slice(9)
const {w,rows}=resume?JSON.parse(readFileSync(path(resume))):
 viaPort?{w:JSON.parse(readFileSync(dir+level+'-port-reused.json')),rows:[]}:
 workflow(level,false,(w,until,rows)=>({w,rows}))
restorePower(w)
const save=tag=>writeFileSync(path(tag),JSON.stringify({w,rows}))
const checkpoint=stage=>{
 const row={stage,t:w.t,kwh:w.kwh,store:w.store,gen:w.gen,feed:w.feed,local:origin(w).local,freight:w.accounts.freight,credits:w.credits}
 rows.push(row);save(stage);console.log(level,row)
 if(process.argv.includes('--until='+stage))process.exit()
}
function issue(cmd,...args){
 const err=executeCommand(w,{cmd,args})
 assert.equal(err,'',JSON.stringify({cmd,args,err,t:w.t,credits:w.credits}))
}
const r=w.rovers[0]
function wait(test,seconds=600000){
 if(!test())advanceTicks(w,seconds*30,undefined,()=>test()||w.tip||r.stalled)
 if(!test()||w.tip){
  save('blocked')
  throw Error(JSON.stringify({test:String(test),t:w.t,tip:w.tip,rovers:w.rovers,events:w.events,driver:w.driver,work:w.lineWork,order:w.order,landers:w.landers}))
 }
}
const cargo={driverHead:1,feeder:4,coilKit:10,rotorBank:1,pulser:1}
if(!resume){
 if(viaPort){
  assert.ok(w.accounts.paid.cleanPad&&w.accounts.paid.hydroReuse)
  checkpoint('handoff')
 }else checkpoint('factory')
 issue('order','large',cargo,null,{x:viaPort?10:6,y:-16})
 wait(()=>!w.order)
 checkpoint('landed')
}
if(!w.equipment.pulser||w.equipment.coilKit<10||r.installing){
 wait(()=>Object.entries(cargo).every(([k,n])=>w.equipment[k]>=n)&&!r.recharging)
 checkpoint('stock')
}

if(!w.driver){
 issue('driver','build',{supports:2})
 wait(()=>w.driver.length&& !w.lineWork,1600000)
 checkpoint('built')
}
if(!w.driver.tested){
 issue('driver','fire',{target:'test'})
 wait(()=>!w.driver.shot)
 assert.ok(w.driver.tested)
 checkpoint('trial')
}
const shot={target:'surface',range:10010}
if(!w.driver.net){
 issue('driver','receiver',shot)
 wait(()=>w.driver.net?.units)
 assert.ok(w.driver.net)
 checkpoint('receiver')
}
issue('driver','fire',shot)
wait(()=>!w.driver.shot&&!w.driver.flying?.length&&!w.driver.net.waiting.length)
checkpoint('ballistic')
assert.equal(w.driver.net.cargo.feed,10)
assert.ok(w.driver.delivered)
console.log(JSON.stringify({parts:w.driver.sections,energy:w.driver.energy,fees:w.driver.fees,income:w.accounts.paid,delivery:w.driver.result}))
