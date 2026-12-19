// Shared deck coordinates for the model, chart and station report.
import {clamp} from './physics.mjs'

export const winterBays=[
 {id:'rfc',x:-3.8,y:-1.43,z:.75},
 {id:'sandBath',x:-6.26,y:-1.43,z:.75},
 ...Array.from({length:10},(_,index)=>({
  id:'gasTank',index,x:-3.8-.82*(index<2?index+1:(index-2)%4),
  y:index<2?-1.43:1.43,z:index>=6?1.275:.75
 }))
]
export function towerPose(t){
 const raising=t.phase==='raise',p=t.progress
 const placed=t.ready||raising?1:t.phase==='place'?clamp((p-.64)/.36):0
 const lift=t.ready?1:raising?clamp(p/.74):0
 const open=t.ready?1:raising?clamp((p-.74)/.26):0
 // A folded tracker rests on the jack, then rises one column at a time.
 return {placed,height:.34+(t.height-.34)*lift,open}
}
