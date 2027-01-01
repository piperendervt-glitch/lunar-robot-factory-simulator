import assert from 'node:assert/strict'
import {fieldLaunch} from '../src/field.mjs'
import {advanceTicks,command,init} from '../src/sim.mjs'
import {markAutoStart} from '../src/auto-access.mjs'
import {autoPlan} from '../src/auto-plan.mjs'
import {loadMission,matchesSave} from '../src/save.mjs'
import {missionText} from '../src/save-text.mjs'
import {projectTransfer,startAutoProject,startProject,projectFrame,advanceProject} from '../src/future-project.mjs'
import {handoffHint,projectImage,projectDesk,workSite} from '../src/project-ui.mjs'

// Begin with the actual manifest, and stop inside a solver interval. A
// transfer must not be undone by the next tick or by the save round trip.
const w=markAutoStart(fieldLaunch(init()))
assert.equal(command(w,'autoBase',[true]),'')
const early=structuredClone(w)
advanceTicks(w,35*3600*30+1)
const {target}=autoPlan(w)
assert.equal(w.autoBase.reason,'ready')
assert.equal(projectTransfer(w),target)
assert.equal(projectTransfer(w,early),0)
assert.equal(projectTransfer(early,w),0)
for(const change of [{autoBaseEligible:false},{challenge:{}},{autoBase:{enabled:false,reason:'ready'}},
 {autoBase:{enabled:true,reason:'reserve'}},{radio:{queue:[{}]}},{uplink:[{}]}])
 assert.equal(projectTransfer({...w,...change}),0)
for(const change of [{feed:0},{packedFeed:w.feed},{jobs:[{}]},{assembly:true},{progress:.4},{rovers:w.rovers.slice(0,1)}]){
 assert.equal(projectTransfer({...w,...change},w),0)
 assert.equal(projectTransfer(w,{...w,...change}),0)
}
for(const D of [(en,ja)=>ja,en=>en]){
 const hint=handoffHint(target,D)
 assert.ok(hint.includes(target+' kg')&&hint.includes('38 t'))
 assert.ok(hint.includes(D('Follow works','工事を追う')))
}

// A rejected save leaves the workshop intact and does not keep retrying.
const denied=structuredClone(w),before=denied.feed,span=denied.span
assert.equal(startAutoProject(denied,denied,()=>false),false)
assert.equal(denied.feed,before)
assert.equal(denied.span,span)
assert.ok(!denied.project&&!denied.autoBase.enabled)
assert.equal(projectTransfer(denied),0)
const manual=structuredClone(w)
assert.equal(startProject(manual),null)
assert.equal(manual.feed,before)
assert.equal(projectTransfer(manual),0)

// Drive the real desk with a mock display and a clock for the countdown.
// The automatic handoff opens on a fixed overview. Tracking is opt-in.
const initial=structuredClone(w)
const globals=['__QA__','document','requestAnimationFrame','performance']
const prior=globals.map(key=>Object.getOwnPropertyDescriptor(globalThis,key))
try{
 let now=0,frame
 const elements=new Map(),panel={
  remove(){},setPointerCapture(){},
  querySelector(key){
   if(!elements.has(key))elements.set(key,{querySelectorAll:()=>[],classList:{toggle(){}},setAttribute(k,v){this[k]=v}})
   return elements.get(key)
  }
 }
 globalThis.__QA__=false
 globalThis.document={createElement:()=>panel,hidden:false}
 globalThis.performance={now:()=>now}
 globalThis.requestAnimationFrame=fn=>fn(now+=250)
 const screen={preload(){},*prepare(u){frame=u},draw(){}}
 const desk=projectDesk({D:en=>en,button:()=>''},{excursion:()=>screen},{append(){}},
  {open(){},close(){}},{save:()=>true,back:e=>{if(e)throw e}})
 const following=()=>panel.querySelector('[data-key="project:follow"]')['aria-pressed']==='true'
 await desk.open(initial,{},'standard',{kg:target,report:initial,allowed:()=>true})
 assert.ok(desk.entered&&!following())
 assert.equal(initial.project.view,1)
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
 await desk.open(manual,{},'standard')
 assert.ok(desk.entered&&!following())
 assert.equal(manual.project.view,0)
 desk.stop()
}finally{
 globals.forEach((key,i)=>{
  if(prior[i])Object.defineProperty(globalThis,key,prior[i])
  else delete globalThis[key]
 })
}

// Only locally sifted stock can move. Shipments for other jobs stay put.
const packed={...structuredClone(w),packedFeed:before-target}
assert.ok(startAutoProject(packed,packed,()=>true))
assert.equal(packed.feed,packed.packedFeed)
const save=(world,pack)=>missionText(world,{operator:world.operator,completions:world.completions,pack})
let receipt
assert.ok(startAutoProject(w,w,()=>{receipt=save(w,false);return true}))
assert.ok(matchesSave(receipt,w))
assert.equal(w.feed,before-target)
assert.deepEqual(w.project,{months:0,plan:'standard',transferKg:target})
assert.ok(!w.autoBase.enabled)
assert.equal(startAutoProject(w,w,()=>assert.fail('Duplicate transfer')),false)
const resumed=loadMission(()=>receipt).world
assert.deepEqual(resumed.project,w.project)
assert.equal(startProject(resumed,'priority'),null)
assert.equal(resumed.project.plan,'standard')
assert.equal(command(resumed,'autoBase',[true]),'lock')
advanceTicks(resumed,575)
assert.equal(resumed.feed,w.feed)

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
 if(month===67){
  const text=save(resumed,true),copy=loadMission(()=>text).world
  assert.deepEqual(copy.project,resumed.project)
  assert.deepEqual(projectFrame(copy),frame)
  assert.equal(copy.feed,w.feed)
  assert.equal(projectTransfer(copy),0)
 }
 advanceProject(resumed)
}
assert.equal(resumed.feed,w.feed)
console.log('auto-project ok')
