// The edit changes the clock and camera only. Times in the right column are
// physical event times, including the unpowered intervals between burns.
import {mission,firstMission,flightState,terminal} from './physics.mjs'

export const PRELUDE=76
function sequence(f){
 return [
  ['pad',0,-3.5],['ignition',3.5,0],['turn',8.5,10],
  ['maxq',12.5,f.maxq.t-14],['turn',15.5,f.maxq.t+12],
  ['cutoff',19.5,f.cutoff],['stage',20.5,f.separation],['second',24.5,f.second],
  ['fairing',26.5,f.fairing],['insertion',30.5,f.fairing+4],
  ['parking',34,f.park.t],['tli',38.5,f.tli],['release',42.5,f.end.t],
  ['earthbound',46.5,f.end.t+28],['coast',51,f.end.t+36000],['approach',55,f.patch.t],
  ['loi',59,f.loi],['orbit',62.5,f.orbit],['deorbit',66,f.deorbit],
  ['deorbit',67,f.fall],['braking',69.5,f.ignition],['descent',73.5,f.handoff-10],
  ['descent',PRELUDE,f.handoff]
 ]
}
let profile,cuts
export function flightFrame(seconds,intro=0,plan){
 if(!profile||profile.tier!==plan?.tier||plan&&profile.landed!==plan.landed){
  const next=plan?firstMission(plan.tier,plan.landed):mission()
  if(next.valid===false)throw new RangeError('Unflyable first flight')
  profile=next
  cuts=sequence(profile)
 }
 if(seconds>=PRELUDE){
  const vertical=terminal(intro),time=profile.handoff+intro
  // The polar solution ends directly above the site. Keep tracking
  // the Moon and replace the handoff height with the vertical descent.
  const {earth,moon,up,lunarAxis,altitude}=flightState(profile,time)
  const relative=p=>p.map((v,i)=>v+up[i]*(altitude-vertical.altitude))
  return {...vertical,time,rate:1,earth:relative(earth),moon:relative(moon),lunarAxis,rangeToSite:0,
   phase:intro<1.35?'descent':intro<4?'gear':'deploy',body:'moon',groundSpeed:true}
 }
 const i=cuts.findIndex(([,start])=>start>seconds)-1
 const [phase,start,from]=cuts[i],[,stop,to]=cuts[i+1]
 const part=(seconds-start)/(stop-start)
 // More screen time close to each planet. Display the derivative of MET.
 const power=phase==='earthbound'?3:phase==='approach'?2:1
 const x=phase==='approach'?1-part:part
 const fraction=phase==='approach'?1-x**power:x**power
 const time=from+(to-from)*fraction
 const rate=(to-from)/(stop-start)*power*x**(power-1)
 return {...flightState(profile,time),phase,part,seconds,rate,local:phase==='descent',
  tier:profile.tier??'heavy',scale:profile.rocket.scale??1}
}
