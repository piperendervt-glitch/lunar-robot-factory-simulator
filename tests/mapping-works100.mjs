import assert from 'node:assert/strict'
import {command,advanceTicks,restorePower} from '../src/sim.mjs'
import {surveyTrial} from '../src/mapping-trial.mjs'
import {feedPlan,cableFlow,poleSag,faultFeed,laserFlow} from '../src/mapping-feed.mjs'
import {stripPlan,stripReport} from '../src/mapping-strip.mjs'
import {worksPanel,worksOrder} from '../src/mapping-works-ui.mjs'
import {lineEditor} from '../src/line-ui.mjs'
import {cellAt,feel} from '../src/mapping-record.mjs'
import {initEarth,earthDisplay,earthTick} from '../src/earth.mjs'
import {ground} from '../src/terrain.mjs'

const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const clone=w=>JSON.parse(JSON.stringify(w))
const run=(w,seconds)=>advanceTicks(w,Math.round(seconds*30))
const order=(w,a)=>assert.equal(command(w,'mapping',[a]),'')
const w=surveyTrial(),points=[{x:12,y:1},{x:32,y:1}]
const long=[{x:1,y:0},{x:1001,y:0}]
const ja=(en,ja)=>ja,en=en=>en
const button=(k,v)=>'<button data-key="'+k+'">'+v+'</button>'
const desk=(w,kind,D)=>lineEditor(w,{kind,points,options:{}},{D,button,ja:D===ja,duration:String})
const names=['surface','poles','buried']
{
 const p=feedPlan(long,'poles')
 assert.equal(p.poles.length,26)
 close(p.seconds,20000+26*3300+2*(280+600+920)/.1)
 close(p.soil,352.86,.02)
 close(poleSag(40),.3248)
 close(feedPlan(long,'buried').soil,45000)
 close(feedPlan(long,'surface').seconds,20000)
 close(cableFlow(1000,10,'surface').loss,.141)
 close(cableFlow(1000,10,'buried').rise,14.06,.02)
 const bend=stripPlan([{x:0,y:0},{x:25,y:0},{x:25,y:30}],2)
 assert.deepEqual(bend.lanes.map(l=>l.a),[[0,5],[20,0],[30,30],[25,-5]])
 assert.equal(feedPlan([{x:0,y:0},{x:Infinity,y:0}],'surface'),null)
 assert.equal(stripPlan([{x:0,y:0},{x:.4,y:0}],1),undefined)
}
{
 const t=w.mapping.tenders[0]
 run(w,2)
 const energy=t.used,n=w.mapping.stock.length
 order(w,{do:'assemble'})
 assert.equal(w.equipment.carDrive,2)
 assert.equal(w.metal.stock.plate,6)
 assert.equal(command(w,'mapping',[{do:'assemble'}]),'tender')
 run(w,700)
 const copy=clone(w)
 restorePower(copy)
 run(w,1101)
 for(let i=0;i<367;i++)run(copy,3)
 assert.equal(w.mapping.stock.length,n+1)
 assert.deepEqual(w.mapping.stock.at(-1),copy.mapping.stock.at(-1))
 assert.equal(w.mapping.stock.at(-1).kwh,0)
 close(t.used-energy,.124*.5/.95,.00002)
 assert.equal(w.mapping.stock.at(-1).local,3)
}
{
 const report=stripReport(w,points,'road')
 assert.ok(report.unknown>0)
 for(const k of ['grade','cut','fill','rocks'])assert.equal(report[k],null)
 assert.equal(command(w,'mapping',[{do:'feed',method:'poles',points}]),'unknown')
 for(const k of ['road','rail','grid']){
  const a=desk(w,k,ja)
  assert.match(a.html,/未測量/)
  assert.doesNotMatch(a.html,/最大勾配<|切土|最大勾配<\/|地表高/)
  assert.equal(a.preview.length,undefined)
 }
 const action=worksOrder('works:strip:demo',w)
 assert.deepEqual(action.points,points)
 order(w,action)
 run(w,1800)
 const a=w.mapping.areas.at(-1)
 assert.ok(a.t&&a.lanes.every(l=>l.done))
 const q=stripReport(w,points)
 assert.equal(q.unknown,0)
 assert.ok(q.grade<.2)
 for(const p of q.samples)close(p.z,ground(p.x,p.y,w),.0051)
 const altered=clone(w)
 altered.terrain.rough=null
 altered.seed=879
 assert.deepEqual(stripReport(altered,points),q)
 for(const k of ['road','rail','grid']){
  const editor=desk(w,k,en)
  assert.match(editor.html,/Cut \/ fill/)
  close(editor.preview.grade,q.grade)
  assert.doesNotMatch(editor.html,/NaN|undefined|[ぁ-ん一-龠]/)
 }
 console.log('PASS measured route',q.known,'m, grade',q.grade,'coverage',a.known)
}
{
 const x=clone(w)
 x.realism.earthOnly=true
 x.teleop.delay=true
 initEarth(x)
 const at=()=>cellAt(earthDisplay(x),300,120)
 assert.equal(at(),null)
 feel(x,300,120,{by:2})
 x.t+=60
 earthTick(x,{at:1,end:1},0)
 assert.equal(at(),null)
 earthTick(x,{at:1,end:1},10)
 assert.equal(at(),null)
 x.t+=60
 earthTick(x,{at:1,end:1},0)
 assert.equal(at().by,2)
 assert.equal(x.downlink.report.mapping.tenders.length,1)
 assert.equal(x.downlink.report.mapping.stock.length,w.mapping.stock.length)
}
for(const method of names){
 const x=clone(w)
 const a=worksOrder('works:feed:'+x.mapping.areas.at(-1).id+':'+method,x)
 order(x,a)
 const f=x.mapping.feeds[0]
 assert.equal(x.equipment.surveyWire,11)
 assert.equal(x.equipment.wireCart,2)
 const target=x.mapping.pillars[0]
 Object.assign(target,{x:34,y:1,kwh:1,phase:'hold',hold:'idle'})
 if(method==='buried'){
  // Supply the multi-day test from a larger battery bank.
  x.equipment.battery+=12
  x.kwh=500
 }
 run(x,f.seconds*.4)
 assert.ok(!f.ready)
 const y=clone(x)
 restorePower(y)
 const duration=Math.ceil(f.seconds*.6)+400
 run(x,duration)
 for(let t=0;t<duration;t+=73)run(y,Math.min(duration-t,73))
 assert.ok(f.ready,JSON.stringify([method,f.rig,f.why,x.kwh,x.t]))
 assert.equal(f.rig.phase,'park')
 assert.equal(x.equipment.wireCart,3)
 assert.equal(f.posts.length,method==='poles'?2:0)
 close(f.built,20)
 close(f.dug,f.soil)
 assert.ok(f.delivered>0)
 close(f.sent,f.net+f.loss)
 close(f.loss,cableFlow(20,f.sent,method).loss)
 const saved=y.mapping.feeds[0]
 for(const k of ['built','delivered','heat','used','net'])close(f[k],saved[k])
 assert.match(worksPanel(x,ja,true,button),/試しに断線/)
 if(method==='poles'){
  const stock=()=>x.spares+x.mapping.tenders[0].parts
  const before=stock()
  assert.equal(faultFeed(x,f,1),'')
  assert.equal(f.net,0)
  run(x,90)
  assert.ok(f.call)
  assert.equal(x.mapping.tenders[0].job.kind,'line')
  run(x,1500)
  assert.equal(f.repairs,1)
  assert.equal(f.open,false)
  assert.ok(f.net>0)
  close(before-stock(),2)
 }
 console.log('PASS',method,'soil kg',f.dug,'kWh',f.used,'net W',1000*f.net,'repairs',f.repairs)
}
{
 const t=w.mapping.worms[0]
 const q=laserFlow(w,t)
 close(q.input,.2)
 close(q.net,.025)
 close(q.heat,.075)
 assert.ok(laserFlow(w,t,.5).net<q.net)
 order(w,{do:'beam',id:t.id})
 run(w,60)
 close(w.mapping.laser.used,.2/60)
 close(w.mapping.laser.delivered,.025/60,1e-7)
}
console.log('PASS assembly, delayed chart delivery, surveyed corridor, feeder life cycle, outage and optical backup')
