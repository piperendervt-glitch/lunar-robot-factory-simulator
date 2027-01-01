import {dock} from './realism.mjs'
import {freightField} from './apron.mjs'
import {plan} from './sim.mjs'
import {footprint,landingSite} from './supply.mjs'
import {townBlocked} from './town-space.mjs'

// Try a surveyed, paved apron before opening a new site west of the
// hangars. Keep the eastern staging lane free for the growing fleet.
function* choices(w,remote){
 for(const pad of w.aprons||[])if(pad.paved&&!pad.damage)yield pad
 if(w.landing)yield w.landing
 if(remote){
  for(const dx of [-10,10,-20,20])for(const dy of [0,-10,-20,-30])yield {x:freightField.x+dx,y:freightField.y+dy}
  return
 }
 for(const x of [-18,-24,-30,-36,-42,-48])for(const y of [-10,-16,-22,-28])yield {x,y}
}

// A rover may cross a road or cable. A parked lander would block it
// indefinitely. Include the as-yet unbuilt portion of a planned line.
function crossesLine(w,x,y,r){
 for(const line of w.lines||[]){
  const path=line.corners||line.points||[]
  for(let i=1;i<path.length;i++){
   const a=path[i-1],dx=path[i].x-a.x,dy=path[i].y-a.y
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)))
   if(Math.hypot(x-a.x-t*dx,y-a.y-t*dy)<r+.8)return true
  }
 }
 return false
}

export function nextLanding(w,tier='small',reserve=null){
 if(w.order||w.tip)return null
 const r=footprint(tier)
 for(const {x,y} of choices(w,reserve&&w.realism?.remote)){
  // Leave the heavy cargo apron and its ramp free for the next flight.
  if(reserve&&Math.hypot(x-reserve.x,y-reserve.y)<r+footprint('large')+1.5)continue
  const landing={x,y}
  if(w.rovers.some(p=>Math.hypot(x-p.x,y-p.y)<r+1))continue
  if(crossesLine(w,x,y,r))continue
  if(w.aprons?.some(p=>(p.x!==x||p.y!==y)&&Math.hypot(x-p.x,y-p.y)<r+3))continue
  // Use the order desk's slope, structural clearance and ramp checks.
  // Also check access after touchdown, including a manual freight waypoint.
  const site=landingSite({...w,landing},tier,p=>{
   if(townBlocked(w,p.x,p.y,.7)||!plan(w,dock,p))return false
   const after={...w,landers:[...w.landers,{tier,x,y}]}
   return !!plan(after,dock,{...p,id:-4})
  })
  if(site)return landing
 }
 return null
}
