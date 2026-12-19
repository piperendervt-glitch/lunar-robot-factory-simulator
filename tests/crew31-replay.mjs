// Compare the last 22 loaded trips of the first adit pod with the
// uninterrupted real campaign. Run after PASS31_NEAR has reached adit2.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {advanceTicks,restorePower} from '../src/sim.mjs'

const read=name=>JSON.parse(readFileSync('logs/pass31/near/realistic/'+name+'.json'))
const a=read('haul122-100'),b=read('adit2')
assert.equal(a.realism.preset,'realistic')
assert.equal(a.lineWork.hauls,100)
assert.equal(b.habitats.at(-1).hauls,122)
const ticks=Math.round(30*(b.t-a.t)),frames=[1,30,3600,18,18000,90,8,11]
let w=restorePower(a),left=ticks,i=0
while(left>0){
 const n=Math.min(left,frames[i++%frames.length])
 advanceTicks(w,n)
 left-=n
 if(i===24)w=restorePower(JSON.parse(JSON.stringify(w)))
}
const end=JSON.parse(JSON.stringify(w))
const different=Object.keys({...end,...b}).filter(k=>!isDeepStrictEqual(end[k],b[k]))
const summary={from:'haul122-100',to:'adit2',ticks,frames,calls:i,t:w.t,
 kg:w.habitats.at(-1).muck,hauls:w.habitats.at(-1).hauls,kwh:w.kwh,different}
console.log(summary)
assert.deepEqual(different,[])
mkdirSync('logs/crew31',{recursive:true})
writeFileSync('logs/crew31/near-replay.json',JSON.stringify(summary,null,2)+'\n')
