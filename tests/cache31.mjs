import assert from 'node:assert/strict'
import {init,rates,balance,LEGS} from '../src/sim.mjs'
import {architectureQuote,installArchitecture,checkBay} from '../src/architecture.mjs'
import {lunarPanel} from '../src/power.mjs'
import {trackingLight} from '../src/solar.mjs'
import {excavate,tread} from '../src/terrain.mjs'
import {sky} from '../src/physics.mjs'

// The base footprint may reuse a solved pose when a tyre crosses the
// yard. Compare every spring-dependent output against a cold solve.
{
 const w=init(),x=LEGS[0].x,y=1.69
 function settle(){
  const b=balance(w)
  assert.deepEqual(b,balance(structuredClone(w)))
  w.pitch=b.pitch;w.roll=b.roll;w.sink=b.sink
  return b.sink
 }
 const first=settle()
 tread(w,{x:8,y:-7,a:0},1500,.2,.1)
 assert.equal(settle(),first)
 tread(w,{x,y:y-.457,a:0},1500,.2,.1)
 const pressed=settle()
 assert.notEqual(pressed,first)
 excavate(w,{x,y},.1,.3)
 assert.notEqual(settle(),pressed)
 w.water+=1
 settle()
 w.cells[0].h+=.01
 settle()
}

// Compare the warm survey against a completely fresh solution. Both the
// initial offsets and the loads can change without moving any terrain.
{
 const w=init()
 const q=architectureQuote(w,{x:8,y:-12,kind:'hangar'})
 assert.equal(q.err,'')
 installArchitecture(w,q.pieces)
 const check=()=>{
  const cached=checkBay(w,w.buildings)
  const other=structuredClone(w)
  assert.deepEqual(cached,checkBay(other,other.buildings))
  return cached
 }
 const before=check()
 Object.assign(w.rovers[0],{x:8,y:-12,load:28})
 const loaded=check()
 assert.ok(loaded.sink>before.sink)
 tread(w,{x:7,y:-13-.457,a:0},1500,.2,.1)
 const compact=check()
 assert.ok(compact.sink<loaded.sink)
 excavate(w,{x:7,y:-13},.1,.3)
 const dug=check()
 assert.notEqual(dug.sink,compact.sink)
 w.buildings.find(p=>p.kind==='base').feet[0]+=.0001
 assert.notEqual(check().sink,dug.sink)
}

// Panels share only the sampled sky and occluder description. Each panel
// still has its own six rays and its own terrain horizon.
{
 const w=init()
 const a={id:31,x:10,y:0,z:1.06,h:1,k:'pv'}
 const b={...a,id:32,y:6},frame={id:33,x:12,y:0,z:3,h:1,k:''}
 w.cells.push(a,b,frame)
 const sun={...w.sun,x:1,y:0,z:0,vis:1,az:Math.PI/2,el:0}
 function compare(s){
  const r=rates(w,s)
  const other=structuredClone(w)
  for(const c of [a,b]){
   const p=other.cells.find(p=>p.id===c.id)
   assert.deepEqual(r.pv[c.id],lunarPanel(other,p,s))
   assert.equal(r.pv[c.id].light,trackingLight(other,p,s))
  }
  return r.pv[a.id].light
 }
 const first=compare(sun)
 frame.y=3
 assert.ok(compare(sun)>first)
 frame.y=0
 assert.equal(compare(sun),first)
 w.roll=.05
 compare(sun)
 for(const t of [0,300,3600,86400,1700000])compare(sky(t,undefined,w))
}
console.log('PASS repeat soil and illumination samples match cold solutions')
