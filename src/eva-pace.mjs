// Two continuous orders in world coordinates. A target is a position in
// metres. A pace is a direction and an unloaded, rested speed in m/s.
import {clamp} from './physics.mjs'
import {packRates,stride} from './eva-physics.mjs'

const normal=stride().speed
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function pointAt(e){
 const m=e.move,d=distance(m.target,e)
 m.x=d>.03?(m.target.x-e.x)/d:0
 m.y=d>.03?(m.target.y-e.y)/d:0
}
export function setPace(e,kind,v){
 if(!Number.isFinite(v?.x)||!Number.isFinite(v.y))return 'invalid'
 const {x,y,speed}=v,n=Math.hypot(x,y)
 if(!Number.isFinite(n)||speed!==undefined&&(!Number.isFinite(speed)||speed<0))return 'invalid'
 const blocked=!!e.move.blocked
 if(kind==='walk'){
  e.move={kind,target:{x,y},speed:speed??0,blocked}
  pointAt(e)
 }else{
  if(!(speed<=1.8)||!n&&speed)return 'invalid'
  e.move=speed?{kind,x:x/n,y:y/n,speed,blocked}:{x:0,y:0}
 }
 e.error=''
 return ''
}

export function pacedStep(w,e,ordinary,fatigue,dt,step){
 const m=e.move
 let speed=ordinary*m.speed/normal
 if(m.kind==='walk'){
  const d=distance(m.target,e)
  // Track a moving target at its own speed with 6 cm clearance at the
  // end of a tick. This avoids repeated 2.5 m/s sprints and pauses.
  const follow=m.speed>.05?m.speed+8*(d-.06-m.speed*dt):d/dt
  speed=Math.min(2.5,d/dt,Math.max(.05,follow))
 }
 const attempt=(x,y)=>step(w,e,speed,fatigue,dt,{x,y})
 let err=attempt(m.x,m.y)
 m.blocked=err==='blocked'
 if(m.blocked&&!e.fallen&&m.x&&m.y){
  // Project the same requested displacement onto each wall axis. Never
  // slide past a moving machine, a failed grade test or a lost foothold.
  const horizontal=Math.abs(m.x)>=Math.abs(m.y)
  err=horizontal?attempt(m.x,0):attempt(0,m.y)
  if(err==='blocked'&&!e.fallen)err=horizontal?attempt(0,m.y):attempt(m.x,0)
 }
 if(m.kind==='walk'&&!e.fallen)pointAt(e)
 // A held order can resume as soon as the obstruction moves. Static
 // contact is feedback on the current move, not a completed assignment.
 return err==='blocked'&&!e.fallen?'':err
}

// Manual orders always finish in one tick. Charge for that tick's actual
// travel, including a partial last step or the tangential part of a slide.
export function stepCost(w,e,dt,light,outside){
 const {x,y,z,exertion,suit:{damage}}=e
 const ordinary=stride(exertion,(e.part?.kg||0)+e.sample).speed
 outside(w,e,dt)
 const ratio=clamp(Math.hypot(e.x-x,e.y-y,e.ladder?e.z-z:0)/(dt*ordinary),0,2)
 return {ratio,pack:packRates('walk',damage,light,ratio)}
}

// A shortcut must also be walkable in reverse. Leave ladders, changes
// of level and steep or obstructed pieces at the original resolution.
function clear(w,site,a,b){
 const n=Math.ceil(distance(a,b)/.03)
 let p=b
 for(let i=1;i<=n;i++){
  const t=i/n,q=site(w,p,b.x+t*(a.x-b.x),b.y+t*(a.y-b.y))
  if(!q||q.machine||q.ladder||Math.abs(q.z-p.z)>.25*distance(q,p)||
     Math.abs(q.z-b.z-t*(a.z-b.z))>.02)return false
  p=q
 }
 return n>0
}
export function pacedTrail(w,e,{x,y,z,ladder},site){
 const trail=e.trail
 if(ladder||e.ladder){trail.push({x,y});return}
 const pending=(trail.at(-1)?.pending||0)+1
 trail.push({x,y,z,pending})
 if(pending<32)return
 // Simplify a bounded batch against the ORIGINAL samples. Repeated
 // pairwise removal can drift arbitrarily far from a curved path.
 const path=trail.splice(-pending)
 if(Number.isFinite(trail.at(-1)?.z))path.unshift(trail.at(-1))
 else trail.push({x:path[0].x,y:path[0].y})
 function keep(lo,hi){
  const a=path[lo],b=path[hi]
  if(hi>lo+1){
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,d2=dx*dx+dy*dy+dz*dz
   let error=.03,cut=0
   for(let i=lo+1;i<hi;i++){
    const p=path[i],u=p.x-a.x,v=p.y-a.y,h=p.z-a.z
    const t=d2?clamp((u*dx+v*dy+h*dz)/d2):0
    const off=Math.hypot(u-dx*t,v-dy*t,h-dz*t)
    if(off>error){error=off;cut=i}
   }
   if(!cut&&!clear(w,site,a,b))cut=(lo+hi)>>1
   if(cut){keep(lo,cut);keep(cut,hi);return}
  }
  trail.push({x:b.x,y:b.y,z:b.z})
 }
 keep(0,path.length-1)
}
