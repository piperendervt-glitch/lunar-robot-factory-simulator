// A relay failure during excavation strands the line's own cargo. The
// player can send only the remaining loose material back with collector 01.
import assert from 'node:assert/strict'
import {advanceTicks,dock,executeCommand,init,restorePower,step} from '../src/sim.mjs'
import {townDraft,townEditor} from '../src/town-ui.mjs'

const w=init()
w.free=true;w.feed=400
Object.assign(w.equipment,{driver:1,earthDock:1,earthBorer:1,seal:2,ebm:1})
Object.assign(w.metal.stock,{motor:1,relayFe:1,cable:1,fiber:1,plate:200,radiator:1})
const cmd=(a,cmd,...args)=>executeCommand(a,{cmd,args})
const copy=a=>restorePower(JSON.parse(JSON.stringify(a)))
function wait(test,seconds=100000){
 advanceTicks(w,seconds*30,undefined,()=>test()||w.rovers[0].stalled)
 assert.ok(test(),String(test))
}
assert.equal(cmd(w,'line','rope',[dock,{x:-5,y:-3.6}],{}),'')
wait(()=>!w.lineWork)
const l=w.lines[0]
assert.ok(l.ready)
// A separate earlier shipment is still aboard. The hopper has room for
// up to 320 kg more before the next transfer from the cutter.
Object.assign(l.carts[0],{load:50,ore:10,fe:14})
Object.assign(l.hopper,{kg:80,ice:0,ore:10,fe:14})
const p={...townDraft('pod',-3,-7),method:'cut',shell:'iron',outlet:l.id,mm:1}
assert.equal(cmd(w,'town',p),'')
const j=w.lineWork,r=w.rovers[0]
const switchToSkip=(a,id=j.id)=>cmd(a,'dispatchLine',l.id,'skip',id)
const cargo={kg:l.hopper.kg,load:l.carts[0].load}
l.fault='relay'
assert.equal(switchToSkip(w),'busy')
l.fault=''
wait(()=>j.phase==='excavate')
const reserve=copy(w)
reserve.lines[0].fault='relay'
assert.equal(switchToSkip(reserve),'')
advanceTicks(reserve,1800)
assert.equal(reserve.lineWork.phase,'excavate')
assert.equal(reserve.lineWork.sent,0,'backfill is reserved at the site')
wait(()=>j.phase==='excavate'&&j.excavated-j.dig.back>=285)
assert.equal(switchToSkip(w),'busy','an intact idle line cannot be reassigned')
const pending=j.excavated-j.dig.back-j.sent
assert.ok(pending>280&&pending<320)
l.fault='relay'
assert.equal(cmd(w,'configure','sieve',1,'off'),'')
const {siteKWh,excavated,sent,wear}=j,before=w.raw
advanceTicks(w,3600)
assert.equal(j.outlet,l.id)
assert.equal(j.excavated,excavated)
assert.equal(j.siteKWh,siteKWh)
assert.equal(switchToSkip(w,j.id+1),'busy','an old command cannot change another job')
const ui={D:(en,ja)=>ja,ja:true,button:(id,name)=>id+' '+name,duration:String}
assert.match(townEditor(w,p,ui).html,/輸送線が故障.*dispatchLine:\d+:skip:\d+ 残りのずりを採掘ローバー 01 で搬出/)
const a=copy(w),start=w.t
for(const b of [w,a]){
 assert.equal(switchToSkip(b),'')
 assert.equal(switchToSkip(b),'busy')
 assert.equal(b.lineWork.outlet,0)
 assert.equal(b.lineWork.phase,'fillSkip')
 assert.equal(b.rovers[0].load,j.builderKg)
 assert.equal(b.raw,before)
}
assert.doesNotMatch(townEditor(w,p,ui).html,/残りのずりを採掘ローバー/)
const unpowered=copy(w)
assert.equal(cmd(unpowered,'configure','rover0',1,'off'),'')
advanceTicks(unpowered,1800)
assert.equal(unpowered.rovers[0].load,j.builderKg)
assert.equal(unpowered.raw,before)
// A parked vehicle in the intake must still block access. The full
// material bin stays on 01 until unloading is physically possible.
const occupied=copy(w)
const parked=init().rovers[0]
occupied.rovers.push({...parked,...dock,standby:true})
advanceTicks(occupied,1800)
assert.equal(occupied.raw,before)
assert.equal(occupied.rovers[0].load,200)
assert.equal(occupied.lineWork.phase,'muck')
wait(()=>r.muck>0,60)
assert.equal(r.muck,140)
assert.equal(r.load,200)
assert.equal(w.raw,before,'no teleport to the intake')
{
 // All four stands become occupied while 01 unloads the first skip.
 // A retry without an available stand must not resume work at the dock.
 const blocked=copy(w),v=blocked.rovers[0],task=blocked.lineWork
 advanceTicks(blocked,5400,undefined,()=>!v.goal)
 assert.equal(task.phase,'muck')
 assert.equal(v.muck,140)
 assert.ok(Math.hypot(v.x-dock.x,v.y-dock.y)<.1)
 for(const [dx,dy] of [[0,2],[2,0],[-2,0],[0,-2]]){
  blocked.rovers.push({...parked,x:p.x+dx,y:p.y+dy,standby:true})
 }
 advanceTicks(blocked,600,undefined,()=>v.stalled)
 assert.equal(v.stalled,true)
 assert.equal(task.phase,'resumeDig')
 assert.equal(blocked.raw,before+140)
 const resumed=copy(blocked)
 for(const world of [blocked,resumed]){
  const driver=world.rovers[0],job=world.lineWork
  assert.equal(cmd(world,'retry'),'')
  advanceTicks(world,600)
  assert.equal(driver.stalled,true)
  assert.equal(driver.load,job.builderKg)
  assert.equal(job.phase,'resumeDig')
  assert.equal(job.sent,sent+140)
  assert.equal(world.raw,before+140)
  assert.equal(job.siteKWh,siteKWh)
  assert.equal(cmd(world,'target',1,'point',null,{x:1,y:-4.5}),'')
  advanceTicks(world,1800,undefined,()=>!world.rovers[1].goal)
  assert.ok(!world.rovers[1].stalled&&!world.rovers[1].goal)
  assert.equal(cmd(world,'retry'),'')
  advanceTicks(world,5400,undefined,()=>driver.muck>0||driver.stalled)
  assert.ok(!driver.stalled)
  assert.equal(driver.muck,140)
  assert.ok(Math.hypot(driver.x-p.x,driver.y-p.y)<=2.12)
  assert.equal(world.raw,before+140)
 }
 assert.deepEqual(copy(blocked),copy(resumed))
}
const b=copy(w)
for(const n of [1,2,3]){
 wait(()=>j.hauls===n&&j.phase==='resumeDig',180)
 if(n===1){
  // A second collector reaches the selected stand after 01 leaves the
  // intake. On explicit retry 01 can use another side of the same bay.
  const traffic=copy(w),v=traffic.rovers[0],job=traffic.lineWork
  const {x,y}=v.goal
  traffic.rovers.push({...parked,x,y,standby:true})
  advanceTicks(traffic,5400,undefined,()=>v.stalled)
  assert.equal(v.stalled?.id,-5)
  assert.equal(v.load,job.builderKg)
  assert.equal(job.phase,'resumeDig')
  assert.equal(cmd(traffic,'retry'),'')
  assert.ok(v.goal&&Math.hypot(v.goal.x-x,v.goal.y-y)>1,'retry selects an available stand')
  advanceTicks(traffic,5400,undefined,()=>v.muck>0||v.stalled)
  assert.ok(!v.stalled)
  assert.equal(v.muck,140)
  assert.equal(traffic.raw,before+140)
 }
 assert.equal(r.load,j.builderKg)
 assert.equal(j.sent-sent,n===3?pending:n*140)
 assert.equal(w.raw-before,j.sent-sent)
 assert.equal(l.hopper.kg,cargo.kg)
 assert.equal(l.carts[0].load,cargo.load)
 assert.equal(l.fault,'relay')
 assert.equal(j.siteKWh,siteKWh)
 assert.equal(j.excavated,excavated)
 assert.equal(j.wear,wear)
}
assert.ok(w.kwh>a.kwh)
for(let ticks=Math.round((w.t-start)*30);ticks>0;ticks--)step(a)
advanceTicks(b,Math.round((w.t-b.t)*30))
for(const next of [a,b])for(const key of ['t','kwh','raw','rovers','lineWork','lines'])assert.deepEqual(next[key],w[key])
wait(()=>j.excavated>excavated,180)
assert.ok(j.siteKWh>siteKWh&&j.wear>wear)
