import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {localAudio} from '../tools/voice-length.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {init,advanceTicks,restorePower} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {STRIDE} from '../src/terrain.mjs'
import {legacyOperator,lines,radioDesk,voiceIds} from '../src/control-voice.mjs'
import {mixer} from '../src/sound.mjs'
import {predictSlide,slideLabel} from '../src/slide-warning.mjs'
import {notices} from '../src/dispatch-ui.mjs'
import {loadMission} from '../src/save.mjs'

const start=()=>fieldLaunch(init())
const resume=w=>restorePower(JSON.parse(JSON.stringify(w)))
const jp=(_,s)=>s,en=s=>s
assert.deepEqual(voiceIds.filter(id=>id.startsWith('lesson-')),['lesson-12','lesson-14'])
assert.ok(voiceIds.includes('guide-first')&&!voiceIds.includes('guide-slide'))
assert.match(lines['guide-first'][1],/右クリック/)
{
 // Substitute two different existing byte streams in memory. The English
 // test exercises the actual production path lookup without writing audio.
 const paths=[],played=[]
 const {sounds,lengths}=localAudio({},['guide-first','guide-rover','battery-02'],path=>{
  paths.push(path)
  if(path==='src/audio/voice/en/guide-first.ogg')return readFileSync('src/audio/voice/opening-02.ogg')
  if(path==='src/audio/voice/en/battery-02.ogg')return readFileSync('src/audio/voice/battery-02.ogg')
  if(path==='src/audio/voice/guide-rover.ogg')return readFileSync(path)
 })
 assert.deepEqual(paths,['guide-first','guide-rover','battery-02'].flatMap(id=>
  ['src/audio/voice/'+id+'.ogg','src/audio/voice/en/'+id+'.ogg']))
 assert.equal(lengths['en/guide-first'],2.96)
 assert.equal(lengths['guide-rover'],4.8)
 assert.equal(lengths['en/guide-rover'],undefined)
 const original=globalThis.Audio
 globalThis.Audio=class {
  constructor(source){this.source=source}
  play(){played.push(this.source);return Promise.resolve()}
  pause(){this.paused=true}
 }
 try{
  const s=mixer({voice:.7,music:0,effects:0},sounds)
  s.start()
  let lang='en'
  const w=start(),desk=radioDesk(s,true,()=>lang,w.operator)
  desk.introduce('guide-first')
  desk.introduce('guide-rover')
  assert.equal(desk.update(null,0).text[0],lines['guide-first'][0])
  assert.equal(s.speaking,true)
  s.silence()
  assert.equal(desk.update(null,9000).text[0],lines['guide-rover'][0])
  assert.equal(s.speaking,false,'no Japanese fallback')
  assert.equal(s.say('guide-first','ja'),false,'no English fallback')
  assert.equal(s.say('battery-02','en'),true)
  lang='ja'
  s.silence()
  desk.introduce('guide-first')
  desk.update(null,30000)
  assert.deepEqual(w.operator.spoken,['guide-first'])
  assert.deepEqual(played,[sounds['en/guide-first'],sounds['en/battery-02']])
  assert.deepEqual(desk.pending,[])
 }finally{
  if(original)globalThis.Audio=original
  else delete globalThis.Audio
 }
}
{
 const played=[],sound={say:key=>played.push(key),silence(){}}
 let w=start(),desk=radioDesk(sound,true,()=> 'ja',w.operator)
 desk.observe(w)
 desk.present('opening-06')
 for(const id of ['opening-06','guide-slide','guide-map','guide-map','guide-hopper'])desk.introduce(id)
 assert.equal(desk.update(null,0).active,'guide-map')
 w=resume(w)
 assert.deepEqual(w.operator.pending,['guide-hopper'])
 desk=radioDesk(sound,true,()=> 'en',w.operator)
 desk.observe(w)
 desk.introduce('guide-map')
 desk.update(null,0)
 for(const t of [70000,140000]){
  w.history.push({type:'lowBattery',id:'rover0',t})
  desk.observe(w,[{type:'power'}],t)
  desk.update(null,t)
  desk.update(null,t+10000)
  w=resume(w)
  desk=radioDesk(sound,true,()=> 'en',w.operator)
  desk.observe(w,undefined,t+11000)
 }
 assert.deepEqual(played,['opening-06','guide-map','guide-hopper','battery-01','event-power-low'])
 assert.deepEqual(w.operator.spoken,played)
 for(const i of [9,10])w.history.push({type:'lowBattery',id:'rover'+i})
 desk.observe(w,[])
 desk.update(null,200000)
 desk.update(null,220000)
 assert.deepEqual(played.slice(5),['battery-any'])
 const legacy=legacyOperator({'guide-rover':true,'guide-map':true},['guide-map'],w.history)
 assert.deepEqual(legacy.pending,['guide-map'])
 assert.deepEqual(legacy.spoken,['guide-rover','battery-01','battery-any'])
 const old=start()
 old.v=36
 delete old.completions
 delete old.operator
 old.history=w.history
 const slots={'lrfs36.world':JSON.stringify(old),
  'lrfs36.introductions':JSON.stringify({'guide-rover':true,'guide-map':true}),
  'lrfs36.pendingGuides':JSON.stringify(['guide-map']),
  'lrfs35.introductions':JSON.stringify({'guide-hopper':true})}
 const restored=loadMission(k=>slots[k])
 assert.equal(restored.source,36)
 assert.deepEqual(restored.world.operator,legacy)
 delete slots['lrfs36.introductions']
 assert.equal(loadMission(k=>slots[k]).world.operator.seen['guide-hopper'],undefined)
}

// Same artificial ramp as explore35. Compare the read-only forecast with
// actual ticks, including a direction change at the bottom of the trench.
function ramp(slope){
 const w=start()
 Object.assign(w.rovers[0],{x:20,y:20,a:0,v:slope===1?0:-.3})
 for(let i=-12;i<=12;i++)for(let j=-6;j<=6;j++)w.terrain.dz[200+i+STRIDE*(200+j)]=i*slope/10
 w.terrain.rev++
 return w
}
for(const slope of [.12,1]){
 const w=ramp(slope),desk=radioDesk({say:assert.fail,silence(){}},true)
 desk.observe(w,[],0)
 advanceTicks(w,4)
 const before=JSON.stringify(w),forecast=predictSlide(w,0)
 const [event]=desk.observe(w,[],80)
 assert.equal(desk.update(null,100).active,undefined)
 assert.equal(before,JSON.stringify(w))
 assert.equal(event.type,slope===1?'slideDanger':'guide-slide')
 assert.equal(desk.warnings.size,Number(slope===1))
 if(slope===1){
  assert.deepEqual(forecast.reasons,['climb','dark'])
  assert.match(slideLabel(event,jp),/登り返す.*日陰.*N/)
  assert.match(slideLabel(event,en),/traction.*sunlight.*N/)
  const html=notices(w,[event],{D:jp,button:(id,t)=>id+t,elapsed:String,txt:String})
  assert.match(html,/jump:rover:0.*⚠.*日陰/)
 }else assert.deepEqual(forecast.reasons,[])
 const remote={...w,terrain:{estimated:true}}
 assert.equal(predictSlide(remote,0),undefined)
 advanceTicks(w,Math.round(forecast.seconds*30))
 assert.equal(w.rovers[0].x,forecast.x)
 assert.equal(w.rovers[0].v,0)
 const fast=ramp(slope),watch=radioDesk({say:assert.fail,silence(){}},true)
 watch.observe(fast,[],0)
 const batch=simulate(fast,{ticks:500,steer:[0,0],speed:10000})
 assert.equal(batch.used,500)
 assert.equal(batch.slides[0].prediction.x,fast.rovers[0].x)
 assert.equal(watch.observe(fast,batch.notifications,100,false,batch.slides)[0].type,event.type)
 assert.equal(watch.update(null,200).active,undefined)
}
{
 const w=ramp(.12)
 advanceTicks(w,4)
 const r=w.rovers[0]
 w.rovers.push({...r,x:r.x-1.16})
 assert.ok(predictSlide(w,0).reasons.includes('vehicle'))
 w.rovers.pop()
 w.fission={x:r.x-1.24,y:r.y}
 assert.ok(predictSlide(w,0).reasons.includes('structure'))
 w.fission=null
 w.crew.eva={phase:'outside',x:r.x-1.03,y:r.y,z:0}
 assert.ok(predictSlide(w,0).reasons.includes('person'))
}
console.log('PASS 42 · language-specific local takes, per-save voice, slide warnings and fast batches')
