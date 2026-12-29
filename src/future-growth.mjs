// Where the first landing grew into a works, and the hill that overlooks it.
// Six sites stand side by side along the visitors' road in the order in
// which they were built. +Y of each site faces the road.
import {clamp} from './physics.mjs'
const {PI,sin,cos,min,max,hypot,sqrt,sign,abs}=Math
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}

// x, y, level, frontage, depth, heading, workshops in site coordinates,
// grade of the bank. Four metres lie between sites 4 and 5: that bank is
// tamped to 38 degrees, so that it ends where the lower floor begins.
// The lander stands on the highest ground of its own plot. Every other
// platform lies between the two ends of the street in front of it.
export const growthSites=[
 [428,-2099,-205.3,18,20,PI],
 [408.5,-2099,-206.8,16,20,PI],
 [386.5,-2098,-208.1,23,22,PI,[[-2,0]]],
 [364.75,-2098.5,-209.9,14.5,21,PI],
 [376,-2073,-206.8,22,32,PI/2,[[0,2.8],[0,-9.7]],.78],
 [380,-2028,-203.2,56,40,PI/2,[[-18,13],[18,13],[-18,-13],[18,-13]]]
].map(([x,y,z,front,depth,yaw,shops=[],bank=.6])=>({x,y,z,yaw,front,depth,shops,bank,
 width:yaw===PI?front:depth,length:yaw===PI?depth:front}))

// The spoil of the quarries, heaped beside the street. The road turns off
// at `turn`, climbs the north flank, runs south along the far edge of the
// top and comes back north along the near one, so that the stop looks
// over the base on the passenger's side.
export const lookout={turn:-2000,radius:12,west:292,east:316,south:-2048,end:-2037,top:-192.5,
 climb:[[0,-202],[18,-202],[88,-192.5],[260,-192.5]]}

const box=(x,y,x0,x1,y0,y1)=>hypot(max(0,x0-x,x-x1),max(0,y0-y,y-y1))
// Repose slopes with a rounded crown and toe. `d` is the distance outside
// the level ground, `z` the survey beneath.
function heap(z,level,d,slope){
 if(d<=0)return level
 const span=slope*(sqrt(d*d+4)-2),a=abs(z-level)
 if(a<=span-1.5)return z
 const h=level+sign(z-level)*span
 if(a>span+1.5)return h
 // Blend the last metre and a half on either side of the toe.
 const u=(span+1.5-a)/3
 return h+(z-h)*u*u*(3-2*u)
}
// One graded yard under the six platforms. It carries on the level of
// whichever of the two streets is nearer.
export function growthYard(streetWest,streetNorth){
 const level=(x,y)=>{
  const a=max(0,y+2113),b=max(0,x-355),w=b*b/(a*a+b*b+1e-9)
  return streetWest(x)*w+streetNorth(y)*(1-w)
 }
 return (x,y,z)=>{
  if(x<320||x>470||y< -2140||y> -1965)return z
  const d=min(box(x,y,355,438.5,-2113,-2048),box(x,y,355,403,-2113,-1994))
  if(d>32)return z
  const u=min(438.5,max(355,x)),v=min(-1994,max(-2113,y))
  return heap(z,level(u,v),d,.5)
 }
}
// Loose rubble tipped over the edge runs out in shallow tongues.
export function lookoutHill(x,y,z){
 if(x<180||x>345||y< -2175||y> -1925)return z
 const d=box(x,y,lookout.west-5.5,lookout.east+3.5,lookout.south-lookout.radius-5.5,-2016)
 if(d>90)return z
 const angle=Math.atan2(y+2038,x-302)
 const tongue=.8*sin(9*angle+1.3*sin(5*angle))+.45*sin(23*angle+.11*d)+.3*sin(.41*x+.29*y)
 return heap(z,lookout.top,max(0,d-smooth(d/9)*tongue),.6)
}
// Lanes of the three couriers which carry parts between the sites, and
// the place of the inspector at the gate of the largest.
export const courierLanes=[
 [[431.5,-2112.2],[411.5,-2112.2]],
 [[403.5,-2112.2],[384.6,-2112.2]],
 [[354.3,-2107.6],[354.3,-2066]],
 [[355.3,-2034.5]]
]
// Finished platforms. Outside each one the bank meets the yard at the
// angle of repose, and the four neighbours never overlap.
export function platforms(stages){
 return (x,y,z)=>{
  if(x<345||x>450||y< -2115||y> -1985)return z
  for(const p of stages){
   const d=hypot(max(0,abs(x-p.x)-p.width/2),max(0,abs(y-p.y)-p.length/2))
   if(d<=0)return p.z
   if(d<9)z=clamp(z,p.z-p.bank*d,p.z+p.bank*d)
  }
  return z
 }
}
