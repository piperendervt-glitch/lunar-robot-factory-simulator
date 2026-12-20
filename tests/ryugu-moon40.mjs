// Optional offline regression over all the archived lunar checkpoints of request 39.
// Usage: node tests/ryugu-moon40.mjs logs/ryugu39-intro-<run>
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {restorePower,advanceTicks} from '../src/sim.mjs'

const root=process.argv[2]
assert.match(root,/^logs[\\/]ryugu39-intro-[a-z0-9]+$/i)
let count=0
for(const section of readdirSync(root,{withFileTypes:true})){
 if(!section.isDirectory())continue
 const dir=root+'/'+section.name+'/intro/'
 for(const file of readdirSync(dir).filter(n=>n.endsWith('-rows.json'))){
  const name=dir+file.replace('-rows.json','.json')
  const raw=readFileSync(name,'utf8'),prior=JSON.parse(raw)
  if(prior.v===33)continue // Previous section's original input.
  assert.equal(prior.v,34)
  assert.equal(prior.ryugu,undefined)
  const w=restorePower(JSON.parse(raw))
  assert.equal(w.v,37)
  // Compare every stored field except the deliberate version change.
  assert.deepEqual(JSON.parse(JSON.stringify(w)),{...prior,v:37,operator:{seen:{},spoken:[],pending:[]},completions:[]},name)
  const next=restorePower(JSON.parse(JSON.stringify(w)))
  advanceTicks(w,300)
  advanceTicks(next,117)
  advanceTicks(next,183)
  assert.deepEqual(JSON.parse(JSON.stringify(w)),JSON.parse(JSON.stringify(next)),name)
  count++
 }
 console.log('PASS',section.name,count)
}
assert.equal(count,132)
console.log('PASS 132 lunar checkpoints v34 → v37, unchanged payload and ten-second split replay')
