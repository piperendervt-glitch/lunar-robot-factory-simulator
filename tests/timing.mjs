import assert from 'node:assert/strict'
import {init,quote,request,step,advanceTicks,target,grade} from '../src/sim.mjs'
import {estimates,sieveSeconds,digSeconds} from '../src/timing.mjs'
import {mission} from '../src/physics.mjs'

const left=(w,kind)=>estimates(w).active.find(a=>a.kind===kind).seconds
{
 const w=init()
 w.feed=30
 const before=structuredClone(w),q=estimates(w,quote(w,0,0))
 assert.deepEqual(w,before)
 assert.equal(q.print,45e6/8000)
 assert.equal(q.assembly,52.8e6/3500)
 assert.equal(q.flight,Math.ceil(30*mission().touchdown)/30)
 assert.equal(sieveSeconds(200,w),6e6/1500)
 assert.ok(Math.abs(digSeconds(200)-200/20.25)<1e-9)
 assert.equal(request(w,0),'')
 const j=w.jobs[0]
 advanceTicks(w,30*q.print/2)
 assert.ok(Math.abs(left(w,'print')-q.print/2)<1e-8)
 advanceTicks(w,30*q.print/2)
 const ready=w.t
 while(!j.fixed&&w.t-ready<30)step(w)
 assert.ok(Math.abs(q.place-(w.t-ready))<.12,'grip, straight runs, corner and lock match the actual first placement')
 const back=left(w,'return'),placed=w.t
 while(w.jobs.length&&w.t-placed<15)step(w)
 assert.ok(Math.abs(back-(w.t-placed))<.12,'remaining release and return use the empty carriage')
}
{
 // Concurrent work at full power, then with a depleted battery.
 const w=init()
 for(const k of ['belt','coil','fab'])w.cells.push({k})
 Object.assign(w.equipment,{extractor:1,tank:1})
 Object.assign(w,{free:true,assembly:true,progress:.75,raw:200,tailings:40,order:{tier:'small',items:{core:2},left:54321}})
 assert.equal(left(w,'assembly'),13.2e6/3500)
 assert.equal(left(w,'sieve'),4000)
 assert.equal(left(w,'extractor'),40*6e6/4000)
 w.feedIce=true;w.ice=2
 assert.equal(left(w,'extractor'),2*25e6/4000)
 w.store=0
 assert.ok(left(w,'assembly')>13.2e6/3500)
 assert.ok(left(w,'extractor')>2*25e6/4000)
 assert.equal(left(w,'flight'),54321)
}
{
 const w=init(),r=w.rovers[0]
 assert.equal(estimates(w).active.length,0)
 assert.ok(target(w,0))
 const before=structuredClone(w)
 const [trip]=estimates(w).active
 assert.deepEqual(w,before)
 assert.equal(trip.kind,'travel')
 assert.equal(trip.who,0)
 advanceTicks(w,30*10,undefined,()=>!!r.dig)
 assert.ok(r.dig&&Math.abs(trip.seconds-w.t)<1,'level-route estimate for initial trip')
 assert.ok(left(w,'dig')>9)
}
{
 const w=init(),r=w.rovers[0]
 assert.equal(grade(w,0,{x:3,y:-2,width:1.2,height:1.2,z:.03}),'')
 const duration=left(w,'grade')
 // Two northbound 1.2 m strips at 0.15 m/s, plus approach and turns.
 assert.ok(duration>2*1.2/.15)
 advanceTicks(w,30*20)
 assert.ok(r.grade.pass===1&&left(w,'grade')<duration/2)
 advanceTicks(w,30*20,undefined,()=>!r.grade)
 assert.ok(w.events.includes('graded')&&Math.abs(duration-w.t)<3,'two-strip grading estimate')
}
console.log('PASS world-time estimates and simultaneous countdowns')
