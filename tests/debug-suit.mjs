import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {init,advanceTicks,command,SAVE_VERSION} from '../src/sim.mjs'
import {starts,trials,arrivals,startWorld} from '../src/starts/index.mjs'
import {debugStarts,debugWorld} from '../src/debug-suit.mjs'
import {evaStatus,evaHazards} from '../src/eva.mjs'
import {stepSite,machinery} from '../src/eva-walk.mjs'
import {ground,excavate} from '../src/terrain.mjs'
import {writeMission,loadMission} from '../src/save.mjs'
import {missionText} from '../src/save-text.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
const order=(w,...args)=>assert.equal(command(w,'eva',args),'')
const empty=()=>init({tier:'heavy',items:{},realism:{residents:false,charged:true}})
const list=debugStarts((en,ja)=>ja)
assert.deepEqual(list.map(a=>a.id).sort(),[...starts,...trials,...arrivals].map(a=>a.id).sort())
for(const {id,name} of list){
 const w=await debugWorld(id),e=w.crew.eva
 assert.ok(name&&e.unlimited&&e.suited&&e.phase==='outside',id)
 const p=stepSite(w,e,e.x,e.y)
 assert.ok(p&&!p.machine&&p.z===e.z,id)
 assert.equal(evaStatus(w).minutes,0)
 assert.equal(evaStatus(w).remaining,Infinity)
 const wearer=w.crew.people.find(p=>p.id===e.person)
 order(w,'move',{x:0,y:1})
 advanceTicks(w,30)
 near(w.crew.eva.y-e.y,.9)
 if(wearer)assert.equal(w.crew.people.find(p=>p.id===e.person).fatigue,wearer.fatigue)
}

// Empty cargo, no operator, not even a lock. Both file formats, then open
// the world at the recorded foot position with no held stick carried over.
{
 const base=empty(),original=JSON.stringify(base),w=await debugWorld(base)
 assert.equal(JSON.stringify(base),original)
 assert.equal(w.crew.people.length+w.crew.suits+w.habitats.length+w.rovers.length+w.cells.length,0)
 for(const data of [original,gzipSync(original)])assert.deepEqual((await debugWorld(new Blob([data]))).crew.eva,w.crew.eva)
 await assert.rejects(debugWorld(new Blob(['{}'])))
 for(const work of ['inspect','assign','replace','return','pickup','rise','calibrate','patch','sample','prepare'])
  assert.notEqual(command(w,'eva',[work]),'')
 assert.notEqual(command(w,'eva',['speed',7]),'')
 const {x,y}=w.crew.eva
 order(w,'speed',3)
 order(w,'move',{x:0,y:1})
 advanceTicks(w,30)
 near(w.crew.eva.y-y,2.7)
 const replay=await debugWorld(new Blob([gzipSync(JSON.stringify(w))]))
 assert.equal(replay.t,w.t)
 assert.equal(replay.crew.eva.x,x)
 assert.equal(replay.crew.eva.y,w.crew.eva.y)
 assert.deepEqual(replay.crew.eva.move,{x:0,y:0})
 order(w,'stop')
 order(w,'speed',1)
 near(evaStatus(w).speed,.9)

 const before=structuredClone(w.crew.eva)
 const seconds=12*3600
 assert.equal(advanceTicks(w,30*seconds),30*seconds)
 assert.equal(w.t,seconds+1)
 const e=w.crew.eva
 assert.deepEqual(e.suit,before.suit)
 assert.equal(e.fallen,false)
 assert.equal(e.exertion+e.strain,0)
 assert.deepEqual(evaHazards(w),[])
 assert.deepEqual(w.crew.warnings,[])
 assert.equal(JSON.stringify(base),original)
}

// Follow excavated soil without stumbling, crossing a steep slope even at
// triple speed. The same small foot placements still stop at a wall.
for(const kind of ['soil','wall','rover','tipped']){
 const w=await debugWorld(kind==='rover'?init({tier:'heavy',items:{rover:1}}):empty())
 const e=w.crew.eva,{x,y,z}=e
 if(kind==='soil'){
  excavate(w,{x,y},110,.3)
  assert.ok(z-ground(x,y,w)>.26)
 }else if(kind==='wall')w.buildings.push({kind:'wall',x,y:y+2,z,level:0,rot:0})
 else if(kind==='rover'){
  Object.assign(w.rovers[0],{x,y:y+1.15,v:-.1})
  assert.equal(machinery(w,{x,y:y+.2,z}),'moving')
  e.collision=w.t
 }else w.tip={x:0,y:0,z:0,nx:0,ny:1,angle:1,rest:true}
 order(w,'speed',3)
 order(w,'move',{x:0,y:1})
 advanceTicks(w,30)
 const a=w.crew.eva
 if(kind==='wall')assert.ok(a.y>y+.7&&a.y<=y+.76+.03)
 else if(kind==='rover')assert.ok(a.y>y&&Math.hypot(a.x-w.rovers[0].x,a.y-w.rovers[0].y)>=1.02)
 else near(a.y-y,2.7)
 assert.ok(!a.fallen&&!a.suit.damage&&a.drop==null)
 assert.deepEqual(evaHazards(w),[])
}

// The ordinary, unmarked trial after six seconds of walking. These values
// were recorded before adding the developer branch on Node 24.
{
 const w=await startWorld('moonwalk'),original=JSON.stringify(w)
 const copy=await debugWorld(w)
 assert.equal(JSON.stringify(w),original)
 order(w,'move',{x:0,y:1})
 advanceTicks(w,180)
 const e=w.crew.eva
 near(e.y,-15.598071095809257)
 near(e.z,.21743599009492684)
 near(e.distance,11.912708004744612)
 near(e.suit.oxygen,1.1680877777777758)
 near(e.suit.kwh,1.1033346296296145)
 near(e.suit.water,3.724729866666499)
 near(e.exertion,.008241435185185157)
 assert.equal(evaStatus(w).minutes,8)
 assert.equal(w.v,40)
 assert.equal(SAVE_VERSION,40)
 assert.equal(command(w,'eva',['speed',3]),'invalid')
 let saved
 const store=value=>{saved=value}
 writeMission(store,w)
 assert.ok(!saved.includes('"unlimited"'))
 const normal=saved
 assert.throws(()=>writeMission(store,copy),/Developer/)
 assert.throws(()=>missionText(copy,{}),/Developer/)
 assert.equal(saved,normal)
 const slot=text=>loadMission(key=>key==='lrfs40.world'?text:null)
 assert.ok(!slot(JSON.stringify(copy)).world)
 assert.deepEqual(slot(saved).world.crew.eva,e)
}
console.log('PASS 66 · all developer starts, 12 h suit, collision limits and ordinary EVA')
