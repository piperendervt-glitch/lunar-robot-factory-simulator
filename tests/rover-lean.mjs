// Explicit opt-in test. Requires Lean 4 on PATH or LEAN set to its executable.
// The comparison covers the guard, not packet classification or floating point.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {transition} from '../src/rover-guard.mjs'
import {states,QUIET,RAMP} from '../src/rover-link.mjs'

const proof=spawnSync(process.env.LEAN||'lean',['-DwarningAsError=true','--run','rover/Failsafe.lean'],{
 cwd:new URL('../',import.meta.url),encoding:'utf8',windowsHide:true
})
if(proof.error)throw new Error('Cannot run Lean 4. Put lean on PATH or set LEAN to the executable.',{cause:proof.error})
assert.equal(proof.status,0,proof.stdout+proof.stderr)
const [times,...rows]=proof.stdout.trim().split(/\r?\n/)
assert.equal(times,`${QUIET*1000} ${RAMP*1000}`,'Timeout and ramp must match the proof in milliseconds')

const events=['tick','stop','off','neutral','drive','start','keep','cancel','finish']
const table=new Map()
for(const s of states)for(const e of events)for(const expired of [false,true])for(const zero of [false,true]){
 const key=[s,e,expired,zero].join(' ')
 table.set(key,transition(s,e,expired,zero))
}
for(const row of rows){
 const pos=row.lastIndexOf(' '),key=row.slice(0,pos)
 assert.ok(table.has(key),`Unexpected or duplicate Lean case: ${row}`)
 assert.equal(table.get(key),row.slice(pos+1),key)
 table.delete(key)
}
assert.equal(table.size,0,`Missing Lean cases: ${[...table.keys()].join(', ')}`)
console.log(`Lean proofs passed. ${rows.length} guard transitions and both time constants match JavaScript.`)
