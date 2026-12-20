import assert from 'node:assert/strict'
import {init,advanceTicks,restorePower,rates,executeCommand,SAVE_VERSION} from '../src/sim.mjs'
import {townQuote} from '../src/town.mjs'
import {finishHabitat,habitatQuote,habitatCommand} from '../src/habitat.mjs'
import {groundReport,seamRate,vessel} from '../src/deep.mjs'
import {shelter} from '../src/building-space.mjs'
import {origin,contracts} from '../src/contracts.mjs'
import {siteInterval,siteStep,sitePower} from '../src/site-work.mjs'
import {townDraft,townEditor} from '../src/town-ui.mjs'
import {flightsForEight} from '../src/deep-ui.mjs'
import {buildingInterference} from '../src/building-space.mjs'
import {stockDose} from '../src/chip-store.mjs'

const setup=()=>{
 const w=init()
 w.free=true;w.feed=6000;w.oxygen=60
 Object.assign(w.equipment,{ebm:1,earthBorer:1,seal:4,earthDock:2,earthWater:2,earthPatch:2,earthLock:1})
 Object.assign(w.metal.stock,{plate:400,radiator:2,darkGlass:3,insulation:2})
 return w
}
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
function wait(w,stop,sec=200000){
 if(!stop())advanceTicks(w,sec*30,undefined,stop)
 assert.ok(stop(),JSON.stringify({t:w.t,stop:String(stop),work:w.lineWork,events:w.events}))
}
const iron={kind:'pod',shell:'iron',mode:'oxygen',x:-1,y:-9,mm:1}
const adit={...iron,kind:'lock',x:5,y:-28,method:'adit',depth:2}
const cut={...iron,method:'cut',use:'store',depth:2}
const town=(w,p)=>executeCommand(w,{cmd:'town',args:[p]})
const seat=(w,p)=>{
 const q=habitatQuote(w,p)
 assert.equal(q.err,'',JSON.stringify(q))
 return finishHabitat(w,q)
}
const ui={D:(en,ja)=>ja,ja:true,duration:String,button:(cmd,text)=>text}
{
 const w=setup(),q=townQuote(w,iron)
 assert.equal(q.err,'')
 assert.deepEqual(q.parts,{earthDock:1,feed:12,plate:157,seal:2})
 assert.ok(q.bays[0].loads.every(l=>l.kg+q.builderKg<=200&&l.volume<=.25))
 assert.equal(townQuote(w,{...iron,mm:0}).err,'invalid')
 assert.equal(townQuote(w,{...cut,shell:'cloth'}).err,'lining')
 assert.equal(townQuote(w,{...cut,outlet:999}).err,'outlet')
 assert.equal(townQuote(w,{...iron,insulated:true}).parts.insulation,2)
 assert.equal(flightsForEight([['earthDock',1],['earthPod',1]]),8)
 assert.equal(flightsForEight([['earthDock',1],['seal',2]]),1)
 assert.equal(flightsForEight([['earthDock',1],['seal',2],['earthWindow',1],['earthPatch',1]]),1)
 w.equipment.ebm=0
 assert.equal(town(w,iron),'ebm')
 w.equipment.ebm=1
 const local=origin(w).local
 assert.equal(town(w,iron),'')
 assert.equal(w.metal.stock.plate,243)
 wait(w,()=>w.lineWork?.phase==='weld')
 assert.equal(w.lineWork.gunAway,true)
 assert.equal(w.habitats.length,0)
 assert.equal(rates(w).loads.find(l=>l.id==='site30').kw,3)
 executeCommand(w,{cmd:'configure',args:['site30',1,'off']})
 const f=w.lineWork.q
 advanceTicks(w,3000)
 assert.equal(w.lineWork.q,f)
 executeCommand(w,{cmd:'configure',args:['site30',1,'all']})
 advanceTicks(w,713)
 const b=copy(w)
 const ticks=60000
 advanceTicks(w,ticks);advanceTicks(b,423);advanceTicks(b,ticks-423)
 assert.deepEqual(b.habitats,w.habitats)
 assert.deepEqual(b.rovers,w.rovers)
 assert.equal(b.kwh,w.kwh)
 assert.equal(w.lineWork,undefined)
 const h=w.habitats[0],cmd=key=>habitatCommand(w,h.id,key)
 assert.equal(origin(w).local-local,169)
 assert.equal(h.inflate,1)
 assert.ok(h.siteKWh>=1.2)
 assert.equal(cmd('proof'),'state')
 assert.equal(cmd('heatOnly'),'')
 wait(w,()=>h.kelvin>=282)
 assert.equal(h.o,0)
 assert.equal(cmd('start'),'')
 wait(w,()=>h.tested)
 assert.equal(w.accounts.paid.proof,undefined)
 const reserve=w.oxygen
 assert.equal(cmd('proof'),'')
 wait(w,()=>h.hold>125)
 const other=copy(w)
 wait(w,()=>h.proven&&!h.relief)
 advanceTicks(other,Math.round((w.t-other.t)*30))
 assert.deepEqual(w.habitats,other.habitats)
 assert.ok(h.hold>=600&&w.oxygen<reserve-.7&&h.leaked>.7&&w.accounts.paid.proof)
 assert.equal(w.accounts.paid.airtight,undefined)
 assert.match(townEditor(w,{...townDraft('rooms'),room:h.id},ui).html,/加圧試験/)
 assert.ok(vessel(h).margin>0)
}
{
 const w=setup()
 w.equipment.earthN2=2
 const h=seat(w,{...iron,mode:'mix',mm:1.5,x:24,y:-11})
 const cmd=key=>habitatCommand(w,h.id,key)
 assert.equal(cmd('heatOnly'),'')
 wait(w,()=>h.kelvin>=285)
 assert.equal(cmd('start'),'')
 wait(w,()=>h.tested)
 assert.equal(cmd('proof'),'')
 wait(w,()=>h.proven&&!h.relief)
 cmd('stop')
 wait(w,()=>h.hole,1000000)
 assert.equal(h.puncture,'brittle')
 assert.equal(h.proven,false)
}
{
 const w=setup()
 assert.equal(habitatQuote(w,{...adit,kind:'pod'}).err,'portal')
 const before=groundReport(w,adit)
 assert.equal(before.source,'unknown')
 w.impacts=[{x:4,y:-28,observation:{layers:[{from:.15,fe:{value:15,error:1}}]}}]
 assert.equal(groundReport(w,adit).source,'impact')
 w.impacts=[]
 assert.equal(town(w,{kind:'probe',x:5,y:-28}),'')
 wait(w,()=>!w.lineWork)
 assert.equal(w.equipment.earthBorer,1)
 const report=groundReport(w,adit)
 assert.equal(report.source,'trial')
 assert.equal(report.lo,report.hi)
 const lock=seat(w,adit)
 assert.equal(report.lo,lock.bearing)
 assert.equal(lock.entryFace,0)
 lock.pressure=70
 assert.equal(habitatQuote(w,{...adit,kind:'pod',x:3}).err,'vent')
 lock.pressure=0
 assert.equal(habitatQuote(w,{...adit,kind:'pod',x:7}).err,'portal')
 const room=seat(w,{...adit,kind:'pod',x:3,support:true})
 assert.equal(room.z,lock.z)
 assert.ok(lock.doors.some(d=>d.to===room.id))
 assert.ok(groundReport(w,room).lo>room.roofLoad)
 assert.ok(shelter(w,room).sand>=2)
 assert.equal(habitatCommand(w,room.id,'cooling',false),'')
 room.kelvin=300
 habitatCommand(w,room.id,'start')
 advanceTicks(w,1800)
 assert.equal(room.radiator,0)
 habitatCommand(w,room.id,'cooling',true)
 advanceTicks(w,1800)
 assert.ok(room.radiator>0&&room.net<0)
}
{
 const w=setup(),h=seat(w,{...adit,depth:6})
 // A real unsupported 6 m crown exceeds even the top of the unknown band.
 assert.ok(h.bearing<h.roofLoad)
 wait(w,()=>h.broken)
 assert.ok(h.hole&&h.puncture==='collapse'&&w.history.some(a=>a.detail==='collapse'))
}
{
 const w=setup(),h=seat(w,{...cut,shell:'glass'})
 assert.equal(h.seam,seamRate('glass'))
 assert.ok(shelter(w,h).store)
 assert.ok(buildingInterference(w,{x:h.x,y:h.y,z:h.surface+1,h:1}))
 assert.ok(stockDose(0,true,true,h.depth)<stockDose(0,true,true,.125))
 assert.match(townEditor(w,{...townDraft('rooms'),room:h.id},ui).html,/地表放熱/)
 assert.match(townEditor(w,{...townDraft('pod'),...iron},ui).html,/小型便/)
 assert.equal(townQuote(w,{...cut,x:3,shell:'glass'}).parts.darkGlass,3)
 const q=seat(w,{...iron,x:3,use:'shop'})
 assert.equal(habitatCommand(w,q.id,'press'),'')
 advanceTicks(w,30000)
 assert.equal(q.pressing,900)
 habitatCommand(w,q.id,'heatOnly')
 wait(w,()=>q.patch)
 assert.equal(q.blanks,0)
 assert.equal(habitatCommand(w,q.id,'press'),'state')
 assert.equal(town(w,{kind:'deliverSeals',x:q.x,y:q.y}),'')
 wait(w,()=>!w.lineWork)
 assert.equal(w.equipment.seal,2)
 assert.equal(q.blanks,1)
}
{
 // The line hopper accepts measured spoil and a full hopper stops the head.
 const w=setup(),l={id:7,carts:[{}],ready:true,points:[{x:2,y:-9}],hopper:{kg:390,ice:0,ore:10,fe:14}}
 w.lines=[l]
 const q=townQuote(w,{...cut,outlet:7})
 assert.equal(q.err,'')
 assert.equal(town(w,{...cut,outlet:7}),'')
 const j=w.lineWork
 j.phase='excavate';j.excavated=j.dig.back
 const s={rates:{loads:[{id:'site30',kw:4,fraction:1}]}}
 siteInterval(w,s,()=>{})
 siteStep(w,s,1,false)
 siteStep(w,s,30,true)
 assert.equal(l.hopper.kg,400)
 assert.equal(j.sent,10)
 let demand
 sitePower(w,(_,__,kw)=>{demand=kw})
 assert.equal(demand,0)
}
{
 const w=setup(),vault=seat(w,{...cut,shell:'glass'})
 const done=id=>!!contracts.find(c=>c.id===id).done(w)
 Object.assign(w.chipStore,{x:vault.x,y:vault.y,vault:[{key:'processor'}]})
 vault.replaced=12000
 assert.ok(done('buried'))
 vault.replaced=0;assert.ok(!done('buried'));vault.replaced=12000
 w.accounts.paid.proof={t:1}
 assert.ok(done('buried'))
 w.crew.deepStay=365*86400
 assert.ok(done('deepYear'))
 w.accounts.paid.buried={t:2}
 assert.ok(done('deepYear'))
 w.crew.deepStay-=1/30
 assert.ok(!done('deepYear'))
 w.offload={};assert.ok(!done('division'))
 w.offload={survived:3}
 assert.ok(done('division'))
 w.accounts.paid.deepYear={t:4}
 assert.ok(done('division'))
 w.offload.survived=5
 assert.ok(done('division'))
}
{
 const w=init()
 w.v=27
 delete w.equipment.earthBorer
 delete w.economy.contracts.proof
 const q=copy(w)
 assert.equal(q.v,SAVE_VERSION)
 assert.equal(q.equipment.earthBorer,0)
 assert.ok(q.economy.contracts.proof>0)
}
console.log('PASS transported beam, proof gas and cold failure, two linings, deep rock, calorimetry, storage, conveyor, save/resume')
