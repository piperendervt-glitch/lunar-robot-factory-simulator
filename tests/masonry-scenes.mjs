// Reproduce the construction photographs using orders and elapsed world
// time only. An onboard reactor supplies the test yard in all three modes.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,request,quote,advanceTicks} from '../src/sim.mjs'
import {fitProgress} from '../src/masonry.mjs'

const out='logs/astra14'
mkdirSync(out,{recursive:true})
function yard(preset='standard'){
 return init({tier:'heavy',realism:{preset,remote:false},
  items:{starter:1,builder:2,furnace:1,feed:600,rails:1,reactor:1,tie:preset==='intro'?0:1}})
}
const save=(w,key)=>writeFileSync(out+'/'+key+'.json',JSON.stringify(w))
function until(w,done){
 advanceTicks(w,30*60000,undefined,()=>done()||w.tip||!!w.failure)
 assert.ok(done(),JSON.stringify([w.failure,w.tip,w.events,w.jobs[0]?.phase]))
}
function add(w,parent,dir,h,shape='frame',tie=false,record=false){
 const q=quote(w,parent,dir,h,'',shape,tie)
 console.log(shape,h,q.cost,q.load,q.warnings)
 assert.equal(request(w,parent,dir,h,'',-1,shape,tie),'')
 const j=w.jobs[0]
 if(record){
  until(w,()=>j.p>=.62)
  save(w,'layers')
  until(w,()=>fitProgress(j).insert>.2)
  save(w,'tenon')
  until(w,()=>fitProgress(j).drive>.40)
  save(w,'wedge')
 }
 until(w,()=>!w.jobs.length||!!w.failure)
 return j.dest.id
}
{
 const w=yard()
 save(w,'start')
 const left=add(w,0,0,1.18,'buttress',false,true)
 save(w,'locked')
 let id=add(w,left,2,.5)
 id=add(w,id,0,.5)
 id=add(w,id,0,.5)
 id=add(w,id,3,.69,'column')
 const arch=add(w,left,0,.7,'arch')
 assert.ok(w.members.find(m=>m.id===arch)?.thrust>0)
 save(w,'arch')
}
for(const preset of ['intro','standard','tied']){
 const w=yard(preset==='intro'?preset:'standard')
 const shape=preset==='intro'?'frame':'lintel'
 let id=0
 for(let i=0;i<3;i++)id=add(w,id,0,.5,shape,i===0&&preset==='tied')
 save(w,preset+'3')
 add(w,id,0,.5,shape)
 if(preset==='standard'){
  assert.equal(w.failure.mode,'bending')
  advanceTicks(w,12)
  save(w,'crack')
  advanceTicks(w,90)
  save(w,'debris')
 }else{
  assert.equal(w.cells.length,5)
  save(w,preset)
 }
}
