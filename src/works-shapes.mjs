// Shapes shared by the fixed works of the port and of the base. SI.
import {box as B,cyl as C} from './mesh.mjs'
import {cable as straight,steel,rim,seal} from './heavy-geometry.mjs'

const {PI,cos,sin,hypot,max,min}=Math
const stone='878682'
// Pipes and cables turn on a radius of four diameters. Every corner is cut
// back by the same length on both sides and closed with a short curve.
export function cable(points,r,k=seal){
 const out=[points[0]]
 for(let i=1;i<points.length-1;i++){
  const [a,b,c]=[points[i-1],points[i],points[i+1]]
  const u=b.map((v,j)=>a[j]-v),w=b.map((v,j)=>c[j]-v),p=hypot(...u),q=hypot(...w)
  const d=min(8*r,.45*p,.45*q),turn=(u[0]*w[0]+u[1]*w[1]+u[2]*w[2])/(p*q||1)
  if(turn<-.985||d<.01){out.push(b);continue}
  for(const t of [0,.25,.5,.75,1])out.push(b.map((v,j)=>v+(1-t)**2*d*u[j]/p+t*t*d*w[j]/q))
 }
 out.push(points.at(-1))
 straight(out,r,k)
}
// Highest ground under a rectangle, and the lowest, for its foundation.
export function seat(road,x,y,w,d){
 let top=-Infinity,low=Infinity
 for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
  const z=road(x+w*(i/6-.5),y+d*(j/6-.5))
  top=max(top,z);low=min(low,z)
 }
 return {top,low}
}
// Fired tiles on a bed of the same material. The bed reaches the ground.
export function plinth(w,d,depth,nx,ny,l){
 B(0,0,-.06-depth/2,w,d,depth,'6f6d68',l?.12:0,l?.08:0)
 const a=(w-.3)/nx,b=(d-.3)/ny
 if(!l){B(0,0,-.03,w-.3,d-.3,.06,stone);return}
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)
  B((i-(nx-1)/2)*a,(j-(ny-1)/2)*b,-.04,a-.02,b-.02,.08,(i*5+j*3)%7<2?'7d7b77':(i+2*j)%5?stone:'908e89',.03,.015)
}
export function bolts(x,y,z,n,r,size=.022){
 for(let i=0;i<n;i++)C(x+r*cos(i*2*PI/n),y+r*sin(i*2*PI/n),z,size,.03,rim,6)
}
