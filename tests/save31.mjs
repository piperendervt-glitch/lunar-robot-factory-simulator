import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {init,advanceTicks,command,rates,SAVE_VERSION,MIN_SAVE} from '../src/sim.mjs'
import {loadMission,writeMission} from '../src/save.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {STRIDE} from '../src/terrain.mjs'
import {origin} from '../src/contracts.mjs'

const slot=v=>'lrfs'+v+'.world'
const load=(v,data)=>loadMission(key=>key===slot(v)?data:null)
const bytes=w=>JSON.stringify(w)
const current=init()
assert.equal(MIN_SAVE,22)
assert.equal(SAVE_VERSION,40)
function check(v,data){
 const saved=JSON.parse(data)
 assert.equal(saved.v,v)
 const result=load(v,data)
 if(v<22){
  assert.deepEqual(result,{unavailable:v})
  return
 }
 assert.equal(result.source,v)
 const a=result.world
 assert.equal(a.v,SAVE_VERSION)
 if(v<33)assert.equal(a.span,null)
 else assert.deepEqual(a.span,saved.span)
 // Independently convert each signed (east,north) address. Assert every
 // stored sample and track value, including those in historical files.
 if(v<31){
  const address=k=>+k+Math.round(+k/32768)*(STRIDE-32768)
  for(const key of ['dz','pressure','road','passes'])if(saved.terrain[key])
   saved.terrain[key]=Object.fromEntries(Object.entries(saved.terrain[key]).map(([k,h])=>[address(k),h]))
  for(const r of saved.rovers)if(r.lastLane!=null)r.lastLane=address(r.lastLane)
 }
 if(v<32)for(const r of saved.rovers){
  r.spec=current.rovers[0].spec
  r.autoCharge=true;r.kwh??=1.2;r.solar??=0
 }
 if(v<33)for(const r of saved.rovers)r.inside??=293
 for(const key of ['t','seed','credits','feed','kwh','accounts','terrain','rovers','order','landers']){
  assert.deepEqual(a[key],saved[key],slot(v)+' '+key)
 }
 for(const key of ['prices','contracts','service']){
  for(const [k,value] of Object.entries(saved.economy[key]))assert.equal(a.economy[key][k],value)
  for(const k of Object.keys(current.economy[key]))assert.ok(Number.isFinite(a.economy[key][k]),k)
 }
 for(const w of [a,earthDisplay(a)]){
  assert.ok(Number.isFinite(rates(w).gen))
  assert.ok(Number.isFinite(origin(w).share))
 }
 for(const b of [a,a.downlink?.report,...(a.downlink?.queue||[]).map(p=>p.body)])if(b){
  assert.ok(b.crew.people&&b.chipStore.dock&&b.lines&&b.habitats)
  for(const k of Object.keys(current.equipment)){
   assert.ok(Number.isFinite(b.equipment[k])&&Number.isFinite(b.plan.items[k]),k)
   if(b===a)assert.equal(b.equipment[k],saved.equipment[k]??0)
  }
  for(const k of Object.keys(current.metal.stock)){
   assert.ok(Number.isFinite(b.metal.stock[k]),k)
   if(b===a)assert.equal(b.metal.stock[k],saved.metal.stock[k]??0)
  }
 }
 // Re-open at the new version in the middle of an interval. The same
 // number of ticks crosses a weather boundary and an Earth report.
 const b=load(v,data).world
 advanceTicks(a,1811)
 advanceTicks(b,31)
 const c=load(SAVE_VERSION,bytes(b)).world
 advanceTicks(c,1780)
 assert.equal(Math.round(a.t*30),Math.round(saved.t*30)+1811)
 assert.ok([a.t,a.kwh,a.credits,rates(a).draw,rates(earthDisplay(a)).gen].every(Number.isFinite))
 assert.ok(bytes(a)===bytes(c),'save/replay mismatch in v'+v)
}

// Exercise the storage contract even in a source-only checkout.
for(let v=19;v<=SAVE_VERSION;v++){
 const w=init()
 w.v=v
 if(v<25)for(const key of ['buildings','habitats','blueprints','chipStore'])delete w[key]
 if(v<26)delete w.crew
 if(v<24){delete w.lines;delete w.haulDay}
 if(v<23)delete w.metal.stock.relayFe
 if(v<33)w.span={start:-99,end:300}
 if(v===33){
  advanceTicks(w,47)
  for(const k of ['surveyPack','samplePod','rockClaw','launchBrace']){
   delete w.equipment[k];delete w.plan.items[k];delete w.economy.prices[k]
  }
  for(const k of ['ryLaunch','ryArrival','ryGrip','ryWater','ryReturn'])delete w.economy.contracts[k]
  assert.ok(w.span)
  const migrated=load(33,bytes(w)).world
  assert.ok(!migrated.ryugu&&!migrated.ryuguLog)
  const expected=init()
  advanceTicks(expected,47)
  for(const n of [1,1752,1,97]){
   advanceTicks(expected,n);advanceTicks(migrated,n)
   assert.deepEqual(JSON.parse(bytes(migrated)),JSON.parse(bytes(expected)), 'v33 interval continuation')
  }
 }
 check(v,bytes(w))
}
// A pre-seed shop can be halfway through a charge. Loading it neither
// resets its thermal interval nor allocates any additional equipment.
{
 const w=init()
 w.equipment.mre=1
 w.tailings=60
 assert.equal(command(w,'metal',['melt']),'')
 advanceTicks(w,71)
 assert.ok(w.span&&w.metal.job?.stage==='heat'&&w.metal.T>300)
 const previous=bytes({...w,v:39})
 const saved=load(39,previous)
 assert.equal(saved.source,39)
 assert.equal(bytes(saved.world),bytes(w))
 advanceTicks(saved.world,91)
 const restored=load(40,bytes(saved.world))
 assert.equal(restored.source,40)
 advanceTicks(restored.world,73000)
 advanceTicks(w,73091)
 assert.equal(bytes(restored.world),bytes(w))
}
const older=bytes({...current,v:28})
const slots={[slot(28)]:older,[slot(27)]:bytes({...current,v:27})}
const read=()=>loadMission(key=>slots[key])
assert.equal(read().source,28)
slots[slot(29)]='null'
slots['lrfs29.migrated28']='true'
assert.deepEqual(read(),{})
assert.equal(slots[slot(28)],older)
for(const corrupt of ['{',older,'{"v":29}']){
 slots[slot(29)]=corrupt
 assert.deepEqual(read(),{unavailable:29})
}

// Only use the shorter representation when the plain JSON cannot fit.
// Preserve mixed text, surrogate pairs, chunk boundaries and the exact
// numbers in terrain samples. A failed second write leaves the first save.
const large=init()
large.testNote=('着陸 🌘\u0080\u0100\u40ff Aß').repeat(900)
for(let i=1;i<=8000;i++)large.terrain.dz[-i]=-1/i
const raw=bytes(large)
let stored=null,capacity=raw.length
const put=data=>{
 if(data.length>capacity)throw new DOMException('full','QuotaExceededError')
 stored=data
}
writeMission(put,large)
assert.equal(stored,raw)
capacity--
writeMission(put,large)
assert.ok(stored[0]==='~'&&stored.length<capacity)
const packed=stored
// A prior save can already occupy more than 70% of the browser quota.
// Triple codes must coexist with legacy ASCII pairs and escaped UTF-16.
assert.ok(packed.length<raw.length*.45)
assert.ok(/[\u4100-\uc0ff]/.test(packed))
const oldPairs='~'+raw.replace(/[\x00-\x7f]{2}|[^\x00-\x7f]/g,s=>s.length===1?
 '\u0080'+s:String.fromCharCode(256+(s.charCodeAt(0)<<7)+s.charCodeAt(1)))
assert.equal(bytes(load(SAVE_VERSION,oldPairs).world),bytes(load(SAVE_VERSION,raw).world))
assert.equal(bytes(load(SAVE_VERSION,packed).world),bytes(load(SAVE_VERSION,raw).world))
assert.deepEqual(load(SAVE_VERSION,packed.slice(0,-1)),{unavailable:SAVE_VERSION})
assert.deepEqual(load(SAVE_VERSION,'~\u0080'),{unavailable:SAVE_VERSION})
capacity=4
assert.throws(()=>writeMission(put,current),{name:'QuotaExceededError'})
assert.equal(stored,packed)
let attempts=0
assert.throws(()=>writeMission(()=>{attempts++;throw Error('denied')},large),/denied/)
assert.equal(attempts,1)
writeMission(put,null)
assert.equal(stored,'null')

// These world files are local playthrough outputs, not source assets.
const paths=['metal21/beam','glass22/coat','machine23/double','winter24/fuel-end',
 'controls25/intro-align','lines26/grid','town27/empty','crew28/landing','port29/control','deep30/adit-town']
const checked=[]
for(const [index,path] of paths.entries()){
 const file=new URL('../logs/'+path+'.json',import.meta.url),v=19+index
 if(!existsSync(file))continue
 const data=readFileSync(file,'utf8')
 // A rerun of an old scene generator may have replaced the old save.
 if(JSON.parse(data).v!==v)continue
 check(v,data)
 checked.push(v)
}
console.log('PASS save migration v19–40, reset, invalid slot, costs, stock, clock and replay. Historical files:',checked.join(', ')||'none')
