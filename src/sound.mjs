// src/audio/<cue>.ogg is optional. No network loads or synthesized fallbacks.
export const cues={
 title:['music',true],flight:['music',true],surface:['music',true],
 console:['effects',true],traction:['effects',true],drum:['effects',true],kiln:['effects',true],
 select:['effects'],assign:['effects'],tip:['effects'],warning:['effects'],received:['effects'],
 departure:['voice'],contact:['voice']
}
// Playback supplies concrete event names, including when a player has
// disabled automatic slowdown for this type of notice.
const warnings=new Set(['crewWarning','crewWithdraw','crewBlocked','launchLost','landingLost','failure','upset',
 'particles','meteor','chargedDust','wearWarning','chipFailed','flare','linkDown','localDown','commandFailed',
 'maintenanceBlocked','down','broken','tilt','slip','power','stalled','blocked','emptyPack','portDamage','rail','jam'])
export const reportCue=(reason,last)=>warnings.has(reason)||warnings.has(last)?'warning':'received'
export function mixer(levels){
 const files=typeof __AUDIO__==='undefined'?{}:__AUDIO__
 const playing=new Map()
 let enabled=false
 function set(key,on=true){
  if(!files[key])return
  const [group,loop]=cues[key]
  let a=playing.get(key)
  if(!on){if(a){a.pause();playing.delete(key)}return}
  if(!enabled||loop&&a&&!a.paused)return
  if(!a){
   a=new Audio(files[key]);a.loop=!!loop
   playing.set(key,a)
  }
  a.volume=levels[group]
  if(!loop)a.currentTime=0
  a.play().catch(()=>{})
 }
 return {
  start(){enabled=true},
  set,levels,
  volume(k,v){
   if(!Object.hasOwn(levels,k))return
   levels[k]=Math.min(1,Math.max(0,v))
   for(const [key,a] of playing)if(cues[key][0]===k)a.volume=levels[k]
  },
  update(scene,w,monitor,quiet){
   for(const [k,[group,loop]] of Object.entries(cues))if(group==='music'&&loop)set(k,!quiet&&scene===k)
   const r=scene==='surface'&&!quiet&&monitor&&w?.rovers[0]
   set('console',!quiet&&scene==='surface')
   set('traction',!!r&&Math.abs(r.v)>.01)
   set('drum',!!r&&r.lift>0&&Math.abs(r.v)>.01)
   set('kiln',!quiet&&scene==='surface'&&monitor&&w.jobs.some(j=>j.p<1)&&w.span?.rates?.print>0)
  }
 }
}
export function volumeControls({levels},D){
 return '<fieldset id="mix"><legend>'+D('Sound','音量')+'</legend>'+
  Object.entries({music:D('Music','BGM'),effects:D('Effects','効果音'),voice:D('Voice','声')}).map(([k,name])=>
   '<label>'+name+'<input type="range" min="0" max="100" value="'+Math.round(levels[k]*100)+'" data-mix="'+k+'"><output>'+Math.round(levels[k]*100)+'%</output></label>').join('')+'</fieldset>'
}
