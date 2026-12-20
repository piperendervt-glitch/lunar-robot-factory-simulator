// Design trade study. The launch includes the standard factory. All options
// in the mechanical catalogue are compared with the same payload and tools.
import assert from 'node:assert/strict'
import {roverModel,roverSpec,roverPreview,roverPresets,roadPoint,controlWatts,DISCHARGE_EFF} from '../src/rover.mjs'
import {presets,firstQuote} from '../src/manifest.mjs'
import {SOIL,MOON,wheel,blade} from '../src/physics.mjs'
import {coldLoad} from '../src/traverse.mjs'
import {options,firmPower} from './rover38-options.mjs'
const rows=[]
let count=0,fit=0
for(const size of ['small','medium','large'])
for(const cap of [100,150,200,250,300])
for(const width of [0,.4,.6,.8])
for(const pmax of [300,500,800])
for(const pack of [.6,1.2,2.4,5.42])
for(const array of options){
 const s=roverSpec({size,cap,width,pmax,pack,...array})
 if(s.cap!==cap)continue
 count++
 if(!width||cap<187.5)continue // carry all eight indivisible reactor crates in turn
 const m=roverModel(s),q=firstQuote('heavy',presets.standard.items,{preset:'intro'},s)
 if(q.errors.length)continue
 fit++
 const asleep=roverPreview(s).dark
 if(asleep<12)continue
 // Also retain the original first-flight requirement from 37. Waiting
 // with the controller on and lamps off is distinct from receiver sleep.
 const awake=1000*m.pack*DISCHARGE_EFF/(controlWatts(m)+coldLoad(80,0,0))
 const firm=firmPower(m)
 if(firm<160)continue // run controller and powered tool without discharging
 const legs=[[0,80,0],[0,20,-.2],[cap,20,.2],[cap,80,0]]
 const drive=legs.reduce((t,[load,d,g])=>t+d/roadPoint(m,m.mass+load,g).speed,0)
 const hold=m.wheels*wheel(m.mass*MOON.g/m.wheels,1,m.D,m.b).H
 const rate=width*m.scoop.d*m.scoop.v*SOIL.rho*Math.min(1,hold/blade(m.scoop.d,width))
 const cycle=drive+cap/rate+4
 const score=cap*43200/cycle/m.mass
 rows.push({s,mass:m.mass,firm,cycle,score,asleep,awake})
}
rows.sort((a,b)=>b.score-a.score)
const first=rows.filter(r=>r.awake>=12)
console.log({count,fit,eligible:rows.length,firstFlight:first.length})
for(const row of rows.slice(0,12))console.log(JSON.stringify(row))
console.log('First flight including 12 h awake, lamps off')
for(const row of first.slice(0,5))console.log(JSON.stringify(row))
assert.deepEqual(first[0].s,roverSpec())

// Check sensitivity to short paths. Each candidate lands on an untouched
// copy of the standard manifest. No edits to stock, sunlight or vehicle state.
if(process.argv.includes('--field')){
 const {init,command,advanceTicks}=await import('../src/sim.mjs')
 const {fieldLaunch}=await import('../src/field.mjs')
 const scores=[]
 for(const [position,{s,mass,awake,asleep}] of rows.entries()){
  const w=fieldLaunch(init({...presets.standard,roverSpec:s})),r=w.rovers[0]
  const leg=(args,done)=>{
   assert.equal(command(w,'target',args,0),'')
   advanceTicks(w,30*600,undefined,()=>done()||r.stalled)
   assert.ok(done()&&!r.stalled,JSON.stringify({s,args,stalled:r.stalled}))
  }
  for(const i of [0,1,0,1,2]){
   leg([0,'rock',w.sites[i].id],()=>!r.goal&&!r.dig)
   assert.equal(r.load,200)
   leg([0,'dock'],()=>!r.goal&&!r.load)
  }
  assert.equal(w.raw,1000)
  scores.push({rank:position+1,mass,t:w.t,delivered:w.raw,score:43200*w.raw/mass/w.t,awake,asleep,s})
 }
 scores.sort((a,b)=>b.score-a.score)
 console.log('Five local deliveries from touchdown, excluding charging after the fifth')
 for(const row of scores)console.log(JSON.stringify(row))
 assert.deepEqual(scores[0].s,roverPresets.near)
}

// Independent 30 Hz drive test on the trade study's artificial course.
// Harvest a real 200 kg from the far end. Keep the same 4 s handling
// allowance, since the fixture has no hopper at its starting point.
if(process.argv.includes('--course')){
 const {init,target,advanceTicks}=await import('../src/sim.mjs')
 const {fieldLaunch}=await import('../src/field.mjs')
 const {ground,STRIDE}=await import('../src/terrain.mjs')
 const start={x:-50,y:-50},end={x:50,y:-50},dz={}
 for(let i=-530;i<=530;i++)for(let j=-530;j<=-470;j++)
  dz[i+j*STRIDE]=-.2*Math.min(20,Math.max(0,i/10-30))-ground(i/10,j/10)
 const scores=[]
 for(const [position,{s,mass,awake,asleep}] of rows.entries()){
  const w=fieldLaunch(init({...presets.standard,roverSpec:s})),r=w.rovers[0]
  Object.assign(w.terrain.dz,dz)
  w.terrain.rev++
  Object.assign(r,start,{a:0})
  Object.assign(w.sites[0],end)
  const leg=(type,id,point)=>{
   assert.ok(target(w,0,type,id,point),'route '+type+' from '+r.x+','+r.y)
   advanceTicks(w,30*600,undefined,()=>r.stalled||!r.goal&&!r.dig&&!r.v&&!r.w)
   assert.ok(!r.stalled&&!r.goal&&!r.dig&&!r.v&&!r.w,JSON.stringify({s,type,x:r.x,y:r.y,stalled:r.stalled}))
  }
  leg('point',null,end)
  assert.ok(Math.hypot(r.x-end.x,r.y-end.y)<.1)
  const arrival=w.t
  leg('rock',w.sites[0].id)
  assert.equal(r.load,200)
  const dig=w.t-arrival
  leg('point',null,start)
  assert.ok(Math.hypot(r.x-start.x,r.y-start.y)<.1)
  const cycle=w.t+4
  scores.push({rank:position+1,mass,arrival,dig,cycle,score:43200*r.load/mass/cycle,awake,asleep,s})
 }
 scores.sort((a,b)=>b.score-a.score)
 console.log('Measured 100 m slope course and excavation plus 4 s handling')
 for(const row of scores)console.log(JSON.stringify(row))
 assert.deepEqual(scores.find(r=>r.awake>=12).s,roverSpec())
}
