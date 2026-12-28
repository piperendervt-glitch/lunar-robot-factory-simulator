// Looped effects wrap without a gap, exhaust noise follows the air, and
// every flight cue has a recording of its own.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {mixer,cues} from '../src/sound.mjs'
import {vorbisSeconds} from '../tools/voice-length.mjs'
import {cabinSignals} from '../src/flight-edit.mjs'
import {flightFrame} from '../src/opening.mjs'
import {TERMINAL} from '../src/physics.mjs'

const file=text=>'data:audio/ogg;base64,'+Buffer.from(text).toString('base64')
const settle=()=>new Promise(done=>setImmediate(done))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' is not '+b)
const elements=[],sources=[],contexts=[]
class Element{
 constructor(src){this.src=src;this.paused=true;elements.push(this)}
 play(){this.paused=false;return Promise.resolve()}
 pause(){this.paused=true}
}
class Param{
 value=1
 setTargetAtTime(value,time,constant){this.value=value;this.last={value,time,constant}}
 cancelScheduledValues(){}
}
class Context{
 currentTime=10
 destination={name:'speakers'}
 decoded=[]
 constructor(){contexts.push(this)}
 resume(){this.resumed=true}
 decodeAudioData(buffer){
  const text=Buffer.from(buffer).toString()
  this.decoded.push(text)
  return text==='broken'?Promise.reject(Error('decode')):Promise.resolve({text})
 }
 createGain(){
  const node={gain:new Param(),connect:to=>(node.to=to),disconnect(){node.to=null}}
  return node
 }
 createBufferSource(){
  const node={loop:false,connect:to=>(node.to=to),start(...args){node.started=true;node.args=args},stop(time){node.stopped=time}}
  sources.push(node)
  return node
 }
}
const named=text=>sources.filter(s=>s.buffer.text===text)
const prior={Audio:globalThis.Audio,AudioContext:globalThis.AudioContext}
globalThis.Audio=Element
globalThis.AudioContext=Context
try{
 const files={flight:file('score'),engine:file('hull'),roar:file('exhaust'),traction:file('rover'),
  gear:file('latch'),touchdown:file('thud'),received:file('chime')}
 const sound=mixer({music:.5,voice:.8,effects:.5},files)
 const fly=signal=>sound.update('flight',null,false,false,{phase:'ignition',thrust:true,air:1,...signal})
 // Nothing sounds before the first operation of the player.
 fly()
 assert.equal(elements.length+contexts.length,0)
 sound.start()
 fly()
 await settle()
 // Music stays on a media element. The two burn sounds come from buffers.
 assert.deepEqual(elements.map(a=>a.src),[files.flight])
 assert.equal(contexts.length,1)
 assert.ok(contexts[0].resumed)
 assert.deepEqual(contexts[0].decoded.toSorted(),['exhaust','hull'])
 assert.equal(sources.length,2)
 for(const s of sources){
  assert.ok(s.loop&&s.started&&s.stopped===undefined)
  assert.equal(s.to.to,contexts[0].destination)
 }
 const [hull]=named('hull'),[exhaust]=named('exhaust')
 close(hull.to.gain.value,.5*.58)
 close(exhaust.to.gain.value,.5)
 // The ramp starts from silence, so a burn begins without a click.
 assert.deepEqual(hull.to.gain.last,{value:.5*.58,time:10,constant:.02})
 // Thinner air carries less of the exhaust. The structure is unaffected.
 fly({air:.25})
 close(exhaust.to.gain.value,.125)
 close(hull.to.gain.value,.5*.58)
 assert.equal(sources.length,2)
 // In vacuum the roar fades out and stops. The burn is still heard.
 fly({air:0})
 assert.equal(exhaust.to.gain.value,0)
 assert.equal(exhaust.stopped,10.35)
 assert.equal(hull.stopped,undefined)
 exhaust.onended()
 assert.equal(exhaust.to.to,null)
 // Back in air it starts again from the decoded buffer.
 fly({air:.5})
 await settle()
 assert.equal(named('exhaust').length,2)
 assert.equal(contexts[0].decoded.length,2)
 close(named('exhaust')[1].to.gain.value,.25)
 sound.volume('effects',1)
 close(hull.to.gain.value,.58)
 close(named('exhaust')[1].to.gain.value,.5)
 // Cutoff. Both fade over the same short ramp.
 fly({thrust:false,phase:'cutoff'})
 assert.deepEqual(hull.to.gain.last,{value:0,time:10,constant:.05})
 assert.equal(hull.stopped,10.35)
 assert.equal(named('exhaust')[1].stopped,10.35)
 // The legs lock, the pads meet the ground inside the same phase, and the
 // console confirms it in the next one. Each plays once.
 fly({thrust:true,phase:'gear',pulse:'gear'})
 fly({thrust:false,phase:'gear',pulse:'touchdown'})
 fly({thrust:false,phase:'gear',pulse:'touchdown'})
 fly({thrust:false,phase:'deploy',pulse:'received'})
 fly({thrust:false,phase:'deploy',pulse:'received'})
 assert.deepEqual(elements.slice(1).map(a=>[a.src,a.paused,a.volume]),[[files.gear,false,1],[files.touchdown,false,1],[files.received,false,1]])
 // Leaving the flight ends the score and the steady sounds. A single sound
 // that has begun is left to finish.
 fly({phase:'ignition'})
 await settle()
 sound.stop()
 assert.ok(elements[0].paused&&sources.every(s=>s.stopped===10.35))
 assert.ok(elements.slice(1).every(a=>!a.paused))
 // A cue without a file is silent. The rover's motors never stand in for a rocket.
 const before=[elements.length,sources.length]
 const bare=mixer({music:.5,voice:.8,effects:.5},{traction:file('rover'),tip:file('tip'),assign:file('assign')})
 bare.start()
 for(const pulse of ['separation','attitude',undefined])
  bare.update('flight',null,false,false,{phase:'p'+pulse,thrust:true,air:1,pulse})
 await settle()
 assert.deepEqual([elements.length,sources.length],before)
 // A file that cannot be decoded stays silent and does not throw.
 const broken=mixer({music:.5,voice:.8,effects:.5},{engine:file('broken')})
 broken.start()
 broken.update('flight',null,false,false,{phase:'ignition',thrust:true})
 await settle()
 broken.update('flight',null,false,false,{phase:'cutoff',thrust:false})
 assert.equal(sources.length,before[1])
 // A boot plays only the initial contact, once per landing. The same
 // decoded recording is used on later steps, respecting pause and mute.
 const steps=mixer({effects:.5},{touchdown:files.touchdown})
 steps.footstep()
 steps.start()
 steps.hold(true);steps.footstep()
 steps.hold(false);steps.volume('effects',0);steps.footstep()
 await settle()
 assert.equal(named('thud').length,0)
 steps.volume('effects',.5)
 for(let i=1;i<=2;i++){
  steps.footstep()
  await settle()
  assert.equal(named('thud').length,i)
  const s=named('thud').at(-1)
  assert.deepEqual(s.args,[10,0,.23])
  assert.equal(s.loop,false)
  assert.deepEqual(s.to.gain.last,{value:0,time:10.055,constant:.036})
  s.onended()
  assert.equal(s.to.to,null)
 }
 assert.deepEqual(contexts.at(-1).decoded,['thud'])
}finally{
 for(const [k,v] of Object.entries(prior))if(v)globalThis[k]=v;else delete globalThis[k]
}
// Without Web Audio the same cues play from media elements, as before.
{
 const made=[]
 globalThis.Audio=class extends Element{constructor(src){super(src);made.push(this)}}
 try{
  const sound=mixer({music:.5,voice:.8,effects:.5},{engine:file('hull'),roar:file('exhaust')})
  sound.start()
  sound.update('flight',null,false,false,{phase:'ignition',thrust:true,air:.5})
  assert.deepEqual(made.map(a=>[a.loop,a.volume,a.paused]),[[true,.29,false],[true,.25,false]])
  sound.update('flight',null,false,false,{phase:'turn',thrust:true,air:.1})
  close(made[1].volume,.05)
  sound.update('flight',null,false,false,{phase:'cutoff',thrust:false,air:0})
  assert.ok(made.every(a=>a.paused))
 }finally{
  if(prior.Audio)globalThis.Audio=prior.Audio;else delete globalThis.Audio
 }
}
// The first flight: full roar on the pad, a quarter of it near maximum
// dynamic pressure, nothing by staging, in lunar orbit or on the descent.
{
 const air=(s,intro=0)=>cabinSignals(flightFrame(s,intro),intro).air
 assert.equal(air(0),1)
 assert.ok(air(6)>.99)
 assert.ok(air(14)>.15&&air(14)<.3)
 assert.ok(air(19)<.001)
 assert.equal(air(60),0)
 assert.equal(air(77,1),0)
 // Contact comes when the terminal descent ends, before the cut to the hatch.
 const pulse=intro=>cabinSignals(flightFrame(76+intro,intro),intro).pulse
 assert.deepEqual([1.3,1.4,TERMINAL.duration-.01,TERMINAL.duration,3.99,4].map(pulse),[undefined,'gear','gear','touchdown','touchdown','received'])
}
// Every effect has a readable recording. A loop is long enough not to sound
// like a short pattern, and a single sound is short enough to stay an event.
for(const [key,[group,loop]] of Object.entries(cues)){
 if(group!=='effects')continue
 const path='src/audio/'+key+'.ogg'
 assert.ok(existsSync(path),'missing '+path)
 const seconds=vorbisSeconds(readFileSync(path))
 assert.ok(loop?seconds>=3.5:seconds>.1&&seconds<=2,key+' lasts '+seconds+' s')
}
console.log('PASS · gapless looped effects, exhaust roar by air density, no stand-in cues and a recording for every effect')
