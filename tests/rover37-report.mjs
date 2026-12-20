// Run after through31.mjs intro. Read the original checkpoints without modifying them.
import {readFileSync,writeFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import assert from 'node:assert/strict'
import {advanceTicks,restorePower} from '../src/sim.mjs'

const read=(dir,stage)=>JSON.parse(readFileSync('logs/'+dir+'/'+stage+'.json','utf8'))
const prior='range36/pass/intro',dir='rover37/pass/intro'
function migrate(source,stage){
 const w=read(source,stage)
 assert.equal(w.v,31)
 const snapshot=o=>[o.t,o.accounts.paid,o.credits,o.cargo,o.rovers.map(r=>[r.x,r.y,r.kwh,r.load,r.freight])]
 const original=structuredClone(snapshot(w))
 const missing=original[4].filter(r=>r[2]==null).length
 for(const r of original[4])r[2]??=1.2 // v31 without a pack record starts full
 restorePower(w)
 assert.equal(w.v,32)
 assert.deepEqual(snapshot(w),original)
 assert.ok(w.rovers.every(r=>r.spec.pack===1.2&&r.spec.panels===3))
 const copy=restorePower(JSON.parse(JSON.stringify(w)))
 advanceTicks(w,300)
 for(let i=0;i<300;i++)advanceTicks(copy,1)
 assert.ok(isDeepStrictEqual(w,copy),stage+' diverged on resume')
 return {missingPackRecords:missing,source:source+'/'+stage,contracts:Object.keys(original[1]).length,rover03_kWh:original[4][2][2],
  rover03_loadKg:original[4][2][3],identicalTicks:300}
}
const migration=[migrate(prior+'-battery','blocked'),migrate(prior,'caught')]
const final=read(dir,'caught'),rows=read(dir,'ledger'),old=read(prior,'caught')
assert.equal(final.v,32)
assert.equal(rows.length,53)
assert.equal(new Set(rows.map(r=>r.id)).size,53)
assert.deepEqual(rows.map(r=>r.id).sort(),Object.keys(final.accounts.paid).sort())
assert.ok(final.driver.result.caught)
const stages=['parts','lCoil','closure','towerParts','tower','division','charged','built200','built700','orbital','caught']
const checkpoints=stages.map(stage=>{
 const w=read(dir,stage),r=w.rovers[2]
 return {stage,day:w.t/86400,paid:Object.keys(w.accounts.paid).length,
  rover03:{x:r.x,y:r.y,loadKg:r.load,kWh:r.kwh,solarW:r.solar,retreat:r.retreat??null}}
})
const warnings=final.history.filter(e=>e.type==='lowBattery'&&e.id==='rover2').map(e=>e.t/86400)
assert.ok(warnings.length>0)
assert.equal(checkpoints[1].rover03.retreat,'wait')
assert.equal(checkpoints[1].rover03.loadKg,8)
assert.equal(checkpoints[2].rover03.kWh,1.2)
assert.equal(checkpoints[4].rover03.loadKg,0)
// A fresh launch with the final controls covers the former dock deadlock.
const repeat='rover37/recheck/intro'
const payments=ledger=>ledger.map(({id,t,cr,credits})=>({id,t,cr,credits}))
const replay=read(repeat,'ledger')
assert.equal(replay.length,26)
assert.deepEqual(payments(replay),payments(rows.slice(0,replay.length)))
for(const c of checkpoints.slice(0,5)){
 const w=read(repeat,c.stage),r=w.rovers[2]
 assert.equal(w.t/86400,c.day)
 assert.deepEqual({x:r.x,y:r.y,loadKg:r.load,kWh:r.kwh,solarW:r.solar,retreat:r.retreat??null},c.rover03)
}
const recheck={samePayments:replay.length,sameRover03Readings:stages.slice(0,5)}
const orbitalStages=['ledger','built200','built300','built400','built500','built600','built700','orbital','caught']
for(const stage of orbitalStages){
 const buffer=folder=>readFileSync('logs/rover37/'+folder+'/intro/'+stage+'.json')
 assert.ok(buffer('pass').equals(buffer('final-orbit')),stage+' differs after resuming at division')
}
recheck.byteIdenticalAfterDivision=orbitalStages
const report={migration,recheck,contracts:rows.length,caught:final.driver.result.caught,day:final.t/86400,
 differenceSeconds:final.t-old.t,credits:final.credits,launchSpeed:final.driver.result.speed,rover03WarningDays:warnings,checkpoints}
writeFileSync('logs/rover37/report.json',JSON.stringify(report,null,2)+'\n')
console.log('PASS',migration,report.contracts,'contracts and capture on day',report.day,'change in seconds',report.differenceSeconds)
