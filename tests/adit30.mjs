// Construction test with stock provided. Operator uses 01, no instant bays.
import assert from 'node:assert/strict'
import {init,advanceTicks,executeCommand,restorePower} from '../src/sim.mjs'
import {townQuote} from '../src/town.mjs'
import {groundReport} from '../src/deep.mjs'
const w=init()
w.free=true;w.feed=6400
Object.assign(w.equipment,{earthBorer:2,earthDock:2,earthLock:1,seal:4,ebm:1})
Object.assign(w.metal.stock,{plate:560,radiator:2,darkGlass:3})
const until=(w,test)=>{
 advanceTicks(w,30*900000,undefined,()=>test(w)||w.rovers[0].stalled)
 assert.ok(test(w),JSON.stringify({t:w.t,job:w.lineWork,r:w.rovers[0]}))
}
const order=plan=>{
 const q=townQuote(w,plan)
 assert.equal(q.err,'',JSON.stringify(q))
 assert.equal(executeCommand(w,{cmd:'town',args:[plan]}),'')
}
const lock={kind:'lock',shell:'iron',mm:2,mode:'mix',method:'adit',x:-2,y:-19,depth:2,support:true}
const pod={...lock,x:-4,kind:'pod',shell:'glass'}
order({kind:'probe',x:lock.x,y:lock.y})
until(w,x=>!x.lineWork)
assert.equal(groundReport(w,lock).source,'trial')
assert.equal(w.equipment.earthBorer,2)
order(lock)
until(w,x=>x.lineWork?.phase==='muck'&&x.lineWork?.hauls===20)
const b=restorePower(JSON.parse(JSON.stringify(w)))
const ticks=6000
for(const c of [b,w]){
 if(c===b){advanceTicks(c,39);advanceTicks(c,ticks-39)}
 else advanceTicks(c,ticks)
}
assert.deepEqual(w.rovers,b.rovers)
assert.deepEqual(w.lineWork,b.lineWork)
assert.equal(w.kwh,b.kwh)
until(w,x=>!x.lineWork)
order(pod)
until(w,x=>!x.lineWork)
const [a,h]=w.habitats
assert.equal(a.entryFace,0)
assert.equal(a.z,h.z)
assert.ok(a.doors[0].to===h.id&&a.bearing>a.roofLoad&&!a.broken&&!h.broken)
assert.ok(a.hauls>120&&h.hauls>120)
assert.equal(w.equipment.earthBorer,0)
assert.equal(w.equipment.seal,0)
for(const c of [a,h])assert.ok(c.siteKWh>0&&c.borerWear>0&&Math.abs(c.muck-c.excavated)<1e-6)
console.log('PASS',w.t,w.kwh,[a,h].map(c=>[c.id,c.hauls,c.siteKWh,c.borerWear,c.depth,c.muck]))
