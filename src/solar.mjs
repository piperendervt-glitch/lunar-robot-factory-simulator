// Direct sunlight and sight lines in deck coordinates. No camera state or
// render-time mesh queries enter the heat or electrical balance.
import {SOLAR,MIRROR,BLOCK,clamp,EARTH_DIR,HORIZON} from './physics.mjs'
import {RADIUS,HINGE,OPEN,NOSE_BASE,NOSE_LENGTH,noseRadius} from './hatch.mjs'

export const RECEIVER=[-2.7,0,2.45]
// The traverser on cell zero projects farther north than a standard rail.
export const filmOffset=c=>c.id===0?1.34:.54
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const up=[0,0,1]
function deckSun({pitch=0,roll=0},{x=0,y=0,z}){
 const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll),v=z*cr-y*sr
 return [x*cp-v*sp,y*cr+z*sr,x*sp+v*cp]
}

// Conservative boxes around the engine, bus, spine, bridge, garage, hopper
// and the base of the open furnace. Its receiver projects above its sides.
const ship=[
 [-9.6,-1,.61,-7.6,1,2.61],[-7.6,-1.48,.13,-3.33,1.48,3.09],
 [-7.6,-.14,3.09,-3.33,.14,3.51],[-2.15,-1.24,.92,-.5,1.24,1.19],
 [-1.66,-2.95,0,-.34,-1.35,1.62],[-3.18,-1.835,.83,-2.22,-1.245,1.245],
 [-3.33,-.97,.13,-2.12,.97,1.94]
]
// The doors have moved 5.57 m aft and rotated through OPEN. In this pose
// the bottom of each curved skin is one radius below its cylinder axis.
// Three tapered steps bound the split ogive (see mountHatches).
const cos=Math.cos(OPEN),sin=Math.sin(OPEN)
const yAxis=2.65-HINGE.y*cos+HINGE.z*sin
const zAxis=3.51+RADIUS*(1+cos)+.009-HINGE.y*sin-HINGE.z*cos
for(const s of [-1,1]){
 const section=(x0,x1,r)=>{
  const y=s*yAxis
  ship.push([x0-5.57,y-r,zAxis-r,x1-5.57,y+r,zAxis+r])
 }
 section(-3.33,NOSE_BASE,RADIUS)
 for(let i=0;i<3;i++)section(NOSE_BASE+i*NOSE_LENGTH/3,NOSE_BASE+(i+1)*NOSE_LENGTH/3,noseRadius(i*NOSE_LENGTH/3))
}

// A slab intersection on p + t d. The solar ray is unbounded, whereas
// heating and reflected rays stop at their receiver (t = 1).
function hit(p,d,end,box){
 let start=0
 for(let i=0;i<3;i++){
  if(d[i]===0){
   if(p[i]<box[i]||p[i]>box[i+3])return false
  }else{
   const a=(box[i]-p[i])/d[i],b=(box[i+3]-p[i])/d[i]
   start=Math.max(start,Math.min(a,b));end=Math.min(end,Math.max(a,b))
   if(start>end)return false
  }
 }
 return true
}
const center=c=>[c.x+(c.slide?.x||0),c.y+(c.slide?.y||0),c.z+1.94]
// For specular reflection the normal bisects the directions to the Sun
// and the receiver. An exactly opposed pair has zero projected area.
function aim(origin,sun){
 const d=delta(RECEIVER,origin),r=Math.hypot(...d)
 const n=d.map((a,i)=>a/r+sun[i]),l=Math.hypot(...n)
 return l>1e-12?n.map(a=>a/l):axes(sun)[0]
}
function axes(n){
 const l=Math.hypot(n[0],n[1])
 if(l<1e-12)return [[0,1,0],[-1,0,0]]
 return [[-n[1]/l,n[0]/l,0],[-n[2]*n[0]/l,-n[2]*n[1]/l,l]]
}

// Reuse each occluder across the rays on a single face. The lattice is
// treated as opaque. Test large tracked wings as oriented rectangles.
function sight(w,source,sun,target){
 const boxes=[],plates=[]
 for(const c of w.cells){
  // For frame-to-frame heat exchange test only intervening objects.
  // The two terminal frame envelopes include the thermal interfaces.
  if(c===target||target&&c===source)continue
  const {x,y,z,h,k}=c
  boxes.push([x-.5,y-.5,z-h,x+.5,y+.5,z])
  if(!k||c===source)continue
  const [X,Y]=center(c)
  if(k==='film'){
   const a=Y+filmOffset(c)
   boxes.push([X-.4,a,z+.19,X+.4,a+3,z+.21])
  }else if(k==='mirror'||k==='solar'){
   const o=center(c),n=!sun?up:k==='mirror'?aim(o,sun):sun
   const [u,v]=axes(n)
   plates.push({o,n,u,v,half:k==='mirror'?1:1.5})
   boxes.push([X-.08,Y-.08,z,X+.08,Y+.08,o[2]])
  }else boxes.push([X-.46,Y-.46,z,X+.46,Y+.46,z+(k==='block'?.3:.74)])
 }
 return (p,d,end=Infinity)=>{
  // All lander components are west of the starter rail.
  if(p[0]<0||d[0]<0)for(const [i,box] of ship.entries()){
   if(w.equipment&&((i===3&&!w.equipment.rails)||(i===5&&!w.equipment.sieve)||(i===6&&!w.equipment.furnace)))continue
   if(hit(p,d,end,box))return false
  }
  for(const box of boxes)if(hit(p,d,end,box))return false
  for(const {o,n,u,v,half} of plates){
   const cos=dot(n,d)
   if(!cos)continue
   const a=delta(o,p),t=dot(n,a)/cos
   if(t>0&&t<end&&Math.abs(dot(a,u)-t*dot(d,u))<=half&&Math.abs(dot(a,v)-t*dot(d,v))<=1)return false
  }
  return true
 }
}

// Sight from the garage mast to the illuminated column in deck space.
export function clearSpectrum(w,eye,column,sun){
 const light=deckSun(w,sun),clear=sight(w,null,light)
 return clear(eye,delta(column,eye),1)&&clear(column,light)
}

// The high-gain feed is on the outboard side of the garage roof.
// A site may supply a different local Earth vector and horizon.
export function earthVisible(w,sun=w.sun){
 const [x,y,z]=w.earthDir||EARTH_DIR
 if(w.tip||z<=Math.sin(w.earthHorizon??HORIZON))return false
 return sight(w,null,deckSun(w,sun))([-.43,-2.7,1.75],deckSun(w,{x,y,z}))
}
export function mirrorBeam(w,c,sun=w.sun){
 const points=[]
 if(!sun.vis||w.tip)return {normal:up,cosine:0,visible:0,kw:0,points}
 const light=deckSun(w,sun),o=center(c),normal=aim(o,light)
 const cosine=clamp(dot(light,normal)),[u,v]=axes(normal),clear=sight(w,c,light)
 // Nine equal-area facets. A facet must see both ends of its optical path.
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const p=o.map((x,k)=>x+(i*u[k]+j*v[k])*2/3)
  if(clear(p,light)&&clear(p,delta(RECEIVER,p),1))points.push(p)
 }
 const visible=points.length/9
 const kw=SOLAR*sun.vis*MIRROR.area*cosine*MIRROR.reflectance*visible/1000
 return {normal,cosine,visible,kw,points}
}

// Fixed faces. Return cosine times the illuminated fraction. The caller
// applies the visible fraction of the solar disc separately.
export function sunFactor(w,c,sun=w.sun){
 if(!sun.vis||w.tip)return 0
 const light=deckSun(w,sun)
 if(light[2]<=0)return 0
 const clear=sight(w,c,light),film=c.k==='film'
 const [x,y]=center(c),rows=film?6:2,dy=film?.5:Math.sqrt(BLOCK.window)/2
 const start=y+(film?filmOffset(c):-dy),z=c.z+(film?.2:.3)
 let lit=0
 for(let i=0;i<rows;i++)for(const side of [-1,1]){
  if(clear([x+side*(film?.2:dy/2),start+(i+.5)*dy,z],light))lit++
 }
 return light[2]*lit/(2*rows)
}

export function thermalSight(w,c,b){
 const [x,y]=center(c),p=[x,y,c.z+.23]
 const d=delta([b.x,b.y,b.z-b.h/2],p)
 return Number(sight(w,c,w.sun?.vis?deckSun(w,w.sun):null,b)(p,d,1))
}
