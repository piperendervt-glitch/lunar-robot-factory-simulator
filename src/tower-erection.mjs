// The portable gantry installs the base, drive and climbing collar.
// Subsequently the collar, not the overhead hook, lifts the growing mast.
import {MOON} from './physics.mjs'
import {quarter} from './building-space.mjs'
import {townBlocked} from './town-space.mjs'
import {ground} from './terrain.mjs'

export const towerParts=[...Array(8).fill(10),6.5,1,4,2,...Array(16).fill(10),...Array(3).fill(10)]
export const towerStages=29
export function towerProof(mass,kg=30){
 const force=kg*MOON.g,brake=force*.04
 // The 80 kg footing and the loose 30 kg ballast stay on the ground.
 const thrust=(mass-110)*MOON.g/2
 // Tipping about the outer foot at x=1, not the mast centre.
 const torque=(kg*3+40*1)*MOON.g,resisting=(mass-110+80-40)*MOON.g
 return {kg,force,brake,thrust,torque,resisting,
  ok:brake<=3&&thrust<=260&&1.25*torque<=resisting}
}
export function clearJib(w,p){
 // Assemble outwards from the collar, along the proof-lift corridor.
 for(let j=3;j<=8;j++){
  const [dx,dy]=quarter(.5*j,0,p.rot)
  const x=p.x+dx,y=p.y+dy
  if(townBlocked(w,x,y,.46)||ground(x,y,w)>p.z+.55||
    w.cells.some(c=>Math.hypot(c.x-x,c.y-y)<1.1)||
    w.landers.some(l=>Math.hypot(l.x-x,l.y-y)<3))return false
 }
 return true
}
export function towerStage(placed,u,height){
 const count=(offset,n)=>Math.max(0,Math.min(n,placed-offset))
 return {foot:count(0,8),drive:count(8,4),jib:count(12,4),mast:count(16,12),
  testing:placed===28,height:placed===28?height:0,locked:placed>=16&&placed<28&&u>=.4&&u<=.76}
}
