import assert from 'node:assert/strict'
import {init,advanceTicks,command,dumpPreview,restorePower} from '../src/sim.mjs'
import {fieldLaunch,startPoint,endPoint,lessons,newLesson,instruction} from './legacy-field33.mjs'
import {movingTool} from '../src/machine-duty.mjs'
import {dock} from '../src/realism.mjs'
import {presets} from '../src/manifest.mjs'
import {rule,rates} from '../src/power.mjs'
import {mixer,cues,reportCue} from '../src/sound.mjs'
import {departure} from '../src/departure.mjs'

for(const preset of ['intro','standard','realistic']){
 const w=fieldLaunch(init({...presets.standard,realism:{preset}})),r=w.rovers[0]
 const start={x:r.x,y:r.y,temp:w.temp,store:w.store}
 advanceTicks(w,18000)
 assert.equal(w.t,600)
 assert.ok(w.fieldControl)
 assert.equal(rule(w,'sieve').when,'off')
 assert.equal(r.x,start.x);assert.equal(r.y,start.y)
 assert.ok(!r.load&&!r.goal&&!r.dig&&!w.delivered&&!w.progress&&!w.assembly&&!w.raw&&!w.feed)
 assert.ok(!w.teaching&&!w.order&&!w.jobs.length&&!w.aiAuto&&!r.tipping&&!w.terrain.rev)
 console.log('Idle 600 s',preset,JSON.stringify({start,temp:w.temp,store:w.store,draw:w.draw,gen:w.gen,events:w.events}))
}
{
 const w=fieldLaunch(init()),r=w.rovers[0],lesson=newLesson()
 const u={mode:'base'}
 const step=expected=>{
  const ui={D:(en,ja)=>ja,key:String}
  const msg=instruction(w,u,lesson,ui,dumpPreview(w,r))
  assert.equal(msg.step,expected,msg.action)
  if(expected!==lessons){
   assert.ok(msg.action&&msg.why)
   const en=instruction(w,u,lesson,{D:en=>en,key:String},dumpPreview(w,r))
   for(const t of [msg,en]){
    assert.ok(t.hint&&t.hint!==t.action&&t.hint!==t.why,'Extra guidance at '+expected)
    assert.doesNotMatch(t.hint,/undefined|NaN/)
   }
   assert.notEqual(msg.hint,en.hint)
  }
  lesson.step=msg.step
 }
 function send(op){
  const key=typeof op==='string'?'tool':'target'
  assert.equal(command(w,key,key==='tool'?[0,op]:[0,'point',null,op],0),'')
  advanceTicks(w,3000,undefined,()=>!r.goal&&!movingTool(r))
 }
 step(0);lesson.orbit=true;step(1);lesson.selected=true;step(2);u.mode='drive';step(3)
 send(startPoint);step(4);send('down');step(5)
 assert.equal(command(w,'target',[0,'point',null,endPoint],0),'')
 advanceTicks(w,3000,undefined,()=>r.load>=60)
 assert.ok(r.goal&&r.load>=60)
 step(5)
 assert.match(instruction(w,u,lesson,{D:(en,ja)=>ja,key:String},dumpPreview(w,r)).action,/「停止」/)
 advanceTicks(w,3000,undefined,()=>!r.goal&&!movingTool(r))
 step(6)
 assert.equal(r.load,200);assert.equal(w.raw,0)
 send('up');step(7);send(dock);step(8);send('align');step(9);send('dump');step(10)
 assert.equal(r.load,0);assert.equal(w.raw,200)
 const clock=w.t
 advanceTicks(w,30*600)
 assert.equal(w.feed,0)
 assert.equal(w.raw,200)
 assert.equal(command(w,'configure',['sieve',1,'all']),'')
 step(11)
 const fast=restorePower(JSON.parse(JSON.stringify(w)))
 advanceTicks(fast,30*1200)
 for(let i=0;i<1200;i++)advanceTicks(w,30)
 assert.deepEqual(w,fast)
 assert.ok(Math.abs(w.feed-30)<1e-6)
 console.log('First load',clock,'s, sieve to 30 kg 1200 s, at 1000x 1.2 s requested')
 step(12);u.mode='build';step(13);lesson.face=true;step(14)
 assert.ok(!w.jobs.length)
 assert.equal(command(w,'request',[0,0,1,'',0,'frame',false,'']),'')
 assert.ok(rates(w).print>0)
 lesson.placed=true;step(15);lesson.power=true;step(16);lesson.warp=true;step(16)
 advanceTicks(w,30*12000,undefined,()=>!!w.accounts.paid.frame)
 assert.ok(w.accounts.paid.frame&&w.cells.length>1)
 step(lessons)
}
for(const status of ['failure','power','crewWarning','emptyPack']){
 assert.equal(reportCue(status,'joined'),'warning')
 assert.equal(reportCue(undefined,status),'warning')
}
assert.equal(reportCue('arrival','unload'),'received')
const mix=mixer({music:.3,effects:.2,voice:.1})
mix.volume('effects',.6)
assert.deepEqual(mix.levels,{music:.3,effects:.6,voice:.1})
assert.ok(Object.values(cues).every(([k])=>Object.hasOwn(mix.levels,k)))
for(const ja of [true,false]){
 const panel=(resume,page)=>departure(resume,{D:(en,jp)=>ja?jp:en,button:k=>'['+k+']',ico:()=>''},[],[],page)
 assert.ok(!panel(false).includes('[resume]')&&panel(true).includes('[resume]'))
 assert.ok(panel(false).includes('[liftoff]')&&!panel(false).includes('[planFlight]'))
 assert.ok(panel(false).includes('[homePage:more]')&&panel(false,'more').includes('[planFlight]'))
 assert.ok(panel(false,'more').includes('[homePage]')&&panel(false,'visit').includes('[homePage]'))
 assert.ok(!panel(false).includes('[lang]'))
}
console.log('PASS 33 · no unattended work, lesson triggers and 1× / accelerated equality')
