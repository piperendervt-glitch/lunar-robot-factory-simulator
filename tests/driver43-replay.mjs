// Compare two actual Intro campaigns. One resumed from the v37 erector
// save, the other ran directly from touchdown. No world or ledger edits.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {restorePower} from '../src/sim.mjs'

const root='logs/driver43/'
const left=root+'campaign/intro/',right=root+'fresh/intro/'
const rows=dir=>readdirSync(dir).filter(s=>s.endsWith('-rows.json')).sort()
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const keys=rows(left)
assert.equal(keys.length,132)
assert.deepEqual(keys,rows(right))
function readAt(dir,file){
 const world=read(dir+file)
 assert.ok([37,38].includes(world.v))
 assert.equal(world.seed,554)
 assert.ok(!world.accounts.adjusted)
 const original=world.v===38?JSON.stringify(world):null
 const w=restorePower(world),d=w.driver
 assert.equal(w.v,40)
 if(original)assert.ok(JSON.stringify({...w,v:38})===original,'v38 lunar save bytes '+file)
 // Earlier test builds omitted these default-valued fields. Compare the
 // physical values, including every stage's remaining charge.
 if(d){
  assert.ok(d.sections.every(s=>s.supports===2&&!s.broken))
  d.levelAt??=0
  d.rc??=9000
  for(const a of d.sections)a.feeds??=d.feeds
  for(const a of [d.last,d.shot])if(a?.launch!=null){
   for(const s of a.stages)s.charged??=0
  }
 }
 return w
}
for(const key of keys){
 assert.deepEqual(read(left+key),read(right+key),key)
 const file=key.replace('-rows','')
 const a=readAt(left,file),b=readAt(right,file)
 const changed=Object.keys({...a,...b}).filter(k=>!isDeepStrictEqual(a[k],b[k]))
 assert.deepEqual(changed,[],file)
}
const w=readAt(right,'caught.json')
assert.equal(Object.keys(w.accounts.paid).length,53)
assert.equal(w.driver.length,700)
assert.ok(w.driver.result.caught)
assert.equal(Math.round(30*w.t),2246468048)
console.log('PASS',keys.length,'world and ledger pairs, including v37 resume, 53 contracts,',w.t/86400,'days,',w.credits,'Cr')
