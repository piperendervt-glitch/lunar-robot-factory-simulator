// The bar of the loading screen: it never goes back, whatever order the makers
// work in, and it is full only when the last step is.
import assert from 'node:assert/strict'
import {made,reckon} from '../src/loading.mjs'

let bar=0
const seen=[]
for(const [step,part] of [['read',0],['build',0],['build',.5],['build',1],['light',.1],['maps',.5],['maps',1],['light',.5],['build',.2],['light',1],['rays',0],['draw',0]]){
 const next=reckon(bar,{step,part})
 assert(next>=bar&&next<=1,step+' '+part+': '+next)
 bar=next;seen.push(+bar.toFixed(2))
}
assert.deepEqual(seen,[0,.06,.21,.36,.52,.52,.52,.69,.69,.9,.9,.96])
assert.equal(+reckon(0,{step:'draw',part:1}).toFixed(6),1)
// Nothing known yet leaves the bar where it is.
assert.equal(reckon(.4,{step:'',part:0}),.4)
made('build',30,20);assert.equal(+reckon(0).toFixed(2),.36)
made('light');assert.equal(+reckon(0).toFixed(2),.48)
console.log('PASS loading bar: never back, full at the end')
