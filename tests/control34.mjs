import assert from 'node:assert/strict'
import {broadcast,filmLength,playbackTime,cameraTime,speakingAt,cabinSignals} from '../src/flight-edit.mjs'
import {flightFrame,PRELUDE} from '../src/opening.mjs'
import {lines,lessonId,operatorEvents,radioDesk} from '../src/control-voice.mjs'
import {mixer} from '../src/sound.mjs'
import {matchesSave,writeMission} from '../src/save.mjs'
import {pauseMenu,confirmExit,briefing} from '../src/departure.mjs'
import {lessonAction} from './legacy-field33.mjs'
import script from '../src/audio/voice-script.json' with {type:'json'}

assert.equal(script.lines.length,53)
for(const {id,text} of script.lines){
 assert.equal(lines[id][1],text)
 assert.match(lines[id][0],/^[\x20-\x7e’]+$/)
}
for(const short of [false,true]){
 const ids=new Set()
 let last=-1
 for(let i=0;i<filmLength(short)*30;i++){
  const clock=playbackTime(i/30,short)
  assert.ok(clock>last)
  last=clock
  const id=speakingAt(clock,short)
  if(id)ids.add(id)
 }
 assert.deepEqual([...ids],short?['opening-02','opening-06']:broadcast.map(v=>v.id))
}
for(const [i,line] of broadcast.entries()){
 const s=cameraTime(line.at).position
 assert.equal(flightFrame(s,Math.max(0,s-PRELUDE)).phase,['pad','ignition','tli','approach','deorbit','deploy'][i])
 assert.ok(line.until<(broadcast[i+1]?.at??filmLength(false)))
}
for(const [s,thrust,pulse] of [[0,false],[6,true],[22,false,'separation'],[28,true,'fairing'],[40,true],[44,false,'release'],
 [47,false,'attitude'],[52,false],[77,true],[78.5,true,'gear'],[79.9,false,'touchdown'],[80,false,'received']]){
 const intro=Math.max(0,s-PRELUDE),{air,...signals}=cabinSignals(flightFrame(s,intro),intro)
 assert.deepEqual(signals,{thrust,pulse})
 // Exhaust noise needs air: sea level on the pad, none by staging or at the Moon.
 assert.ok(s<7?air>.99:s<20?air>0:air<.001,'air at '+s)
}
{
 const calls=[],sound={say:k=>calls.push(k),silence(){},hold(){}}
 const desk=radioDesk(sound)
 for(let i=0;i<17;i++){
  const t=i*80000
  assert.equal(desk.update(i,t).id,lessonId(i))
  assert.ok(!desk.update(i,t+59999).hint)
  assert.ok(desk.update(i,t+60000).hint)
  desk.input(t+61000)
  assert.ok(!desk.update(i,t+61001).hint)
  assert.equal(calls.length,i+1)
 }
 desk.update(16,1400000,true)
 assert.equal(calls.at(-1),'lesson-17')
 assert.equal(calls.length,17,'Reopening an old step only redisplays its caption')
 desk.hold(true,1400100)
 desk.hold(false,1490100)
 assert.ok(!desk.update(16,1500000).hint)
 // A stage can change while the player selects an assembler in a dialog.
 desk.hold(true,1500000)
 desk.update(15,1560000)
 desk.hold(false,1560000)
 assert.ok(!desk.update(15,1619999).hint)
 assert.ok(desk.update(15,1620000).hint)
}
{
 const sample=operatorEvents(),r={spilled:2}
 const w={accounts:{paid:{}},grid:1,sun:{vis:1},landers:[],rovers:[r],cells:[],t:0}
 const check=(now,...want)=>assert.deepEqual(sample(w,[],now).map(e=>e.type),want)
 check(0)
 w.grid=.8;w.sun.vis=.97;r.tipping={};r.spilled=11
 check(10,'event-power-low','event-night')
 r.spilled=12
 check(20,'event-spill')
 w.grid=1;w.sun.vis=1;r.tipping=null
 check(100)
 w.grid=.5;w.sun.vis=.5;r.spilled=30
 check(1000)
 w.landers.push({})
 w.cells.push({id:4});w.accounts.paid.frame={t:5}
 check(5000,'lesson-done','event-teach','event-supply')
 check(61000)
 w.grid=1;w.sun.vis=1
 check(62000)
 w.grid=0;w.sun.vis=0;r.spilled=40
 check(63000,'event-power-low','event-night','event-spill')
 assert.deepEqual(operatorEvents()(w),[])
 const calls=[],desk=radioDesk({say:id=>calls.push(id),silence(){}})
 delete w.accounts.paid.frame
 desk.observe(w)
 w.accounts.paid.frame={t:6}
 desk.observe(w)
 assert.equal(desk.update(null,0).active,'lesson-done')
 assert.equal(desk.update(null,16000).active,'event-teach')
 assert.deepEqual(calls,['lesson-done','event-teach'])
}
{
 const created=[]
 globalThis.Audio=class{
  constructor(file){this.file=file;created.push(this)}
  play(){this.paused=false;return Promise.resolve()}
  pause(){this.paused=true}
 }
 const sound=mixer({music:.5,voice:.8,effects:.2},{flight:'music',a:'first',b:'second',engine:'engine'})
 sound.start()
 sound.update('flight',null,false,false,{phase:'ignition',thrust:true})
 const [music,engine]=created
 assert.equal(engine.volume,.2*.58)
 sound.say('a')
 assert.equal(music.volume,.24)
 assert.equal(created[2].volume,.8)
 sound.say('b')
 assert.ok(created[2].paused)
 sound.hold(true);assert.ok(created[3].paused)
 sound.hold(false);assert.ok(!created[3].paused)
 sound.volume('music',.25)
 assert.equal(music.volume,.12)
 created[3].onended()
 assert.equal(music.volume,.25)
 sound.say('missing')
 sound.volume('voice',0)
 sound.say('a')
 assert.equal(created.length,4)
 assert.equal(music.volume,.25)
 // At the mission screen the landing engines have shut down.
 sound.update('flight',null,false,false,{phase:'deploy',thrust:false})
 assert.ok(engine.paused)
 sound.update('flight',null,false,false)
 assert.equal(created.length,4)
 assert.ok(!music.paused)
 sound.stop()
 assert.ok(created.every(a=>a.paused))
 delete globalThis.Audio
}
for(const packed of [true,false]){
 let saved
 const w={t:5,events:['power']}
 writeMission(s=>{
  if(packed&&!s.startsWith('~'))throw Object.assign(Error(),{name:'QuotaExceededError'})
  saved=s
 },w)
 assert.ok(matchesSave(saved,w))
 w.events=[]
 assert.ok(!matchesSave(saved,w))
}
{
 const lesson={step:13},u={mode:'build',k:''}
 lessonAction(lesson,'place',null,{...u,k:'mill'})
 lessonAction(lesson,'place',null,{...u,mode:'drive'})
 assert.deepEqual(lesson,{step:13})
 lessonAction(lesson,'place',null,u)
 assert.deepEqual(lesson,{step:13,face:true})
 lesson.step=14
 lessonAction(lesson,'builderStart','0',u)
 assert.ok(lesson.placed)
}
for(const D of [(en,jp)=>jp,en=>en]){
 const ui={D,ico:()=>'',button:(k,text,style,off)=>'['+k+(off?'!':'')+']'+text}
 for(const free of [true,false])for(const k of ['begin','menu'])assert.ok(briefing(ui,free).includes('['+k+']'))
 const menu=pauseMenu(ui,true,false,true)
 for(const k of ['continue','store','load','settings','guide','title','quit'])assert.ok(menu.includes('['+k+']'))
 assert.ok(pauseMenu(ui,false,true,true).includes('[load!]'))
 for(const action of ['load','title','quit']){
  const [,html]=confirmExit(ui,action)
  assert.ok(html.includes('[back]')&&html.includes('[confirm:'+action+']'))
  assert.equal(html.includes('[discard]'),action==='title')
 }
}
console.log('PASS 34 · timeline, 29 subtitles, mission control, ducking, pause menu and save confirmation')
