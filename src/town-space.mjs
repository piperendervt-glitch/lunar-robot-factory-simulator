import {buildingBlocked} from './building-space.mjs'
export function townBlocked(w,x,y,r=.55){
 return buildingBlocked(w,x,y,r)||!!w.habitats?.some(h=>Math.abs(h.x-x)<1+r&&Math.abs(h.y-y)<1+r)
}
export function townOccupied(w,p,r){
 const overlap=a=>Math.hypot(Math.max(0,Math.abs(p.x-a.x)-1),Math.max(0,Math.abs(p.y-a.y)-1))<r
 return w.buildings?.some(overlap)||w.habitats?.some(overlap)||w.lineWork?.bays?.some(overlap)
}
