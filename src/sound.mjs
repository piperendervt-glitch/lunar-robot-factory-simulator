// Recorded takes are optional. Numbered battery reports fall back to
// installed voices. Do not send a report to an online speech service.
export const cues={
 title:['music',true],flight:['music',true],surface:['music',true],
 console:['effects',true],traction:['effects',true],drum:['effects',true],kiln:['effects',true],
 select:['effects'],assign:['effects'],tip:['effects'],warning:['effects'],received:['effects'],
 departure:['voice'],contact:['voice'],
 engine:['effects',true],separation:['effects'],attitude:['effects']
}
// Playback supplies concrete event names, including when a player has
// disabled automatic slowdown for this type of notice.
const warnings=new Set(['crewWarning','crewWithdraw','crewBlocked','launchLost','landingLost','failure','upset',
 'particles','meteor','chargedDust','wearWarning','chipFailed','flare','linkDown','localDown','commandFailed',
 'maintenanceBlocked','down','broken','tilt','slip','power','stalled','blocked','lowBattery','emptyPack','portDamage','rail','jam'])
export const reportCue=(reason,last)=>warnings.has(reason)||warnings.has(last)?'warning':'received'
export const drivingSound=r=>!!r?.motor&&Math.abs(r.w)>.01
export function mixer(levels,files=typeof __AUDIO__==='undefined'?{}:__AUDIO__){
 const playing=new Map()
 let enabled=false,speaker,held=false,phase,local
 const substitute={engine:'traction',separation:'tip',attitude:'assign'}
 function gain(key){
  const group=cues[key][0]
  return levels[group]*(group==='music'&&(speaker||local)&&!held ? .48 : key==='engine' ? .58 : 1)
 }
 function adjust(){
  for(const [key,a] of playing)a.volume=gain(key)
 }
 function silence(){
  if(local){
   local.onend=local.onerror=null
   local=null
   speechSynthesis.cancel()
   if(held)speechSynthesis.resume()
   adjust()
  }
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
  const file=files[key]||files[substitute[key]]
  if(!file)return
  const [,loop]=cues[key]
  let a=playing.get(key)
  if(!on){if(a){a.pause();playing.delete(key)}return}
  if(!enabled||loop&&a&&!a.paused)return
  if(!a){
   a=new Audio(file);a.loop=!!loop
   playing.set(key,a)
  }
  a.volume=gain(key)
  if(!loop)a.currentTime=0
  a.play().catch(()=>{})
 }
 return {
  start(){if(!enabled)globalThis.speechSynthesis?.getVoices();enabled=true},
  set,levels,silence,
  get speaking(){return !!(speaker||local)},
  sayBattery(text,language){
   if(!enabled||!levels.voice||!globalThis.speechSynthesis||!globalThis.SpeechSynthesisUtterance)return
   const voices=speechSynthesis.getVoices().filter(v=>v.localService)
   const find=code=>voices.find(v=>v.lang.split(/[-_]/)[0]==code)
   const voice=find(language)||find('ja')||find('en')
   if(!voice)return
   silence()
   const utterance=new SpeechSynthesisUtterance(text[voice.lang.startsWith('ja')?1:0])
   utterance.voice=voice;utterance.lang=voice.lang
   utterance.volume=levels.voice
   utterance.onend=utterance.onerror=()=>{if(local===utterance){local=null;adjust()}}
   local=utterance;adjust()
   speechSynthesis.speak(utterance)
  },
  say(id){
   silence()
   if(!enabled||!files[id]||levels.voice===0)return
   speaker=new Audio(files[id])
   speaker.volume=levels.voice
   adjust()
   if(!held)playVoice(speaker)
  },
  hold(on){
   if(held===on)return
   held=on
   if(speaker)on?speaker.pause():playVoice(speaker)
   if(local)on?speechSynthesis.pause():speechSynthesis.resume()
   adjust()
  },
  stop(){
   silence()
   for(const a of playing.values())a.pause()
   playing.clear();phase=undefined;held=false
  },
  volume(k,v){
   if(!Object.hasOwn(levels,k))return
   levels[k]=Math.min(1,Math.max(0,v))
   if(speaker||local){
    if(levels.voice===0)silence()
    else (speaker||local).volume=levels.voice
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
   set('engine',!quiet&&scene==='flight'&&!!flight.thrust)
   if(!quiet&&phase!==flight.phase){
    phase=flight.phase
    if(flight.pulse)set(flight.pulse)
   }
   const r=scene==='surface'&&!quiet&&monitor&&w?.rovers[index]
   set('console',!quiet&&scene==='surface')
   set('traction',drivingSound(r))
   set('drum',drivingSound(r)&&r.lift===1&&r.v>0)
   set('kiln',!quiet&&scene==='surface'&&monitor&&w.jobs.some(j=>j.p<1)&&w.span?.rates?.print>0)
  }
 }
}
export function volumeControls({levels},D){
 return '<fieldset id="mix"><legend>'+D('Sound','音量')+'</legend>'+
  Object.entries({music:D('Music','BGM'),effects:D('Effects','効果音'),voice:D('Voice','声')}).map(([k,name])=>
   '<label>'+name+'<input type="range" min="0" max="100" value="'+Math.round(levels[k]*100)+'" data-mix="'+k+'"><output>'+Math.round(levels[k]*100)+'%</output></label>').join('')+
   '<small>'+D('Earth Control speaks Japanese. Missing battery recordings use a local Japanese or English voice if installed. Set Voice to 0 for subtitles only.','地球管制の声は日本語です。電池の知らせは録音がなければ端末にある日本語か英語の声を使います。声がない場合や音量が 0 の場合は字幕だけになります。')+'</small></fieldset>'
}
