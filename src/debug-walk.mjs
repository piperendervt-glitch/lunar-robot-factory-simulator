// No inventory, work or return route. The physics clock and every tested
// foot placement are shared with EVA, including at triple speed.
import {SUIT,stride,gripForce,footLift} from './eva-physics.mjs'
import {walking,walkSuit,supportBelow} from './eva-walk.mjs'

const gait=stride()
const multiplier=e=>e.speed===3?3:1
export function debugStatus(e){
 return {pressure:SUIT.pressure,minutes:0,left:0,speed:gait.speed*multiplier(e),grip:gripForce(),
  suit:e.suit,remaining:Infinity,back:0,entrance:null,depot:0,target:'DEBUG ×'+multiplier(e),
  bob:walking(e)&&!e.ladder?footLift(e.distance,gait):0}
}
export function debugWalk(w,e,dt){
 if(e.terrainRev!==w.terrain.rev||e.structureRev!==w.rev){
  e.z=supportBelow(w,e)
  e.terrainRev=w.terrain.rev;e.structureRev=w.rev
 }
 if(!walking(e))return
 // Test each stride separately even at ×3 (3 cm by stick, up to 6 cm
 // by pace). A position target always keeps its own approach speed.
 const count=e.move.kind==='walk'?1:multiplier(e)
 for(let i=0;i<count;i++)if(walkSuit(w,e,gait.speed,0,dt))break
}
