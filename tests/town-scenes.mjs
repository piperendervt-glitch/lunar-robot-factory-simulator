// Camera fixtures only. Provide bolts, shells and finished products at
// the dock and use the live handling / erection / inflation routines.
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {collectorFree} from '../src/line-build.mjs'
import {commissioned,rigSite} from './rig-fixture.mjs'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {townQuote} from '../src/town.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {receiveChip} from '../src/chip-store.mjs'
import {initEarth} from '../src/earth.mjs'

const target='logs/town27/'
mkdirSync(target,{recursive:true})
const save=(name,w)=>writeFileSync(target+name+'.json',JSON.stringify(w))
const run=(w,done)=>{
 if(!done())advanceTicks(w,30*700000,undefined,()=>done()||!!w.rovers[0].stalled||!!w.tip)
 assert.ok(done(),JSON.stringify([w.t,w.events,w.rovers[0].stalled,w.lineWork?.phase]))
}
function assemble(w,p){
 w.free=true
 const q=townQuote(w,p)
 for(const [k,n] of Object.entries(q.parts)){
  if(k==='feed'||k==='tailings')w[k]+=n
  else if(Object.hasOwn(w.metal.stock,k))w.metal.stock[k]+=n
  else w.equipment[k]+=n
  if(k==='processor'||k==='precision')receiveChip(w,k,n)
 }
 assert.equal(command(w,'town',[p]),'',JSON.stringify(p))
 run(w,()=>!w.lineWork&&collectorFree(w))
 assert.ok(!w.buildings.some(p=>p.broken))
 console.log('built',p.kind,w.t)
}

for(const kind of ['hangar','store','tower']){
 const w=commissioned()
 if(kind==='tower'){
  assemble(w,{kind:'hangar',x:14,y:-11,rot:2})
  assemble(w,rigSite)
  assemble(w,{kind:'crane',x:4,y:-14,rot:1})
 }
 assemble(w,{kind,x:8,y:-14,rot:1})
 if(kind==='store')assemble(w,{kind:'stow',x:8,y:-14,processor:8,precision:4})
 save(kind,w)
}
const w=init(),x=-9,y=-25
const activate=h=>{
 assert.equal(command(w,'habitat',[h.id,'start']),'')
 run(w,()=>h.inflate>=1)
}
w.oxygen=60;w.equipment.earthWater=2
for(const [i,kind] of ['pod','tunnel','pod','pod','lock'].entries()){
 assemble(w,{x:x+2*i,y,kind,window:kind==='pod',mode:'oxygen'})
 const h=w.habitats.at(-1)
 if(!i)save('folded',w)
 activate(h)
 if(!i)save('inflated',w)
}
save('linked',w)
for(const h of w.habitats)for(const d of h.doors)if(!d.open){
 assert.equal(command(w,'habitat',[h.id,'open',d.to]),'')
 run(w,()=>d.open)
}
save('inside',w)
const reported=structuredClone(w)
reported.realism.earthOnly=true
initEarth(reported)
save('reported-tour',reported)

// Throughput only. Prefill 76 complete, stable hangars and 12
// foundation pads. All locations, orientation and bearings from quotes.
const benchmark=init()
save('empty',benchmark)
for(let i=0;i<88;i++){
 const q=architectureQuote(benchmark,{x:8+i%12*3,y:-34-3*Math.floor(i/12),kind:i<76?'hangar':'base'})
 assert.equal(q.err,'')
 installArchitecture(benchmark,q.pieces)
}
assert.equal(benchmark.buildings.length,1000)
assert.ok(!benchmark.buildings.some(p=>p.broken))
save('town1000',benchmark)
const cameras=name=>[name,{focus:[24,-51,1.3],az:.54,alt:.615,dist:76},'']
save('town-perf',{empty:cameras('empty'),thousand:cameras('town1000')})

