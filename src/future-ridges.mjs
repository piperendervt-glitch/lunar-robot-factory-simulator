// Fixed regional shell for the excursion. The old 6.4 km square cut
// straight through rising ground. Follow the relief to the edge of
// the regional survey, bounded by its half-width in each direction.
import {regionalElevation,surveyCorner,surveyLimit} from './lola.mjs'
import {MOON} from './physics.mjs'
const {hypot,max,min,abs,floor}=Math
const side=128,n=4*side,steps=40
// Fixed centre of the tour rectangle.
export const regionalRange=surveyLimit
const east=840,north=-2020,inner=3584,outer=regionalRange
const basis=surveyCorner(1,0)
const U=basis.x*east+basis.y*north,V=basis.y*east-basis.x*north
function reach(p,d){
 return d===0?Infinity:(Math.sign(d)*surveyLimit-p)/d
}
function ray(i){
 const u=2*(i%side)/side-1
 const x=i<side?u:i<2*side?1:i<3*side?-u:-1
 const y=i<side?1:i<2*side?-u:i<3*side?-1:u
 const len=hypot(x,y)
 const end=min(outer/len,reach(U,basis.x*x+basis.y*y),reach(V,basis.y*x-basis.x*y))
 return {x,y,len,end}
}
function post({x,y,len,end},j){
 const r=inner+(end-inner)*j/steps,a=east+x*r,b=north+y*r
 const h=regionalElevation(a,b)-(r*r-768*768)*len*len/(2*MOON.radius)
 return [a,b,h]
}
// Limit subpixel ripple from taking the maximum of different radial
// samples. Integrate the apparent tangent over the footprint of a
// regional sample in the fixed survey frame. Bound the rendering
// error to 1 mrad (0.94 px on axis for the 1080p rear view).
function filterRim(xyz){
 const bins=8192,scale=bins/(2*Math.PI)
 const height=new Float32Array(bins).fill(-Infinity),depth=new Float32Array(bins)
 const delta=new Float32Array(bins)
 for(let k=0;k<bins;k++){
  const a=k/scale,x=Math.sin(a),y=Math.cos(a)
  const s=max(abs(x),abs(y)),end=min(outer,reach(U,basis.x*x+basis.y*y),reach(V,basis.y*x-basis.x*y))
  const dir={x:x/s,y:y/s,len:1/s,end:end*s}
  for(let j=0;j<=steps;j++){
   const [u,v,h]=post(dir,j),r=hypot(u-east,v-north)
   const slope=(h+200)/r
   if(slope>height[k]){height[k]=slope;depth[k]=r}
  }
 }
 for(let k=0;k<bins;k++){
  const sigma=200*scale/depth[k]
  let sum=0,mass=0
  for(let i=-floor(3*sigma);i<=3*sigma;i++){
   const w=Math.exp(-.5*(i/sigma)**2)
   sum+=w*height[(k+i+bins)%bins];mass+=w
  }
  delta[k]=max(-.001,min(.001,sum/mass-height[k]))
 }
 for(let i=0;i<xyz.length;i+=3){
  const x=xyz[i]-east,y=xyz[i+1]-north,r=hypot(x,y)
  const a=(Math.atan2(x,y)*scale+bins)%bins,k=floor(a),t=a-k
  const gap=height[k]-(xyz[i+2]+200)/r
  const fade=min(1,max(0,(.005-gap)/.004))
  xyz[i+2]+=r*fade*((1-t)*delta[k]+t*delta[(k+1)%bins])
 }
}
// Retain the first 24 x 64 m bands beyond 1280 m for the outlying
// installations. Six transition bands take up the grid translation.
export const lastMoving=2816,joinRows=6
export function transition(x0,y0,i,j){
 const t=j/joinRows,r=lastMoving+(inner-lastMoving)*t
 const {x,y,len}=ray(i)
 return [x0+(east-x0)*t+x*r,y0+(north-y0)*t+y*r,(r*r-768*768)*len*len/(2*MOON.radius)]
}
let fixed
export function regionalShell(){
 if(fixed)return fixed
 // Rank angular intervals by the apparent height lost to the summit
 // on their two bounding rays. Spend vertices on the visible tangent
 // rather than on the bottom of a basin behind it.
 const cost=new Float32Array(n*(steps+1)),arcs=[]
 for(let i=0;i<n;i++){
  const dir=ray(i)
  let peak=-Infinity
  for(let j=0;j<=steps;j++){
   const [x,y,h]=post(dir,j)
   const slope=(h+200)/hypot(x-east,y-north)
   cost[j*n+i]=slope
   peak=max(peak,slope)
  }
  for(let j=0;j<=steps;j++)cost[j*n+i]=peak-cost[j*n+i]
 }
 for(let j=1;j<=steps;j++)for(let i=0;i<n;i++){
  const k=j*n+i
  const gap=min(cost[k],cost[j*n+(i+1)%n])
  if(gap<.004)arcs.push({k,gap})
 }
 arcs.sort((a,b)=>a.gap-b.gap)
 const split=new Uint8Array(cost.length).fill(1)
 // The 113 x 512 stock mesh used 57,856 vertices. Stay inside
 // Uint16, including the angular subdivisions of summit rows.
 let left=65535-(57+joinRows+steps)*n
 for(const {k} of arcs){
  const u=2*(k%side+.5)/side-1
  const add=Math.ceil(16/(1+u*u))-1
  if(left<add)break
  split[k]+=add
  left-=add
 }
 const xyz=[],indices=[]
 let previous=Array.from({length:n},(_,i)=>[i])
 for(let j=1;j<=steps;j++){
  const next=Array.from({length:n},(_,i)=>{
   const m=split[j*n+i],part=[]
   for(let t=0;t<m;t++){
    part.push(n+xyz.length/3)
    xyz.push(...post(ray(i+t/m),j))
   }
   return part
  })
  // Zipper the two polylines without leaving a T junction.
  for(let i=0;i<n;i++){
   const a=previous[i],b=next[i],na=a.length,nb=b.length,k=(i+1)%n
   let u=0,v=0
   while(u<na||v<nb){
    const p=a[u]??previous[k][0],q=b[v]??next[k][0]
    if((u+1)*nb<=(v+1)*na)indices.push(p,a[++u]??previous[k][0],q)
    else indices.push(q,p,b[++v]??next[k][0])
   }
  }
  previous=next
 }
 filterRim(xyz)
 return fixed={xyz:new Float32Array(xyz),indices:new Uint16Array(indices)}
}
