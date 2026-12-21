import assert from 'node:assert/strict'
import {init,command,request,advanceTicks,restorePower,remove} from '../src/sim.mjs'
import {sidings,parkedAt} from '../src/builder-berths.mjs'
import {metalMass,metalQuote} from '../src/metallurgy.mjs'
import {bill} from '../src/machines.mjs'

const w=init()
Object.assign(w.equipment,{mre:1,lathe:1})
w.free=true
for(const [k,q] of Object.entries(bill('lBuilder').input)){
 if(k==='feed')w.feed=1000
 else (k in metalMass?w.metal.stock:w.equipment)[k]=q
}
const until=fn=>{
 advanceTicks(w,30*200000,undefined,fn)
 assert.ok(fn(),JSON.stringify({t:w.t,job:w.jobs[0],tip:w.tip}))
}
assert.equal(metalQuote(w,'lBuilder').err,'')
assert.equal(command(w,'expandBuilders',[true]),'')
assert.equal(metalQuote(w,'lBuilder').err,'slots')
assert.equal(request(w,0,2,1.18),'')
until(()=>!w.jobs.length)
assert.equal(sidings(w).length,1)
assert.equal(command(w,'metal',['lBuilder']),'')
until(()=>w.equipment.builder===3)
const c=parkedAt(w,2)
assert.ok(c)
assert.equal(sidings(w).length,0)
assert.equal(remove(w,c.id),'busy')
assert.equal(w.metal.builders[2].id,'lBuilder')
assert.equal(request(w,0,0,1.18,'',2),'')
until(()=>w.jobs[0]?.phase==='fetch')
const q=restorePower(JSON.parse(JSON.stringify(w)))
until(()=>w.jobs[0]?.phase==='park')
assert.ok(w.jobs[0].fixed)
until(()=>!w.jobs.length)
advanceTicks(q,Math.round((w.t-q.t)*30))
assert.deepEqual(q,w)
assert.equal(w.cells.length,3)
assert.equal(parkedAt(w,2).id,c.id)
assert.ok(!w.tip)
{
 // Removing a bare frame in the introductory world is instantaneous.
 // Even when the next job starts at once, the very next mechanical tick
 // must report the mass change, independently of the caller's step size.
 const frame=w.cells.find(a=>a.id&&a.berth==null)
 const mass=w.growth.samples.at(-1)[4]
 const tick=Math.round(w.t*30)
 assert.equal(remove(w,frame.id),'')
 assert.equal(request(w,0,0,1.18,'',0),'')
 const copy=restorePower(JSON.parse(JSON.stringify(w)))
 advanceTicks(w,300)
 advanceTicks(copy,1)
 advanceTicks(copy,299)
 assert.deepEqual(w,copy)
 assert.equal(w.growth.samples.at(-1)[0],(tick+1)/30)
 assert.ok(Math.abs(w.growth.samples.at(-1)[4]-(mass-frame.cost))<1e-8)
}
console.log('PASS 50 · third builder manufactured, rail berth protected, travel and return replay')
