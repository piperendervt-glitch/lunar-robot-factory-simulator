// Short spurs for reversible six-wheel tenders. Tie the final approach
// to the longitudinal profile across the whole width of the trunk.
import {lane} from './future-lanes.mjs'
import {clamp} from './physics.mjs'

const {abs,min,max,hypot}=Math
const fade=d=>{const t=clamp(d);return 1-t*t*(3-2*t)}
function distance(x,y,points){
 let gap=Infinity
 for(let i=1;i<points.length;i++){
  const p=points[i-1],q=points[i]
  const a=x-p.x,b=y-p.y,u=q.x-p.x,v=q.y-p.y
  const t=clamp((a*u+b*v)/(u*u+v*v))
  gap=min(gap,hypot(a-t*u,b-t*v))
 }
 return gap
}
export function serviceLanes(tanks,ascent,yardRoad,rideAt){
 const north=(road,y)=>rideAt(y-road[0].y,road).z
 // The eastern tank line lies north of the cart. Back clear of the
 // valve, turn on the slab and follow the long ramp around the bottles.
 const base=tanks.y-9.5,turn=-1635,top=-1606
 const chamber=tanks.z,level=north(yardRoad,top)
 const depot=lane(6,[[tanks.x+3,base,chamber],[327,base,chamber],[335,turn,chamber],
  [335,top,level],[350,top,level]])
 const bench=north(ascent,-2081)
 const seam=lane(6,[[597.4,-2081,bench],[590,-2081,bench]])
 const lanes=[depot,seam]
 for(const l of lanes)l.tender=true
 function bed(x,y,z){
  if(x>304&&x<345&&y> -1654&&y< -1595){
   const d=distance(x,y,depot.points)
   if(z===undefined)return d<=3
   if(d>9)return z
   const ramp=chamber+(level-chamber)*clamp((y-turn)/(top-turn))*clamp((x-326)/5)
   const tie=clamp((x-338)/7)
   const surface=ramp+tie*(north(yardRoad,y)-ramp)
   return z+fade((d-3)/6)*(surface-z)
  }
  if(x>595&&x<604&&abs(y+2081)<7){
   const d=distance(x,y,seam.points)
   if(z===undefined)return d<=3
   const w=fade((d-3)/3)*fade(max(0,-2083.7-y)/.3)
   return z+w*(north(ascent,y)-z)
  }
  return z
 }
 return {lanes,bed}
}
