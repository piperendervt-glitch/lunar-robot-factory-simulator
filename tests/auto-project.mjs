import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fieldLaunch} from '../src/field.mjs'
import {advanceTicks,command,init} from '../src/sim.mjs'
import {markAutoStart} from '../src/auto-access.mjs'
import {loadMission,matchesSave} from '../src/save.mjs'
import {missionText} from '../src/save-text.mjs'
import {startProject,projectFrame,advanceProject} from '../src/future-project.mjs'
import {projectCard,projectImage,projectDesk,workSite} from '../src/project-ui.mjs'

// The monthly model has exactly one game entry point, after confirmation.
// Reaching the workshop milestone must never hide the mission.
const game=readFileSync(new URL('../src/game.mjs',import.meta.url),'utf8')
assert.equal(game.match(/constructionDesk\.open\(/g)?.length,1)
assert.match(game,/if\(cmd==='project'&&modal==='menu'.*\)\{[^}]*dialog\('confirm-project'\)/)
assert.match(game,/if\(cmd==='projectStart'&&modal==='confirm-project'.*\)\{[^}]*constructionDesk\.open\(/)
assert.doesNotMatch(game,/canHandoff|handoffProject/)
const launch=markAutoStart(fieldLaunch(init()))
assert.equal(command(launch,'autoBase',[true]),'')
advanceTicks(launch,35*3600*30+1)
assert.ok(launch.autoBase.enabled&&!launch.project)
const before=JSON.stringify(launch)
for(const D of [(en,ja)=>ja,en=>en]){
 const html=projectCard(launch,{D,button:k=>'['+k+']'},'standard')[1]
 assert.ok(html.includes('[projectStart]'))
 assert.ok(html.includes(D('automated work pause','自動進行は一時停止')))
 assert.ok(html.includes(D('stock stays untouched','本編の在庫は使いません')))
}
assert.equal(JSON.stringify(launch),before)

// Drive the real desk with a mock display. Its own clock moves while the
// operator, the stores and the mission clock remain untouched.
const initial=structuredClone(launch)
const globals=['__QA__','document','requestAnimationFrame']
const prior=globals.map(key=>Object.getOwnPropertyDescriptor(globalThis,key))
try{
 let frame
 const screens=[]
 const elements=new Map(),panel={
  remove(){},setPointerCapture(){},
  querySelector(key){
   if(!elements.has(key))elements.set(key,{querySelectorAll:()=>[],classList:{toggle(){}},setAttribute(k,v){this[k]=v}})
   return elements.get(key)
  }
 }
 globalThis.__QA__=false
 globalThis.document={createElement:()=>panel,hidden:false}
 globalThis.requestAnimationFrame=fn=>fn()
 const screen={preload(){},*prepare(u){frame=u},draw(){}}
 const desk=projectDesk({D:en=>en,button:()=>''},{excursion:()=>screen},{append(){}},
  {open(name){screens.push(name)},close(){}},{save:()=>true,back:e=>{if(e)throw e}})
 const following=()=>panel.querySelector('[data-key="project:follow"]')['aria-pressed']==='true'
 desk.tick(.25)
 assert.ok(!desk.active&&!initial.project)
 await desk.open(initial,{},'standard')
 assert.deepEqual(screens,['Long-term construction'])
 assert.ok(!('transferKg' in initial.project))
 assert.ok(desk.entered&&!following())
 assert.equal(initial.project.view,0)
 const overview=frame.camera
 desk.action('step')
 assert.equal(frame.camera,overview)
 desk.action('follow')
 assert.ok(following())
 const pad=frame.camera.target
 assert.notDeepEqual(pad,overview.target)
 for(let i=1;i<65;i++)desk.action('step')
 assert.notDeepEqual(frame.camera.target,pad)
 assert.deepEqual(frame.camera.target,workSite(projectFrame(initial))[2])
 panel.onwheel({target:{closest:()=>null},deltaY:1,preventDefault(){}})
 assert.ok(!following())
 desk.action('follow')
 assert.ok(following())
 panel.onpointerdown({pointerId:1,target:panel,clientX:10,clientY:10})
 panel.onpointermove({pointerId:1,clientX:40,clientY:30})
 assert.ok(!following())
 desk.action('follow')
 desk.action('shot:1')
 assert.ok(!following())
 const selected=frame.camera
 desk.action('step')
 assert.equal(frame.camera,selected)
 desk.stop()
 await desk.open(initial,{},'standard')
 assert.ok(desk.entered&&!following())
 assert.deepEqual(frame.camera,selected)
 desk.stop()
 const {project,...base}=initial
 assert.equal(JSON.stringify(base),before)
 assert.equal(project.months,66)
 const stopped=structuredClone(launch)
 assert.equal(command(stopped,'autoBase',[false]),'')
 await desk.open(stopped,{},'limited')
 assert.ok(desk.entered&&!following())
 assert.equal(stopped.project.plan,'limited')
 desk.stop()
 assert.equal(stopped.autoBase.enabled,false)
 assert.equal(stopped.feed,launch.feed)
}finally{
 globals.forEach((key,i)=>{
  if(prior[i])Object.defineProperty(globalThis,key,prior[i])
  else delete globalThis[key]
 })
}

// Older saves recorded a single 60 kg shipment. Preserve the original
// receipt and the prior deduction, including after project completion.
const save=(world,pack)=>missionText(world,{operator:world.operator,completions:world.completions,pack})
const target=60
const w=structuredClone(launch)
w.feed=5.25
w.span=null
w.autoBase.enabled=false
w.project={months:0,plan:'standard',transferKg:target,view:1,rate:4}
const receipt=save(w,false)
assert.ok(matchesSave(receipt,w))
const resumed=loadMission(()=>receipt).world
assert.deepEqual(resumed.project,w.project)
assert.equal(startProject(resumed,'priority'),null)
assert.equal(resumed.project.plan,'standard')
assert.equal(resumed.feed,w.feed)
assert.equal(command(resumed,'autoBase',[true]),'')
assert.equal(resumed.autoBase.enabled,true)
assert.equal(resumed.feed,w.feed)
const manual=structuredClone(launch)
assert.equal(startProject(manual),null)

// Only extraction is saved on the first shipment. The same load must
// still be carried to the first pad, and its firing is still charged.
const baseline=advanceProject(manual)
const first=advanceProject(resumed)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)
assert.equal(first.moved,baseline.moved)
near(first.dug+target/1000,baseline.dug)
near(first.smelted-baseline.smelted,target*2500/3.6e9*.75/(5.4/.129/3.6))
assert.ok(first.active.some(a=>a.id==='pad'))
assert.equal(first.total,161)
for(let month=1;month<=first.total;month++){
 const frame=projectFrame(resumed)
 if(month>1)assert.equal(frame.moved,frame.dug)
 assert.equal(frame.t,month)
 assert.equal(frame.complete,month===161)
 const [,eye,focus,angle]=workSite(frame)
 assert.ok([...eye,...focus,angle].every(Number.isFinite))
 assert.equal(projectImage(resumed.project,month),frame)
 if(month===67||month===161){
  const text=save(resumed,true),copy=loadMission(()=>text).world
  assert.deepEqual(copy.project,resumed.project)
  assert.deepEqual(projectFrame(copy),frame)
  assert.equal(copy.feed,w.feed)
  assert.ok(copy.autoBase.enabled)
  assert.equal(startProject(copy,'priority'),null)
  assert.deepEqual(copy.project,resumed.project)
  assert.equal(copy.feed,w.feed)
  advanceTicks(copy,30)
  assert.ok(copy.autoBase.enabled)
  assert.equal(copy.project.months,month)
 }
 advanceProject(resumed)
}
assert.equal(resumed.feed,w.feed)
console.log('PASS manual-only project entry, mission isolation and older shipment receipts')
