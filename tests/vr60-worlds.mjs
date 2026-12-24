// Worlds for tests/vr60.py: someone in a suit outside, on a small and on a
// developed base. Not used by any play-through.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {startWorld} from '../src/starts/index.mjs'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {finishHabitat} from '../src/habitat.mjs'

const root=process.argv[2]||'logs/vr60'
mkdirSync(root,{recursive:true})
const run=(w,s)=>advanceTicks(w,Math.round(s*30))
// The crew flight of tests/eva.mjs, already delivered.
function outside(w,x,y){
 w.oxygen=Math.max(w.oxygen,25);w.equipment.earthWater=6
 const [home,lock]=['pod','lock'].map((kind,i)=>finishHabitat(w,{kind,mode:'oxygen',x:x+i*2,y}))
 for(const h of [home,lock])command(w,'habitat',[h.id,'start'])
 run(w,86400)
 assert.ok(home.tested&&lock.tested,'habitat')
 Object.assign(w.crew,{arrivals:1,lock:lock.id,food:10,water:20,oxygen:35,suits:1,
  people:[{id:1,name:'試験員',role:'整備',health:'well',room:home.id,home:home.id,fatigue:0,shift:8,start:0,dose:0,annual:0}]})
 assert.equal(command(w,'eva',['prepare']),'')
 run(w,512)
 assert.equal(w.crew.eva.phase,'ready')
 assert.equal(command(w,'eva',['exit']),'')
 run(w,15)
 assert.equal(w.crew.eva.phase,'outside')
 return w
}
const store=(name,w)=>{writeFileSync(root+'/'+name+'.json',JSON.stringify(w));console.log(name,'day',Math.floor(w.t/86400),w.crew.eva.x,w.crew.eva.y,'sun',w.sun.vis,w.sun.el)}
const names=process.argv.slice(3)
if(!names.length||names.includes('first'))store('first',outside(init({tier:'heavy',items:{reactor:1,battery:1,parts:1,rover:1},realism:{wear:true}}),-4,-21))
if(!names.length||names.includes('base'))store('base',outside(await startWorld('arrival'),-4,-21))
