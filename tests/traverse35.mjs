// Optional long traverse. No state edits, no shortcuts, no tutorial input.
// The ordinary suite covers the shorter trips in atlas35.mjs.
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {groundTemperature} from '../src/physics.mjs'
import {localNetwork} from '../src/radio.mjs'
const w=fieldLaunch(init()),r=w.rovers[0],p={x:0,y:-12500}
assert.equal(command(w,'target',[0,'point',null,p],0),'')
console.log('target ',r.path.length)
for(let i=0;i<36&&r.goal;i++){
 advanceTicks(w,30*600,undefined,()=>!r.goal||!!r.stalled)
 console.log(JSON.stringify({t:w.t,x:r.x,y:r.y,v:r.v,power:r.watts,thermal:groundTemperature(w.sun,r.x,r.y,w),
  sight:localNetwork(w)[0],goal:r.goal,stalled:r.stalled,remaining:r.path?.length}))
 assert.ok(!r.stalled)
}
assert.ok(!r.goal&&Math.hypot(r.x-p.x,r.y-p.y)<.08)
