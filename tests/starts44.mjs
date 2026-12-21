// Exercise the actual title payloads. Each branch starts by loading a new
// copy, so a trial cannot change the next branch's stock, clock or heat.
import assert from 'node:assert/strict'
import {startWorld,starts,arrivals} from '../src/starts/index.mjs'
import {advanceTicks,command} from '../src/sim.mjs'
import {shotPlan} from '../src/driver.mjs'
import {driverPanel} from '../src/driver-ui.mjs'
import {products} from '../src/ryugu-surface.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'

const ui={ja:true,D:(en,ja)=>ja,button:(id,title,css,off)=>off?'':id,credits:String,duration:String}
const issue=(w,cmd,...args)=>assert.equal(command(w,cmd,args),'',JSON.stringify([cmd,...args]))
function until(w,done){
 advanceTicks(w,DAY*30,undefined,()=>done()||!!w.tip)
 assert.ok(done()&&!w.tip,String(done))
}
function forecast(w,params){
 const q=shotPlan(w,params)
 assert.equal(q.err,'')
 assert.equal(q.structure.first,null)
 assert.equal(q.structure.rows.length,7)
 assert.equal(q.structure.stress,Math.max(...q.structure.rows.map(row=>row.stress)))
 assert.ok(q.structure.stress>0&&q.structure.stress<=1)
 const html=driverPanel(w,params,ui)
 assert.doesNotMatch(html,/壊れる見込み|破損・修理が必要|限界超過/)
 assert.ok(html.includes('shot:fire'))
 return q
}
function trial(w){
 const {driver:d,feed}=w,shots=d.shots
 issue(w,'driver','fire',{})
 assert.equal(w.feed,feed-10)
 until(w,()=>!d.shot)
 assert.equal(d.shots,shots+1)
 assert.equal(d.last.target,'test')
 assert.equal(d.last.onBucket,10)
 assert.equal(d.last.phase,'return')
 assert.equal(d.last.failure,false)
 assert.equal(d.last.structure.first,null)
 assert.equal(d.bucket,10)
 assert.equal(w.feed,feed)
 assert.ok(!d.lost&&!d.failures?.length&&d.sections.every(s=>!s.broken))
 return d.last.structure.stress
}
function orbit(w,saved){
 const {driver:d,feed}=w,received=d.received,id=d.shots+1
 // 30 g is the captive-test setting. At 1680 m/s it cannot fit on this
 // 700 m track. Check that limit separately from the real saved shot.
 const slow={...saved,g:30}
 const length=shotPlan(w,slow).total
 assert.ok(length>d.length)
 assert.equal(command(w,'driver',['fire',slow]),'length')
 assert.equal(w.feed,feed)
 assert.ok(shotPlan(w,saved).receiverKg>=saved.kg)
 issue(w,'driver','fire',saved)
 until(w,()=>!d.shot&&d.result?.id===id)
 assert.ok(d.result.caught&&d.result.target==='orbit'&&!d.last.failure)
 assert.equal(d.received,received+saved.kg)
 assert.equal(w.feed,feed-saved.kg)
 assert.equal(d.bucket,10)
 assert.ok(!d.lost&&!d.failures?.length&&d.sections.every(s=>!s.broken))
 return {requiredAt30g:length,received:d.received-received,actualOrbit:d.last.structure.stress}
}
function dispatch(w){
 issue(w,'ryugu','launch',{route:'lander',g:90,gear:true,mirror:true,brace:false,reserve:60,day:1447,days:354})
 assert.equal(w.ryugu.route,'lander')
 assert.equal(w.ryugu.phase,'preparing')
 assert.ok(w.port.work)
 return {launch:w.ryugu.phase}
}
function processSample(w,id){
 const report=()=>w.ryuguReport.mission.surface
 assert.equal(w.ryugu.route,id==='arrival'?'lander':'earth')
 assert.equal(w.ryugu.surface.phase,'hover')
 assert.equal(report().phase,'hover')
 const orders=[{action:'touch',speed:.02},{action:'grip',id:691},{action:'mine',kg:20},
  {action:'seal'},{action:'heat',temperature:900,seconds:DAY,watts:0}]
 issue(w,'ryugu','plan',{orders})
 until(w,()=>report().results.at(-1)?.action==='heat')
 const s=report()
 assert.equal(s.phase,'fixed')
 assert.deepEqual(s.results.map(a=>a.action),orders.map(a=>a.action))
 assert.ok(s.results.every(a=>!a.reason))
 assert.equal(s.cargo,products(18).cargo)
 return {route:w.ryugu.route,phase:s.phase,sample:s.cargo}
}

const points=[...starts,...arrivals]
assert.deepEqual(points.map(p=>p.id),['advanced','ready','arrival','direct'])
for(const {id,day} of points){
 const w=await startWorld(id),d=w.driver
 assert.equal(day,Math.floor(w.t/DAY))
 assert.equal(w.v,38)
 assert.ok(!w.accounts.adjusted&&!d.legacyRisk)
 assert.equal(d.length,700)
 assert.ok(d.sections.every(s=>!s.broken))
 const supports=d.sections.map(s=>s.supports)
 assert.deepEqual(supports,Array(7).fill(2))
 const {target,key,kg,speed,g}=d.last
 const saved={target,key,kg,speed,g}
 assert.deepEqual(saved,{target:'orbit',key:'feed',kg:5,speed:1680,g:260})
 const orbitPlan=forecast(w,saved),testPlan=forecast(w,{})
 assert.deepEqual([testPlan.target,testPlan.key,testPlan.kg,testPlan.speed,testPlan.g],['test','feed',10,120,30])
 const summary={id,days:w.t/DAY,credits:w.credits,contracts:Object.keys(w.accounts.paid).length,
  feed:w.feed,ice:w.ice,supports,orbit:orbitPlan.structure.stress,test:testPlan.structure.stress}
 summary.actualTest=trial(w)
 const other=await startWorld(id)
 const result=id==='advanced'?orbit(other,saved):id==='ready'?dispatch(other):processSample(other,id)
 if(id==='arrival'||id==='direct'){
  // The first shot is safe at the title time. The final, high pier still
  // experiences real thermal compression as the lunar surface warms.
  const later=await startWorld(id)
  advanceTicks(later,8*3600*30)
  assert.equal(shotPlan(later).structure.first,null)
  advanceTicks(later,3600*30)
  const risk=shotPlan(later).structure.first
  assert.equal(risk.at,600)
  assert.equal(risk.phase,'dead')
  assert.equal(risk.mode,'buckling')
  assert.match(driverPanel(later,{},ui),/壊れる見込み/)
  assert.ok(later.driver.sections.every(s=>!s.broken))
 }
 if(process.argv[1]?.endsWith('starts44.mjs'))console.log(JSON.stringify({...summary,...result}))
}
console.log('PASS 44 four title starts, support loads, trial returns, orbital capture, launch order and both Ryugu samples')
