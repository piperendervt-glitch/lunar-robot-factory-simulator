// Ways of making parts that boxes and turned bars cannot give: plates cut
// from an outline with holes, pipes bent on a radius, hoses that hang, and
// painted figures. SI, in the frame that is current when they are called.
import {ShapeUtils,Vector2} from 'three'
import {cyl as C,rod as R,place,facets,swept} from './mesh.mjs'

const {PI,cos,sin,hypot,min,max,acos,tan}=Math,TAU=2*PI
const area=o=>o.reduce((s,[x,y],i)=>{const [u,v]=o[(i+1)%o.length];return s+x*v-u*y},0)/2
// Corners [x,y,radius] become short arcs. A missing radius takes r.
export function soft(points,r=0,n=3){
 const out=[]
 points.forEach(([x,y,q=r],i)=>{
  if(!q){out.push([x,y]);return}
  const [a,b]=points.at(i-1),[c,d]=points[(i+1)%points.length]
  const ux=a-x,uy=b-y,vx=c-x,vy=d-y,p=hypot(ux,uy),s=hypot(vx,vy)
  const half=acos(max(-1,min(1,(ux*vx+uy*vy)/(p*s))))/2,e=min(q/tan(half),.47*p,.47*s)
  for(let j=0;j<=n;j++){const t=j/n,f=(1-t)**2*e/p,g=t*t*e/s;out.push([x+f*ux+g*vx,y+f*uy+g*vy])}
 })
 return out
}
export const round=(x,y,r,n=16,from=0)=>Array.from({length:n},(_,i)=>[x+r*cos(from+TAU*i/n),y+r*sin(from+TAU*i/n)])
export const slot=(x,y,w,h,r=.4*min(w,h),n=3)=>soft([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]],r,n)
// Move an outline inwards by d along the mean normal of each corner.
function inset(o,d){
 return o.map(([x,y],i)=>{
  const [a,b]=o.at(i-1),[c,e]=o[(i+1)%o.length],p=hypot(x-a,y-b)||1,q=hypot(c-x,e-y)||1
  const nx=-(y-b)/p-(e-y)/q,ny=(x-a)/p+(c-x)/q,k=nx*nx+ny*ny
  if(k<1e-6)return [x,y]
  const f=min(2/k,2.2)*d
  return [x+nx*f,y+ny*f]
 })
}
// A flat plate about z=0. The edge of the outline is chamfered by bev.
export function plate(outline,t,tint,{holes=[],bev=0,side=tint}={}){
 const o=area(outline)>0?outline:outline.toReversed(),H=holes.map(h=>area(h)<0?h:h.toReversed())
 const flat=bev?inset(o,bev):o,all=[...flat,...H.flat()]
 const tris=ShapeUtils.triangulateShape(flat.map(p=>new Vector2(...p)),H.map(h=>h.map(p=>new Vector2(...p))))
 const top=[],low=[]
 for(const [a,b,c] of tris){
  const q=[all[a],all[b],all[c]],A=area(q)
  // Three points of one straight edge leave a sliver without area.
  if(Math.abs(A)<1e-8)continue
  if(A<0)q.reverse()
  top.push(q.map(([x,y])=>[x,y,t/2]));low.push(q.toReversed().map(([x,y])=>[x,y,-t/2]))
 }
 facets(top,tint);facets(low,tint)
 const wall=(a,b,z,y,k)=>facets(a.map(([u,v],i)=>{
  const j=(i+1)%a.length;return [[u,v,z],[...a[j],z],[...b[j],y],[...b[i],y]]}),k)
 if(bev){wall(flat,o,-t/2,-t/2+bev,tint);wall(o,o,-t/2+bev,t/2-bev,side);wall(o,flat,t/2-bev,t/2,tint)}
 else wall(o,o,-t/2,t/2,side)
 for(const h of H)wall(h,h,-t/2,t/2,side)
}
// Mounting frames. A profile stands along the machine: x forward, y up.
// A flank faces port (1) or starboard (-1) and an end faces fore (1) or
// aft (-1), with x to the right of whoever reads the figures on it.
export const profile=(y,fn)=>place([0,y,0],[1,0,0],[0,0,1],[0,-1,0],fn)
export const flank=(p,s,fn)=>place(p,[-s,0,0],[0,0,1],[0,s,0],fn)
export const end=(p,s,fn)=>place(p,[0,s,0],[0,0,1],[s,0,0],fn)
export const at=(p,fn)=>place(p,[1,0,0],[0,1,0],[0,0,1],fn)
// Axis of a turned part laid along x or y.
export const lay=(p,axis,fn)=>axis==='x'?place(p,[0,1,0],[0,0,1],[1,0,0],fn):place(p,[0,0,1],[1,0,0],[0,1,0],fn)

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)}
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
// Carry one frame along the path without twisting it.
export function tube(path,r,tint,n=8){
 let u
 const rings=path.map((p,i)=>{
  const t=unit(sub(path[min(path.length-1,i+1)],path[max(0,i-1)]))
  u??=Math.abs(t[2])<.9?[0,0,1]:[1,0,0]
  const k=dot(u,t);u=unit(u.map((v,j)=>v-k*t[j]))
  const w=cross(t,u),R=typeof r==='function'?r(i/(path.length-1)):r
  return Array.from({length:n},(_,j)=>{const a=TAU*j/n,c=R*cos(a),s=R*sin(a);return p.map((v,m)=>v+c*u[m]+s*w[m])})
 })
 swept(rings,tint)
}
// Straight runs joined by bends of one radius.
export function bent(points,radius,n=4){
 const out=[points[0]]
 for(let i=1;i<points.length-1;i++){
  const b=points[i],a=sub(points[i-1],b),c=sub(points[i+1],b),p=hypot(...a),q=hypot(...c)
  const half=acos(max(-1,min(1,dot(a,c)/(p*q))))/2,d=min(radius/tan(half||1),.48*p,.48*q)
  if(half>1.55){out.push(b);continue}
  for(let j=0;j<=n;j++){const t=j/n;out.push(b.map((v,m)=>v+(1-t)**2*d*a[m]/p+t*t*d*c[m]/q))}
 }
 out.push(points.at(-1))
 return out
}
export const pipe=(points,r,tint,radius=4*r,n=8,seg=4)=>tube(bent(points,radius,seg),r,tint,n)
// A slack line through its clips.
export function hose(points,r,tint,n=8,seg=5){
 const path=[]
 for(let i=0;i<points.length-1;i++){
  const a=points[max(0,i-1)],b=points[i],c=points[i+1],d=points[min(points.length-1,i+2)]
  for(let j=0;j<seg;j++){
   const t=j/seg
   path.push(b.map((v,m)=>.5*(2*v+(c[m]-a[m])*t+(2*a[m]-5*v+4*c[m]-d[m])*t*t+(3*v-a[m]-3*c[m]+d[m])*t*t*t)))
  }
 }
 path.push(points.at(-1))
 tube(path,r,tint,n)
}
// Guard rail 1.05 m high along a path of deck points, for a suited hand.
export function railing(path,tint,l,h=1.05,gap=1.1){
 const up=(p,z)=>[p[0],p[1],p[2]+z],r=l===2?.022:.03,n=l===2?10:5
 pipe(path.map(p=>up(p,h)),r,tint,.12,n,l===2?4:1)
 if(!l)return
 if(l)pipe(path.map(p=>up(p,.54*h)),.8*r,tint,.12,l===2?8:4,l===2?4:1)
 for(let i=0;i<path.length-1;i++){
  const [a,b]=[path[i],path[i+1]],k=max(1,Math.round(hypot(...sub(b,a))/gap))
  for(let j=i?1:0;j<=k;j++){
   const p=a.map((v,m)=>v+(b[m]-v)*j/k)
   R(p,up(p,h),r,tint,n)
   if(l===2)C(p[0],p[1],p[2]+.01,.055,.02,tint,8)
  }
 }
}
// Hexagon heads on a circle about z.
export function studs(n,r,z,size,tint,from=0,h=.6*size){
 for(let i=0;i<n;i++){const a=from+TAU*i/n;C(r*cos(a),r*sin(a),z+h/2,size,h,tint,6)}
}
// Painted figures: strokes on a grid four wide and six high.
const font={
 0:[[0,0,4,0,4,6,0,6,0,0]],1:[[1,5,2,6,2,0],[1,0,3,0]],2:[[0,6,4,6,4,3,0,3,0,0,4,0]],3:[[0,6,4,6,4,0,0,0],[1,3,4,3]],4:[[0,6,0,2.4,4,2.4],[3,6,3,0]],
 5:[[4,6,0,6,0,3.4,4,3.4,4,0,0,0]],6:[[4,6,0,6,0,0,4,0,4,3.2,0,3.2]],7:[[0,6,4,6,1.6,0]],8:[[0,0,4,0,4,6,0,6,0,0],[0,3,4,3]],9:[[4,2.8,0,2.8,0,6,4,6,4,0,0,0]],
 E:[[4,0,0,0,0,6,4,6],[0,3,3,3]],X:[[0,0,4,6],[0,6,4,0]],C:[[4,0,0,0,0,6,4,6]],R:[[0,0,0,6,4,6,4,3,0,3],[2,3,4,0]],P:[[0,0,0,6,4,6,4,3,0,3]],V:[[0,6,2,0,4,6]],L:[[0,6,0,0,4,0]],
 T:[[0,6,4,6],[2,6,2,0]],H:[[0,0,0,6],[4,0,4,6],[0,3,4,3]],A:[[0,0,2,6,4,0],[.8,2.2,3.2,2.2]],K:[[0,0,0,6],[4,6,0,2.6],[1.4,3.6,4,0]],W:[[0,6,1,0,2,4,3,0,4,6]],N:[[0,0,0,6,4,0,4,6]],O:[[0,0,4,0,4,6,0,6,0,0]],
 S:[[4,6,0,6,0,3,4,3,4,0,0,0]],D:[[0,0,0,6,3,6,4,5,4,1,3,0,0,0]],M:[[0,0,0,6,2,3,4,6,4,0]],I:[[2,0,2,6]],G:[[4,6,0,6,0,0,4,0,4,2.6,2.4,2.6]],Y:[[0,6,2,3,4,6],[2,3,2,0]],U:[[0,6,0,0,4,0,4,6]],F:[[0,0,0,6,4,6],[0,3,3,3]],'-':[[.6,3,3.4,3]],
}
// Centred on the origin in x and y, h high, standing 2 mm proud of z=0.
export function figures(text,h,tint){
 const k=h/6,w=.95*k,pitch=5.7*k,x0=-pitch*(text.length-1)/2-2*k,quads=[]
 ;[...text].forEach((ch,i)=>{for(const line of font[ch]||[])for(let j=0;j+3<line.length;j+=2){
  const [a,b,c,d]=line.slice(j,j+4).map(v=>v*k),L=hypot(c-a,d-b),u=(c-a)/L*w/2,v=(d-b)/L*w/2,X=x0+i*pitch,Y=-h/2
  quads.push([[X+a-u+v,Y+b-v-u,.002],[X+c+u+v,Y+d+v-u,.002],[X+c+u-v,Y+d+v+u,.002],[X+a-u-v,Y+b-v+u,.002]])
 }})
 facets(quads,tint)
}
// Slanted bars in a strip w long and h high on the plane z=0.
export function stripes(w,h,tint,pitch=.24,z=.003){
 const q=[],n=Math.ceil(w/pitch)+1
 // Keep the part of a band on the inner side of one end of the strip.
 const clip=(o,s)=>o.flatMap((p,i)=>{
  const [x,y]=o.at(i-1),[u,v]=p,a=w/2-s*x,b=w/2-s*u,k=a/(a-b)
  return [...(a*b<0?[[x+k*(u-x),y+k*(v-y)]]:[]),...(b>=0?[p]:[])]
 })
 for(let i=-1;i<n;i++){
  const a=-w/2+i*pitch,b=a+pitch/2
  const o=clip(clip([[a,-h/2],[b,-h/2],[b+h,h/2],[a+h,h/2]],1),-1)
  if(o.length>2&&area(o)>1e-6)q.push(o.map(([x,y])=>[x,y,z]))
 }
 facets(q,tint)
}
