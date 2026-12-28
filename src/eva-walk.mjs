import {parkFootprint} from './park-space.mjs'
import {ground} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {buildingBlocked,deckGround,onDeck,quarter} from './building-space.mjs'
import {workBlocked,podBlocked} from './town-space.mjs'
import {yardBlocked} from './yards.mjs'
import {driverFootprint} from './driver-physics.mjs'
import {position} from './line-physics.mjs'
import {footprint} from './supply.mjs'
import {landedGuest} from './services.mjs'
import {clamp} from './physics.mjs'
import {slopeLimit} from './eva-physics.mjs'
import {outside} from './home.mjs'
import {pacedStep,pacedTrail} from './eva-pace.mjs'

export const metres=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const overlaps=(a,b,r)=>Math.abs(a.x-b.x)<r&&Math.abs(a.y-b.y)<r
export function outerLanding(w,h){
 const inner=w.habitats.find(a=>a.id===h?.doors[0]?.to)
 if(!inner)return null
 const {x,y}=outside(h,inner,.7)
 return {x,y,z:deckGround(x,y,w)}
}

// The same switchback cut-outs, jambs and stair flights as the indoor
// inspection camera. On the 0.74 m ladder the operator uses both rails.
function footing(w,a,x,y,standing=false){
 let z=deckGround(x,y,w),level=0,ladder=false
 let diff=Math.abs(z-a.z)
 for(const p of w.buildings){
  if(p.broken||!overlaps(p,{x,y},1.001))continue
  const [u,v]=quarter(x-p.x,y-p.y,(4-p.rot)%4)
  if(p.kind==='stairs'||p.kind==='ramp'){
   if(Math.abs(u+.4)>.32||Math.abs(v)>.62)continue
   const h=p.z+3*(v+.62)/1.24
   if(Math.abs(h-a.z)<=.26){z=h;level=p.level;ladder=true;break}
   if(h>a.z&&h-a.z<1.8)return null
  }else if(p.kind==='floor'&&p.level){
   if(p.hole&&Math.abs(u)<.75&&(p.level===1?v<.61:v>-.61&&u>0))continue
   if(Math.abs(p.z-a.z)<diff){z=p.z;level=p.level;diff=Math.abs(z-a.z)}
  }
 }
 // The unlimited suit can climb steep soil, never a vertical deck edge.
 const cliff=Math.abs(z-a.z)>.26&&(!a.unlimited||level||onDeck(x,y,w)||onDeck(a.x,a.y,w)||
  Math.abs(a.z-deckGround(a.x,a.y,w))>.26)
 if(!standing&&(cliff||buildingBlocked(w,x,y,.21,level,true)))return null
 return {x,y,z,ladder}
}
// A view with its own ground answers for itself.
export const supportBelow=(w,e)=>w.support?.(e)??footing(w,e,e.x,e.y,true)?.z??deckGround(e.x,e.y,w)

// Moving equipment is solid even when not under automatic dispatch.
// Do not classify a parked vehicle as a collision while servicing it.
export function machinery(w,p,margin=0){
 for(const r of w.rovers)if(metres(p,r)<1.02+margin&&Math.abs(p.z-ground(r.x,r.y,w))<1.5)
  return r.v||r.w||r.dig||r.loading?'moving':'fixed'
 for(const l of w.lines)if(l.ready&&l.kind==='rail')for(const c of l.carts){
  const car=position(l,c.s)
  if(metres(p,car)<.85+margin&&Math.abs(p.z-car.z)<1.4)
   return !l.fault&&l.mode!=='off'&&!l.blocked&&c.phase==='run'?'moving':'fixed'
 }
 const order=w.lineWork,bay=order?.bays?.[0]
 if(order?.phase==='assemble'&&bay.pieces?.some(q=>q.crane)&&overlaps(p,bay,.78+margin))
  return 'moving'
 return ''
}
export function stepSite(w,a,x,y){
 if(w.foothold)return w.foothold(a,x,y)
 const b={x,y}
 if(a.unlimited&&(yardBlocked(w,x,y,.21)||driverFootprint(w,x,y,.21)))return null
 if(!surveyed(x,y)||x> -8.4&&x<.35&&Math.abs(y)<1.84||
   x> -1.91&&x<-.09&&y> -3.3&&y<0||w.habitats.some(p=>overlaps(p,b,1.21))||workBlocked(w,x,y,.21)||
   w.fission&&metres(w.fission,b)<1.1||parkFootprint(w,b.x,b.y,.3)||w.winter.towers.some(p=>metres(p,b)<1.25)||
   podBlocked(w,x,y,.25)||w.landers.some(l=>metres(b,l)<footprint(l.tier)+.25)||
   landedGuest(w)&&metres(w.port,b)<1.85||
   w.crew.ship&&metres(w.crew.ship,b)<1.85)return null
 const bin=w.chipStore
 if(bin?.vault?.length&&Math.abs(bin.x+.61-x)<.44&&Math.abs(bin.y+.42-y)<.5)return null
 const p=footing(w,a,x,y)
 if(!p)return null
 if(w.cells.some(c=>overlaps(c,b,.75)&&p.z+1.9>c.z-c.h&&p.z<c.z+(c.k?.75:0)))return null
 if(w.debris.some(d=>overlaps(d,b,.75)))return null
 const machine=machinery(w,p)
 if(machine==='fixed')return null
 return {...p,machine}
}

// Delegated work: a bounded best-first search on the surface. Recheck
// each foot placement during execution. A blocked path ends the order.
export function footRoute(w,start,goal,reach){
 const frontier=[],seen=new Set()
 function segment(p,dx,dy,n){
  const step=Math.hypot(dx,dy)/n
  for(let k=0;k<n;k++){
   const q=stepSite(w,p,p.x+dx/n,p.y+dy/n)
   if(!q||q.machine||q.ladder||Math.abs(q.z-p.z)>.35*step)return null
   p=q
  }
  return p
 }
 function add(x,y,p,prev,cost){
  const line={x,y,p,prev,cost,score:cost+1.25*metres(p,goal)}
  let lo=0,hi=frontier.length
  while(lo<hi){
   const i=(lo+hi)>>1
   if(frontier[i].score>line.score)lo=i+1
   else hi=i
  }
  frontier.splice(lo,0,line)
  seen.add(x+8192*y)
 }
 add(0,0,start,null,0)
 while(frontier.length&&seen.size<12000){
  const n=frontier.pop()
  const range=metres(n.p,goal)
  // A service socket may be reachable only from a strip narrower than
  // the planning grid. Test the actual final footstep, including grade.
  let end
  if(range>reach&&range-reach<=.5){
   const f=(range-reach+.005)/range
   end=segment(n.p,(goal.x-n.p.x)*f,(goal.y-n.p.y)*f,6)
  }
  if(range<=reach||end){
   const route=[]
   if(end)route.push({x:end.x,y:end.y})
   for(let a=n,b;a.prev;b=a,a=a.prev){
    if(!b||b.x-a.x!==a.x-a.prev.x||b.y-a.y!==a.y-a.prev.y)route.push({x:a.p.x,y:a.p.y})
   }
   return route.reverse()
  }
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
   const u=n.x+i,v=n.y+j
   if(seen.has(u+8192*v))continue
   const step=Math.hypot(i,j)*.1
   const p=segment(n.p,.5*i,.5*j,5)
   if(p)add(u,v,p,n,n.cost+step*5)
  }
 }
 return null
}

export function stumble(e,collision=false){
 if(e.unlimited)return
 if(collision)e.machineHit=true
 if(e.fallen)return
 e.suit.damage=clamp(e.suit.damage+(collision?.75:.25))
 e.fallen=true;e.fallSeconds=0
 e.move={x:0,y:0};e.task=null;e.auto='';e.route=[]
}
export function walking(e){
 return e.phase==='outside'&&!e.fallen&&!e.task&&!!(e.route.length||e.move.x||e.move.y)
}
function track(w,e,p,d){
 e.distance+=d
 if(e.unlimited)return
 if(e.auto==='return'){
  e.backtrack=Math.max(0,e.backtrack-d)
  return
 }
 e.backtrack+=d
 if(e.move.kind)return pacedTrail(w,e,p,stepSite)
 const {x,y}=p
 const a=e.trail.at(-2),b=e.trail.at(-1)
 // Keep turns, including reversals. Straight segments do not require
 // thousands of identical breadcrumbs in the save.
 if(a&&(b.x-a.x)*(x-b.x)+(b.y-a.y)*(y-b.y)>0&&
    Math.abs((x-b.x)*(b.y-a.y)-(y-b.y)*(b.x-a.x))<1e-9)e.trail.pop()
 e.trail.push({x,y})
}
export function walkSuit(w,e,speed,fatigue,dt){
 if(e.move.kind)return pacedStep(w,e,speed,fatigue,dt,tryStep)
 return tryStep(w,e,speed,fatigue,dt,e.move)
}
function tryStep(w,e,speed,fatigue,dt,move){
 const dest=e.route[0],dx=dest?dest.x-e.x:move.x,dy=dest?dest.y-e.y:move.y
 const norm=Math.hypot(dx,dy)
 if(norm<1e-8){if(dest)e.route.shift();return ''}
 const horizontal=Math.min(speed*dt*(dest?1:Math.min(1,norm)),dest?norm:Infinity)
 let d=horizontal,p=stepSite(w,e,e.x+dx*d/norm,e.y+dy*d/norm)
 if(!p)return 'blocked'
 if(p.machine){stumble(e,true);return 'blocked'}
 const slope=Math.abs(p.z-e.z)/d
 if((p.ladder||e.ladder)&&slope>1){
  d=horizontal/Math.hypot(1,slope)
  p=stepSite(w,e,e.x+dx*d/norm,e.y+dy*d/norm)
  if(!p||p.machine)return 'blocked'
 }else if(!e.unlimited&&!p.ladder&&!e.ladder&&slope>slopeLimit(fatigue,e.suit.grit)){
  stumble(e);return 'grade'
 }
 track(w,e,p,Math.hypot(d,p.z-e.z))
 e.x=p.x;e.y=p.y;e.z=p.z;e.ladder=p.ladder
 if(dest&&metres(dest,e)<1e-7){
  e.route.shift()
  if(e.auto==='return')e.trail.pop()
 }
 return ''
}
