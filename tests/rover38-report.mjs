// Read-only checks of the two continuous Intro ledgers. No world edits.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {capacity} from '../src/rover.mjs'
const [, ,dir='logs/rover38/mission/intro',before='logs/rover37/pass/intro']=process.argv
const read=(path,name)=>JSON.parse(readFileSync(path+'/'+name+'.json','utf8'))
const w=read(dir,'caught'),old=read(before,'caught')
const day=t=>+(t/86400).toFixed(7)
const ledger=read(dir,'caught-rows')
assert.equal(w.v,33);assert.equal(old.v,32)
for(const world of [old,w]){
 assert.equal(world.realism.preset,'intro')
 assert.equal(world.accounts.adjusted,false)
 assert.equal(Object.keys(world.accounts.paid).length,53)
 assert.ok(world.driver.result.caught)
}
assert.equal(ledger.length,53)
assert.equal(new Set(ledger.map(row=>row.id)).size,53)
console.log('contract,previous day,current day,change s,Cr')
for(const {id,t,cr} of ledger){
 const prev=old.accounts.paid[id]
 assert.equal(cr,prev.cr)
 assert.equal(t,w.accounts.paid[id].t)
 console.log([id,day(prev.t),day(t),+(t-prev.t).toFixed(3),cr].join(','))
}
console.log('capture',{before:day(old.t),day:day(w.t),changeSeconds:w.t-old.t,previousCr:old.credits,credits:w.credits})
for(const [i,r] of w.rovers.entries()){
 const rows=w.history.filter(e=>e.id==='rover'+i)
 const first=type=>rows.find(e=>e.type===type)
 const empty=rows.filter(e=>e.type==='emptyPack')
 assert.ok(r.kwh>=0&&r.kwh<=capacity(r))
 const pack=first('coldPack'),board=rows.find(e=>e.detail==='coldBoard')
 const when=e=>e?day(e.t):null
 const charge=rows.filter(e=>e.action==='jump'&&e.type==='maintained')
 console.log(JSON.stringify({number:i+1,firstLow:when(first('lowBattery')),firstEmpty:when(empty[0]),
  lastEmpty:when(empty.at(-1)),firstPack:when(pack),firstBoard:when(board),jump:charge.map(when),
  kWh:r.kwh,capacity:capacity(r),kelvin:r.inside}))
}
console.log('PASS 53 contracts, unadjusted Intro, orbital catch')
