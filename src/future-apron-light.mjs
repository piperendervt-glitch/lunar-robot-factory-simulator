import {roofGrid,screenedAlbedo} from './future-sun-grid.mjs'
import {gradedApron} from './future-relief.mjs'

// A static solar projection for the indirect path. The real-time shadow
// windows follow the observer and cannot see the full length of the ridge.
// The excursion's clock and light direction are fixed. Project the fixed
// structural triangles once, independently of where the passenger looks.
const {ceil,floor,round,min,max,sqrt,abs,PI}=Math
const width=1088,height=224,bottom=-288
const solarLux=136000
const cell=(x,y)=>round((x-120)/2)+512*round((y+2480)/2)

export function sunPatches(sun,survey,roots){
 const soil=survey.image.data,h=sqrt(1-sun.z*sun.z),u=sun.x/h,v=sun.y/h,s=sun.z/h
 // Centre the cross-beam window on the survey, even at grazing
 // incidence from due east. The former south-east origin clipped it.
 const left=round(-2024*u-640*v)-width/2
 const n=width*height,depth=new Float32Array(n),rho=new Float32Array(n)
 const nx=new Float32Array(n),ny=new Float32Array(n),nz=new Float32Array(n)
 // q is a horizontal coordinate across the solar beam. The second
 // coordinate is height minus the rise up-sun. A 1 x 1 m pixel in
 // these coordinates has projected area h square metres.
 function raster(o){
  if(!o.isMesh||o.isInstancedMesh||!o.castShadow)return
  const {position:p,color:c,surf}=o.geometry.attributes
  if(!c||o.geometry.index)return
  const a=p.array,b=c.array,m=o.matrixWorld.elements
  const metal=o.material.userData.hardware&&surf?.array
  const X=m[12],Y=m[13],Z=m[14]
  // Only the packed structural draws, translated from local survey
  // points. Articulated equipment and detailed instances stay dynamic.
  if(m[0]!==1||m[5]!==1||m[10]!==1)return
  for(let k=0;k<a.length;k+=9){
   const x=a[k]+X,y=a[k+1]+Y,z=a[k+2]+Z
   const ax=a[k+3]-a[k],ay=a[k+4]-a[k+1],az=a[k+5]-a[k+2]
   const bx=a[k+6]-a[k],by=a[k+7]-a[k+1],bz=a[k+8]-a[k+2]
   const d=u*x+v*y,ad=u*ax+v*ay,bd=u*bx+v*by
   const q=u*y-v*x-left,aq=u*ay-v*ax,bq=u*by-v*bx
   const t=z-s*d-bottom,at=az-s*ad,bt=bz-s*bd
   const det=aq*bt-at*bq
   if(det<=1e-6)continue
   const x0=max(0,ceil(q+min(0,aq,bq))),x1=min(width-1,q+max(0,aq,bq))
   const y0=max(0,ceil(t+min(0,at,bt))),y1=min(height-1,t+max(0,at,bt))
   if(x0>x1||y0>y1)continue
   const dx=ay*bz-az*by,dy=az*bx-ax*bz,dz=ax*by-ay*bx
   const scale=1/sqrt(dx*dx+dy*dy+dz*dz)
   for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
    const A=((i-q)*bt-(j-t)*bq)/det,B=((j-t)*aq-(i-q)*at)/det
    if(A<0||B<0||A+B>1)continue
    const r=i+j*width,D=d+A*ad+B*bd
    if(D<=depth[r])continue
    depth[r]=D
    nx[r]=dx*scale;ny[r]=dy*scale;nz[r]=dz*scale
    // Vertex pigments are linear. Only the diffuse lobe contributes to
    // this integral. Bare hardware keeps its separate specular path.
    const coat=.2126*b[k]+.7152*b[k+1]+.0722*b[k+2]
    rho[r]=coat*(1-(metal?metal[k]:o.material.metalness||0))
   }
  }
 }
 for(const root of roots){
  root.updateWorldMatrix(true,true)
  root.traverseVisible(raster)
 }
 const groups=new Map()
 for(let r=0;r<n;r++){
  const d=depth[r]
  if(!d)continue
  const q=r%width+left,x=u*d-v*q,y=v*d+u*q,z=floor(r/width)+bottom+s*d
  if(z<soil[4*cell(x,y)+3])continue
  const a=nx[r],b=ny[r],c=nz[r],cos=sun.x*a+sun.y*b+sun.z*c
  if(cos<=0)continue
  // Coalesce the visible projected area on each side independently,
  // keeping perpendicular walls separate along a corner.
  const side=abs(c)>.75?2:abs(a)>abs(b)?1:0
  const key=side+3*(floor(x/12)+256*(floor(y/12)+512*floor(z/12)))
  let m=groups.get(key)
  if(!m){
   m={x:0,y:0,z:0,nx:0,ny:0,nz:0,area:0,flux:0}
   groups.set(key,m)
  }
  const w=rho[r]*h
  m.x+=x*w;m.y+=y*w;m.z+=z*w
  m.nx+=a*w;m.ny+=b*w;m.nz+=c*w
  m.area+=h/cos;m.flux+=w
 }
 const patches=[]
 for(const m of groups.values())if(m.flux>0){
  const len=sqrt(m.nx*m.nx+m.ny*m.ny+m.nz*m.nz)
  m.x/=m.flux;m.y/=m.flux;m.z/=m.flux
  m.nx/=len;m.ny/=len;m.nz/=len
  patches.push(m)
 }
 function shaded(x,y,z){
  const D=u*x+v*y,i=round(u*y-v*x-left),j=round(z-s*D-bottom)
  return i>=0&&i<width&&j>=0&&j<height&&depth[i+width*j]>D+1
 }
 return {patches,shaded}
}

// Surveyed surface normals and the heights of the intervening roofs
// control which part of each lit wall is visible from the valley.
// Include the eastern leg of the trail and the high ground beyond it.
// Previously the last column was west of that entire leg, so clamping
// to the unlit border erased every return from the surrounding slopes.
export const footprint={x:200,y:-2280,step:8,w:118,h:74}
// Complete the soil exitance *after* the first-bounce survey. Do not
// feed the added light back into itself or into the road's direct pass.
export function returnApron(survey,plan,levels){
 const {x,y,step,w,h}=footprint,{data,width}=survey.image
 const roof=roofGrid([...plan.terraces,plan.hall,...plan.homes,...plan.greenhouses],survey)
 const g=gradedApron
 for(let j=0;j<(h-1)*step;j+=2)for(let i=0;i<(w-1)*step;i+=2){
  const u=x+i,v=y+j,k=(u-120)/2+width*((v+2480)/2)
  const a=floor(i/step),b=floor(j/step),q=a+w*b
  const s=i/step-a,t=j/step-b
  const E=(1-t)*((1-s)*levels[q]+s*levels[q+1])+t*((1-s)*levels[q+w]+s*levels[q+w+1])
  const rho=abs(u-g.x)<g.halfWidth&&abs(v-g.y)<g.halfLength?screenedAlbedo:.12
  // Opaque footprints are not open terrain. Their diffuse surfaces
  // are separate sources in the wall and workshop integrals.
  if(roof[k]>data[4*k]+.1){
   data[4*k+1]=data[4*k+2]=0
   continue
  }
  data[4*k+1]*=rho/screenedAlbedo
  data[4*k+2]=rho*(data[4*k+2]/screenedAlbedo+E/solarLux)
 }
 survey.needsUpdate=true
}
export function apronLight(survey,plan,{patches,shaded}){
 const {x,y,step,w,h}=footprint,data=survey.image.data
 const top=roofGrid([...plan.terraces,plan.hall,...plan.homes,...plan.greenhouses],survey)
 const lux=new Float32Array(w*h)
 const X=new Float32Array(w*h),Y=new Float32Array(w*h),Z=new Float32Array(w*h)
 const A=new Float32Array(w*h),B=new Float32Array(w*h),C=new Float32Array(w*h)
 const sources=patches.slice()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=j*w+i,u=x+i*step,v=y+j*step,r=4*cell(u,v)
  const a=.25*(data[r-4]-data[r+4]),b=.25*(data[r-2048]-data[r+2048]),c=1/sqrt(1+a*a+b*b)
  X[k]=u;Y[k]=v;Z[k]=data[r]
  A[k]=a*c;B[k]=b*c;C[k]=c
  // One soil patch per four receivers. SunGrid already accounts for
  // slope, terrain horizons and soil albedo. Mask structural shadows.
  if((i&1)&&(j&1)&&data[r+1]>0&&!shaded(u,v,Z[k])&&top[r/4]<=Z[k]){
   const area=4*step*step/c
   sources.push({x:u,y:v,z:Z[k],nx:A[k],ny:B[k],nz:c,area,flux:data[r+1]*area})
  }
 }
 for(const p of sources){
  const reach=min(p.nz>.9?96:188,sqrt(p.flux*solarLux/(PI*2)))
  const x0=max(1,ceil((p.x-reach-x)/step)),x1=min(w-2,(p.x+reach-x)/step)
  const y0=max(1,ceil((p.y-reach-y)/step)),y1=min(h-2,(p.y+reach-y)/step)
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const k=j*w+i,a=p.x-X[k],b=p.y-Y[k],c=p.z-Z[k]
   const incoming=a*A[k]+b*B[k]+c*C[k],outgoing=-(a*p.nx+b*p.ny+c*p.nz)
   if(incoming<=0||outgoing<=0)continue
   const d=a*a+b*b+c*c
   if(d>reach*reach)continue
   // Projected solid angle of a finite diffuse patch, bounded at
   // contact. Both cosines use the same unnormalised displacement.
   const E=solarLux*p.flux*incoming*outgoing/(d*(PI*d+p.area))
   if(E<.003)continue
   const n=max(2,ceil(max(abs(a),abs(b))/8))
   let r=1
   for(;r<n;r++){
    const t=r/n
    const index=floor((Y[k]+b*t+2481)/2)*512+floor((X[k]+a*t-119)/2)
    if(top[index]>Z[k]+c*t+.35)break
   }
   if(r===n)lux[k]+=E
  }
 }
 return lux
}
