import assert from 'node:assert/strict'
import {init,reactor,advanceTicks,balance,rates,quote,restorePower} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {origin} from '../src/contracts.mjs'
import {presets,outcomes} from '../src/manifest.mjs'
import {CABLE,REACTOR,wire,separation,reactorQuote,doseRate,thickness,survival} from '../src/reactor.mjs'
import {reactorPanel} from '../src/reactor-panel.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`)
const resume=w=>restorePower(JSON.parse(JSON.stringify(w)))
const until=(w,test,max=600)=>{
 advanceTicks(w,30*max,undefined,test)
 assert.ok(test(),String(test)+' at '+w.t)
}
const near={x:-3,y:-12,volt:1000}
const intro=init()
assert.equal(reactor(intro,'deploy'),'intro')
assert.equal(rates(intro).gen,10)
assert.equal(separation(REACTOR),500)
for(const preset of ['standard','realistic']){
 const w=init({...presets.standard,realism:{preset}})
 assert.equal(reactorQuote(w,'deploy'),'')
 assert.equal(reactorQuote(w,'deploy',near),'')
 assert.equal(reactorQuote(w,'deploy',{x:-300,y:-600}),'length')
 assert.equal(reactorQuote(w,'deploy',{x:0,y:0}),'site')
 assert.equal(quote(w,0,0,1,'reactor').err,'remote')
 assert.ok(w.gen<=1&&!w.fission)
 assert.match(outcomes(w.plan.items,true,w.realism).at(-1).detail,/500 m . 40 µGy/)
}
const alone=init({tier:'heavy',items:{reactor:1},realism:{preset:'standard'}})
assert.equal(reactor(alone,'deploy'),'rover')
assert.ok(!alone.fission)
const w=init({tier:'heavy',items:{rover:1,reactor:1,science:1,rack:1,battery:1},
 realism:{preset:'intro',remote:true}})
const r=w.rovers[0],mass=balance(w).mass
assert.equal(reactor(w,'start'),'state')
assert.equal(reactor(w,'deploy',near),'')
assert.equal(reactor(w,'deploy',near),'busy')
const f=w.fission
until(w,()=>r.load===180)
assert.equal(f.moved,180)
assert.equal(balance(w).mass+180,mass)
configure(w,'rover0',1,'off')
advanceTicks(w,900)
assert.equal(f.modules,0)
assert.equal(r.load,180)
configure(w,'rover0',1,'all')
until(w,()=>f.modules===8)
assert.equal(f.moved,1440)
assert.equal(f.wings,0)
assert.equal(reactor(w,'start'),'state')
until(w,()=>f.wings===2)
assert.ok(!f.ready&&!f.line.length&&!r.load)
until(w,()=>f.line.length>8)
close(f.moved,1500)
close(balance(w).mass+f.moved,mass)
close(r.load+wire(f.length).kg,60)
assert.equal(reactor(w,'start'),'state')
const saved=resume(w)
for(const a of [saved,w])until(a,()=>!a.fission.work)
assert.deepEqual(resume(saved),resume(w))
assert.ok(f.ready&&!f.running&&f.line.length>30&&f.length>CABLE.slack&&f.length<CABLE.length)
assert.equal(rates(w).fission,null)
assert.equal(reactor(w,'start'),'')
const full=rates(w)
close(full.fission.net,wire(f.length,1000).net)
close(full.fission.rate,10/153)
assert.equal(reactor(w,'start'),'state')
assert.equal(reactor(w,'shield'),'soil')
advanceTicks(w,7)
const second=resume(w)
advanceTicks(w,30*3600-7)
advanceTicks(second,233)
advanceTicks(second,30*3600-240)
assert.deepEqual(resume(second),resume(w))
close(w.coreDose,10/153)
close(w.rackDose,w.coreDose)
close(w.opticsDose,w.coreDose)
assert.ok(full.compute>0)
close(rates(w).compute,full.compute*survival(w.rackDose))
const cellTest=structuredClone(w)
cellTest.cells.push({x:0,y:0,z:1,h:1,id:0,k:'battery'})
close(rates(cellTest).cap,20+32*survival(w.coreDose))
const hold=w.coreDose
assert.equal(reactor(w,'stop'),'')
advanceTicks(w,30*30)
assert.equal(w.coreDose,hold)
assert.ok(!rates(w).fission)
// Transfer previously sieved soil, including a partial second load.
w.tailings=250
const initial=origin(w).local
for(const kg of [200,50]){
 assert.equal(reactor(w,'shield'),'')
 until(w,()=>r.load===kg)
 close(w.tailings+f.shield+r.load,250)
 until(w,()=>!f.work)
 close(w.tailings+f.shield,250)
 assert.equal(origin(w).local,initial+f.shield)
}
assert.equal(reactor(w,'start'),'')
close(rates(w).fission.rate,doseRate(separation(f),thickness(250)))
assert.ok(rates(w).fission.rate<full.fission.rate)
const html=reactorPanel(w,{D:(a,b)=>b,button:()=>'',duration:String})
assert.match(html,/基地線量率/)
assert.match(html,/250 kg/)
assert.ok(!html.includes('NaN'))
console.log('PASS imported fission modules, powered deployment, startup, dose, cable and shield mass through reload')
