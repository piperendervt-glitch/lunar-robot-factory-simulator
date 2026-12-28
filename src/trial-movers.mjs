// The moving vehicles of the base as boxes, for a visitor on foot.
import {plan} from './future-plan.mjs'
import {rideDuration} from './future-ride.mjs'
import {truckAt} from './future-haul.mjs'
import {trainAt} from './future-rail.mjs'
import {crewAt} from './future-crew.mjs'
import {haulSpec,roverAt,roverSpec} from './future-machine-spec.mjs'
const box=(p,l,w,h,v=p.v)=>({x:p.x,y:p.y,yaw:p.yaw||0,l,w,z0:p.z-.2,z1:p.z+h,v:v?1:0})
export function trialMovers(state){
 let last,list
 return ()=>{
  const f=state()
  if(!f?.car)return []
  if(last===f.elapsed)return list
  last=f.elapsed
  const t=f.elapsed-rideDuration()
  list=[box(f.car,4.3,2.5,2.6),box(f.lead,4.3,2.5,2.6),box(truckAt(plan,t),haulSpec.length,haulSpec.width,4),
   box(roverAt(plan,t),roverSpec.length,roverSpec.width,4.8),
   ...f.column.map(p=>box(p,6.4,4.4,5)),
   ...trainAt(plan,t).map(p=>box(p,6.7,2.7,2.6)),
   ...crewAt(plan,t).map(p=>box(p,.5,.6,1.9,0))]
  return list
 }
}
