// The camera orbits its subject at a fixed distance. When a building or a
// lander stands on that line, turn about the subject by the smallest angle
// that leaves it in view. With no open side the old bearing stays.
import {ground} from './terrain.mjs'
import {footprint} from './supply.mjs'

// Bays and pods fill a 2 m square. Leave room for the camera beside them.
const half=1.3,storey=3.6
const turns=[0,.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4,1.75,-1.75,2.1,-2.1,2.45,-2.45,2.8,-2.8,Math.PI]
export function clearAzimuth(w,p,az,alt,dist){
 const base=p.z??ground(p.x,p.y,w)+.75,out=Math.cos(alt),up=Math.max(0,Math.sin(alt))
 const rooms=[...w.buildings||[],...(w.habitats||[]).filter(h=>!h.home)]
 const hidden=a=>{
  for(let d=.6;d<dist+.3;d+=.3){
   const x=p.x+d*out*Math.sin(a),y=p.y-d*out*Math.cos(a),z=base+d*up
   if(w.landers.some(l=>Math.hypot(l.x-x,l.y-y)<footprint(l.tier))||
    rooms.some(b=>Math.abs(b.x-x)<half&&Math.abs(b.y-y)<half&&z<b.z+storey))return true
  }
  return false
 }
 return az+(turns.find(t=>!hidden(az+t))||0)
}
