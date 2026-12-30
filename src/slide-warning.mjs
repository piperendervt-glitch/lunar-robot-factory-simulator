import {parkContact} from './park-space.mjs'
// An observer's short, unpowered roll-out from a received reading. No
// control, terrain write, power draw, route selection or clock advance.
import {wheel,sky,terrainLight} from './physics.mjs'
import {DT,G,roverContact} from './sim.mjs'
import {holdsGrade} from './realism.mjs'
import {vehicle,vehicleMass} from './rover.mjs'
import {friction} from './reliability.mjs'
import {ground,rockContact} from './terrain.mjs'
import {deckGround,shelter} from './building-space.mjs'
import {surveyed} from './lola.mjs'
import {roverSoil,roverSeparation,landerWall} from './traverse.mjs'
import {townBlocked} from './town-space.mjs'
import {landedGuest} from './services.mjs'
import {footprint} from './supply.mjs'
import {position,railClearance} from './line-physics.mjs'

// drive() with the rims stationary and no blade force. Reaction and drag
// are signed shear and positive rolling resistance for all wheels, in N.
export function brakedSpeed(v,m,gravity,reaction,drag,staticLimit){
 const force=reaction-gravity
 if(Math.abs(v)<.02&&(holdsGrade(gravity,drag,1,staticLimit)||Math.abs(force)<=drag))return 0
 const next=v+(force-Math.sign(v||force)*drag)/m*DT
 return v*next<0?0:next
}

function contact(w,p,x,y){
 const inward=(o,r)=>o&&Math.hypot(x-o.x,y-o.y)<r&&Math.hypot(x-o.x,y-o.y)<Math.hypot(p.x-o.x,p.y-o.y)
 const person=w.crew?.eva
 if(person?.phase==='outside'&&inward(person,1.02)&&Math.abs(person.z-ground(x,y,w))<1.2)return 'person'
 if(w.lines?.some(l=>l.kind==='rail'&&l.ready&&l.carts.some(c=>inward(position(l,c.s),railClearance))))return 'rail'
 if(w.terrain?.rough&&rockContact(w,p.x,p.y,x,y,roverSeparation(p,p)/2+(p.rockStep||0),vehicle(p).D))return 'rock'
 if(w.rovers.length>1&&roverContact(w,p,x,y))return 'vehicle'
 if(landerWall(x,y)||townBlocked(w,x,y)||inward(w.fission,1.23)||parkContact(w,x,y,.55,p)||w.winter?.towers.some(t=>inward(t,1.3))||
  w.landers.some(l=>inward(l,footprint(l.tier)+.53))||inward(landedGuest(w),2.13))return 'structure'
}

export function predictSlide(world,i){
 const r=world.rovers[i]
 if(!r?.sliding||!r.v||r.stale||r.towing!=null||world.terrain?.estimated)return
 const p={...r},w={...world,rovers:world.rovers.map(o=>o===r?p:o)}
 const model=vehicle(r),m=vehicleMass(r)+r.load,n=model.wheels
 const hx=Math.cos(r.a),hy=Math.sin(r.a),drag=friction(w,'rover'+i)
 const direction=Math.sign(r.v)
 let margin=Infinity
 // Forecast only to a stop or an encounter. Reaching the horizon alone
 // is not evidence that a rover will stop on this particular patch.
 for(let step=1;step<=12/DT;step++){
  const th=Math.atan((deckGround(p.x+hx*.3,p.y+hy*.3,w)-deckGround(p.x-hx*.3,p.y-hy*.3,w))/.6)
  const load=m*G*Math.cos(th)/n,gravity=m*G*Math.sin(th)
  const soil=roverSoil(w,p)
  const c=wheel(load,-p.v/Math.max(Math.abs(p.v),.15),model.D,model.b,soil)
  const resistance=n*c.Rc*drag
  p.v=brakedSpeed(p.v,m,gravity,n*c.H,resistance,n*c.Hmax)
  const x=p.x+hx*p.v*DT,y=p.y+hy*p.v*DT
  if(!surveyed(x,y))return
  // A zero crossing on the opposite wall of a trench is not a stop if
  // the parked wheels cannot hold that position on the following tick.
  if(!p.v&&!holdsGrade(gravity,resistance,n,c.Hmax))continue
  const hit=p.v&&contact(w,p,x,y)
  if(!hit&&p.v){
   // A negative margin anywhere means a steady return up the same
   // slope cannot be sustained even at full slip. A detour may work.
   const thrust=n*wheel(load,1,model.D,model.b,soil).H
   margin=Math.min(margin,thrust-resistance+direction*gravity)
   if(p.rockStep)delete p.rockStep
   p.x=x;p.y=y
   continue
  }
  const seconds=step*DT,reasons=[]
  if(hit)reasons.push(hit)
  if(margin<0)reasons.push('climb')
  const sun=sky(w.t+seconds,undefined,w)
  if(shelter(w,p)||!terrainLight(sun,p.x,p.y,ground(p.x,p.y,w)+.5,w))reasons.push('dark')
  return {x:p.x,y:p.y,seconds,reasons,margin:Number.isFinite(margin)?margin:null}
 }
}

export function slideLabel(event,D,short=false){
 const {reasons,x,y,seconds,margin}=event.prediction
 const words={
  person:D('EVA collision risk','船外活動中の人と接触のおそれ'),
  rail:D('Rail cart collision risk','軌道台車と接触のおそれ'),
  rock:D('Rock in the way','進路上に岩があります'),
  vehicle:D('Another rover in the way','別の機体が進路上にあります'),
  structure:D('Structure in the way','進路上に設備があります'),
  climb:D('Too little traction to climb straight back','同じ坂を登り返す力が不足'),
  dark:D('No direct sunlight at stop','停止点は日陰')
 }
 const cause=reasons.map(k=>words[k]).join(' · ')
 const lead='⚠ '+D('Sliding','滑り')+' '+String(event.i+1).padStart(2,'0')+' · '
 if(short)return lead+words[reasons[0]]
 const point='('+x.toFixed(1)+', '+y.toFixed(1)+') m'
 return lead+cause+' · '+D('Estimated stop or contact in ','停止・接触の予測 ')+seconds.toFixed(2)+' s · '+point+
  (margin<0?D(' · Traction margin ',' · 駆動力の余裕 ')+margin.toFixed(1)+' N':'')
}
