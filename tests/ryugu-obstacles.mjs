import assert from 'node:assert/strict'
import {init,plan,target,advanceTicks,ground,grade,restorePower} from '../src/sim.mjs'
import {landingSite,pickup} from '../src/supply.mjs'
import {architectureQuote} from '../src/architecture.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {habitatQuote} from '../src/habitat.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {towerQuote} from '../src/ridge.mjs'
import {reactorQuote} from '../src/reactor.mjs'
import {podBlocked,townBlocked} from '../src/town-space.mjs'
import {pilotObstacle} from '../src/actuation.mjs'
import {stepSite} from '../src/eva-walk.mjs'
import {returnClear} from '../src/ryugu.mjs'

const pod={x:-24,y:-38},west={x:-29,y:-38},east={x:-19,y:-38}
function world(){
 const w=init()
 Object.assign(w.rovers[0],west,{a:0})
 w.landing={...pod}
 w.realism.remote=true
 return w
}
const land=w=>{w.ryuguLog={landings:[{...pod,carbon:.162}]}}
{
 const w=world()
 assert.ok(returnClear(w,pod))
 w.crew.eva={...pod,phase:'outside'}
 assert.ok(!returnClear(w,pod))
 w.crew.eva=null
 for(const kind of ['rail','pipe','grid','rope','road']){
  w.lines=[{kind,points:[west,pod,east]}]
  assert.equal(returnClear(w,pod),kind==='road')
 }
 w.lines=[{kind:'pipe',options:{buried:true},points:[west,pod,east]}]
 assert.ok(returnClear(w,pod))
 land(w)
 assert.ok(!returnClear(w,pod))
}
{
 const w=world()
 const sites=()=>[
  architectureQuote(w,{...pod,kind:'base'}),habitatQuote(w,{...pod,kind:'pod',extended:true}),
  lineQuote(w,'road',[west,east]),lineQuote(w,'rope',[west,pod]),
  driverPlan(w,{x:-24,y:-8,az:180}),towerQuote(w,{...pod,height:2}),
  {err:reactorQuote(w,'deploy',pod)}
 ].map(a=>a.err)
 assert.ok(sites().every(err=>err!=='site'))
 assert.ok(landingSite(w,'small',()=>true))
 assert.deepEqual(plan(w,w.rovers[0],east),[east])
 land(w)
 assert.ok(sites().every(err=>err==='site'))
 assert.equal(grade(w,0,{...pod,width:3,height:2,z:0}),'blocked')
 assert.equal(landingSite(w,'small',()=>true),null)
 // A different pad can clear the hull but still put the ramp on the pod.
 w.landing={x:pod.x,y:pod.y-pickup({tier:'large',x:0,y:0}).y}
 assert.equal(landingSite(w,'large',()=>true),null)
 w.landing={...east}
 assert.ok(landingSite(w,'small',()=>true))
 assert.equal(stepSite(w,west,pod.x,pod.y),null)
 const z=ground(pod.x,pod.y,w)
 for(const [dz,hit] of [[.1,true],[.69,true],[.71,false]])
  assert.equal(pilotObstacle(w,{...west,z:z+dz},{...east,z:z+dz},.3,true),hit)
 assert.equal(townBlocked(w,pod.x+.89,pod.y),true)
 assert.equal(townBlocked(w,pod.x+.91,pod.y),false)
 // A rectangular work area crosses the rim even if the centre is outside.
 assert.equal(podBlocked(w,pod.x+2.3,pod.y,0,2,1),true)
 assert.equal(podBlocked(w,pod.x+2.4,pod.y,0,2,1),false)
 assert.equal(podBlocked(w,pod.x+2.3,pod.y+1.3,0,2,1),false)
}
{
 const first=world()
 land(first)
 const w=restorePower(JSON.parse(JSON.stringify(first)))
 const r=w.rovers[0]
 assert.equal(target(w,0,'point',null,pod),false)
 assert.ok(target(w,0,'point',null,east))
 assert.ok(r.path.length>1)
 advanceTicks(w,1200,undefined,()=>{
  assert.ok(Math.hypot(r.x-pod.x,r.y-pod.y)>=.9)
  return !r.goal
 })
 assert.ok(!r.goal&&r.x>pod.x)
 assert.equal(w.ryuguLog.landings[0].carbon,.162)
 assert.equal(w.landers.length,0)
}
{
 // The body arrives after dispatch. The same order now detours from
 // actual contact and reaches the far side without crossing the shell.
 const w=world(),r=w.rovers[0]
 assert.ok(target(w,0,'point',null,east))
 const planned=r.planned
 land(w)
 const check=()=>assert.ok(Math.hypot(r.x-pod.x,r.y-pod.y)>=.9)
 advanceTicks(w,500,undefined,()=>{check();return r.planned>planned})
 assert.ok(r.x<=pod.x-.9&&r.x>pod.x-1)
 assert.ok(r.planned>planned&&r.path.length>1)
 advanceTicks(w,1200,undefined,()=>{check();return !r.goal})
 assert.ok(!r.goal&&!r.stalled&&Math.hypot(r.x-east.x,r.y-east.y)<.67)
}
console.log('PASS sealed return pods block crossing, pad ramps, tools and new construction')
