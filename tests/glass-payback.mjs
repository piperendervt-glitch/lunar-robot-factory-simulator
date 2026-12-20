// Run after node tests/glass-campaign.mjs --record. Compare the same
// yield curve with three boundaries for the manufacturing energy.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {E_SINTER} from '../src/physics.mjs'
import {sieveWork,levels} from '../src/realism.mjs'
import {winterOutlook} from '../src/power.mjs'
import {advanceTicks,executeCommand,restorePower} from '../src/sim.mjs'
import {solarYear} from './solar22-yield.mjs'

const read=name=>JSON.parse(readFileSync('logs/glass22/'+name+'.json','utf8'))
const chapter=readFileSync('MODEL.md','utf8').split('## 依頼22')[1]
function table(header){
 const block=chapter.replaceAll('\r','').split('|'+header+'|')[1]
 assert.ok(block,header)
 return block.split('\n\n')[0].split('\n').slice(2).map(s=>s.split('|').slice(1,-1))
}
const finances=table('段階の残高 Cr')
const checkpoints=table('現実度・工程記録')
const recovery=table('現実度|加工 kWh')
// Branch from the isolated bus, without changing the mirror campaign.
// The player accepts the consequences of leaving the rails unheated.
function baseTrial(world){
 const w=restorePower(structuredClone(world))
 for(const id of ['heater','rover0'])
  assert.equal(executeCommand(w,{cmd:'configure',args:[id,1,'off']}),'')
 const records=[]
 let low=Infinity
 for(const minutes of [30,60]){
  advanceTicks(w,30*1800,undefined,()=>{
   assert.ok(w.lunarOnly&&w.gen===w.lunar&&w.grid===1&&w.draw===1)
   low=Math.min(low,w.gen)
  })
  assert.ok(Math.abs(w.kwh-world.kwh-minutes/60)<1e-8)
  if(minutes===30)assert.ok(low>=1&&w.store>=world.store)
  records.push({minutes,minKw:low,lunarKwh:w.lunarKwh-world.lunarKwh,storedKwh:w.store})
 }
 return records
}
const results={}
for(const [i,level] of Object.keys(levels).entries()){
 const w=read(level+'-power'),history=read(level)
 const point=id=>history.find(row=>row.stage===id)
 const recorded=point('1 kW')
 assert.ok(w.lunarOnly&&w.gen===w.lunar&&w.lunar>=1)
 assert.equal(recorded.t,w.t.toFixed(1))
 assert.equal(recorded.bus,w.kwh.toFixed(3))
 const accountStages=['launch','assembly','order','tie','glass flight','glass','fiber','install pv','1 kW','ice']
 assert.deepEqual(accountStages.map(id=>Number(point(id).Cr).toFixed(3)),finances.map(row=>row[i+1]))
 assert.deepEqual([w.accounts.paid.firstWatt.t.toFixed(1),w.accounts.paid.lunarKW.t.toFixed(1),
  String(w.t),(w.t/86400).toFixed(2),w.lunar.toFixed(6),w.draw.toFixed(6),w.kwh.toFixed(3),
  w.store.toFixed(3),w.credits.toFixed(3)],checkpoints[i].slice(1))
 // All electrolysis and batches after unloading, even coproducts.
 const batches=w.metal.energy.electric/3.6e6-Number(point('unloaded').works)
 const frames=w.cells.slice(4)
 assert.equal(frames.length,14)
 assert.ok(frames.every(c=>!c.packedFeed&&(!c.k||c.k==='pv')))
 const frameKg=frames.reduce((m,c)=>m+c.cost,0)
 const sinter=frameKg*E_SINTER/3.6e6
 const sieve=(w.delivered-w.raw)*sieveWork(w)/3.6e6
 const plant=batches+sinter+sieve
 const grid=w.kwh
 assert.ok(0<batches&&batches<plant&&plant<grid)
 const yieldFor=solarYear(w)
 const costs={batches,plant,grid}
 const estimates=Object.fromEntries(Object.entries(costs).map(([scope,cost])=>[scope,yieldFor(cost)]))
 const {paybackDays,baseOnlyDays,annualKwh}=estimates.plant
 assert.ok(paybackDays>0&&(baseOnlyDays==null||baseOnlyDays>=paybackDays))
 assert.ok(estimates.batches.paybackDays<=paybackDays)
 assert.deepEqual([batches,plant,annualKwh,estimates.batches.paybackDays,paybackDays,baseOnlyDays,
  estimates.grid.paybackDays].map(v=>v.toFixed(2)),recovery[i].slice(1))
 results[level]={frameKg,sinter,sieve,estimates,winter:winterOutlook(w),baseTrial:baseTrial(w)}
 console.log(level,{frameKg,sinter,sieve,batches,plant,grid,annualKwh,paybackDays,baseOnlyDays})
}
writeFileSync('logs/glass22/payback.json',JSON.stringify(results,null,2)+'\n')
if(process.argv.includes('--radio')){
 // During an outage, commission and breaker reception are distinct events.
 const w=read('realistic-radio-contract'),off=read('realistic-radio-power')
 const history=read('realistic-radio')
 const unloaded=history.find(r=>r.stage==='unloaded')
 assert.equal(w.t,w.accounts.paid.lunarKW.t)
 assert.equal(w.t,5077740)
 assert.ok(!w.lunarOnly&&w.gen>w.lunar&&w.lunar>=1)
 assert.ok(off.lunarOnly&&off.gen===off.lunar&&off.lunar>=1&&off.store===0&&!off.radio.power)
 const frames=w.cells.slice(4).reduce((kg,c)=>kg+c.cost,0)
 const work=w.metal.energy.electric/3.6e6-Number(unloaded.works)
 const plant=work+(frames*E_SINTER+(w.delivered-w.raw)*sieveWork(w))/3.6e6
 const view=({t,gen,lunar,draw,kwh,store,grid,credits})=>({t,gen,lunar,draw,kwh,store,grid,credits})
 const report={contract:view(w),isolated:view(off),estimate:solarYear(w)(plant)}
 console.log('realistic-radio',report)
 writeFileSync('logs/glass22/payback-radio.json',JSON.stringify(report,null,2)+'\n')
}
