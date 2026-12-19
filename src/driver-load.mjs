import {dock} from './realism.mjs'
import {dist as distance} from './line-physics.mjs'

// The 100 kg rack train goes back empty for every new lift. At the end
// of each lift the laid part carries the train to the new work face.
export function loadTrain(d){
 const j=d.job
 j.phase='out'
 j.load=(j.seg.kg-(d.length?0:130))/j.trips
 j.stored=Math.max(0,j.stored-j.load)
}
export function workLeg(d){
 const j=d.job
 if(!j||j.phase==='deliver')return
 const end=d.length+100*j.trip/j.trips,to=d.length+100*(j.trip+1)/j.trips
 switch(j.phase){
  case 'out':return {from:0,to:end,seconds:60+end/.5,kw:.6}
  case 'lay':return {from:end,to,seconds:j.seg.work*3600/(6*j.trips),kw:6}
  case 'back':return {from:to,to:0,seconds:60+to/.5,kw:.6}
 }
}
export const charger=d=>Math.min(8*(d.feeds||1),d.switching==='local'?(d.rotaryKW??.35*d.banks*d.length/100):Infinity)
export function legFor(d){
 const j=workLeg(d)
 if(j)return j
 const s=d.shot
 if(!s)return
 if(s.phase==='load')return {kw:.5,seconds:80+distance(d,dock)/.25}
 if(s.phase==='charge'){
  // A motor-generator controls the firing sequence, the pulse itself
  // is supplied by the distributed banks.
  const kw=charger(d)
  return {kw,seconds:3600*s.energy/kw}
 }
}
export function driverLoads(w,load){
 const d=w.driver
 if(d)load('driver','driver',legFor(d)?.kw||0)
}
