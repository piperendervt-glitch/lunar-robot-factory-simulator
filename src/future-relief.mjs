// Sub-post structure is an assumption for this shot only. Interpolate
// the measured posts in their raster frame, not in the car's frame.
import {ground} from './terrain.mjs'
import {cubicElevation} from './lola.mjs'
import {clamp} from './physics.mjs'
const {sin,cos,floor,ceil,min,max,sqrt,abs,PI}=Math
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
let map,soil,x0,y0,n,m
// The apron swept by the graders joins the station to the first row
// of workshops. Stones are screened out, fines remain in the dressing.
export const gradedApron={x:614,y:-2135,halfWidth:178,halfLength:89}
const basins=new Map()
// Read-only source for the renderer. Leave the lookup radius and the
// contact elevations of all surveyed depressions unchanged.
export function impactSites(){
 const sites=new Set()
 for(const list of basins.values())for(const p of list)sites.add(p)
 return sites
}
const key=(x,y)=>floor(x/12)+8192*floor(y/12)
// `line` is the whole course, `made` the part of it on bare soil. The
// relief follows the first, the dressing of the soil road the second.
// Each grid carries only a blend weight. Heights and slopes remain
// continuous functions, evaluated at the actual vertex / contact.
function reach(line){
 const map=new Float32Array(n*m).fill(256)
 let last
 for(const p of line){
  if(last&&(p.x-last.x)**2+(p.y-last.y)**2<3)continue
  const a=(p.x-x0)/2,b=(p.y-y0)/2
  for(let j=floor(b)-96;j<=b+96;j++)for(let i=floor(a)-96;i<=a+96;i++){
   const k=j*n+i,d=(i-a)**2+(j-b)**2
   if(4*d<map[k]*map[k])map[k]=2*sqrt(d)
  }
  last=p
 }
 return map
}
export function guideRelief(line,made=line){
 const X=line.map(q=>q.x),Y=line.map(q=>q.y)
 x0=floor(min(...X))-220;y0=floor(min(...Y))-220
 n=ceil((max(...X)-x0+220)/2);m=ceil((max(...Y)-y0+220)/2)
 map=reach(line)
 soil=made===line?map:reach(made)
 basins.clear()
 let seed=7236582
 const draw=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
 // Cumulative N(>D) proportional to D^-1.7, truncated to 1..30 m.
 for(let i=0;i<n*m*.062;i++){
  const x=x0+draw()*n*2,y=y0+draw()*m*2
  const r=.5*(1-(1-30**-1.7)*draw())**(-1/1.7)
  if(distanceFromCourse(x,y)<5+r*1.4)continue
  // Older depressions outnumber fresh ones. Derive the slumping axis
  // from the location, preserving both the surveyed centres and spans.
  const fresh=(1-draw())**4,angle=2.73*x-1.41*y
  const bowl={x,y,r,sq:1/(r*r),c:cos(angle)/r,s:sin(angle)/r,
   depth:r*(.035+.205*fresh),lip:.068+.157*fresh}
  for(let u=floor((x-r*1.48)/12);u<=floor((x+r*1.48)/12);u++){
   for(let v=floor((y-r*1.48)/12);v<=floor((y+r*1.48)/12);v++){
    const k=u+8192*v
    if(!basins.has(k))basins.set(k,[])
    basins.get(k).push(bowl)
   }
  }
 }
}
export const distanceFromTrail=(x,y)=>distance(soil,x,y)
export const distanceFromCourse=(x,y)=>distance(map,x,y)
function distance(map,x,y){
 if(!map)return 256
 const a=(x-x0)*.5,b=(y-y0)*.5,i=floor(a),j=floor(b)
 if(i<0||j<0||i+1>=n||j+1>=m)return 256
 const u=a-i,v=b-j,k=i+j*n
 return (map[k]*(1-u)+map[k+1]*u)*(1-v)+(map[k+n]*(1-u)+map[k+n+1]*u)*v
}
export function natural(x,y,raw=ground(x,y)){
 const d=distanceFromCourse(x,y)
 if(d>=184)return raw
 const a=smooth((d-5)/35),bank=smooth((d-4)/8)
 const cubic=cubicElevation(x,y)-raw
 const broad=1.68*sin(.051*x+.028*y+.7*sin(.041*y))+.74*cos(.066*y-.035*x)+.36*sin(.074*x-.048*y)
 const hummock=.19*cos(.263*y-.128*x)+.094*sin(.237*x+.073*y+.31*cos(.15*x))
 const fines=.046*sin(.623*x+.527*y)+.021*cos(.43*x-.568*y)
 let z=clamp(cubic,-.32,.32)+broad*(.06+.94*a)+hummock*(.06+.94*bank)+fines*bank
 const holes=basins.get(key(x,y))
 if(holes)for(const p of holes){
  const dx=x-p.x,dy=y-p.y
  if((dx*dx+dy*dy)*p.sq>=2.18)continue
  // Break the rim in long, smooth lobes. Only pull it in, so that the
  // elevation and its first derivative still vanish inside the index.
  const a=dx*p.c+dy*p.s,b=dy*p.c-dx*p.s
  const slump=.5+.5*sin(4*a+2*b)*cos(5*b-1.8*a)
  const q=(a*a+1.23*b*b)*(1+.26*slump)
  const u=max(0,1-q)
  z+=p.depth*(p.lip*max(0,1-(q-1)**2*.74)**4*(1-slump*slump)-u*u)
 }
 return raw+z*smooth((184-d)/62)
}
// Shared by the apron irradiance grid and the loose material survey.
export const screenedAlbedo=.151
