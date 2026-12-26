// Single indexed surface per rigid member. The extra attributes carry
// roughness, metallic fraction, finish and the local blanket coordinates.
import * as T from 'three'
const {cos,sin,PI,abs,min,max,hypot}=Math
const swatch={
 paint:['dadce0',.43,.16,0],ivory:['e6e7e9',.38,.08,0],dark:['51565a',.48,.52,0],
 black:['202329',.62,.06,0],rubber:['151618',.83,.03,0],steel:['bfc3c6',.26,.82,0],
 alloy:['909599',.35,.73,0],accent:['db4b27',.38,.19,0],glass:['172440',.076,.63,4],
 chrome:['e9edf0',.085,.98,7],carbon:['313337',.34,.4,8],brushed:['c7cbd0',.28,.81,9],
 blueHeat:['897fa8',.45,.42,0],straw:['c7b18a',.43,.47,0],char:['39383a',.8,.08,10],
 gold:['ffd7a7',.128,.965,2],copper:['ffb98c',.14,.948,2],fabric:['e1e1e1',.83,.01,1],
 flashing:['ffbc8e',.14,.948,11],
 tread:['979798',.49,.63,12],binder:['c9c8c1',.8,.02,13],
 enamel:['e6e7e9',.38,.08,14],
 // The nozzle interpolates colour and roughness along the hot wall.
 // All stops must use the same shader branch as the oxidised metal.
 polished:['c7cbd0',.28,.81,0],gore:['ffd7a7',.128,.965,15],
 quilt:['e2e2e2',.83,.01,5],silk:['e2e2e4',.69,.005,6],
 hem:['c9c7c0',.75,.06,1],titanium:['797371',.39,.75,0],soot:['776259',.65,.56,0],
 temper:['665451',.39,.73,0],bronze:['aa693b',.36,.67,0],dust:['8f8477',.65,.31,0],
 ink:['262b31',.58,.07,3],silver:['eeeae3',.108,.97,2]
}
for(const a of Object.values(swatch))a.splice(0,1,...new T.Color('#'+a[0]).toArray())
export const plus=(a,d,t=1)=>[a[0]+t*d[0],a[1]+t*d[1],a[2]+t*d[2]]
export const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
const unit=a=>{const l=hypot(...a)||1;return a.map(x=>x/l)}
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export function basis(a,b){
 const w=unit(plus(b,a,-1)),u=unit(cross(abs(w[2])>.95?[0,1,0]:[0,0,1],w))
 return [u,cross(w,u),w]
}
export function builder(fine,hull=false){
 const xyz=[],rgb=[],stock=[],uv=[],idx=[],normals=[]
 function vert(p,m,s=1,u=0,v=0,n){
  const [r,g,b,rough,metal,id]=swatch[m]
  const i=xyz.length/3
  xyz.push(...p);rgb.push(r*s,g*s,b*s);stock.push(rough,metal,id,hull?1:0);uv.push(u,v)
  if(n)normals.push(i,...n)
  return i
 }
 function quad(a,b,c,d){idx.push(a,b,d,b,c,d)}
 function grid(nx,ny,fn,reverse=false){
  const k=xyz.length/3
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   fn(i/nx,j/ny,i,j)
   if(i&&j){
    const a=k+(j-1)*(nx+1)+i-1
    if(reverse)quad(a,a+nx+1,a+nx+2,a+1)
    else quad(a,a+1,a+nx+2,a+nx+1)
   }
  }
 }
 // Three vertices per corner, connecting the face insets with 12 chamfers.
 function box(p,size,m,bevel=0,yaw=0){
  const d=size.map(x=>x*.5),c=cos(yaw),s=sin(yaw)
  const e=fine?min(bevel,...d.map(x=>x*.87)):0
  function at(x,y,z,k){
   x*=d[0]-(k===0?0:e);y*=d[1]-(k===1?0:e);z*=d[2]-(k===2?0:e)
   return vert([p[0]+c*x-s*y,p[1]+s*x+c*y,p[2]+z],m)
  }
  const points=[]
  for(let i=0;i<8;i++)points.push([0,1,2].map(k=>at(i&1?1:-1,i&2?1:-1,i&4?1:-1,k)))
  for(let k=0;k<3;k++){
   const a=(k+1)%3,b=(k+2)%3,h=1<<k,l=1<<a,w=1<<b
   quad(points[0][k],points[w][k],points[w+l][k],points[l][k])
   quad(points[h][k],points[h+l][k],points[h+w+l][k],points[h+w][k])
   if(e)for(const i of [0,l,w,w+l]){
    const v=[points[i][a],points[i][b],points[i+h][b],points[i+h][a]]
    quad(...(i===0||i===l+w?v:v.reverse()))
   }
  }
  if(e)for(let i=0;i<8;i++)idx.push(...([1,2,4,7].includes(i)?points[i]:points[i].slice().reverse()))
 }
 function tube(a,b,r,m,n=10,rt=r,cap=true){
  // At a distance the subpixel pipe ends are buried in their fittings.
  const radius=max(r,rt)
  n=fine?n:min(n,radius>.33?12:radius>.21?8:radius>.114?6:4)
  if(!fine&&radius<=.119)cap=false
  const [u,v,w]=basis(a,b),k=xyz.length/3,len=hypot(...plus(a,b,-1))
  // Keep the last strip's grain at full pitch across the UV seam.
  const seam=m==='carbon'||m==='brushed'||m==='chrome'
  for(let i=0;i<n+Number(seam);i++){
   const q=2*PI*i/n,d=plus(u.map(x=>x*cos(q)),v,sin(q))
   const normal=rt===r?d:unit(plus(d,w,(r-rt)/len))
   vert(plus(a,d,r),m,1,q*r,0,normal)
   vert(plus(b,d,rt),m,1,q*r,len,normal)
  }
  for(let i=0;i<n;i++){
   const l=k+2*i,h=seam?l+2:k+2*((i+1)%n)
   quad(l,h,h+1,l+1)
  }
  if(cap)for(const j of [0,1]){
   const first=xyz.length/3
   for(let i=0;i<n;i++){
    const a=(k+2*i+j)*3
    vert(xyz.slice(a,a+3),m)
    if(i>=2)idx.push(first,first+i-j,first+i-(1-j))
   }
  }
 }
 function pipe(path,r,m,n=8){
  for(let i=1;i<path.length;i++)tube(path[i-1],path[i],r,m,n,r,false)
 }
 function ball(p,r,m,n=12){
  n=fine?n:r>.19?8:6
  grid(n,n/2,(a,b)=>{
   const q=a*2*PI,h=(b-.5)*PI,d=[cos(q)*cos(h),sin(q)*cos(h),sin(h)]
   vert(plus(p,d,r),m,1,a,b,d)
  })
 }
 function geometry(){
  const g=new T.BufferGeometry()
  for(const [key,a,w] of [['position',xyz,3],['color',rgb,3],['coat',stock,4],['uv',uv,2]])
   g.setAttribute(key,new T.Float32BufferAttribute(a,w))
  g.setIndex(idx)
  g.computeVertexNormals()
  const attr=g.attributes.normal
  for(let i=0;i<normals.length;i+=4)attr.setXYZ(normals[i],normals[i+1],normals[i+2],normals[i+3])
  g.computeBoundingBox()
  return g
 }
 return {fine,vert,quad,grid,box,rod:tube,pipe,ball,geometry,get triangles(){return idx.length/3}}
}

