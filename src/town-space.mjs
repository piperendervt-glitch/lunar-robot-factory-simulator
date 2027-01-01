import {driverFootprint} from './driver-physics.mjs'
import {buildingBlocked} from './building-space.mjs'
import {yardBlocked} from './yards.mjs'
import {heavyContact} from './heavy-space.mjs'
import {palletContact} from './pallet-space.mjs'

// Landing coordinates are historical. Only a pod still resting on its
// legs blocks this spot. The collecting rover has its own footprint.
export const podRadius=.35
export const podOnGround=p=>p.truck==null&&p.stored==null
export function podBlocked(w,x,y,r,hx=0,hy=0){
 return !!w.ryuguLog?.landings?.some(p=>podOnGround(p)&&Math.abs(p.x-x)<hx+podRadius+r&&
  Math.hypot(Math.max(0,Math.abs(p.x-x)-hx),Math.max(0,Math.abs(p.y-y)-hy))<podRadius+r)
}
// Excavation and rigid shells close the entire bay to both rovers and EVA.
export function workBlocked(w,x,y,r){
 if(w.workshop&&Math.abs(x-w.workshop.x)<1+r&&Math.abs(y-w.workshop.y)<1+r)return true
 const p=w.lineWork?.plan
 return !!(p?.method||p?.shell==='iron')&&Math.abs(p.x-x)<1+r&&Math.abs(p.y-y)<1+r
}
export const townClearance=.55
export function townBlocked(w,x,y,r=townClearance,inside=false,ignore){
 if(w.heavy?.length&&heavyContact(w,x,y,r,ignore))return true
 if(w.pallets?.length&&palletContact(w,x,y,r))return true
 const link=w.port?.bridge
 if(!inside&&link?.open){
  const {a,b}=link,u=b.x-a.x,v=b.y-a.y
  const t=Math.min(1,Math.max(0,((x-a.x)*u+(y-a.y)*v)/(u*u+v*v)))
  if(Math.hypot(x-a.x-u*t,y-a.y-v*t)<r+.7)return true
 }
 if(workBlocked(w,x,y,r)||podBlocked(w,x,y,r))return true
 return !!w.driver&&driverFootprint(w,x,y,r)||yardBlocked(w,x,y,r)||buildingBlocked(w,x,y,r)||!!w.habitats?.some(h=>Math.abs(h.x-x)<1+r&&Math.abs(h.y-y)<1+r)
}
export function townOccupied(w,p,r){
 if(w.heavy?.length&&heavyContact(w,p.x,p.y,r))return true
 if(w.pallets?.length&&palletContact(w,p.x,p.y,r))return true
 const overlap=a=>Math.hypot(Math.max(0,Math.abs(p.x-a.x)-1),Math.max(0,Math.abs(p.y-a.y)-1))<r
 return !!w.workshop&&overlap(w.workshop)||podBlocked(w,p.x,p.y,r)||yardBlocked(w,p.x,p.y,r)||!!w.driver&&driverFootprint(w,p.x,p.y,r,true)||w.buildings?.some(overlap)||w.habitats?.some(overlap)||w.lineWork?.bays?.some(overlap)
}
