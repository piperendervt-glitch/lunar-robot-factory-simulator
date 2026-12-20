import assert from 'node:assert/strict'
import {PRELUDE,flightFrame} from '../src/opening.mjs'
import {cameraTime,playbackTime,filmLength,flightEvent,flightRadio} from '../src/flight-edit.mjs'
import {flightPath,transferPoint} from '../src/flight-chart.mjs'

// Holding a shot indefinitely, even long past nominal broadcast time,
// never announces an event that was not in the submitted frame.
const radio=flightRadio()
for(const t of [0,9,42,59,71,84,100])assert.equal(radio(flightFrame(3.5),t),undefined)
assert.equal(radio(flightFrame(4),101),undefined)
assert.equal(radio(flightFrame(5.2),102),'opening-02')
assert.equal(radio(flightFrame(5.2),105),undefined)
assert.equal(radio(flightFrame(6.5),106),undefined)
for(const s of [3.5,4,5,66,66.9,PRELUDE+3.849,PRELUDE+3.85]){
 assert.equal(flightEvent(flightFrame(s,Math.max(0,s-PRELUDE))),undefined)
}
assert.equal(flightEvent({...flightFrame(40),engine:0}),undefined)
assert.equal(flightEvent({...flightFrame(56),body:'earth'}),undefined)
assert.equal(flightEvent({...flightFrame(PRELUDE,4),altitude:.001}),undefined)
assert.equal(flightEvent({...flightFrame(PRELUDE,4),speed:.1}),undefined)

for(const plan of [{tier:'medium',landed:1280},{tier:'large',landed:1689},{tier:'heavy',landed:4191}]){
 const chart=flightPath(plan)
 assert.equal(flightPath({...plan}),chart)
 assert.ok(chart.path.every((p,i)=>!i||p.time>chart.path[i-1].time))
 assert.ok(chart.descent.every((p,i)=>p.rangeToSite>=0&&(!i||p.rangeToSite<=chart.descent[i-1].rangeToSite)))
 assert.equal(chart.descent.at(-1).rangeToSite,0)
 assert.ok(chart.descent.at(-1).moon<1e-6)
 for(const s of [0,3.5,26.5,51,55,66,69.5,73.5,76,79]){
  const f=flightFrame(s,Math.max(0,s-PRELUDE),plan),p=transferPoint(f)
  const {x,y,time}=chart.path[s*8]
  assert.deepEqual({x,y,time},{x:p.x,y:p.y,time:p.time})
  assert.ok(Math.abs(p[f.body]-f.altitude)<1e-5)
 }
 for(const short of [false,true])for(const fps of [4,30]){
  const say=flightRadio(),events=[]
  let previous
  for(let i=0;i<filmLength(short)*fps;i++){
   const t=i/fps,s=cameraTime(playbackTime(t,short)).position
   const f=flightFrame(s,Math.max(0,s-PRELUDE),plan),id=say(f,t,short)
   if(id&&id!==previous){
    events.push(Number(id.at(-1)))
    assert.equal(id,flightEvent(f))
    if(id==='opening-02')assert.ok(f.altitude>=20&&f.engine===1)
    if(id==='opening-05')assert.ok(f.altitude<100000)
    if(id==='opening-06')assert.equal(f.altitude+f.speed,0)
   }
   previous=id
  }
  assert.deepEqual(events,short?[2,6]:[1,2,3,4,5,6])
 }
}
console.log('PASS 35 · flight voice waits for the submitted event across three launches, frame rates and repeat edits')
