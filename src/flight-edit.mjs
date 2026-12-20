import {PRELUDE} from './opening.mjs'
import {TERMINAL} from './physics.mjs'

// The track coordinates are the original camera edit. The playback clock
// stretches only the countdown and the bay opening, never the 3.85 s fall.
const lengths=typeof __LENGTHS__==='undefined'?{}:__LENGTHS__
const takes=[6.8,2.96,7.1,11.6,8.5,5.6]
const pad=(lengths['opening-01']||takes[0])+.7
const delay=pad-3.5
const end=PRELUDE+4+delay+(lengths['opening-06']||takes[5])+.65
const cuts=[[0,0],[pad,3.5],[PRELUDE+4+delay,PRELUDE+4],[end,PRELUDE+9]]
export const broadcast=[.3,pad+.5,38.7+delay,55.1+delay,67.2+delay,PRELUDE+4+delay].map((at,i)=>{
 const id='opening-0'+(i+1)
 return {id,at,until:at+(lengths[id]||takes[i])}
})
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
export const speakingAt=(clock,short)=>broadcast.find(({id,at,until})=>
 clock>=at&&clock<until&&(!short||id==='opening-02'||id==='opening-06'))?.id

export function cabinSignals(f,intro){
 const thrust=!!f?.engine||f?.groundSpeed&&f.seconds==null&&intro<TERMINAL.duration
 const pulse=({stage:'separation',fairing:'separation',release:'separation',
  deorbit:'attitude',earthbound:'attitude',approach:'attitude',gear:'attitude',deploy:'received'})[f?.phase]
 return {thrust:!!thrust,pulse}
}
