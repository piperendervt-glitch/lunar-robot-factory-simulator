// Controlled flat course for the 100 m each-way figures in the design editor.
// Ballast is exchanged at the far end. The energy meter is at the drive and
// controller input, before solar input, lamps or heat, as in the preview.
import assert from 'node:assert/strict'
import {init,step,target} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {ground,STRIDE} from '../src/terrain.mjs'
import {roverPresets,roverPreview,DISCHARGE_EFF} from '../src/rover.mjs'

const start={x:-50,y:-50},end={x:50,y:-50}
for(const [name,spec] of Object.entries(roverPresets)){
 const w=fieldLaunch(init({tier:'heavy',items:{rover:1,reactor:1,battery:1},realism:{preset:'intro'},roverSpec:spec}))
 const r=w.rovers[0],p=roverPreview(spec)
 Object.assign(r,start,{a:0})
 for(let i=-530;i<=530;i++)for(let j=-520;j<=-480;j++)
  w.terrain.dz[i+j*STRIDE]=-ground(i/10,j/10)
 w.terrain.rev++
 let joules=0,travel=0
 for(const [dest,load] of [[end,0],[start,spec.cap]]){
  r.load=load
  assert.ok(target(w,0,'point',null,dest))
  while(r.goal||r.w||r.v){
   assert.ok(w.t<300)
   const x=r.x,y=r.y
   joules+=(60+Math.max(0,r.pull*r.w)/.8)/30
   step(w)
   travel+=Math.hypot(x-r.x,y-r.y)
   assert.ok(!r.stalled)
  }
  assert.ok(Math.hypot(r.x-dest.x,r.y-dest.y)<.1)
 }
 const measured=joules/3600/DISCHARGE_EFF
 console.log(name,{travel,seconds:w.t,estimateWh:p.wh,measuredWh:measured,ratio:measured/p.wh})
 assert.ok(Math.abs(travel-200)<.5)
 assert.ok(Math.abs(measured/p.wh-1)<.1)
}
