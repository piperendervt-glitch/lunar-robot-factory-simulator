import assert from 'node:assert/strict'
import {arrivalState} from '../src/trial-arrival.mjs'
import {docking} from '../src/trial-pass.mjs'
import {trialSound} from '../src/trial-sound.mjs'
import {feel} from '../src/trial-touch.mjs'
import {descentAt} from '../src/arrival-path.mjs'
import {vrOptions} from '../src/vr-options.mjs'

const played=[],speaking=new Set(),synth=[]
const local={lang:'ja-JP',localService:true},remote={lang:'en-US',localService:false}
const param={setTargetAtTime(){}}
const node=()=>({connect:v=>v,gain:param,frequency:param})
const device={
 AudioContext:class{
  currentTime=0
  createGain=node
  createBiquadFilter=node
  decodeAudioData=async bytes=>({id:new TextDecoder().decode(bytes),duration:5})
  createBufferSource(){
   return {...node(),playbackRate:param,start(){played.push(this.buffer.id);speaking.add(this)},stop(){speaking.delete(this)}}
  }
 },
 SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
 speechSynthesis:{getVoices:()=>[remote,local],speak:q=>synth.push(q),cancel:()=>synth.push('stop')}
}
const start='en/shuttle-start',land='en/shuttle-landed'
const audio=trialSound(Object.fromEntries([start,land,'contact','hatch','shuttle-touchdown'].map(id=>[id,btoa(id)])),device)
const tick=dt=>audio.update({dt,volume:.65,pressure:1,room:'cabin'})
for(const bare of [false,true]){
 played.length=0
 audio.start(.65)
 const trip=arrivalState()
 trip.open()
 for(const dt of [1,119,4.6,10]){
  trip.advance(dt)
  for(const e of trip.take()){
   audio.event(e,'en')
   if(e.type==='dock'){
    audio.say('shuttle-landed','en') // A repeated request during blackout.
    for(const [,type] of docking(bare).cues)audio.event({type})
   }
  }
  await Promise.resolve()
  tick(dt);tick(.6)
 }
 assert.deepEqual(played,[start,'shuttle-touchdown',land,'contact','hatch'])
 assert.equal(synth.length,0)
 audio.stop()
 assert.equal(speaking.size,0)
}
const absent=trialSound({},device)
absent.start(.65)
absent.event({type:'chair'},'en')
absent.update({dt:.1,volume:.65,pressure:1})
assert.equal(synth.length,0,'never use a remote voice')
absent.start(.65)
absent.event({type:'chair'},'ja')
absent.update({dt:.1,volume:.65,pressure:1})
assert.equal(synth[0].voice,local)
absent.stop()
assert.equal(synth[1],'stop')
// Devices may report no voices while the local list is starting up.
let voices=[],requests=0
const listeners=new Set()
const waiting=trialSound({ride:btoa('ride')},{...device,speechSynthesis:{
 ...device.speechSynthesis,
 getVoices(){requests++;return voices},
 addEventListener(name,fn){assert.equal(name,'voiceschanged');listeners.add(fn)},
 removeEventListener(name,fn){assert.equal(name,'voiceschanged');listeners.delete(fn)}
}})
const seat=(dt=.01,volume=.65,arrival={p:{push:1}})=>waiting.update({
 dt,volume,stage:'seat',frame:{car:{v:4},arrival},room:'cabin',pressure:1})
function begin(){
 waiting.stop()
 synth.length=played.length=0
 voices=[];requests=0
 waiting.start(.65)
 assert.ok(requests>0,'prime voice list during preparation')
 waiting.event({type:'chair'},'ja')
 seat()
 assert.equal(listeners.size,1)
 return [...listeners][0]
}
const ready=begin()
await Promise.resolve()
voices=[remote,local]
ready();ready();seat(.3)
assert.equal(listeners.size,0)
assert.equal(synth.length,1)
assert.equal(synth[0].voice,local)
assert.ok(!played.includes('ride'),'the shuttle never plays the car motor')
waiting.say('shuttle-landed','ja',true)
seat()
assert.equal(synth[1],'stop')
assert.equal(synth.length,3)
assert.notEqual(synth[0].text,synth[2].text)
const stale=begin()
voices=[local]
seat(.21);stale()
assert.equal(synth.length,1,'polling and the event cannot both start speech')
for(const cancel of [()=>waiting.stop(),()=>seat(.1,0),()=>seat(2.1)]){
 const old=begin()
 cancel()
 assert.equal(listeners.size,0)
 voices=[local];old();seat()
 assert.deepEqual(synth,[])
}
const prior=begin()
waiting.event({type:'touchdown'},'ja')
voices=[local]
prior();seat()
assert.equal(synth.length,0)
seat(.8)
assert.equal(synth.length,1)
assert.match(synth[0].text,/着陸しました/)
waiting.stop()
waiting.start(.65)
await Promise.resolve()
seat(.1,.65,null)
assert.ok(played.includes('ride'),'ordinary car still has a motor')
waiting.stop()
// The engine cuts out at contact. Impact and rebound are separate
// structure-borne sounds on the same audio clock, once per visit.
const starts=[],pulses=[],controls=[]
class Context extends device.AudioContext{
 currentTime=30
 createGain=()=>{
  const gain={value:1,setTargetAtTime(v){this.value=v}}
  controls.push(gain)
  return {...node(),gain}
 }
 createBufferSource(){
  return {...super.createBufferSource(),connect(g){this.g=g.gain;return g},
   start(t){starts.push([this.buffer.id,t,this]);speaking.add(this)}}
 }
}
const ids=['shuttle-rumble','shuttle-touchdown','shuttle-strut',land]
const trip=trialSound(Object.fromEntries(ids.map(id=>[id,btoa(id)])),{AudioContext:Context})
const old=vrOptions.haptics
const sample=(t,dt=.01,volume=.65)=>trip.update({dt,volume,pressure:1,stage:'seat',
 frame:{arrival:{p:descentAt(t),t,landed:t>=120?120:null}}})
try{
 feel({inputSources:[{gamepad:{hapticActuators:[{pulse:(power,ms)=>{pulses.push([power,ms])}}]}}]})
 for(const enabled of [true,false]){
  vrOptions.haptics=enabled
  pulses.length=starts.length=0
  trip.start(.65)
  await Promise.resolve()
  sample(1)
  const loop=starts[0][2],idle=loop.g.value
  assert.ok(loop.loop&&idle>0)
  sample(91);sample(119.99)
  assert.ok(loop.g.value>idle*2)
  for(let i=0;i<2;i++)trip.event({type:'touchdown'})
  await Promise.resolve()
  sample(120)
  assert.equal(loop.g.value,0)
  sample(120.2,.2);sample(120.5,.3)
  assert.deepEqual(starts.map(s=>s[0]),ids.slice(0,3))
  assert.deepEqual(starts.slice(1).map(s=>s[1]),[30,30.08])
  sample(120.81,.31)
  assert.deepEqual(starts.map(s=>s[0]),ids)
  if(enabled){
   assert.ok(pulses[1][0]>pulses[0][0])
   assert.deepEqual(pulses[2],[.9,160])
   assert.ok(pulses[3][0]>pulses[4][0]&&pulses[4][0]>pulses[5][0])
  }else assert.equal(pulses.length,0)
  sample(122.7,.1,0)
  assert.equal(controls[0].value,0)
  trip.stop()
  assert.equal(speaking.size,0)
 }
 trip.start(0)
 sample(1,.1,0)
 assert.equal(controls[0].value,0)
 trip.stop()
}finally{feel(null);vrOptions.haptics=old}
console.log('PASS one shuttle announcement per phase, late local voices, clean cancellation and no car sound')
