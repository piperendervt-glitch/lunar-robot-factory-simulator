import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,request,remove,advanceTicks,selectSite,pose,order,service,terrainNodes,rates} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {presets} from '../src/manifest.mjs'
import {plumeForecast,startPlume,advancePlumes,scour} from '../src/deposition.mjs'
import {serviceQuote} from '../src/services.mjs'
import {origin} from '../src/contracts.mjs'

const shots=process.argv.includes('--shots')
function snapshot(file,w){
 if(!shots)return
 mkdirSync('logs/astra13',{recursive:true})
 writeFileSync('logs/astra13/'+file+'.json',JSON.stringify(w))
}
const items={rover:1,reactor:1,battery:1,furnace:1,feed:180,builder:1,starter:1,rails:1,film:1,solar:1,science:1}
const mission=()=>init({tier:'heavy',items})
const near={x:-2,y:-10},far={x:-2,y:-500}
const run=(w,t,stop)=>advanceTicks(w,Math.round(t*30),[0,0],stop)
const reload=w=>JSON.parse(JSON.stringify(w))
const mass=w=>Array.from(terrainNodes(w)).reduce((m,[,,z])=>m+z*15,0)

for(const preset of ['intro','standard','realistic']){
 const w=init({...presets.standard,realism:{preset}})
 const site=selectSite(w,'small')
 assert.ok(preset==='intro'?site.y>=-26:site.y===-500)
 w.landing=near
 assert.deepEqual(selectSite(w,'small'),{tier:'small',...near})
 w.landing=far
 assert.deepEqual(selectSite(w,'small'),{tier:'small',...far})
}
{
 const w=mission()
 assert.equal(request(w,0,0,1,'film'),'')
 run(w,70)
 assert.equal(w.cells[0].k,'film')
 w.landing={x:0,y:0}
 const before=w.credits
 assert.equal(order(w,'small',{feed:1}),'site')
 assert.equal(w.credits,before)
 w.landing=near
 snapshot('hazard',w)
 const l=selectSite(w,'small'),clean=structuredClone(w)
 const predicted=plumeForecast(w,pose(w),l)
 assert.deepEqual(w,clean)
 const remote=plumeForecast(w,pose(w),{...far,tier:'small'})
 assert.ok(predicted.caught>remote.caught&&predicted.seconds<remote.seconds)
 for(const value of Object.values(predicted.risk))assert.ok(value>0)
 const r0=rates(w)
 assert.equal(order(w,'small',{core:1}),'')
 assert.deepEqual({x:w.order.x,y:w.order.y},near)
 w.order.left=1
 run(w,1)
 assert.ok(w.plumes.length===1&&!w.opticsDamage&&!w.arrays)
 assert.ok(Math.abs(mass(w)+25)<1e-8)
 const other=reload(w)
 run(w,1)
 for(let i=0;i<30;i++)advanceTicks(other,1)
 assert.deepEqual(other,w)
 assert.ok(w.arrays[1].damage>0&&w.arrays[1].plantDust[0]>0&&w.opticsDamage>0)
 assert.ok(w.radiatorDamage>0&&rates(w).rejection<r0.rejection)
 assert.ok(w.cells[0].damage>0&&rates(w).gen<r0.gen&&rates(w).film<r0.film)
 assert.ok(w.rovers[0].damage>0)
 assert.ok(Math.abs(w.cells[0].damage-predicted.risk.film)<1e-7)
 assert.ok(Math.abs(w.opticsDamage-predicted.risk.optics)<1e-7)
 const film=w.cells[0].damage
 run(w,25)
 assert.ok(w.plumes.length===0&&w.cells[0].damage===film)
}
{
 // Even at a site formerly classed outside the slow fan, a fast
 // impulse arrives later, while a collector still aboard is shielded.
 const w=mission(),l={tier:'small',x:-2,y:-32},r=w.rovers[0]
 w.landers.push(l)
 Object.assign(r,{x:l.x,y:l.y,ramp:{index:0}})
 startPlume(w,l)
 for(let i=1;i<=10;i++){w.t=i/30;advancePlumes(w,pose(w))}
 assert.ok(!w.opticsDamage)
 for(let i=11;i<=30;i++){w.t=i/30;advancePlumes(w,pose(w))}
 assert.ok(w.opticsDamage>0&&!r.damage)
}
{
 const w=init({tier:'heavy',items:{...items,mirror:1}})
 assert.equal(request(w,0,0,1),'')
 run(w,6200)
 const c=w.cells[1],id=c.id
 assert.equal(request(w,id,0,1,'mirror'),'')
 run(w,2600)
 assert.equal(c.k,'mirror')
 startPlume(w,{x:-2,y:-15,tier:'small'})
 run(w,1)
 assert.ok(c.damage>0)
 const damage=c.damage,dust=c.plantDust.slice()
 assert.equal(remove(w,id),'')
 run(w,600)
 assert.ok(!w.jobs.length)
 const saved=reload(w)
 assert.equal(request(saved,id,0,1,'mirror'),'')
 run(saved,2600)
 assert.equal(saved.cells[1].damage,damage)
 assert.deepEqual(saved.cells[1].plantDust,dust)
}
console.log('PASS exact landing choice, no auto-standoff, fast front timing, hardware degradation, mirror reassembly and resume')
{
 // Shorter coordinate for the ordinary regression run. --shots repeats
 // the same controlled work 500 m away with the real orbital transit.
 let w=mission()
 // At -32 m the new grade lifts the entire plume above this berm.
 w.landing=shots?far:{x:-2,y:-34}
 const site=selectSite(w,'small')
 const forecast=()=>plumeForecast(w,pose(w),site)
 const wait=()=>{run(w,4000,()=>!w.port.work||w.rovers[0].stalled);assert.ok(!w.port.work)}
 assert.equal(serviceQuote(w,'freightLay'),'notReady')
 assert.equal(service(w,'freightPrint'),'')
 assert.equal(w.feed,0)
 assert.equal(w.packedFeed,0)
 assert.equal(service(w,'berm'),'busy')
 run(w,33750)
 assert.ok(w.aprons[0].ready&&!w.aprons[0].tiles&&!w.port.ready)
 const unpaved=forecast()
 assert.equal(service(w,'freightLay'),'')
 run(w,2000,()=>w.aprons[0].tiles===1)
 assert.ok(w.aprons[0].tiles===1&&w.rovers[0].load===160)
 w=reload(w)
 wait()
 const paved=forecast(),started=w.t
 assert.ok(w.aprons[0].paved&&!w.port.paved&&w.aprons[0].tiles===9)
 assert.ok(Math.abs(scour(w,site)-.04)<1e-10&&paved.caught<unpaved.caught)
 assert.equal(origin(w).local,0)
 assert.equal(service(w,'berm'),'')
 run(w,2000,()=>w.rovers[0].load>=50)
 const loaded=w.rovers[0].load
 assert.ok(loaded>0&&Math.abs(mass(w)+loaded)<1e-7)
 configure(w,'rover0',1,'off')
 run(w,30)
 assert.equal(w.rovers[0].load,loaded)
 w=reload(w)
 configure(w,'rover0',1,'all')
 wait()
 assert.equal(w.aprons[0].berm.reduce((n,p)=>n+p.kg,0),800)
 assert.ok(Math.abs(mass(w))<1e-7)
 assert.ok(!w.rovers[0].load&&!w.raw&&!w.delivered)
 assert.ok(forecast().shielded>paved.shielded)
 if(shots){
  console.log('500 m apron lay',started-33750,'s, earthworks',w.t-started-30,'s',forecast())
  snapshot('prepared',w)
 }
 assert.equal(order(w,'small',{core:1}),'')
 if(!shots)w.order.left=2
 run(w,w.order.left)
 assert.ok(Math.abs(w.scoured-1)<1e-10&&w.landers[0].items.core===1)
 snapshot('apron',w)
 run(w,3000,()=>w.cores===1||w.rovers[0].stalled)
 assert.equal(w.cores,1)
 assert.ok(!w.landers[0].items.core)
}
console.log('PASS collector lays sintered tiles, hauls berm soil, intercepts the sheet and returns with cargo')
