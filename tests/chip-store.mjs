import assert from 'node:assert/strict'
import {init,advanceTicks,step,command,restorePower,dock,rates} from '../src/sim.mjs'
import {advanced,receiveChip,shelfRate,stockStep} from '../src/chip-store.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {maintenanceQuote,scheduleMaintenance,cancelMaintenance} from '../src/maintenance.mjs'
import {townQuote} from '../src/town.mjs'
import {packing,freightBatch} from '../src/supply.mjs'
import {origin} from '../src/contracts.mjs'
import {stockHTML,townEditor,townDraft} from '../src/town-ui.mjs'
import {permitted} from '../src/console-ui.mjs'
function world(){
 const w=init({tier:'heavy',items:{parts:1,builder:2,rover:2,battery:1,rails:1,furnace:1,
  starter:1,rack:1,processor:1,precision:1},realism:{wear:true,life:true,radiation:true}})
 w.rovers[1].standby=true
 return w
}
const resume=w=>restorePower(JSON.parse(JSON.stringify(w)))
const wait=(w,test)=>{advanceTicks(w,30000,undefined,test);assert.ok(test(),String(test))}
const site={x:9,y:-13}
const move=(w,kind,processor=1,precision=1)=>command(w,'town',[{...site,kind,processor,precision}])
{
 const w=world()
 const items={processor:6,precision:5}
 const q=packing(items,w.economy)
 assert.ok(Math.abs(q.mass-.35)<1e-12)
 assert.ok(Math.abs(q.goods-73*.95)<1e-9)
 assert.equal(q.volume,.022)
 assert.deepEqual(freightBatch(items).items,items)
 assert.equal(move(w,'stow'),'site')
 assert.equal(move(w,'stow',64,64),'range')
 assert.equal(w.chipStore.dock.length,2)
 const store=architectureQuote(w,{...site,kind:'store',sand:.125})
 installArchitecture(w,store.pieces)
 const local=origin(w).local
 assert.equal(move(w,'stow',2),'stock')
 assert.equal(move(w,'stow'),'')
 assert.ok(!w.equipment.processor&&!w.chipStore.vault.length)
 advanceTicks(w,450)
 const copy=resume(w)
 wait(w,()=>!w.lineWork)
 while(copy.lineWork&&copy.t<w.t+1)step(copy)
 assert.deepEqual(resume(w),resume(copy))
 assert.ok(w.accounts.paid.hangar&&w.accounts.paid.stockpile)
 assert.equal(w.chipStore.vault.length,2)
 assert.ok(shelfRate(w,w.chipStore)<shelfRate(w,dock))
 advanceTicks(w,3600)
 const d=w.chipStore.vault[0].dose
 assert.ok(d>0)
 assert.equal(move(w,'retrieve',1,0),'')
 wait(w,()=>!w.lineWork)
 assert.ok(w.equipment.processor&&w.chipStore.dock[0].dose>=d)
 assert.equal(w.chipStore.vault.length,1)
 assert.equal(origin(w).local,local)
 assert.equal(move(w,'retrieve',1,0),'stock')
 assert.ok(permitted(w,'town:hangar')&&permitted(w,'town:pod')&&!permitted(w,'town:invalid'))
 for(const ja of [true,false]){
  const ui={D:(a,b)=>ja?b:a,ja,button:(key,label)=>key+label,duration:String}
  for(const k of ['hangar','tower','store','base','post','shield','pod','tunnel','lock','rooms']){
   const text=townEditor(w,townDraft(k),ui).html+stockHTML(w,ui)
   assert.ok(!/undefined|NaN/.test(text),text)
  }
 }
}
{
 const w=world(),task={actor:'builder0',target:'core',part:'board',action:'cartridge'}
 const p=w.health.core
 p.failed='board';p.worst=p.parts.board.wear=1
 assert.equal(maintenanceQuote(w,task).cartridge,'processor')
 assert.equal(scheduleMaintenance(w,task),'')
 step(w)
 assert.equal(w.equipment.processor,0)
 assert.equal(cancelMaintenance(w),'')
 assert.equal(w.equipment.processor,1)
 assert.equal(w.chipStore.used.processor,0)
 assert.equal(scheduleMaintenance(w,task),'')
 wait(w,()=>w.maintenance.count===1)
 assert.equal(p.failed,'')
 assert.equal(w.chipStore.used.processor,1)
 assert.equal(maintenanceQuote(w,task).err,'spares')
 w.aiAuto=true;w.camera=0
 assert.ok(!advanced(w)&&!rates(w).ai&&!rates(w).camera)
 assert.equal(rates(w).loads.find(l=>l.id==='heater').fraction,1)
 w.equipment.processor++;receiveChip(w,'processor')
 assert.ok(advanced(w))
 w.aiAuto=false;Object.assign(w.rovers[1],dock)
 const h=w.health.rover1
 h.failed='drive';h.worst=h.parts.drive.wear=1
 assert.equal(scheduleMaintenance(w,{...task,target:'rover1',part:'drive'}),'')
 wait(w,()=>w.maintenance.count===2)
 assert.equal(h.failed,'')
 assert.equal(w.chipStore.used.precision,1)
 assert.equal(w.equipment.precision,0)
 assert.equal(w.maintenance.scrap.at(-1).kg,6)
 assert.equal(advanced(w),false)
}
{
 const w=world()
 w.chipStore.dock[0].dose=10-1e-8
 stockStep(w)
 assert.equal(w.chipStore.lost.processor,1)
 assert.ok(!advanced(w)&&!w.equipment.processor)
 assert.equal(townQuote(w,{...site,kind:'pod'}).err,'stock')
}
console.log('PASS physical chip transfers, shield dose, cancelled and completed service, limited control')
