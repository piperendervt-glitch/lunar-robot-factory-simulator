// The mass driver's loading chain. A conveyor dug in by the crew, a shell
// fired at the base and a builder that puts every pack on the conveyor.
import assert from 'node:assert/strict'
import {init,executeCommand,advanceTicks,restorePower,rates,builderIssue} from '../src/sim.mjs'
import {driverScene,ratedScene} from './driver-scenes.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {shotPlan,driverRate} from '../src/driver.mjs'
import {cask,netFor,feederCount,feederModules,haul,packing} from '../src/driver-load.mjs'
import {driverPanel,driverEditor,driverDraft} from '../src/driver-ui.mjs'
import {E_SINTER} from '../src/physics.mjs'
import {dock} from '../src/realism.mjs'
import {advance,answered,runsOf,start} from '../src/easy.mjs'

const issue=(w,...args)=>executeCommand(w,{cmd:'driver',args})
const ok=(w,...args)=>assert.equal(issue(w,...args),'',JSON.stringify(args))
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const until=(w,test,seconds=400000)=>{
 if(!test())advanceTicks(w,30*seconds,undefined,()=>test()||w.tip)
 assert.ok(test()&&!w.tip,String(test))
}
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,a+' '+b)
const JP={ja:true,D:(en,ja)=>ja,button:()=>'',duration:String,credits:String}
const kit={driverHead:1,coilKit:10,pulser:1,rotorBank:1}
const span=d=>Math.hypot(d.x-dock.x,d.y-dock.y)

near(cask(100),6.4633,1e-3)
near(netFor(100+cask(100)),100)
{
 // Every five metres of conveyor is a crate, a trip and a trench.
 const w=init()
 w.free=true
 Object.assign(w.equipment,kit)
 const p={x:-5,y:-18,supports:2},n=feederCount(p)
 assert.equal(n,4)
 assert.equal(driverPlan(w,p).err,'stock')
 assert.deepEqual(driverPlan(w,p).missing,['feeder'])
 w.equipment.feeder=n
 const q=driverPlan(w,p)
 assert.equal(q.err,'')
 assert.equal(q.parts.feeder,n)
 assert.equal(q.seg.parts.feeder,undefined)
 near(q.kg,1245+42*n)
 assert.equal(q.bays.length,n+1)
 assert.ok(q.bays.slice(0,n).every(b=>b.feeder&&b.seconds>12))
 // A start further out needs more of it, and nothing may stand above it.
 assert.equal(feederCount({x:-5,y:-32}),6)
 const run=feederModules(p)
 near(run.reduce((s,m)=>s+m.length,0),span(p))
 w.buildings.push({x:-4,y:-10,kind:'floor',level:0,rot:0})
 // The run goes round it. Corners cost more trough and the packs take longer.
 {
  const q=driverPlan(w,p),turned={...p,bends:q.line.bends}
  assert.ok(q.line.bends.length&&haul(turned)>haul(p)+.1&&q.err!=='site')
  assert.equal(q.feeders.length,feederCount(turned))
  const path=[dock,...q.line.bends,p]
  for(let i=1;i<path.length;i++)for(let k=0;k<=20;k++){
   const f=k/20,a=path[i-1],b=path[i]
   assert.ok(Math.hypot(a.x+(b.x-a.x)*f+4,a.y+(b.y-a.y)*f+10)>=1.4-1e-9)
  }
  for(const m of q.feeders)near(Math.hypot(m.dx,m.dy),1)
  near(q.feeders.reduce((s,m)=>s+m.length,0),haul(turned))
  assert.ok(driverEditor(w,{...driverDraft(w),options:p,points:[]},JP).html.includes('曲げて障害物を避けます'))
 }
 w.buildings.pop()
 assert.equal(driverPlan(w,p).line.bends,undefined)
 // Nothing gets through to a start that is shut in.
 const wall=Array.from({length:12},(_,i)=>({x:Math.round(-5+4*Math.cos(i*Math.PI/6)),y:Math.round(-18+4*Math.sin(i*Math.PI/6)),kind:'floor',level:0,rot:0}))
 w.buildings.push(...wall)
 assert.equal(driverPlan(w,p).err,'site')
 w.buildings.length-=wall.length
 assert.ok(driverEditor(w,{...driverDraft(w),options:p,points:[]},JP).html.includes('ドックからの地下搬送機'))
 // The lunar option rolls the trough and weaves the belt.
 const local=driverPlan(w,{...p,local:true})
 assert.equal(local.parts.plate-local.seg.parts.plate,36*n)
 assert.equal(local.parts.fiber-local.seg.parts.fiber,3*n)
 ok(w,'build',p)
 const d=w.driver
 assert.deepEqual([d.feeder,d.feeders,w.equipment.feeder],[0,n,0])
 until(w,()=>d.feeder===2)
 assert.equal(d.job.phase,'deliver')
 near(w.lineWork.installed,84)
 const b=copy(w)
 until(w,()=>d.job.phase!=='deliver')
 advanceTicks(b,Math.round((w.t-b.t)*30))
 assert.deepEqual(copy(b),copy(w))
 assert.equal(d.feeder,n)
 near(d.job.stored+d.job.load+d.job.installed,1245)
}
{
 // Fire the shell, load by hand, launch. The cargo and its shell return.
 const w=ratedScene(),d=w.driver,feed=w.feed
 const q=shotPlan(w)
 near(q.kg,10+cask(10))
 assert.equal(q.lifts,1)
 const html=driverPanel(w,{},JP)
 assert.ok(html.includes('積み荷を包む容器')&&html.includes('結合ロボットと地下搬送機'))
 ok(w,'fire',{})
 near(w.feed,feed-10-cask(10))
 const start=w.t
 assert.equal(d.shot.phase,'cask')
 assert.equal(rates(w).print,8)
 assert.ok(driverPanel(w,{},JP).includes('焼結炉で容器を焼成中'))
 until(w,()=>d.shot.phase==='load')
 near(w.t-start,cask(10)*E_SINTER/8000,.05)
 assert.equal(d.shot.who,0)
 assert.ok(rates(w).loads.find(l=>l.id==='builder0').kw>0)
 assert.equal(rates(w).print,0)
 assert.equal(builderIssue(w,0),'busy')
 assert.equal(builderIssue(w,1),'')
 assert.ok(driverPanel(w,{},JP).includes('結合ロボット A が積み込み中'))
 assert.equal(packing(d,d.shot).idle,false)
 until(w,()=>d.shot.elapsed>45)
 assert.equal(packing(d,d.shot).idle,true)
 until(w,()=>d.shot.phase==='charge')
 assert.equal(d.shot.who,undefined)
 assert.equal(builderIssue(w,0),'')
 until(w,()=>!d.shot)
 near(w.feed,feed-cask(10))
 assert.deepEqual(d.casks,[cask(10)])
 // The same load goes straight into the same shell. Another size does not.
 assert.ok(driverPanel(w,{},JP).includes('試射で戻った容器を再使用'))
 ok(w,'fire',{})
 assert.equal(d.shot.phase,'load')
 assert.deepEqual(d.casks,[])
 until(w,()=>!d.shot)
 ok(w,'fire',{kg:8})
 assert.equal(d.shot.phase,'cask')
 assert.deepEqual(d.casks,[cask(10)])
}
{
 // A shell waits for the furnace and a pack waits for an arm. A series
 // keeps going once either is free.
 const w=ratedScene(),d=w.driver
 w.feed=200
 assert.equal(executeCommand(w,{cmd:'request',args:[0,0,.3,'',0]}),'')
 ok(w,'fire',{})
 advanceTicks(w,300)
 assert.ok(w.jobs[0].p>0&&d.shot.elapsed===0)
 assert.ok(driverPanel(w,{},JP).includes('焼結炉が空くのを待機'))
 until(w,()=>d.shot.phase==='load')
 assert.equal(d.shot.who,w.jobs[0]?.who===0?1:0)
 until(w,()=>!d.shot&&!w.jobs.length)
 for(let i=0;i<2;i++)w.lost.push(i)
 assert.equal(issue(w,'fire',{}),'builder')
 w.lost.pop()
 ok(w,'fire',{})
 assert.equal(d.shot.who,1)
 // Lose the arm in the middle of a lift.
 advanceTicks(w,300)
 w.lost.push(1);w.span=null
 advanceTicks(w,30)
 const held=d.shot.elapsed
 advanceTicks(w,3000)
 assert.equal(d.shot.elapsed,held)
 assert.ok(driverPanel(w,{},JP).includes('手が空くのを待機'))
 w.lost=[];w.span=null
 until(w,()=>d.shot?.phase==='charge')
}
{
 // Liquids ride in their tank and a base without a furnace says so.
 const w=driverScene()
 w.oxygen=9;w.equipment.flightCan=1
 assert.equal(shotPlan(w,{target:'surface',key:'oxygen',kg:9}).kg,10)
 w.equipment.furnace=0
 assert.equal(issue(w,'fire',{}),'furnace')
 ok(w,'fire',{target:'surface',key:'oxygen',kg:9})
 assert.equal(w.driver.shot.phase,'load')
 const q=shotPlan(w,{target:'surface',kg:100})
 const r=driverRate(w,w.driver,q,8)
 near(r.firing,cask(100)*E_SINTER/8000)
}
{
 // An older save has its conveyor, and a series keeps its packed mass.
 const w=ratedScene(),d=w.driver
 delete d.casks
 d.repeat={options:{target:'surface',kg:300},due:1e9}
 const b=copy(w)
 near(b.driver.repeat.options.kg+cask(b.driver.repeat.options.kg),300)
 assert.deepEqual(b.driver.casks,[])
 assert.equal(b.driver.feeders,undefined)
 assert.equal(copy(b).driver.repeat.options.kg,b.driver.repeat.options.kg)
}
{
 // The ready-made job says who is busy with the shot and how it ends.
 const w=ratedScene(),said=new Set(),done=[]
 w.feed=100
 start(w,'shot')
 for(let i=0;i<4000&&!done.length;i++){
  const {events,run,order}=advance(w,w,{helm:null})
  done.push(...events)
  if(run)answered(w,w,run,order,executeCommand(w,{cmd:order.do[0],args:order.do[1]}))
  for(const r of runsOf(w))if(r.say)said.add(r.say[1])
  advanceTicks(w,60)
 }
 assert.ok(done[0]?.ok&&w.driver.tested,JSON.stringify(done))
 for(const k of ['容器を焼いて','荷物を積み込んで','充電して'])assert.ok([...said].some(t=>t.includes(k)),[...said].join())
}
console.log('PASS 61 a dug-in conveyor, fired shells and a builder loading the mass driver')
