import {PRELUDE,flightFrame} from './opening.mjs'
import {TERMINAL,density} from './physics.mjs'
import {takeKey} from './sound.mjs'

// The track coordinates are the original camera edit. The playback clock
// stretches only the countdown and the bay opening, never the 3.85 s fall.
const lengths=typeof __LENGTHS__==='undefined'?{}:__LENGTHS__
const takes=[6.8,2.96,7.1,11.6,8.5,5.6]
// Use the longer take for the two adjustable shots so that changing
// languages during a pause cannot jump the flight to another position.
const duration=(id,lang)=>lengths[takeKey(id,lang)]||lengths[id]||takes[Number(id.at(-1))-1]
const windowFor=id=>Math.max(duration(id,'ja'),duration(id,'en'))
const pad=windowFor('opening-01')+.7
const delay=pad-3.5
const end=PRELUDE+4+delay+windowFor('opening-06')+.65
const cuts=[[0,0],[pad,3.5],[PRELUDE+4+delay,PRELUDE+4],[end,PRELUDE+9]]
// Short repeat: liftoff, a glimpse of the transfer, then landing.
const clips=[[pad,8.5+delay],[51+delay,55+delay],[PRELUDE+delay,end]]
export const filmLength=short=>short?clips.reduce((n,[a,b])=>n+b-a,0):end
export function playbackTime(s,short=false){
 if(!short)return Math.min(end,s)
 for(const [start,stop] of clips){
  if(s<stop-start)return start+s
  s-=stop-start
 }
 return end
}
export function cameraTime(clock){
 const index=cuts.findLastIndex(([at])=>at<=clock)
 if(index===cuts.length-1)return {position:PRELUDE+9,rate:0}
 const [a,x]=cuts[index],[b,y]=cuts[index+1],rate=(y-x)/(b-a)
 return {position:x+(clock-a)*rate,rate}
}
export function screenTime(position){
 const i=cuts.findLastIndex(([,x])=>x<=position)
 if(i===cuts.length-1)return end
 const [a,x]=cuts[i],[b,y]=cuts[i+1]
 return a+(position-x)*(b-a)/(y-x)
}
// Check the same sample that has just been drawn. Ignition by itself
// cannot establish liftoff. Wait for a clearly visible gap above the pad.
export function flightEvent(f){
 if(f.phase==='pad'&&f.time<0&&!f.engine)return 'opening-01'
 if(f.phase==='ignition'&&f.engine===1&&f.altitude>=20)return 'opening-02'
 if(f.phase==='tli'&&f.engine===2)return 'opening-03'
 if(f.phase==='approach'&&f.body==='moon')return 'opening-04'
 if(f.phase==='deorbit'&&!f.engine&&f.altitude<100000)return 'opening-05'
 if(f.phase==='deploy'&&f.altitude===0&&f.speed===0)return 'opening-06'
}
const repeat=id=>id==='opening-02'||id==='opening-06'
export function flightRadio(language=()=> 'ja'){
 const heard=new Set()
 let previous=-Infinity,until=-Infinity,active
 return (f,time,short=false)=>{
  // Backwards seeks are used by the QA camera.
  if(time<previous){heard.clear();active=undefined}
  previous=time
  const id=flightEvent(f)
  if(id&&(!short||repeat(id))&&!heard.has(id)){
   heard.add(id)
   active=id
   until=time+duration(id,language())
  }
  return time<until?active:undefined
 }
}

// Offline reference table for a 30 fps capture, derived lazily so that
// the title screen never solves an extra trajectory. Not a playback clock.
let reference
function start(id){
 if(!reference){
  reference={}
  for(let i=0;i<end*30;i++){
   const s=cameraTime(i/30).position
   const line=flightEvent(flightFrame(s,Math.max(0,s-PRELUDE)))
   if(line)reference[line]??=i/30
  }
 }
 return reference[id]
}
export const broadcast=takes.map((_,i)=>{
 const id='opening-0'+(i+1)
 return {id,get at(){return start(id)},get until(){return start(id)+duration(id)}}
})
export const speakingAt=(clock,short)=>broadcast.find(({id,at,until})=>
 clock>=at&&clock<until&&(!short||repeat(id)))?.id

export function cabinSignals(f,intro){
 const thrust=!!f?.engine||f?.groundSpeed&&f.seconds==null&&intro<TERMINAL.duration
 // The legs lock early in the last cut. The pads meet the ground when the
 // terminal descent ends, and the console confirms it at the next cut.
 const pulse=f?.phase==='gear'&&intro>=TERMINAL.duration ? 'touchdown' :
  ({stage:'separation',fairing:'fairing',release:'release',
   deorbit:'attitude',earthbound:'attitude',approach:'attitude',gear:'gear',deploy:'received'})[f?.phase]
 // Jet noise power scales with the density of the surrounding air, so the
 // sound pressure at the vehicle does too. Relative to sea level, 0 at the Moon.
 const air=f?.body==='earth'?density(f.altitude)/density(0):0
 return {thrust:!!thrust,pulse,air}
}
