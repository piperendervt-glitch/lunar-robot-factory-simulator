// After the three complete town-campaign runs, reproduce the last roof
// from the penultimate site save without changing the measurement files.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower,SAVE_VERSION} from '../src/sim.mjs'
import {origin,contractIncome} from '../src/contracts.mjs'
import {readiness} from '../src/habitat.mjs'
import {countChips} from '../src/chip-store.mjs'
import {packing} from '../src/supply.mjs'
const model=readFileSync(new URL('../MODEL.md',import.meta.url),'utf8').replaceAll('\r','')
const bills=[
 {mre:1,extruder:1,lathe:1},
 {tank:1,extractor:1,processor:2,precision:1,earthWater:1,earthPatch:2},
 {earthPod:1,earthDock:1,earthWindow:1,earthPatch:3},
 {earthPod:2,earthDock:4,earthTunnel:1,earthLock:1}
]
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
for(const [i,preset] of ['intro','standard','realistic'].entries()){
 const read=stage=>JSON.parse(readFileSync(new URL('../logs/town27/'+preset+'-'+stage+'.json',import.meta.url),'utf8'))
 const {w,flights,kg,rows}=read('ready')
 restorePower(w)
 assert.equal(w.v,SAVE_VERSION)
 assert.equal(w.realism.preset,preset)
 assert.equal(w.accounts.adjusted,false)
 assert.equal(flights,4)
 for(const [j,items] of bills.entries()){
  const p=packing(items,w.economy)
  close(p.mass,[490,284.09,187,557][j])
  close(p.volume,[1.44,.914,.324,1.04][j])
 }
 close(w.accounts.imported,w.plan.landed+kg)
 close(w.credits,w.economy.budget-w.plan.total-w.accounts.freight+contractIncome(w))
 assert.equal(origin(w).local,5339)
 assert.equal(readiness(w).ready,true)
 assert.deepEqual(rows,read('table'))
 const ordered=['hangar','stockpile','airtight','town','ready'].map(k=>w.accounts.paid[k].t)
 assert.ok(ordered.every((t,j)=>!j||t>ordered[j-1]))
 assert.equal(countChips(w.chipStore.vault,'processor'),2)
 assert.equal(countChips(w.chipStore.vault,'precision'),1)
 assert.equal(w.habitats.filter(h=>h.kind==='tunnel'&&!h.patch).length,Number(i===2))
 const title=['入門','標準','現実'][i]
 const row=model.split('logs/town27/'+preset+'-table.json)|')[1].split('\n')[0].split('|')
 const num=k=>Number(row[k].replaceAll(',','').replace('%',''))
 const check=(k,v,d)=>assert.equal(num(k),Number(v.toFixed(d)))
 check(0,w.accounts.paid.ready.t,1);check(1,w.t/86400,3);check(3,kg,2)
 check(4,w.plan.total,2);check(5,w.accounts.freight,2);check(6,w.credits,2);check(7,100*origin(w).share,2)
 const r=readiness(w)
 const sum=k=>w.habitats.reduce((s,h)=>s+h[k],0)
 assert.ok(model.includes('|'+title+'|'+[sum('energy').toFixed(2),sum('oUsed').toFixed(3),r.oxygen.toFixed(2),
  r.airDays.toFixed(2),r.waterDays.toFixed(2),'8/8'].join('|')+'|'))
 const prior=restorePower(read('cover3').w)
 assert.equal(readiness(prior).checks.shield,false)
 // Match the campaign's wait for the returning collector at the charger.
 if(prior.rovers[0].recharging)advanceTicks(prior,30*86400,undefined,()=>!prior.rovers[0].recharging)
 assert.ok(!prior.rovers[0].recharging)
 assert.equal(executeCommand(prior,{cmd:'town',args:[{kind:'shield',x:-2,y:-21,sand:.125}]}),'')
 const ticks=Math.round((w.t-prior.t)*30)
 advanceTicks(prior,12345)
 const copy=restorePower(JSON.parse(JSON.stringify(prior)))
 advanceTicks(copy,ticks-12345)
 for(const key of ['t','credits','oxygen','habWater','tailings','accounts','buildings','habitats','chipStore','rovers']){
  assert.deepEqual(JSON.parse(JSON.stringify(copy[key])),w[key],preset+' saved '+key)
 }
 assert.equal(readiness(copy).ready,true)
 console.log('PASS '+preset+' manifest, accounts, checklist, MODEL.md and '+ticks+'-tick roof replay')
}
