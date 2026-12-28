// Unrecorded IDs, including numbered battery reports, use subtitles only.
export const takeKey=(id,language='ja')=>language==='en'?'en/'+id:id
export const cues={
 title:['music',true],flight:['music',true],surface:['music',true],
 console:['effects',true],traction:['effects',true],drum:['effects',true],kiln:['effects',true],
 select:['effects'],assign:['effects'],tip:['effects'],warning:['effects'],received:['effects'],
 departure:['voice'],contact:['voice'],
 // Flight, as a microphone on the vehicle hears it. `engine` is the burn
 // carried by the structure. `roar` is exhaust noise, which needs air.
 engine:['effects',true],roar:['effects',true],
 separation:['effects'],fairing:['effects'],release:['effects'],attitude:['effects'],gear:['effects'],touchdown:['effects']
}
// Playback supplies concrete event names, including when a player has
// disabled automatic slowdown for this type of notice.
const warnings=new Set(['crewWarning','crewWithdraw','crewBlocked','launchLost','landingLost','failure','upset',
 'particles','meteor','chargedDust','wearWarning','chipFailed','flare','linkDown','localDown','commandFailed',
 'maintenanceBlocked','down','broken','tilt','slip','power','stalled','blocked','lowBattery','emptyPack','portDamage','rail','jam'])
export const reportCue=(reason,last)=>warnings.has(reason)||warnings.has(last)?'warning':'received'
export const drivingSound=r=>!!r?.motor&&Math.abs(r.w)>.01
// A media element leaves a gap of 10 to 20 ms each time it wraps (measured
// in Chrome). A looped effect plays from a decoded buffer instead. That wraps
// on the sample, and it starts and stops over a short ramp, without a click.
const bytes=file=>Uint8Array.from(atob(file.slice(file.indexOf(',')+1)),c=>c.charCodeAt(0)).buffer
function steady(file,context,decoded){
 let voice,level=0,wanted=false
 if(!decoded.has(file))decoded.set(file,Promise.resolve().then(()=>context.decodeAudioData(bytes(file))).catch(()=>null))
 function begin(buffer){
  if(!wanted||voice||!buffer)return
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=buffer;source.loop=true
  source.connect(gain).connect(context.destination)
  gain.gain.value=0
  gain.gain.setTargetAtTime(level,context.currentTime,.02)
  source.start()
  voice={source,gain}
 }
 return {
  loop:true,
  get paused(){return !wanted},
  get volume(){return level},
  set volume(v){level=v;voice?.gain.gain.setTargetAtTime(v,context.currentTime,.03)},
  play(){
   wanted=true
   context.resume?.()
   return decoded.get(file).then(begin)
  },
  pause(){
   wanted=false
   if(!voice)return
   const {source,gain}=voice,t=context.currentTime
   voice=null
   gain.gain.cancelScheduledValues(t)
   gain.gain.setTargetAtTime(0,t,.05)
   source.onended=()=>gain.disconnect()
   source.stop(t+.35)
  }
 }
}
export function mixer(levels,files=typeof __AUDIO__==='undefined'?{}:__AUDIO__){
 const playing=new Map(),decoded=new Map(),Context=globalThis.AudioContext
 let enabled=false,speaker,held=false,phase,air=0,context
 function gain(key){
  const group=cues[key][0]
  return levels[group]*(group==='music'&&speaker&&!held ? .48 : key==='engine' ? .58 : key==='roar' ? air : 1)
 }
 function adjust(){
  for(const [key,a] of playing)a.volume=gain(key)
 }
 function silence(){
  if(!speaker)return
  const a=speaker
  speaker=null;a.onended=a.onerror=null;a.pause()
  adjust()
 }
 function playVoice(a){
  const finish=()=>{if(a===speaker&&!held)silence()}
  a.onended=a.onerror=finish
  a.play().catch(e=>{if(e.name!=='AbortError')finish()})
 }
 function set(key,on=true){
  // A cue with no file is silent. Another cue's sound never stands in for it.
  const file=files[key]
  if(!file)return
  const [group,loop]=cues[key]
  let a=playing.get(key)
  if(!on){if(a){a.pause();playing.delete(key)}return}
  if(!enabled||loop&&a&&!a.paused)return
  if(!a){
   if(loop&&group==='effects'&&Context)a=steady(file,context??=new Context(),decoded)
   else{a=new Audio(file);a.loop=!!loop}
   playing.set(key,a)
  }
  a.volume=gain(key)
  if(!loop)a.currentTime=0
  a.play().catch(()=>{})
 }
 return {
  start(){enabled=true},
  // A short, quiet contact transmitted through the suit. Reuse the
  // existing touchdown transient without the lander's long decay.
  footstep(){
   const file=files.touchdown
   if(!enabled||!Context||!file||!levels.effects||held)return
   context??=new Context()
   if(!decoded.has(file))decoded.set(file,context.decodeAudioData(bytes(file)).catch(()=>null))
   decoded.get(file).then(buffer=>{
    if(!buffer||held)return
    const source=context.createBufferSource(),gain=context.createGain(),t=context.currentTime
    source.buffer=buffer
    source.connect(gain).connect(context.destination)
    gain.gain.value=levels.effects*.16
    gain.gain.setTargetAtTime(0,t+.055,.036)
    source.onended=()=>gain.disconnect()
    source.start(t,0,.23)
   })
  },
  set,levels,silence,
  get speaking(){return !!speaker},
  say(id,language){
   silence()
   const file=files[takeKey(id,language)]
   if(!enabled||!file||levels.voice===0)return false
   speaker=new Audio(file)
   speaker.volume=levels.voice
   adjust()
   if(!held)playVoice(speaker)
   return true
  },
  hold(on){
   if(held===on)return
   held=on
   if(speaker)on?speaker.pause():playVoice(speaker)
   adjust()
  },
  stop(){
   silence()
   // Music and steady sounds end here. A click or a single sound that has
   // already begun is left to finish, so the press that leads here is heard.
   for(const [key,a] of playing)if(cues[key][1])a.pause()
   playing.clear();phase=undefined;held=false
  },
  volume(k,v){
   if(!Object.hasOwn(levels,k))return
   levels[k]=Math.min(1,Math.max(0,v))
   if(speaker){
    if(levels.voice===0)silence()
    else speaker.volume=levels.voice
   }
   adjust()
  },
  update(scene,w,monitor,quiet,flight={},index=0){
   for(const [k,[group,loop]] of Object.entries(cues))if(group==='music'&&loop){
    if(scene===k&&quiet)playing.get(k)?.pause()
    else set(k,scene===k)
   }
   // The mission briefing keeps the flight score but has no engine state.
   // Pass false explicitly, since set(key) alone plays the requested cue.
   const burning=!quiet&&scene==='flight'&&!!flight.thrust
   set('engine',burning)
   // Exhaust noise follows the density of the air around the vehicle.
   // Above the atmosphere and at the Moon only the structure carries a burn.
   air=flight.air||0
   set('roar',burning&&air>.002)
   const roar=playing.get('roar')
   if(roar)roar.volume=gain('roar')
   // A single sound plays once, when its phase begins or when the event
   // inside a phase arrives.
   const cue=flight.phase+' '+(flight.pulse||'')
   if(!quiet&&phase!==cue){
    phase=cue
    if(flight.pulse)set(flight.pulse)
   }
   const r=scene==='surface'&&!quiet&&monitor&&w?.rovers[index]
   set('console',!quiet&&scene==='surface')
   set('traction',drivingSound(r))
   set('drum',drivingSound(r)&&r.lift===1&&r.v>0)
   set('kiln',!quiet&&scene==='surface'&&monitor&&(w.jobs.some(j=>j.p<1)||w.driver?.shot?.phase==='cask')&&w.span?.rates?.print>0)
  }
 }
}
export function volumeControls({levels},D){
 return '<fieldset id="mix"><legend>'+D('Sound','音量')+'</legend>'+
  Object.entries({music:D('Music','BGM'),effects:D('Effects','効果音'),voice:D('Voice','声')}).map(([k,name])=>
   '<label>'+name+'<input type="range" min="0" max="100" value="'+Math.round(levels[k]*100)+'" data-mix="'+k+'"><output>'+Math.round(levels[k]*100)+'%</output></label>').join('')+
   '<small>'+D('Earth Control reports each event once per mission and answers whenever you call. Missing recordings and zero voice volume give text only.','地球管制からの報告は、同じ世界では一度ずつです。呼んだ時は、何度でも答えます。録音がない場合と音量が 0 の場合は文字だけです。')+'</small></fieldset>'
}
