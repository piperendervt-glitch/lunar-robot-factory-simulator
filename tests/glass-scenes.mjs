// The stage snapshots come from the standard intro campaign. Continue the
// physical clock until the lip opens and until sunlight clears the ridge.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,rates,target} from '../src/sim.mjs'

const path=id=>'logs/glass22/'+id+'.json'
function follow(id,output,seconds,test){
 const w=JSON.parse(readFileSync(path(id)))
 advanceTicks(w,Math.round(seconds*30))
 assert.ok(test(w),output+' at '+w.t)
 writeFileSync(path(output),JSON.stringify(w))
 console.log(output,w.t,w.metal.job?.stage,w.metal.job?.p,rates(w).iceBeam)
 return w
}
follow('glass','pour',2560,w=>w.metal.job?.stage==='form')
const w=follow('mirror','relay',170000,w=>rates(w).iceBeam>.4)
assert.ok(target(w,0,'ice'))
advanceTicks(w,30*300,undefined,()=>w.rovers[0].load>=10)
assert.ok(w.rovers[0].ice>0&&rates(w).iceBeam>0)
writeFileSync(path('mining'),JSON.stringify(w))
console.log('mining',w.t,w.rovers[0].ice,rates(w).iceBeam)
