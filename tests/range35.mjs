// Realistic range check. Observe the vehicle and its Earth report separately.
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {groundTemperature,terrainLight} from '../src/physics.mjs'
import {ground} from '../src/terrain.mjs'
import {localNetwork} from '../src/radio.mjs'
import {earthDisplay} from '../src/earth.mjs'

const w=fieldLaunch(init({...presets.standard,realism:{preset:'realistic'}}))
const r=w.rovers[0],p={x:0,y:-12500}
const sample=()=>{
 const {x,y,v,kwh}=r,reported=earthDisplay(w).rovers[0]
 console.log(JSON.stringify({t:w.t,x,y,v,kwh,stalled:!!r.stalled,goal:r.goal,link:localNetwork(w)[0],
  report:[reported.x,reported.y],temperature:groundTemperature(w.sun,x,y,w),
  sunlight:terrainLight(w.sun,x,y,ground(x,y,w)+.02,w)}))
}
sample()
assert.equal(command(w,'target',[0,'point',null,p],0),'')
assert.ok(!r.goal)
advanceTicks(w,90)
sample()
assert.ok(r.goal&&r.path.length)
const initial=r.kwh
for(let i=0;i<200&&r.goal&&r.kwh>0&&!r.stalled;i++){
 advanceTicks(w,30*600,undefined,()=>!r.goal||!!r.stalled||!r.kwh)
 sample()
}
assert.ok(r.kwh<initial&&r.kwh>=0&&r.y<-10)
assert.ok(!r.kwh||r.stalled||Math.hypot(r.x-p.x,r.y-p.y)<.08)
if(!r.kwh){
 advanceTicks(w,30*60)
 sample()
 assert.ok(!r.motor&&!r.kwh)
}
console.log('PASS remote traverse with live pack, Earth telemetry and line-of-sight model')

