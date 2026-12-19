// Branch the standard Intro run with ordinary commands. The night exposure
// needs darkness even at 5 m above ground (the renderer's high Sun sample).
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,command,restorePower} from '../src/sim.mjs'
import {terrainLight} from '../src/physics.mjs'

const path=name=>'logs/machine23/'+name+'.json'
const load=name=>restorePower(JSON.parse(readFileSync(path(name))))
function save(w,name){
 console.log(name,w.t,w.sun.vis,w.metal.job?.stage,w.rovers.map(({x,y,a})=>[x,y,a]))
 writeFileSync(path(name),JSON.stringify(w))
}
function until(w,fn,seconds=120000){
 if(!fn())advanceTicks(w,seconds*30,undefined,()=>fn()||w.tip)
 assert.ok(fn()&&!w.tip,JSON.stringify({t:w.t,fn:String(fn),job:w.metal.job,rovers:w.rovers}))
}
const issue=(w,id,...args)=>assert.equal(command(w,id,args),'',JSON.stringify({id,args,t:w.t,stock:w.metal.stock}))
function stage(w,id){
 issue(w,'metal',id)
 until(w,()=>!w.metal.job)
}
if(!process.argv.includes('--rover')){
 const origin=load('rack'),w=load('motor-gears')
 advanceTicks(w,30*3*86400)
 save(w,'inspection')
 stage(w,'triode')
 if(w.metal.slag>40)stage(w,'dump')
 stage(w,'melt')
 stage(w,'mold');stage(w,'ingot');stage(w,'plate')
 issue(w,'metal','rackB')
 until(w,()=>w.metal.job.stage==='mount')
 const night=structuredClone(w)
 until(w,()=>w.metal.job.stage==='control')
 advanceTicks(w,30*21)
 assert.equal(w.sun.vis,1)
 save(w,'rack-day')
 issue(night,'metal','pause')
 until(night,()=>night.t>=origin.t+65.1*86400,66*86400)
 issue(night,'metal','pause')
 until(night,()=>night.metal.job.stage==='control')
 advanceTicks(night,30*21)
 assert.equal(terrainLight(night.sun,-10.74,-1.08,5.1,night),0)
 save(night,'rack-night')
 // Add the large single-sided panel to the same station. Keep the dual
 // machine above it, now cold. The standard panel uses the test coupon.
 until(night,()=>!night.metal.job)
 if(night.metal.slag>40)stage(night,'dump')
 stage(night,'deep')
 issue(night,'metal','rackStandard')
 until(night,()=>night.metal.job.stage==='control')
 advanceTicks(night,30*13)
 assert.equal(terrainLight(night.sun,-10.25,-1.08,5.1,night),0)
 save(night,'rack-full')
}
if(!process.argv.includes('--rack')){
 const w=load('furnace'),[earth,,local]=w.rovers
 issue(w,'target',0,'point',null,{x:-4,y:-5.3})
 until(w,()=>!earth.goal&&!earth.v,100)
 issue(w,'standby',2,true)
 issue(w,'configure','rover2',1,'all')
 issue(w,'target',2,'point',null,{x:-2.1,y:-5.3})
 until(w,()=>!local.goal&&!local.v,100)
 assert.ok(local.machine&&!earth.machine&&!earth.stalled&&!local.stalled)
 save(w,'pair')
}
