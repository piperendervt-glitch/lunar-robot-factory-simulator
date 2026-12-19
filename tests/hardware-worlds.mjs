// Recreate the photographic fixtures through the same orders as a player.
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {init,order,advanceTicks,reactor,request,PLANT,ground} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {switchLamp} from '../src/lighting.mjs'
import {fitProgress} from '../src/masonry.mjs'

const dir=(process.env.HW_WORLDS||'logs/visual19')+'/'
mkdirSync(dir,{recursive:true})
function save(name,w){
 writeFileSync(dir+name+'.json',JSON.stringify(w))
 console.log(name,w.t,w.sun.el,w.sun.earthEl,w.sun.vis,w.sun.earthVis)
}
const base=init()
save('base',base)
save('solar',init(presets.power))
const supply=init(presets.minimum)
assert.equal(order(supply,'large',{solar:2,battery:1,sieve:1,furnace:1,rails:1,feed:300}),'')
advanceTicks(supply,Math.round(PLANT.flight*30)+30)
assert.equal(supply.landers.length,1)
save('cargo',supply)
console.log(supply.landers[0])
const yard=init({tier:'heavy',realism:{preset:'standard',remote:false},
 items:{starter:1,builder:2,furnace:1,feed:600,rails:1,reactor:1,tie:1}})
function until(w,done){
 advanceTicks(w,30*60000,undefined,()=>done()||w.tip||!!w.failure)
 assert.ok(done())
}
function build(id,dir,h,shape='frame'){
 assert.equal(request(yard,id,dir,h,'',-1,shape),'')
 const j=yard.jobs[0]
 if(shape==='buttress'){
  until(yard,()=>fitProgress(j).drive>.4)
  save('locking',yard)
 }
 until(yard,()=>!yard.jobs.length)
 return j.dest.id
}
const left=build(0,0,1.18,'buttress')
let id=build(left,2,.5)
id=build(id,0,.5)
id=build(id,0,.5)
build(id,3,.69,'column')
build(left,0,.7,'arch')
save('arch',yard)
const station=init({tier:'heavy',items:{rover:1,reactor:1,battery:1},realism:{preset:'intro',remote:true}})
assert.equal(reactor(station,'deploy'),'')
until(station,()=>station.fission.ready)
save('station',station)
const {x,y}=station.fission
console.log(x,y,ground(x,y,station))
switchLamp(base,'all',false)
advanceTicks(base,30*14400000)
save('night',base)
advanceTicks(base,30*500000)
save('stars',base)
