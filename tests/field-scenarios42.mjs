// Edge cases for orders received while another controller is running.
import assert from 'node:assert/strict'
import {advanceTicks,command,init,restorePower,request} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {STRIDE} from '../src/terrain.mjs'
import {cutIssue} from '../src/field-orders.mjs'
import {flowGuide} from '../src/surface-orders.mjs'
import {planToken} from '../src/build-plans.mjs'

const start=(preset='intro',radio=false)=>fieldLaunch(init({...presets.standard,realism:{preset,radio}}))
const send=(w,kind,shift=false)=>command(w,'field',[0,{kind,x:-1,y:-6},shift],0)
const copy=x=>JSON.parse(JSON.stringify(x))
{
 const w=start()
 const guide=flowGuide(w,0,{D:(e,j)=>j,button:(id,s)=>id+s},[{id:'builder1'},{id:'sieve',state:'稼働中'}])
 assert.match(guide,/稼働中.*焼結材.*where:builder1/)
 w.feed=90
 const link={x:1,y:0,z:1.18,h:1,id:20,k:'belt',cost:30}
 w.cells.push(link,{x:2,y:0,z:1.18,h:1,id:21,k:'',cost:30})
 const args=[21,0,1,'film',0,'frame',false,'']
 assert.equal(command(w,'waitRail',args),'')
 assert.equal(w.railPlans[0].k,'film')
 assert.equal(command(w,'waitRail',args),'taken')
 assert.equal(command(w,'cancelPlan',planToken(w.railPlans[0])),'')
 assert.equal(command(w,'waitRail',[21,0,1,'',0,'frame',false,'']),'')
 link.k=''
 assert.equal(request(w,21),'')
 assert.equal(w.railPlans.length,0)
}
{
 const w=start(),r=w.rovers[0]
 // A test trench ahead of the rover leaves the bin partially empty at 6 m.
 for(let i=-22;i<=-11;i++)for(let j=-160;j<-71;j++)w.terrain.dz[i+STRIDE*j]=-.6
 w.terrain.rev++
 assert.equal(send(w,'dig'),'')
 assert.equal(send(w,'unload',true),'')
 advanceTicks(w,240)
 assert.ok(r.fieldTask.cut)
 advanceTicks(w,1,[0,-1,0])
 assert.ok(r.fieldTask.cut&&r.queue[0].kind==='unload')
 const origin={...r.fieldTask.cut}
 advanceTicks(w,600,undefined,()=>!r.lowered)
 assert.ok(Math.hypot(r.x-origin.x,r.y-origin.y)>=6&&r.lift>0&&r.load>0&&r.load<200)
 advanceTicks(w,1000)
 assert.equal(r.load,0)
 assert.ok(w.raw>0&&w.raw<200)
}
{
 const w=start()
 w.winter??={towers:[]}
 const tower={x:7,y:-12}
 w.winter.towers.push(tower)
 assert.equal(cutIssue(w,0,tower),'pavedCut')
}
for(const [preset,radio] of [['intro',false],['standard',false],['standard',true]]){
 const w=start(preset,radio)
 assert.equal(send(w,'dig'),'')
 assert.equal(send(w,'unload',true),'')
 advanceTicks(w,15)
 if(preset==='standard')assert.ok(!w.rovers[0].goal)
 const restored=restorePower(copy(w))
 advanceTicks(w,2985)
 for(const n of [41,1744,1200])advanceTicks(restored,n)
 assert.deepEqual(copy(w.rovers),copy(restored.rovers))
 assert.equal(w.raw,restored.raw)
 assert.deepEqual(copy(w.history),copy(restored.history))
}
{
 const w=start('standard')
 assert.equal(send(w,'move'),'')
 advanceTicks(w,100)
 const r=w.rovers[0]
 assert.ok(r.fieldTask&&r.goal)
 r.stalled=r.goal;r.goal=r.path=null
 assert.equal(command(w,'retry',[],0),'')
 assert.ok(r.stalled&&!r.goal&&w.uplink.at(-1).cmd==='retry')
 advanceTicks(w,60)
 assert.ok(r.goal&&!r.stalled)
}
console.log('PASS 42 short load, steering, equipment clearance, delayed retry and command receipt across saves')
