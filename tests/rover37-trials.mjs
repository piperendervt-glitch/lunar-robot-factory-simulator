// Three independent landings for each task. No position, weather, storage,
// freight, drive or inventory edits after landing.
import assert from 'node:assert/strict'
import {init,command,advanceTicks,tripEstimate,dock,rates} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {roverPresets,roverSpec,roverModel} from '../src/rover.mjs'
import {ICE_BASIN} from '../src/terrain.mjs'
import {docked} from '../src/realism.mjs'
for(const [name,spec] of Object.entries({...roverPresets,bare:roverSpec({mount:'none'})})){
 if(!spec.width)continue
 for(const task of ['five','ice']){
  const w=fieldLaunch(init({...presets.standard,items:{...presets.standard.items,parts:0},roverSpec:spec}))
  const r=w.rovers[0],model=roverModel(r.spec)
  let time=0,kwh=r.kwh,spent=0,solar=0,gain=0,base=0,path=0,x=r.x,y=r.y
  const issue=(cmd,...args)=>assert.equal(command(w,cmd,args,0),'')
  const until=done=>{
   advanceTicks(w,30*2500,undefined,()=>{
    const dt=w.t-time
    path+=Math.hypot(r.x-x,r.y-y);x=r.x;y=r.y
    solar+=r.solar*dt/3600
    spent+=1000*Math.max(0,kwh-r.kwh)
    gain+=1000*Math.max(0,r.kwh-kwh)
    if(docked(r)&&r.kwh>kwh)base+=Math.max(0,(r.kwh-kwh)*1000/.9-r.solar*dt/3600)
    time=w.t;kwh=r.kwh
    return done()||r.stalled
   })
   assert.ok(done()&&!r.stalled,JSON.stringify({name,task,r}))
  }
  if(task==='ice'){
   const estimate=tripEstimate(w,r,ICE_BASIN)
   issue('target',0,'point',null,ICE_BASIN)
   until(()=>!r.goal&&!r.v&&!r.w)
   assert.equal(rates(w).lights.rovers[0].solar,0)
   console.log('out',name,JSON.stringify({estimate,distance:path,kwh:r.kwh,arrival:w.t}))
   issue('operate',0,'cut')
   until(()=>!r.operation&&!r.lift&&!r.w&&!r.v)
   assert.equal(r.load,200)
   issue('operate',0,'unload')
   until(()=>!r.load&&!r.tipping)
   assert.ok(w.ice>0&&Math.abs(w.raw+w.ice-200)<1e-6)
  }else{
   for(const index of [0,1,0,1,2]){
    issue('target',0,'rock',w.sites[index].id)
    until(()=>!r.goal&&!r.dig)
    assert.equal(r.load,200)
    issue('target',0,'dock')
    until(()=>!r.load&&!r.goal)
   }
   assert.equal(w.raw,1000)
  }
  console.log(name,task,JSON.stringify({mass:model.mass,time,path,spent,gain,solar,base,kwh,ice:w.ice,raw:w.raw,x,y}))
 }
}
