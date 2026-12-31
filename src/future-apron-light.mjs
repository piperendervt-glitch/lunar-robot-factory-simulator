import {roofGrid,screenedAlbedo} from './future-sun-grid.mjs'
import {gradedApron} from './future-relief.mjs'
import {firedBody} from './future-print.mjs'

// A static solar projection for the indirect path. The real-time shadow
// windows follow the observer and cannot see the full length of the ridge.
// The excursion's clock and light direction are fixed. Project the fixed
// structural triangles once, independently of where the passenger looks.
const {ceil,floor,round,min,max,sqrt,abs,PI}=Math
const solarLux=136000
const cell=(x,y)=>round((x-120)/2)+512*round((y+2480)/2)

export function sunPatches(sun,survey,roots,local,cinematic=false){
 // The higher Sun over the western ridge sweeps a taller projection.
 // Centre its depth origin on the survey so signed depths are valid.
 const width=cinematic?1472:1088,height=cinematic?720:224,bottom=cinematic?-544:-288
 const soil=survey.image.data,h=sqrt(1-sun.z*sun.z),u=sun.x/h,v=sun.y/h,s=sun.z/h
 // Centre the cross-beam window on the survey, even at grazing
 // incidence from due east. The former south-east origin clipped it.
 const left=round(local?local.y*u-local.x*v:-2024*u-640*v)-width/2
 const group=local?1:12
 const offset=local?local.x*u+local.y*v-128:cinematic?640*u-2024*v:0
 const n=width*height,depth=new Float32Array(n),rho=new Float32Array(n)
 if(cinematic)depth.fill(-Infinity)
 const nx=new Float32Array(n),ny=new Float32Array(n),nz=new Float32Array(n)
 // q is a horizontal coordinate across the solar beam. The second
 // coordinate is height minus the rise up-sun. A 1 x 1 m pixel in
 // these coordinates has projected area h square metres.
 function raster(o){
  if(!o.isMesh||o.isInstancedMesh||(!o.castShadow&&!o.userData.solarStock))return
  const {position:p,color:c,surf,joint,course}=o.geometry.attributes
  const indices=o.geometry.index?.array
  if(!c&&!course||indices&&!course)return
  const a=local?p.clone().applyMatrix4(o.matrixWorld).array:p.array,b=c?.array,m=o.matrixWorld.elements
  const metal=(o.material.userData.hardware||o.geometry.userData.structural)&&surf?.array
  const X=local?0:m[12],Y=local?0:m[13],Z=local?0:m[14]
  // Only the packed structural draws, translated from local survey
  // points. Articulated equipment and detailed instances stay dynamic.
  if(!local&&(m[0]!==1||m[5]!==1||m[10]!==1))return
  const length=indices?indices.length*3:a.length
  for(let base=0;base<length;base+=9){
   const k=indices?3*indices[base/3]:base
   const j=indices?3*indices[base/3+1]:k+3,l=indices?3*indices[base/3+2]:k+6
   const x=a[k]+X,y=a[k+1]+Y,z=a[k+2]+Z
   const ax=a[j]-a[k],ay=a[j+1]-a[k+1],az=a[j+2]-a[k+2]
   const bx=a[l]-a[k],by=a[l+1]-a[k+1],bz=a[l+2]-a[k+2]
   const d=u*x+v*y-offset,ad=u*ax+v*ay,bd=u*bx+v*by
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
    if(course){
     // Mean diffuse lobe of a facade lot. Doors use the existing
     // painted atlas. The return flanges are .96 metallic.
     const t=k/3,kind=course.getY(t),lot=min(1,max(0,course.getX(t)))
     rho[r]=!course.getW(t)?.23:course.getW(t)>1.5?.005:kind>1.5?.0392:kind>.5?.064+.116*(.79*lot+.105):.035
    }else if(joint&&joint.getX(k/3)>=9){
     rho[r]=b[k]<.1007?.018:firedBody(b[k])
    }else{
     const coat=.2126*b[k]+.7152*b[k+1]+.0722*b[k+2]
     rho[r]=coat*(1-(metal?metal[k]:o.material.metalness||0))
    }
   }
  }
 }
 for(const root of roots){
  root.updateWorldMatrix(true,true)
  // The fixed terminal mesh can be hidden by its close-up variant
  // during a new visit. It still represents the same painted wall.
  if(local)root.traverse(raster)
  else root.traverseVisible(raster)
 }
 const groups=new Map()
 for(let r=0;r<n;r++){
  const d=depth[r]
  if(d===(cinematic?-Infinity:0))continue
  const q=r%width+left,x=u*(d+offset)-v*q,y=v*(d+offset)+u*q,z=floor(r/width)+bottom+s*d
  if(z<soil[4*cell(x,y)+3])continue
  const a=nx[r],b=ny[r],c=nz[r],cos=sun.x*a+sun.y*b+sun.z*c
  if(cos<=0)continue
  // Coalesce the visible projected area on each side independently,
  // keeping perpendicular walls separate along a corner.
  const side=abs(c)>.75?2:abs(a)>abs(b)?1:0
  const key=side+3*(floor(x/group)+256*(floor(y/group)+512*floor(z/group)))
  let m=groups.get(key)
  if(!m){
   m={x:0,y:0,z:0,nx:0,ny:0,nz:0,area:0,flux:0}
   groups.set(key,m)
  }
  const w=rho[r]*h*(local?sun.lit??1:1)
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
  const D=u*x+v*y-offset,i=round(u*y-v*x-left),j=round(z-s*D-bottom)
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
export const shoulderHeight=2.4
// Small depressions can lie entirely between the eight-metre receivers.
// Retain the source survey's 2 m spacing for the near part of the soil
// integral. The nearest four rings span one coarse grid interval.
export const rimGrid={w:469,h:293}
export function hollowLux(data,top,shaded){
 const {x,y}=footprint,{w,h}=rimGrid
 const out=new Float32Array(w*h)
 const rays=[]
 for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
  const r=a*a+b*b
  if(!r||r>16)continue
  rays.push([a*2,b*2,a+512*b,round(a/2)+512*round(b/2)])
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=x+2*i,v=y+2*j,k=cell(u,v),r=k*4,z=data[r]
  if(top[k]>z)continue
  // A cell may be partly sunlit and still contain a shaded floor.
  // Skip a locally planar run, keeping all convex and concave edges
  // whose second difference exceeds 0.5% of the sample spacing.
  if(abs(data[r-4]+data[r+4]-2*z)<.01&&abs(data[r-2048]+data[r+2048]-2*z)<.01)continue
  const ax=.25*(data[r-4]-data[r+4]),ay=.25*(data[r-2048]-data[r+2048])
  let sum=0
  for(let n=0;n<rays.length;n++){
   const ray=rays[n],s=k+ray[2],p=4*s,flux=data[p+1]
   if(!flux||top[s]>data[p])continue
   const dx=ray[0],dy=ray[1],dz=data[p]-z,inc=dz+ax*dx+ay*dy
   if(inc<=0||top[k+ray[3]]>z+.5*dz+.12)continue
   const a=.25*(data[p-4]-data[p+4]),b=.25*(data[p-2048]-data[p+2048])
   const exit=-dz-a*dx-b*dy
   if(exit<=0||shaded(u+dx,v+dy,data[p]))continue
   const d=dx*dx+dy*dy+dz*dz
   sum+=flux*4*inc*exit/(d*(PI*d+4*sqrt(1+a*a+b*b)))
  }
  out[i+w*j]=solarLux*sum/sqrt(1+ax*ax+ay*ay)
 }
 return out
}
// Complete the soil exitance *after* the first-bounce survey. Do not
// feed the added light back into itself or into the road's direct pass.
export function returnApron(survey,plan,levels){
 const {x,y,step,w,h}=footprint,{data,width}=survey.image
 const roof=roofGrid([...plan.terraces,plan.hall,...(plan.store?[plan.store]:[]),...plan.homes,...plan.greenhouses],survey)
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
// Keep the cosine integrals at road level and just above a seated
// passenger. The downward part of the terrain is already in tourFlux.
// A sloping or vertical wall, including its lower edge, belongs here.
export function apronLight(survey,plan,{patches,shaded},banks){
 const {x,y,step,w,h}=footprint,data=survey.image.data
 const top=roofGrid([...plan.terraces,plan.hall,...(plan.store?[plan.store]:[]),...plan.homes,...plan.greenhouses],survey)
 const lux=new Float32Array(w*h),local=new Float32Array(w*h)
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
   const source={x:u,y:v,z:Z[k],nx:A[k],ny:B[k],nz:c,area,flux:data[r+1]*area,soil:true}
   sources.push(source)
   // The GPU ground quadrature looks down only. Retain lit slopes
   // facing back into the valley for the complementary upward rays.
   if(banks&&c<.999){
    const g=gradedApron
    const screened=abs(u-g.x)<g.halfWidth&&abs(v-g.y)<g.halfLength
    banks.push({...source,bank:true,flux:source.flux*(screened?1:.12/screenedAlbedo)})
   }
  }
 }
 integrateApron(footprint,sources,top,{X,Y,Z,A,B,C},lux,local)
 lux.rims=hollowLux(data,top,shaded)
 // Interpolate just the coarse soil component in the same 8 m range.
 // Subtract any overlap before adding the finer survey to the long
 // paths and the structure return, retaining the coarse lower bound.
 for(let j=0;j<rimGrid.h;j++)for(let i=0;i<rimGrid.w;i++){
  const k=i+j*rimGrid.w
  if(!lux.rims[k])continue
  const a=min(w-2,i>>2),b=min(h-2,j>>2),q=a+b*w
  const s=i*.25-a,t=j*.25-b
  const previous=(1-t)*((1-s)*local[q]+s*local[q+1])+t*((1-s)*local[q+w]+s*local[q+w+1])
  lux.rims[k]=max(0,lux.rims[k]-previous)
 }
 return lux
}

export function integrateApron({x,y,step,w,h},sources,top,{X,Y,Z,A,B,C},lux,local,blocked){
 const axes=lux.axes=new Float32Array(12*w*h)
 for(const p of sources){
  const reach=min(p.nz>.9?96:188,sqrt(p.flux*solarLux/(PI*2)))
  const x0=max(1,ceil((p.x-reach-x)/step)),x1=min(w-2,(p.x+reach-x)/step)
  const y0=max(1,ceil((p.y-reach-y)/step)),y1=min(h-2,(p.y+reach-y)/step)
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const k=j*w+i,a=p.x-X[k],b=p.y-Y[k],c=p.z-Z[k]
   const incoming=a*A[k]+b*B[k]+c*C[k],outgoing=-(a*p.nx+b*p.ny+c*p.nz)
   const d=a*a+b*b+c*c
   if(d>reach*reach||p.soil&&c<=0&&incoming<=0)continue
   const n=max(2,ceil(max(abs(a),abs(b))/(blocked?2:8)))
   for(let l=0;l<2;l++){
    const z=l*shoulderHeight,dz=c-z,exit=outgoing+z*p.nz
    if(exit<=0||l&&p.soil&&dz<=0)continue
    const r2=l?a*a+b*b+dz*dz:d
    const gain=solarLux*p.flux*exit/(r2*(PI*r2+p.area))
    if(gain*max(abs(a),abs(b),abs(dz))<.001)continue
    let r=1
    for(;r<n;r++){
     const t=r/n
     const index=floor((Y[k]+b*t+2481)/2)*512+floor((X[k]+a*t-119)/2)
     if(top[index]>Z[k]+z+dz*t+.35)break
    }
    if(r<n||blocked?.(X[k],Y[k],Z[k]+z,p))continue
    if(!l&&incoming>0){
     // Keep the road's own normal, including steep cuttings.
     const E=solarLux*p.flux*incoming*outgoing/(d*(PI*d+p.area))
     if(E>=.003){
      lux[k]+=E
      if(local&&p.soil&&a*a+b*b<=64)local[k]+=E
     }
    }
    if(p.soil&&dz<=0)continue
    const q=6*(k+l*w*h)
    axes[q+(a<0?3:0)]+=gain*abs(a)
    axes[q+(b<0?4:1)]+=gain*abs(b)
    axes[q+(dz<0?5:2)]+=gain*abs(dz)
   }
  }
 }
 return lux
}
