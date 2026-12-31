import assert from 'node:assert/strict'
import {init,restorePower,command,advanceTicks,quote,request,railPreview,future,tripEstimate} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {selectedRovers,firstChoices,firstSteps,rightOrder,flowGuide} from '../src/surface-orders.mjs'
import {planToken,plans,planStatus} from '../src/build-plans.mjs'
import {estimates} from '../src/timing.mjs'
import {inside,rectangle} from '../src/gestures.mjs'
import {tripNote} from '../src/rover-readout.mjs'
import {loadMission} from '../src/save.mjs'
import {dock} from '../src/realism.mjs'

const start=()=>fieldLaunch(init({...presets.standard,realism:{preset:'intro'}}))
const order=(w,kind,append=false,p={})=>command(w,'field',[0,{kind,...p},append],0)
const point={x:-1,y:-5},jp=(e,j)=>j,copy=w=>JSON.parse(JSON.stringify(w))
const ui={D:jp,duration:String,button:(k,v)=>k+v,name:String}
{
 const old=start()
 delete old.operator;delete old.completions;old.v=36
 const {source,world}=loadMission(k=>k==='lrfs36.world'?JSON.stringify(old):null)
 assert.equal(source,36)
 assert.deepEqual(copy(world),{...copy(old),v:40,operator:{seen:{},spoken:[],pending:[]},completions:[]})
}
{
 const w=start(),r=w.rovers[0],before=copy(w)
 const u={first:true,rover:0}
 const hints=()=>firstSteps(w,u,{...ui,beginner:true})
 assert.doesNotMatch(firstSteps(w,u,ui),/firstHaul/)
 assert.match(hints(),/rover:0ローバーを選ぶ/)
 u.mode='drive'
 assert.match(hints(),/collect前へ/)
 u.sent=[true]
 assert.doesNotMatch(hints(),/collect前へ/)
 delete u.sent
 assert.match(firstSteps({...w,rovers:[{...r,load:200}]},u,{...ui,beginner:true}),/unload投入口/)
 const first=firstChoices(w,0,jp)
 assert.ok(first.length<=3&&first.some(o=>o.id==='rover0'))
 assert.match(flowGuide(w,0,ui),/砂を掘る.*ホッパー.*ふるい.*焼き固める.*フレーム/)
 assert.equal(rightOrder(w,0,point).kind,'dig')
 assert.equal(rightOrder(w,0,{kind:'equipment',id:'dock'}).kind,'charge')
 assert.equal(rightOrder(w,0,{kind:'equipment',id:'hopper'}).kind,'unload')
 assert.equal(rightOrder(w,0,{kind:'equipment',id:'generator'}),undefined)
 const prediction=tripEstimate(w,r,point)
 assert.ok(prediction.seconds>prediction.outSeconds&&prediction.outSeconds>0)
 assert.match(tripNote(w,0,point,jp),/Wh.*復路.*\n片道 .* m · .* s/)
 assert.deepEqual(copy(w),before)
 assert.equal(order(w,'unload'),'noSoil')
 assert.equal(order(w,'dig',false,{x:-4,y:0}),'pavedCut')
 assert.equal(order(w,'dig',false,point),'')
 assert.equal(order(w,'unload',true),'')
 assert.equal(order(w,'move',true,{x:1,y:-7}),'')
 const seq=r.queue[1].seq
 assert.equal(order(w,'cancel',false,{seq}),'')
 assert.equal(order(w,'cancel',false,{seq}),'missing')
 assert.equal(r.queue.length,1)
 advanceTicks(w,350)
 assert.ok(r.load>0&&r.load<200&&r.operation==='cut')
 assert.doesNotMatch(hints(),/unload投入口/)
 const other=restorePower(copy(w))
 advanceTicks(w,1200)
 for(const dt of [33,611,556])advanceTicks(other,dt)
 assert.deepEqual(copy(w),copy(other))
 assert.equal(w.raw,200)
 assert.equal(r.load,0)
 assert.ok(!r.lift&&!r.queue&&!r.fieldTask&&!r.tipping&&w.terrain.rev)
 assert.equal(firstChoices(w,0,jp)[0].id,'sieve')
 assert.doesNotMatch(hints(),/firstHaul/)
 assert.equal(command(w,'configure',['sieve',1,'all']),'')
 advanceTicks(w,30*5000)
 assert.equal(firstChoices(w,0,jp)[0].id,'build')
}
{
 const w=start(),r=w.rovers[0]
 assert.equal(order(w,'dig',false,{x:-1,y:-6}),'')
 assert.equal(order(w,'unload',true),'')
 advanceTicks(w,240)
 assert.ok(r.fieldTask.cut&&r.load)
 w.policy.rover0={rank:1,when:'off'};w.span=null
 const fine=restorePower(copy(w))
 for(let i=0;i<1350;i++)advanceTicks(fine,1)
 advanceTicks(w,1350)
 assert.deepEqual(copy(fine),copy(w))
 assert.equal(r.operation,'cut')
 w.policy.rover0.when='all';w.span=null
 advanceTicks(w,1500)
 assert.equal(w.raw,200)
}
{
 const w=fieldLaunch(init({tier:'heavy',items:{rover:2,reactor:1,battery:1,sieve:1}}))
 const [r,other]=w.rovers
 Object.assign(other,dock,{hold:0})
 r.load=100
 assert.equal(order(w,'unload'),'')
 assert.equal(order(w,'move',true,point),'')
 advanceTicks(w,90)
 assert.equal(r.orderError,'blocked')
 assert.equal(r.queue[0].kind,'move')
 assert.equal(r.load,100)
}
{
 const w=start(),r=w.rovers[0]
 r.kwh=.7
 assert.equal(order(w,'charge'),'')
 assert.equal(order(w,'move',true,point),'')
 advanceTicks(w,900)
 assert.ok(r.chargeOrder&&r.queue.length&&!r.goal)
 advanceTicks(w,150000)
 assert.ok(!r.chargeOrder&&!r.queue&&!r.goal&&Math.hypot(r.x-point.x,r.y-point.y)<.08)
}
{
 const w=fieldLaunch(init({tier:'heavy',items:{rover:2,reactor:1,battery:1}}))
 w.rovers[1].kwh=0
 assert.deepEqual(rightOrder(w,0,{kind:'rover',id:1}),{kind:'rescue',target:1})
 assert.equal(order(w,'rescue',false,{target:1}),'')
 assert.equal(w.maintenance.queue[0].action,'jump')
 assert.equal(command(w,'stop',[],0),'')
 assert.equal(w.maintenance.queue.length,0)
 Object.assign(w.rovers[1],{x:1,y:-6,kwh:.01,hold:0})
 assert.equal(order(w,'rescue',false,{target:1}),'')
 assert.equal(order(w,'move',true,point),'')
 advanceTicks(w,30,[1,0,0])
 assert.equal(w.rovers[0].service,'maintenance')
 assert.equal(w.rovers[0].queue.length,1)
 const box=rectangle({x:100,y:30},{x:15,y:12})
 assert.ok(inside(box,48,16)&&!inside(box,3,30))
 assert.deepEqual(selectedRovers({mode:'base',rover:1}),[])
 assert.deepEqual(selectedRovers({mode:'drive',group:[1,0]}),[1,0])
}
{
 const w=start()
 w.feed=100
 assert.equal(railPreview(w,quote(w,0,0)),'connected')
 assert.equal(request(w,0),'')
 assert.equal(plans(w).length,1)
 const j=w.jobs[0]
 assert.equal(planStatus(w,estimates(w),ui)[0].token[4],j.dest.id)
 assert.equal(command(w,'cancelPlan',planToken(j)),'')
 assert.equal(w.feed,100)
 assert.equal(request(w,0),'')
 assert.equal(command(w,'cancelPlan',planToken(j)),'missing')
 advanceTicks(w,300000,undefined,()=>w.jobs[0].phase==='out'&&w.jobs[0].s>.3)
 assert.equal(w.jobs[0].phase,'out')
 assert.equal(command(w,'cancelPlan',planToken(w.jobs[0])),'')
 assert.equal(w.feed,70)
 advanceTicks(w,9000)
 assert.equal(w.feed,100)
 assert.equal(w.jobs.length,0)
 assert.equal(w.cells.length,1)
 // A physically supported end behind an installed machine. No open rail.
 const anchor={x:1,y:0,z:1.18,h:1,k:'belt',id:27,cost:30}
 w.cells.push(anchor)
 const args=[27,0,1,'',0,'frame',false,'']
 const q=quote(future(w),27,0,1,'','frame',false,'',true)
 assert.equal(railPreview(w,q),'gap')
 assert.equal(command(w,'waitRail',args),'')
 assert.equal(w.feed,100)
 assert.equal(w.jobs.length,0)
 advanceTicks(w,500)
 const resumed=restorePower(copy(w))
 assert.equal(plans(resumed).length,1)
 assert.equal(command(resumed,'cancelPlan',planToken(resumed.railPlans[0])),'')
 assert.equal(plans(resumed).length,0)
 anchor.k=''
 assert.equal(command(w,'retryPlan',planToken(w.railPlans[0])),'')
 assert.equal(w.jobs.length,1)
 assert.equal(w.feed,70)
}
console.log('PASS 42 field orders, replay, energy, shared gestures, guide, support, pending rail plans and physical recall')
