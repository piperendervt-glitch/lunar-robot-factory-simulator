// Where the hexagonal tiles of the printed shell lie. The outside is a
// capsule of 8 m radius standing on a straight wall of 5 m. Rows of tiles
// follow it from the ground to the ridge. Where the round ends close in,
// a row drops a tile now and then, and the tiles beside it are cast to fit:
// each one takes the ground that is nearer to it than to any other.
import {SHELL,HOME} from './shelter.mjs'

const {PI,sin,cos,hypot,round,min,max,abs,floor}=Math
const R=SHELL.outer,W=SHELL.wall,top=W+R*PI/2
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
// Nearest point of the skin, with the direction outwards.
export function onSkin([x,y,z],half){
 const c=max(-half,min(half,x)),d=[x-c,y,max(0,z-W)],l=hypot(...d)||1,n=d.map(v=>v/l)
 return {p:[c+R*n[0],R*n[1],z<W?z:W+R*n[2]],n}
}
// Way round the wall: along the south side to the east, and back.
function rim(d,half){
 const L=2*half
 if(d<L)return [-half+d,0,-1]
 if((d-=L)<PI)return [half,sin(d),-cos(d)]
 if((d-=PI)<L)return [half-d,0,1]
 d-=L
 return [-half,-sin(d),cos(d)]
}
function seeds(half){
 // Four rows on the wall and ten on the dome, with a joint at the bend.
 const rows=14,list=[]
 for(let j=0;j<rows;j++){
  const s=j<4?(j+.5)*W/4:W+(j-3.5)*(top-W)/10,a=max(0,s-W)/R,r=R*cos(a),z=min(s,W)+R*sin(a)
  // A row round the ends is measured by angle, so its length depends on r.
  const L=4*half+2*PI*r,n=max(1,round(L/SHELL.grid))
  for(let i=0;i<n;i++){
   let d=(i+(j%2)/2+.25)*L/n%L
   d=d<2*half?d:d<2*half+PI*r?2*half+(d-2*half)/r:d<4*half+PI*r?d-PI*r+PI:4*half+PI+(d-4*half-PI*r)/r
   const [c,nx,ny]=rim(d,half)
   list.push([c+r*nx,r*ny,z])
  }
 }
 return list
}
// Keep the side of a flat polygon where n·p <= k.
export function clip(points,n,k){
 const out=[]
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],u=dot(n,a)-k,v=dot(n,b)-k
  if(u<=0)out.push(a)
  if(u*v<0){const f=u/(u-v);out.push(a.map((q,j)=>q+(b[j]-q)*f))}
 }
 return out
}
function cell(i,list,half){
 const {p,n}=onSkin(list[i],half)
 const u=abs(n[2])>.9?[n[2],0,-n[0]]:[-n[1],n[0],0],l=hypot(...u),e=u.map(v=>v/l)
 const f=[n[1]*e[2]-n[2]*e[1],n[2]*e[0]-n[0]*e[2],n[0]*e[1]-n[1]*e[0]],s=1.9
 let poly=[[-s,-s],[s,-s],[s,s],[-s,s]].map(([a,b])=>p.map((v,j)=>v+a*e[j]+b*f[j]))
 for(let j=0;j<list.length;j++)if(j!==i){
  const d=sub(list[j],list[i])
  if(dot(d,d)<11)poly=clip(poly,d,dot(d,list[i])+dot(d,d)/2)
 }
 return {p,n,poly}
}
const plans=new Map()
// Mouths of the ways in, one for each home, on the south side.
export const MOUTH={half:1.9,top:3}
export const mouths=n=>Array.from({length:n},(_,i)=>(i-(n-1)/2)*HOME.pitch)
export function tiling(units){
 if(plans.has(units))return plans.get(units)
 const half=HOME.pitch*(units-1)/2
 let list=seeds(half)
 for(let pass=0;pass<5;pass++)list=list.map((q,i)=>{
  if(q[2]<4.5)return q
  const {poly}=cell(i,list,half),c=poly.reduce((s,v)=>s.map((a,j)=>a+v[j]/poly.length),[0,0,0])
  return onSkin(c.map((v,j)=>q[j]+(v-q[j])*.7),half).p
 })
 const doors=mouths(units),tiles=[]
 for(let i=0;i<list.length;i++){
  const c=cell(i,list,half)
  let parts=[clip(c.poly,[0,0,-1],0)]
  for(const x of doors)if(c.p[1]<0&&abs(c.p[0]-x)<3.6&&c.p[2]<4.6)parts=parts.flatMap(p=>{
   const middle=clip(clip(p,[1,0,0],x+MOUTH.half),[-1,0,0],MOUTH.half-x)
   return [clip(p,[1,0,0],x-MOUTH.half),clip(p,[-1,0,0],-x-MOUTH.half),clip(middle,[0,0,-1],-MOUTH.top)]
  })
  parts=parts.filter(p=>p.length>2&&area(p)>.02)
  // The machine lays a tile when the course at its middle is due.
  for(const poly of parts){
   const m=poly.reduce((s,v)=>s.map((a,j)=>a+v[j]/poly.length),[0,0,0])
   tiles.push({poly,n:c.n,mid:m,id:i,course:min(SHELL.courses-1,floor(m[2]/SHELL.course)),kg:area(poly)*SHELL.tile*SHELL.rho})
  }
 }
 plans.set(units,tiles)
 return tiles
}
export function area(p){
 let s=[0,0,0]
 for(let i=1;i<p.length-1;i++){
  const a=sub(p[i],p[0]),b=sub(p[i+1],p[0])
  s=[s[0]+a[1]*b[2]-a[2]*b[1],s[1]+a[2]*b[0]-a[0]*b[2],s[2]+a[0]*b[1]-a[1]*b[0]]
 }
 return hypot(...s)/2
}
