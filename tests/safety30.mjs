import assert from 'node:assert/strict'
import {init,advanceTicks,restorePower,executeCommand} from '../src/sim.mjs'
import {finishHabitat,puncture,readiness} from '../src/habitat.mjs'
import {gasPressure,saturation,HAB_DAY} from '../src/habitat-physics.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {crewQuote} from '../src/crew.mjs'
import {reportText,residentPanel} from '../src/resident-ui.mjs'
import {habitatHTML} from '../src/habitat-ui.mjs'
import {recommendations} from '../src/safety.mjs'

const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const ui=ja=>({ja,D:(a,b)=>ja?b:a,button:()=>'',duration:t=>t+' s',elapsed:t=>t+' s'})
function bay(w,x,kind='pod'){
 const h=finishHabitat(w,{x,y:-21,kind,mode:'oxygen',rot:0,extended:true})
 Object.assign(h,{inflate:1,on:true,kw:.2,refill:true,tested:true,sample:true,kelvin:293,o:h.targetO,
  vapour:.45*saturation(h.volume,293)})
 h.pressure=gasPressure(h)
 return h
}
function bench(){
 const w=init()
 w.realism.preset='realistic'
 const h=bay(w,-10)
 Object.assign(w.crew,{food:50,oxygen:60,water:200,arrivals:1,people:[
  {id:1,room:h.id,home:h.id,name:'有峰 凪',role:'運用主任',shift:8,start:0,fatigue:0,dose:0,annual:0,health:'well'}
 ]})
 return w
}
{
 const w=init({tier:'heavy',items:{reactor:1,battery:1,rover:1,spares:1,earthWater:2,tank:1}})
 const rooms=['pod','tunnel','pod','pod','lock'].map((k,i)=>bay(w,2*i-10,k))
 for(const h of rooms){
  const q=architectureQuote(w,{kind:'shield',x:h.x,y:h.y,sand:.5,material:'iron'})
  assert.equal(q.err,'')
  installArchitecture(w,q.pieces)
 }
 Object.assign(w.crew,{food:50,oxygen:60,water:200})
 const check=(count,days)=>readiness(w,{count,days})
 assert.ok(check(2,30).ready)
 // A detached, unfinished store cannot invalidate the established quarters.
 // A different entry lock cannot borrow their space, shielding or tests.
 const twin=copy(w)
 const store=bay(twin,-22)
 Object.assign(store,{tested:false,use:'store',on:false})
 assert.ok(readiness(twin,{count:2,days:30}).ready)
 store.on=true
 assert.ok(readiness(twin,{count:2,days:30}).airDays<check(2,30).airDays)
 const entry=bay(twin,-20,'lock')
 assert.ok(!readiness(twin,{count:2,days:30,lock:entry.id}).town)
 assert.ok(!readiness(twin,{count:2,days:30,lock:entry.id+100}).ready)
 assert.ok(readiness(twin,{count:2,days:30,lock:rooms[4].id}).ready)
 for(const k of ['air','water','food']){
  assert.ok(check(2,30).checks[k])
  assert.equal(check(4,30).checks[k],false)
 }
 assert.equal(check(2,30).projected,check(4,30).projected)
 const long=check(2,31)
 assert.ok(long.long&&long.checks.dose&&!long.checks.shield&&!long.ready)
 // A trial load on the old 2 m canopy does break the joints. A collapsed
 // roof cannot be used to satisfy the new recommendation.
 const trial=init(),pod=bay(trial,-10)
 const roof=architectureQuote(trial,{kind:'shield',x:pod.x,y:pod.y,sand:2,material:'iron'})
 assert.equal(roof.err,'')
 installArchitecture(trial,roof.pieces)
 assert.ok(trial.buildings.some(p=>p.broken&&p.kind==='roof'))
 assert.equal(readiness(trial,{count:2,days:31}).checks.shield,false)
 // The checklist is advisory. Deficient cover does not veto dispatch.
 assert.equal(executeCommand(w,{cmd:'crew',args:['plan',{count:2,days:31,recycle:true}]}),'')
 assert.equal(crewQuote(w).err,'')
 assert.equal(readiness(copy(w)).long,true)
 assert.equal(readiness(w).waterDays,long.waterDays) // Recycling gear has not arrived.
 assert.match(habitatHTML(w,null),/砂 2 m/)
 assert.match(residentPanel(w,'people',ui(true),false),/年間線量/)
 // Inspection fixture. Both excavation methods must use the real depth
 // in the instrument. An underground flag by itself cannot bypass dose.
 for(const h of rooms.filter(h=>h.kind==='pod'))Object.assign(h,{depth:1.5,method:'adit'})
 Object.assign(rooms[0],{method:'cut',use:'refuge'})
 assert.ok(check(2,31).checks.shield&&check(2,31).checks.dose)
 Object.assign(rooms[0],{shell:'iron'})
 for(const key of ['proof','rock','cooling'])assert.equal(check(2,31).checks[key],false)
 for(const h of rooms.filter(h=>h.method))Object.assign(h,{proven:true,cooling:true,support:true})
 for(const key of ['proof','rock','cooling'])assert.equal(check(2,31).checks[key],true)
 rooms[0].depth=.125
 assert.ok(!check(2,31).checks.dose)
 rooms[0].depth=1.5
 assert.ok(check(4,31).checks.space)
 for(const use of ['shop','store']){
  const a=copy(w)
  a.habitats[2].use=use
  assert.ok(!readiness(a,{count:4,days:31}).checks.space)
  assert.equal(executeCommand(a,{cmd:'crew',args:['book']}),'')
  assert.ok(a.crew.flight.people.every(p=>p.home===a.habitats[3].id))
 }
 // Long-stay guidance remains visible in the final week. Remaining food
 // and air use the five days still to run, not the original 31.
 w.crew.ship={arrived:0,until:31*HAB_DAY}
 w.t=26*HAB_DAY
 w.crew.people=[{health:'well'},{health:'well'}]
 assert.ok(readiness(w).long)
 assert.equal(readiness(w).days,5)
}
{
 const w=bench(),h=w.habitats[0]
 h.refill=false
 h.o=16.5*32*h.volume/(8.314*h.kelvin)
 h.pressure=gasPressure(h)
 advanceTicks(w,HAB_DAY*30,undefined,()=>w.crew.reports.length>0)
 const r=w.crew.reports[0],full=reportText(w,r,ui(true))
 assert.equal(r.key,'hypoxia')
 assert.ok(r.since<r.danger&&r.danger<r.t)
 assert.match(full[1],/死亡を確認/)
 assert.match(full[2],/酸素の消費/)
 assert.match(full[3],/補充弁が閉じていた/)
 assert.doesNotMatch(full[3],/予備.*吸着器/) // Not a cause of low oxygen.
 assert.match(full[4],/警報/)
 assert.match(full[5],/補充弁を開き/)
 assert.match(full[6],/再発防止勧告/)
 assert.equal(reportText(w,r,ui(true),true).length,4)
 assert.match(reportText(w,r,ui(false)).join(' '),/The supply valve was closed/)
 const resumed=copy(w)
 resumed.habitats[0].refill=true
 assert.deepEqual(reportText(resumed,resumed.crew.reports[0],ui(true)).slice(0,-1),full.slice(0,-1))
}
{
 const w=bench(),h=w.habitats[0],other=bay(w,-8)
 h.doors[0].open=other.doors[0].open=true
 // A measured deformation precedes the breach. Preserve that signal when
 // it disappears from the active warnings at the moment of collapse.
 Object.assign(other,{method:'adit',damage:.6,depth:1,meanK:145})
 advanceTicks(w,60*30)
 assert.ok(w.crew.warnings.some(a=>a.key==='groundMove'))
 other.broken=true
 puncture(w,other,'collapse')
 w.span=null
 advanceTicks(w,1800*30,undefined,()=>w.crew.reports.length>0)
 const r=w.crew.reports[0]
 assert.deepEqual(r.source,{room:other.id,reason:'collapse'})
 assert.equal(r.room,h.id)
 assert.equal(r.precursor.key,'groundMove')
 assert.ok(r.precursor.t<r.since&&r.since<r.danger)
 assert.equal(recommendations(w,r),false)
 const text=reportText(w,r,ui(true)).join(' ')
 assert.match(text,/地山の崩落/)
 assert.ok(text.includes('#'+other.id))
 assert.match(text,/試掘/)
 assert.match(text,/代替室/)
}
{
 const w=bench(),h=w.habitats[0]
 h.shell='iron'
 const r={room:h.id,key:'depress',source:{room:h.id,reason:'weld'}}
 assert.equal(recommendations(w,r),false)
 h.proven=true
 assert.equal(recommendations(w,r),true)
 const hot={room:h.id,key:'temperature',factors:['cooling']}
 assert.equal(recommendations(w,hot),false)
 h.cooling=true
 assert.equal(recommendations(w,hot),true)
}
console.log('PASS resident checklist, long-stay recommendations, dedicated rooms, narrative and adjacent collapse inquiry')
