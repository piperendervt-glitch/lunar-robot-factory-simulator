// Pure queries shared by the preview and the simulation. Only the preview
// can move the requested point. A newly blocked landing must fail in place.
import {stepSite,metres,machinery} from './eva-walk.mjs'
import {deckGround,onDeck,quarter} from './building-space.mjs'
import {position} from './line-physics.mjs'
import {surveyed,surveyLimit} from './lola.mjs'

// Keep the EVA hazard margin beyond each moving vehicle's footprint.
// Check every vehicle, including one behind a parked rover.
function traffic(w,p,margin=1.5){
 for(const r of w.rovers)if((r.v||r.w||r.dig||r.loading)&&metres(p,r)<1.02+margin)return true
 for(const l of w.lines)if(l.ready&&l.carts&&!l.fault&&l.mode!=='off'&&!l.blocked)
  for(const c of l.carts)if(c.phase==='run'&&metres(p,position(l,c.s))<.85+margin)return true
 return false
}
function stand(w,x,y,z,tolerance){
 const p=stepSite(w,{x,y,z,unlimited:true},x,y)
 if(!p||p.machine||!(Math.abs(p.z-z)<=tolerance)||traffic(w,p))return null
 return {x,y,z:p.z,ladder:p.ladder}
}

// Rendered stair treads are discrete, while walking follows a continuous
// flight. Project a tread onto the flight at its own height, never below it.
function tread(w,x,y,z){
 for(const b of w.buildings){
  if(b.broken||b.kind!=='stairs'||Math.abs(x-b.x)>1||Math.abs(y-b.y)>1)continue
  const [u,v]=quarter(x-b.x,y-b.y,(4-b.rot)%4)
  const along=(z-b.z)*1.24/3-.62
  if(Math.abs(u+.4)>.37||Math.abs(along-v)>.11||Math.abs(along)>.625)continue
  const [dx,dy]=quarter(Math.max(-.719,Math.min(-.081,u)),Math.max(-.61999,Math.min(.61999,along)),b.rot)
  const p=stand(w,b.x+dx,b.y+dy,z,.01)
  if(p?.ladder)return p
 }
 return null
}

export function warpSite(w,point,snap=false){
 if(!point)return null
 const {x,y,z}=point
 if(![x,y,z].every(Number.isFinite)||!surveyed(x,y)||Math.abs(z)>surveyLimit)return null
 if(!snap)return stand(w,x,y,z,1e-6)
 const stair=tread(w,x,y,z)
 if(stair)return stair
 const floor=deckGround(x,y,w),deck=onDeck(x,y,w)
 // Soil contacts are refined on the height field. Allow extra tolerance
 // only for the physical thickness of deck plates and floor trim.
 const soil=!deck&&Math.abs(floor-z)<=.001
 const direct=stand(w,x,y,z,.04)
 if(direct&&(soil||deck||direct.ladder||direct.z!==floor))return direct
 // An upper floor edge can provide footing just beside a stair opening.
 // Never use the earth below a raised strike, even across a small lip.
 if(!soil&&!deck&&!w.buildings.some(b=>!b.broken&&Math.abs(x-b.x)<1.61&&Math.abs(y-b.y)<1.61&&
    (b.kind==='stairs'||b.kind==='ramp'||(b.kind==='floor'||b.kind==='base')&&Math.abs(z-b.z)<=.04)))return null
 if(traffic(w,point,1.5-.6)||machinery(w,point,-.6))return null
 for(let i=1;i<=5;i++){
  const n=i===5?48:4*(i+1)
  for(let k=0;k<n;k++){
   const a=2*Math.PI*k/n,dx=Math.cos(a),dy=Math.sin(a)
   let r=.12*i
   // Measure the actual 3D displacement. On a slope a horizontal
   // 60 cm search would otherwise lose the entire outer ring.
   for(let attempt=0;attempt<3;attempt++){
    const u=x+r*dx,v=y+r*dy
    const p=stand(w,u,v,soil?deckGround(u,v,w):z,.04)
    if(!p)break
    const d=Math.hypot(p.x-x,p.y-y,p.z-z)
    if(d>.6){r*=.59999/d;continue}
    const bare=!p.ladder&&!onDeck(u,v,w)&&p.z===deckGround(u,v,w)
    if(soil===bare)return p
    break
   }
  }
 }
 return null
}

export function debugWarp(w,e,point){
 if(!e?.unlimited||e.phase!=='outside')return 'state'
 const p=warpSite(w,point)
 if(!p)return 'blocked'
 Object.assign(e,p,{move:{x:0,y:0},route:[],auto:''})
 return ''
}
