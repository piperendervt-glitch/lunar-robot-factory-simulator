import {natural,guideRelief} from './future-relief.mjs'
import {clamp} from './physics.mjs'

const {abs,sin,cos,max,min,hypot,PI,atan2}=Math
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const mix=(a,b,u)=>a+(b-a)*u

// Uniform cubic B-spline through the survey corridor. Sample the
// centreline at half metres and integrate actual horizontal arc length.
function curve(nodes){
 const line=[]
 for(let i=1;i<nodes.length-2;i++){
  const [a,b,c,d]=nodes.slice(i-1,i+3)
  for(let j=0;j<20;j++){
   const t=j/20,v=1-t
   const at=k=>(a[k]*v**3+b[k]*(4-6*t*t+3*t**3)+c[k]*(1+3*t+3*t*t-3*t**3)+d[k]*t**3)/6
   const x=at(0),y=at(1),p=line.at(-1)
   line.push({x,y,s:p?p.s+hypot(x-p.x,y-p.y):0})
  }
 }
 const [x,y]=nodes.at(-2),a=line.at(-1)
 line.push({x,y,s:a.s+hypot(x-a.x,y-a.y)})
 const out=[]
 for(let i=0;i<line.length;i++){
  const p=line[i],q=out.at(-1)
  if(i<line.length-1&&q&&p.s-q.s<.83)continue
  const a=line[i-1]||p,b=line[i+1]||p
  let yaw=atan2(b.y-a.y,b.x-a.x)
  if(q){
   while(yaw-q.yaw>PI)yaw-=2*PI
   while(yaw-q.yaw< -PI)yaw+=2*PI
  }
  out.push({...p,yaw})
 }
 return out
}

// Short smoothing kernel to round a grade reversal without erasing
// the longer waves. Only the wheel lanes need the full correction.
function filter(values,n){
 for(let k=0;k<n;k++){
  values=values.map((v,i)=>.5*v+.25*((values[i-1]??v)+(values[i+1]??v)))
 }
 return values
}
const key=(x,y)=>Math.floor(x/6)+4096*Math.floor(y/6)
export function trail(nodes,start,end,ahead=()=>[]){
 const line=curve(nodes),last=line.at(-1)
 guideRelief([...line,...ahead(last)],line)
 const index=new Map()
 const centres=[],slopes=[]
 for(const p of line){
  const {x,y,s,yaw}=p
  const c=cos(yaw),d=sin(yaw)
  const h=natural(x,y),u=smooth((s-12)/17)*smooth((last.s-s-7)/14)
  centres.push(mix(s<50?start.z:end.z,h,u))
  slopes.push(clamp((natural(x-d,y+c)-natural(x+d,y-c))/2,-.119,.119)*u)
 }
 const lower=centres.slice(),upper=centres.slice()
 for(const sign of [-1,1]){
  for(let i=sign>0?1:line.length-2;i>=0&&i<line.length;i+=sign){
   const dz=abs(line[i].s-line[i-sign].s)*.158
   lower[i]=min(lower[i],lower[i-sign]+dz)
   upper[i]=max(upper[i],upper[i-sign]-dz)
  }
 }
 const height=filter(lower.map((z,i)=>(z+upper[i])/2),6)
 const across=filter(slopes,8)
 for(const [i,p] of line.entries()){
  p.z=height[i]
  const a=line[i-1]||p,b=line[i+1]||p,dx=b.x-a.x,dy=b.y-a.y,L=hypot(dx,dy)
  const tangent=(height[min(i+1,line.length-1)]-height[max(0,i-1)])/(b.s-a.s)
  const part={...p,gx:(tangent*dx-across[i]*dy)/L,gy:(tangent*dy+across[i]*dx)/L}
  const id=key(p.x,p.y)
  for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
   const k=id+u+4096*v
   if(!index.has(k))index.set(k,[])
   index.get(k).push(part)
  }
 }
 // Interpolate overlapping tangent planes rather than selecting a
 // nearest chord. A wheel then crosses every boundary continuously.
 function dress(x,y,z){
  const parts=index.get(key(x,y))
  if(!parts)return z
  let w=0,offset=0,closest=Infinity
  for(const p of parts){
   const dx=x-p.x,dy=y-p.y,r=dx*dx+dy*dy
   if(r>25)continue
   const a=(1-r/25)**5
   w+=a
   offset+=a*(p.z-z+dx*p.gx+dy*p.gy)
   closest=min(closest,r)
  }
  if(!w)return z
  const fade=smooth((25-closest)/20)
  // Over the last wheelbases the soil is banked up to the paving.
  const reach=.497+.6*smooth((24-hypot(x-last.x,y-last.y))/14)
  return z+clamp(offset/w,-reach,reach)*fade
 }
 return {line,dress}
}
