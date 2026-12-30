// What reaches the visitor's ears. Two roads lead there. Air carries the
// machines of a room and is gone when the room is empty. The suit and the
// seat carry the rest: a glove on a rail, a belt, the motors under the
// saddle, the doors through the boots. The guide speaks on the radio.
import {captions} from './trial-script.mjs'
import {vibrate} from './trial-touch.mjs'
import {vrOptions} from './vr-options.mjs'

const recordings=typeof __TRIAL_AUDIO__==='undefined'?{}:__TRIAL_AUDIO__
const loops=['engine','lock','ride','home','control','works','dome']
// Rooms that hum like another one.
const alike={office:'home',crop:'dome',cabin:'home',bridge:'home',passage:'home','arrival-passage':'home'}
const clamp=v=>Math.max(0,Math.min(1,v))
// Sound power at the ear falls with the density of the air it crosses. The
// helmet passes mostly the low part, more so as the air thins.
export const airGain=p=>p<=0?0:p**.8
export const airCut=p=>180+7800*p**1.4
export function trialSound(files=recordings,device=globalThis){
 let master,active=false,touched=false,nextPulse=0
 let ctx,air,filter,body,radio,on=false,line='',until=0,whole=1,gap=0,talk=null,queue=[],level=.65,inside=null
 const ready=new Map(),live=new Map(),announced=new Set(),effects=new Set(),delayed=new Set()
 let local=null,pending=null
 // Never ask the browser to pick a default voice. That may send the
 // announcement to an online service. Only these two fixed PA lines qualify.
 function cancelPending(){
  const q=pending
  pending=null
  if(q)q.speech.removeEventListener?.('voiceschanged',q.check)
 }
 function announceLocally(id,language){
  if(!id.startsWith('shuttle-')||!level)return
  const speech=device.speechSynthesis
  if(!speech)return
  // Bound the wait even if rendering stops while the system loads voices.
  const q=pending={speech,left:2,next:.2,deadline:performance.now()+2000,check}
  function check(){
   if(q!==pending)return
   if(!on||!level||id!==line||performance.now()>=q.deadline)return cancelPending()
   try{
    const voice=speech.getVoices().find(v=>v.localService===true&&v.lang.toLowerCase().split(/[-_]/)[0]===language)
    if(!voice)return
    cancelPending()
    const utterance=new device.SpeechSynthesisUtterance(captions[id][language==='ja'?1:0])
    utterance.voice=voice;utterance.lang=voice.lang;utterance.volume=clamp(level)
    utterance.onend=utterance.onerror=()=>{if(local===utterance)local=null}
    local=utterance
    speech.speak(utterance)
   }catch{cancelPending();local=null}
  }
  speech.addEventListener?.('voiceschanged',check)
  check()
 }
 function get(id){
  if(!ready.has(id)){
   ready.set(id,null)
   const file=files[id]
   if(file)ctx.decodeAudioData(Uint8Array.from(atob(file),c=>c.charCodeAt(0)).buffer).then(b=>ready.set(id,b)).catch(()=>{})
  }
  return ready.get(id)
 }
 function start(volume){
  const Context=device.AudioContext
  stop()
  announced.clear()
  level=volume
  active=true;touched=false;nextPulse=0
  if(!Context)return
  // Request the platform list while the visit is still preparing.
  try{device.speechSynthesis?.getVoices()}catch{}
  if(!ctx){
   ctx=new Context()
   const out=master=ctx.createGain()
   out.connect(ctx.destination)
   filter=ctx.createBiquadFilter();filter.type='lowpass'
   air=ctx.createGain();air.gain.value=0;filter.connect(air).connect(out)
   body=ctx.createGain();body.connect(out)
   radio=ctx.createGain();radio.connect(out)
   for(const id of [...loops,'vent','fill','doors','grab','sit','belt','hatch','helmet-off','helmet-dock','helmet-on','shuttle-touchdown','shuttle-rumble','shuttle-strut','contact'])get(id)
  }
  master.gain.value=level?1:0
  ctx.resume?.()
  on=true;line='';queue=[];until=gap=0;inside=null
 }
 function hush(){
  cancelPending()
  if(talk){talk.onended=null;try{talk.stop()}catch{}talk=null}
  if(local){local=null;device.speechSynthesis.cancel()}
 }
 function later(play,ms){
  const timer=setTimeout(()=>{delayed.delete(timer);play()},ms)
  delayed.add(timer)
 }
 function stop(){
  active=false
  for(const timer of delayed)clearTimeout(timer)
  delayed.clear()
  on=false;queue=[];line='';hush()
  for(const {source} of live.values())try{source.stop()}catch{}
  live.clear()
  for(const source of effects)try{source.stop()}catch{}
  effects.clear()
 }
 function loop(id,want,to){
  let v=live.get(id)
  if(!v){
   if(want<.002)return
   const buffer=get(id)
   if(!buffer)return
   const source=ctx.createBufferSource(),gain=ctx.createGain()
   source.buffer=buffer;source.loop=true;gain.gain.value=0
   source.connect(gain).connect(to);source.start()
   live.set(id,v={source,gain})
  }
  v.gain.gain.setTargetAtTime(want,ctx.currentTime,.08)
 }
 function once(id,to,gain=1,delay=0){
  const buffer=on&&get(id)
  if(!buffer)return
  const source=ctx.createBufferSource(),g=ctx.createGain()
  effects.add(source);source.onended=()=>effects.delete(source)
  source.buffer=buffer;g.gain.value=gain
  source.connect(g).connect(to);source.start(ctx.currentTime+delay)
 }
 function say(id,language,now=false){
  if(!on||!captions[id])return
  if(id.startsWith('shuttle-')){
   if(announced.has(id))return
   announced.add(id)
  }
  if(pending){cancelPending();line='';until=0}
  if(now){queue=[];hush();line='';until=0}
  queue.push([id,language])
  get(language+'/'+id)
 }
 // Words start one at a time. Without a recording the text stays for as
 // long as it takes to read.
 function speak(dt){
  gap-=dt
  if(line&&(until-=dt)<=0){line='';gap=.5}
  if(line||gap>0||!queue.length)return
  const [id,language]=queue[0],name=language+'/'+id,buffer=get(name)
  if(!buffer&&files[name]&&(queue.waited=(queue.waited||0)+dt)<2)return
  queue.shift();queue.waited=0
  line=id
  until=buffer?buffer.duration+.3:2+captions[id][language==='ja'?1:0].length/(language==='ja'?7:14)
  whole=until
  // The audio clock may have fallen behind the visit during room loading.
  hush()
  if(!buffer){announceLocally(id,language);return}
  talk=ctx.createBufferSource();talk.buffer=buffer;talk.connect(radio);talk.start()
 }
 return {
  start,stop,say,
  get line(){return line},
  // How far the words have come, 0 to 1.
  get part(){return line?clamp(1-until/whole):0},
  get context(){return ctx},
  event(e,language='en'){
   if(e.type==='touchdown'){
    if(!active||touched)return
    touched=true
    if(vrOptions.haptics)vibrate(.9,160)
   }
   if(!on||!ctx)return
   if(e.type==='vent')once('vent',filter,1.15)
   if(e.type==='doors')once('doors',body)
   if(e.type==='grab'){once('grab',body);vibrate(.7,60)}
   if(e.type==='sit')once('sit',body)
   if(e.type==='belt'){once('sit',body,.9);later(()=>{once('belt',body);vibrate(.5,40)},900)}
   if(e.type==='release'){once('belt',body,.8);later(()=>once('sit',body,.6),700)}
   if(e.type==='hatch')once('hatch',e.air?filter:body)
   if(e.type==='fill')once('fill',filter)
   // Legs on the paving, and the bridge on the hull, through the structure.
   if(e.type==='chair')say('shuttle-start',language)
   if(e.type==='touchdown'){
    once('shuttle-touchdown',body,1.1)
    once('shuttle-strut',body,1,.08)
    say('shuttle-landed',language)
    gap=.8
   }
   if(e.type==='contact'){once('contact',body,.7);vibrate(.4,120)}
   if(e.type==='latch'){once('doors',body,.5);vibrate(.3,60)}
   if(e.type.startsWith('helmet-')){once(e.type,body);vibrate(.5,40)}
  },
  // room: name of the loop that belongs to the place, pressure: 0 to 1.
  // bare: the helmet is off, so the ears are in the room.
  update({dt,frame,stage,volume,room,pressure,bare}){
   // Short pulses on the visit clock. Never queue a backlog after
   // tracking pauses or let the strut response cancel first contact.
   const a=stage==='seat'?frame.arrival:null
   if(active&&vrOptions.haptics&&a&&a.t>=nextPulse){
    const age=a.landed==null?-1:a.t-a.landed
    if(age<0&&a.t>=90&&a.p.rumble>0){
     vibrate(.32*a.p.rumble,75);nextPulse=a.t+.13
    }else if(age>=.18&&age<1.6){
     vibrate(.52*Math.exp(-1.8*age),95);nextPulse=a.t+.18
    }
   }
   if(!on)return
   if(!!level!==!!volume)master.gain.value=volume?1:0
   level=volume
   if(!level&&(local||pending))hush()
   // Some devices populate getVoices without dispatching voiceschanged.
   if(pending){
    if((pending.left-=dt)<=0)cancelPending()
    else if((pending.next-=dt)<=0){pending.next=.2;pending.check()}
   }
   speak(dt)
   if(!ctx)return
   const t=ctx.currentTime
   radio.gain.setTargetAtTime(Math.min(1.2,level/.65),t,.05)
   body.gain.setTargetAtTime(level/.65,t,.05)
   const p=clamp(pressure)
   air.gain.setTargetAtTime(airGain(p)*(bare?1.35:1)*level/.65,t,bare?.25:.06)
   filter.frequency.setTargetAtTime(bare?20000:airCut(p),t,bare?.25:.06)
   for(const id of loops)if(id!=='ride'&&id!=='engine')loop(id,(alike[room]||room)===id&&p>0?1:0,filter)
   // The pumps still reach the soles through the deck, very faintly.
   const v=stage==='seat'&&!frame.arrival?Math.min(1,Math.abs(frame.car.v||0)/4.2):0
   loop('ride',v?.35+.65*v:0,body)
   // The one large engine under the floor, felt more than heard.
   const push=stage==='seat'&&frame.arrival?.p.push||0
   loop('engine',push?.16+.10*push:0,body)
   loop('shuttle-rumble',a?.p.rumble||0,body)
   live.get('engine')?.source.playbackRate.setTargetAtTime(.62+.06*push,t,.3)
   const s=live.get('ride')?.source
   if(s)s.playbackRate.setTargetAtTime(.72+.38*v,t,.2)
  }
 }
}
