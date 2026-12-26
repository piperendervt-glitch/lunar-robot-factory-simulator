import assert from 'node:assert/strict'
import {init,SAVE_VERSION} from '../src/sim.mjs'
import {STRIDE} from '../src/terrain.mjs'
import {loadMission,matchesSave,storageTight,writeMission} from '../src/save.mjs'
import {missionText,recode} from '../src/save-text.mjs'

const w=init(),p=w.terrain.pressure,z=w.terrain.dz
// Exact multiples of a decoder chunk, runs longer than one record,
// fractional pressure, keys outside int32 and insertion-ordered rows.
for(let i=0;i<8192;i++)p[i]=i<4096?31400:18000+i/37
for(const j of [-125000,125000,-16,-330,1,-64000]){
 for(let i=-129;i<=130;i++){
  const k=j*STRIDE+i
  p[k]=j<0?53999:54000
  z[k]=Math.sin(i/71)*1e-9
 }
}
for(const [i,step] of [1,-1,STRIDE,-STRIDE,STRIDE+1,-STRIDE-1,STRIDE-1,-STRIDE+1].entries()){
 const first=-(2000+1000*i)*STRIDE
 for(let n=0;n<514;n++)p[first+n*step]=31400
}
z[-42]=Number.MIN_VALUE
z[0]=Number.MAX_VALUE
w.note='🌒\u0080\u0081 砂 "pressure":{"0":1}'
const raw=JSON.stringify(w),packed=recode(raw,false)
assert.ok(packed.length<raw.length*.27)
assert.equal(recode(packed,true),raw)
assert.equal(missionText(w,{operator:w.operator,completions:w.completions,pack:true}),packed)
assert.ok(matchesSave(packed,w))
const slot='lrfs'+SAVE_VERSION+'.world'
const load=s=>loadMission(k=>k===slot?s:null)
assert.equal(JSON.stringify(load(packed).world),raw)
assert.deepEqual(load(packed.slice(0,packed.indexOf('\u0081')+23)),{unavailable:SAVE_VERSION})
assert.equal(recode('~\u0080\u0081',true),'\u0081')
const unusual='{"road":{'+Array.from({length:50},(_,i)=>'"'+i+'":1.00').join(',')+'}}'
assert.equal(recode(recode(unusual,false),true),unusual)

// The browser first tries plain JSON. Both synchronous attempts can
// fail. The successful earlier value must remain intact in that case.
let data,limit=packed.length
function store(s){
 if(s.length>limit)throw new DOMException('Full','QuotaExceededError')
 data=s
}
assert.equal(writeMission(store,w),true)
assert.equal(data,packed)
limit--
w.t++
assert.throws(()=>writeMission(store,w),{name:'QuotaExceededError'})
assert.equal(data,packed)
assert.equal(JSON.stringify(load(data).world),raw)
const slots={[slot]:data,'lrfs39.world':'x'.repeat(4*1024*1024-data.length-slot.length-13)}
const storage={length:2,key:i=>Object.keys(slots)[i],getItem:k=>slots[k]}
assert.equal(storageTight(storage),false)
slots['lrfs39.world']+='x'
assert.equal(storageTight(storage,slot,data.length),true)
console.log('PASS 68b lossless terrain, exact worker bytes, quota warning and unchanged prior save')
