// Read-only audit of the recorded missions. Run after resident-campaign
// (including the three seed batches) and crew-year for all presets.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const model=readFileSync('MODEL.md','utf8')
const recorded=(level,run)=>JSON.parse(readFileSync('logs/crew28/'+level+'-'+run+'.json','utf8'))
const cash=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
for(const [level,name,outcome,cost,trust,hours] of [
 ['intro','入門','warning',0,1,0],['standard','標準','injured',45,.75,12],['realistic','現実','dead',180,.55,72]
]){
 const care=recorded(level,'care'),bad=recorded(level,'neglect')
 const {report:r,response}=bad
 assert.ok(care.ready&&!bad.ready&&!bad.checks.supply)
 assert.equal(care.seed,bad.seed)
 assert.equal(care.t0,bad.t0)
 assert.ok(care.quiet>=31&&care.safeFlare&&care.replacements>0&&care.reports===0)
 assert.equal(r.outcome,outcome)
 assert.equal(r.key,'hypoxia')
 assert.ok(r.factors.includes('valve')&&r.factors.includes('inspect')&&r.factors.includes('backup'))
 assert.equal(r.danger-r.since,12*3600+43*60)
 assert.equal(r.t-r.danger,45)
 assert.equal((r.until??r.t)-r.t,hours*3600)
 assert.equal(bad.compensation,cost)
 assert.equal(bad.trust,trust)
 assert.equal(response.end,r.t)
 assert.equal(response.reports,0)
 assert.ok(response.oxygen>17&&r.value<12)
 assert.ok(Math.abs(response.balance-bad.balance-cost)<1e-7)
 assert.ok(model.includes('|'+[name,r.value.toFixed(3),response.oxygen.toFixed(3),cash(bad.balance),cash(response.balance),0].join('|')+'|'))
 const seeds=recorded(level,'seeds')
 assert.equal(seeds.length,20)
 seeds.forEach((a,i)=>{
  assert.equal(a.seed,i+1)
  assert.ok(a.ready&&a.quiet>=3&&a.reports===0&&a.compensation===0)
 })
 assert.deepEqual(seeds.filter(a=>a.safeFlare).map(a=>a.seed),[4,6,10,14,20])
 const year=recorded(level,'year')
 assert.equal(year.flights.length,5)
 assert.deepEqual(year.operations,{storms:26,cartridges:18,inspections:5})
 assert.equal(year.permanent,365*86400)
 assert.equal(year.reports.length,0)
 assert.ok(year.crews.every(g=>g.length===4&&g.every(p=>p.health==='well')))
 const awards=['firstCrew','safeMonth','sheltered','suitService','rotation'].map(k=>year.contracts[k])
 assert.ok(awards.every((a,i)=>a.cr>0&&(!i||a.t>=awards[i-1].t)))
 const total=awards.reduce((n,a)=>n+a.cr,0)
 const dose=Math.max(...year.crews.flat().map(p=>p.dose)).toFixed(2)
 const amounts=[...awards.map(a=>a.cr),total].map(n=>n.toLocaleString('en-US'))
 assert.ok(model.includes('(logs/crew28/'+level+'-year.json)|'+amounts.join('|')+'|'+dose+'|'))
 assert.ok(model.includes('|'+cash(year.credits)+'|'))
 console.log('PASS',level,'31 days, valve recovery, 20 seeds and full year',total,'Cr')
}

