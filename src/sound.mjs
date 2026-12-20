// Unrecorded IDs, including numbered battery reports, use subtitles only.
export const takeKey=(id,language='ja')=>language==='en'?'en/'+id:id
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
 let enabled=false,speaker,held=false,phase
 const substitute={engine:'traction',separation:'tip',attitude:'assign'}
 function gain(key){
  const group=cues[key][0]
  return levels[group]*(group==='music'&&speaker&&!held ? .48 : key==='engine' ? .58 : 1)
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
  start(){enabled=true},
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
   for(const a of playing.values())a.pause()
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
   '<small>'+D('Earth Control speaks each line once per mission, in the selected language. Missing recordings and zero voice volume give subtitles only.','地球管制は選んだ言語で、同じ世界では各せりふを一度だけ話します。録音がない場合と音量が 0 の場合は字幕だけです。')+'</small></fieldset>'
}
