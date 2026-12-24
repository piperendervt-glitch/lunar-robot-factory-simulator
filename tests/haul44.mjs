import assert from 'node:assert/strict'
import {cask} from '../src/driver-load.mjs'
import {init,command,advanceTicks,plan,chassis,restorePower} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {advanced33} from './advanced33.mjs'
import {footprint} from '../src/supply.mjs'
import {collectorFree} from '../src/line-build.mjs'
import {watchWork} from '../src/completions.mjs'
import {stopReason,playbackOptions} from '../src/playback.mjs'
import {workList,workSummary} from '../src/completion-ui.mjs'
import {notices} from '../src/dispatch-ui.mjs'
import {blockedWork} from '../src/route-report.mjs'

const day=86400
function issue(w,cmd,args,rover){
 assert.equal(command(w,cmd,args,rover),'',JSON.stringify([cmd,args,rover]))
}
function until(w,seconds,done){
 if(!done())advanceTicks(w,seconds*30,undefined,()=>done()||w.tip||w.rovers[0].stalled)
 assert.ok(!w.tip&&done(),JSON.stringify({t:w.t,waiting:String(done),phase:w.lineWork?.phase,trip:w.lineWork?.trip,
  rover:w.rovers[0].stalled,incident:w.history.at(-1)}))
}

// Independent closest point on the entire chord, including the two
// off-grid ends. Sampling only the vertices misses the old large pod.
function clearance(a,b,l){
 const dx=b.x-a.x,dy=b.y-a.y
 const t=Math.max(0,Math.min(1,((l.x-a.x)*dx+(l.y-a.y)*dy)/(dx*dx+dy*dy||1)))
 return Math.hypot(a.x+dx*t-l.x,a.y+dy*t-l.y)-footprint(l.tier)-.53
}
function checkPath(start,path,end,l){
 assert.ok(path?.length)
 let a=start,diagonal=false
 for(const b of [...path,end]){
  if(a.x!==b.x&&a.y!==b.y)diagonal=true
  assert.ok(clearance(a,b,l)>=.25-1e-12,JSON.stringify({tier:l.tier,a,b,gap:clearance(a,b,l)}))
  a=b
 }
 assert.ok(diagonal)
}
for(const tier of ['small','medium','large']){
 const w=fieldLaunch(init())
 issue(w,'order',[tier,{feed:10},null,{x:2,y:-19}])
 until(w,4*day,()=>!w.order)
 const l=w.landers[0]
 assert.equal(l.tier,tier)
 const start={x:6,y:-18}
 // Same approach on the base grid and with a goal beyond its south edge.
 for(const end of [{x:-5,y:-25},{x:-5,y:-27}])checkPath(start,plan(w,start,end),end,l)
 if(tier==='large')assert.ok(clearance({x:5.5,y:-20},{x:3,y:-22.5},l)<0)
}

// Rover 02 parks on the route after 01 has departed. An open destination
// allows an automatic detour. The two wheelbases never overlap.
{
 const w=fieldLaunch(init({tier:'heavy',items:{reactor:1,battery:1,rover:2}}))
 const [r,b]=w.rovers,end={x:.5,y:-14}
 issue(w,'target',[0,'point',null,end],0)
 issue(w,'target',[1,'point',null,{x:.5,y:-8}],1)
 const planned=r.planned
 advanceTicks(w,90*30,undefined,()=>{
  assert.ok(Math.hypot(r.x-b.x,r.y-b.y)>=chassis)
  return !r.goal
 })
 assert.ok(r.planned>planned&&!r.stalled&&!r.goal&&Math.hypot(r.x-end.x,r.y-end.y)<.08)
}

// Occupy the unloading stop itself after the arm has loaded the drill.
// Check both receipt of the incident and conservation of the load.
{
 const w=fieldLaunch(init({tier:'heavy',items:{reactor:1,battery:1,rover:2,rails:1,builder:1,earthBorer:1}}))
 const [r,b]=w.rovers,watcher=watchWork(w)
 issue(w,'town',[{kind:'probe',x:3,y:-12}])
 until(w,60,()=>w.lineWork.phase==='unload')
 const load=r.load
 assert.ok(load>w.lineWork.builderKg)
 issue(w,'target',[1,'point',null,{x:r.goal.x,y:r.goal.y}],1)
 until(w,100,()=>!!r.stalled)
 assert.equal(w.lineWork.phase,'unload')
 assert.equal(r.load,load)
 watcher.step(w)
 const alarm=watcher.rows.find(a=>a.type==='stalled')
 assert.ok(alarm?.alarm)
 assert.equal(alarm.where,'rover:0')
 assert.equal(alarm.detail,'rover')
 assert.equal(alarm.obstacle,1)
 assert.equal(alarm.x,r.x)
 assert.equal(alarm.y,r.y)
 const ui={D:(_,ja)=>ja,button:(k,title)=>k+' '+title,elapsed:String,txt:String,credits:String}
 for(const html of [workList(w,watcher.rows,ui),workSummary(w,watcher.rows,ui),notices(w,[],ui),blockedWork(w,ui.D,ui.button)]){
  for(const text of ['ローバー 01','ローバー 02','X '+r.x.toFixed(2),'Y '+r.y.toFixed(2)])assert.ok(html.includes(text),html)
 }
 assert.equal(stopReason(['stalled']),undefined)
 assert.equal(stopReason(['stalled'],playbackOptions({blocked:false})),'stalled')
 let fastTicks=0
 advanceTicks(w,120*30,undefined,(_,fast)=>{if(fast)fastTicks++})
 assert.equal(fastTicks,0)
 assert.equal(r.watts,60)
 assert.equal(r.v,0)
 assert.equal(r.w,0)
 assert.equal(r.load,load)
 watcher.step(w)
 assert.equal(alarm.count,1)
 // Resume a save, drive clear under manual control and retry with the
 // second rover still parked. The arm must use another side of the site.
 const manual=restorePower(JSON.parse(JSON.stringify(w))),truck=manual.rovers[0]
 advanceTicks(manual,4*30,[-1,0])
 advanceTicks(manual,3*30)
 assert.ok(truck.x<r.x-1)
 assert.equal(truck.load,load)
 assert.equal(truck.lineBuilder,r.lineBuilder)
 assert.deepEqual(truck.stalled,r.stalled)
 assert.equal(manual.lineWork.phase,'unload')
 issue(manual,'retry',[],0)
 until(manual,1600,()=>!manual.lineWork)
 assert.equal(manual.bores.length,1)
 assert.equal(truck.load,0)
 assert.ok(!truck.stalled)
 // The original branch instead clears the obstacle and retries in place.
 issue(w,'target',[1,'point',null,{x:7,y:-11}],1)
 advanceTicks(w,60*30,undefined,()=>!b.goal)
 assert.ok(!b.goal&&!b.stalled)
 issue(w,'retry',[],0)
 until(w,1600,()=>!w.lineWork)
 assert.equal(w.bores.length,1)
 assert.equal(r.load,0)
 assert.ok(!r.stalled)
}

// Reproduce the old title route with actual orders. No stock injection,
// steering overrides, relocation, alternate touchdown or fabricated damage.
{
 const w=advanced33(),r=w.rovers[0],d=w.driver
 const shot={target:'test',key:'feed',kg:10,speed:120,g:30}
 const build={work:'repair',at:0,supports:2}
 const kit={coilKit:10,pulser:1,rotorBank:1,driverHead:1}
 const shots=d.shots
 issue(w,'driver',['fire',shot])
 until(w,day,()=>!d.shot)
 assert.equal(d.sections[0].broken.mode,'slide')
 assert.equal(d.sections[0].broken.at,0)
 assert.equal(d.bucket,0)
 assert.equal(d.lost,10)
 assert.equal(command(w,'driver',['build',build]),'stock')
 const index=w.landers.length
 issue(w,'order',['large',kit])
 assert.deepEqual([w.order.x,w.order.y],[2,-19])
 until(w,4*day,()=>!w.order)
 const l=w.landers[index]
 assert.deepEqual(l.items,kit)
 until(w,day,()=>Object.entries(kit).every(([k,n])=>w.equipment[k]===n)&&collectorFree(w))
 assert.ok(!Object.values(l.items).some(Boolean))
 issue(w,'driver',['build',build])
 until(w,day,()=>w.lineWork.phase==='unload')
 assert.equal(w.lineWork.trip,1)
 assert.equal(r.load,99+w.lineWork.builderKg)
 checkPath(r,r.path,r.goal,l)
 until(w,15*day,()=>!d.job&&!w.lineWork&&collectorFree(w))
 assert.equal(d.sections[0].supports,2)
 assert.ok(!d.sections[0].broken)
 assert.equal(command(w,'driver',['fire',shot]),'bucket')
 // The 78 kg lunar builder and 130 kg replacement cannot share a
 // 200 kg tray. Select the original 60 kg builder for this trip.
 issue(w,'driver',['build',{work:'bucket',bucket:10,who:1}])
 assert.equal(w.equipment.driverHead,0)
 until(w,day,()=>!d.job&&!w.lineWork&&collectorFree(w))
 assert.equal(d.bucket,10)
 const feed=w.feed
 issue(w,'driver',['fire',shot])
 assert.ok(Math.abs(w.feed-(feed-10-cask(10)))<1e-9)
 until(w,day,()=>!d.shot)
 assert.equal(d.shots,shots+2)
 assert.equal(d.failures.length,1)
 assert.ok(!d.last.failure&&d.last.phase==='return')
 assert.equal(d.bucket,10)
 assert.ok(Math.abs(w.feed-(feed-cask(10)))<1e-9)
 assert.equal(d.lost,10)
}
console.log('PASS 44 diagonal clearance, rerouting, idle blocked crew, notice, retry and old advanced repair through bucket return')
