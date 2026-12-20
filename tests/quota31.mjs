// Compare the same late, real campaign snapshot through both save paths.
// Measure JS work separately from the browser's actual writes and redraws.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadMission,writeMission} from '../src/save.mjs'

const args=process.argv.slice(2)
const paths=args.length?args:['all/realistic/division','near/realistic/unloaded700']
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]
for(const path of paths){
 const raw=readFileSync('logs/pass31/'+path+'.json','utf8')
 const w=JSON.parse(raw)
 assert.equal(w.realism.preset,'realistic')
 const load=s=>loadMission(k=>k==='lrfs'+w.v+'.world'?s:null).world
 const expect=JSON.stringify(load(raw))
 let data
 const put=s=>{
  if(!s.startsWith('~'))throw new DOMException('full','QuotaExceededError')
  data=s
 }
 const writes=[],loads=[]
 for(let i=0;i<=5;i++){
  const t=performance.now()
  writeMission(put,w)
  const mid=performance.now()
  const restored=load(data)
  const end=performance.now()
  assert.ok(JSON.stringify(restored)===expect,'restored JSON for '+path)
  if(i){writes.push(mid-t);loads.push(end-mid)}
 }
 console.log(JSON.stringify({path,chars:raw.length,packedChars:data.length,
  writeMs:+median(writes).toFixed(2),readMs:+median(loads).toFixed(2),equal:true}))
}
