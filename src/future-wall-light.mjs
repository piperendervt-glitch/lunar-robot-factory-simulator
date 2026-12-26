// The ground return already comes from tourFlux. This second survey
// contains vertical and inclined emitters only. Its six irradiances are
// evaluated at the exterior envelope, including the unlit side of a bay.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {roofGrid} from './future-sun-grid.mjs'

const x0=256,y0=-2152,z0=-216,pitch=8,X=75,Y=48,Z=15
const {min,max,abs,PI,ceil,floor}=Math
export const wallShader=`
 uniform highp sampler3D walls;
 vec3 wallReturn(vec3 p,vec3 n){
  // Offset to the free side of the wall. Interpolate six cosine
  // integrals instead of interpolating normal-independent brightness.
  vec3 uv=((p+3.*n-vec3(${x0}.,${y0}.,${z0}.))/${pitch}.+.5)/vec3(${X}.,${Y}.,${Z}.);
  if(any(greaterThanEqual(abs(uv-.5),vec3(.5))))return vec3(0.);
  uv.x*=.5;
  vec3 a=textureLod(walls,uv,0.).rgb;
  vec3 b=textureLod(walls,uv+vec3(.5,0.,0.),0.).rgb;
  return vec3(dot(n*n,mix(b,a,step(vec3(0.),n))));
 }`

// A small fraction of the light on the inside floors and walls escapes
// through open shutters. For a mixed diffuse enclosure the escape fraction
// on the first reflection is the opening's share of interior area.
export function exits(cells,rows=[]){
 const out=[]
 for(const {x,y,z,lift,d} of cells){
  if(!lift)continue
  const area=5*lift,flux=192000*.18*area/(2*(5*5+10*d))/136000
  out.push({x,y:y-.3,z:z+lift*.5,nx:0,ny:-1,nz:0,area,flux})
 }
 for(const q of rows)if(q.hangar){
  // Each loading floor has five 48 klm heads and a 15 m deep bay.
  const w=min(q.width-2.5,29),area=w*15
  const flux=5*48000*.18*area/(2*(area+(w+15)*15))/136000
  out.push({x:q.x,y:q.y-q.length/2-5.9,z:q.z+q.height-15,nx:0,ny:-1,nz:0,area,flux})
 }
 return out
}

export function* bakeWalls(plan,patches,survey){
 const shape=[...(plan.terraces||[]),...plan.homes,...plan.greenhouses,plan.hall]
 const roof=roofGrid(shape,survey)
 const mask=new Uint8Array(X*Y*Z)
 for(const q of shape){
  const l=q.x-q.width/2,r=q.x+q.width/2,b=q.y-q.length/2,t=q.y+q.length/2,h=q.z+q.height
  // Leave a ring of zero texels around each group of receivers.
  for(let k=max(1,floor((q.z-z0)/pitch));k<Z-1&&k<=(h+12-z0)/pitch;k++)
   for(let j=max(1,ceil((b-16-y0)/pitch));j<Y-1&&j<=(t+12-y0)/pitch;j++)
    for(let i=max(1,ceil((l-12-x0)/pitch));i<X-1&&i<=(r+12-x0)/pitch;i++)
     mask[(k*Y+j)*X+i]=1
 }
 // The arrays store the + and - axes in two adjacent volumes. Reject
 // all candidates outside the forward lobe before testing a segment.
 const light=new Float32Array(X*Y*Z*8)
 let n=0
 for(const {x,y,z,nx,ny,nz,area,flux} of patches){
  if((++n&63)===0)yield
  if(!(flux>0))continue
  const range=min(124,Math.sqrt(flux*136000/(PI*3)))
  const a=max(1,ceil((x-range-x0)/pitch)),b=min(X-2,floor((x+range-x0)/pitch))
  const c=max(1,ceil((y-range-y0)/pitch)),d=min(Y-2,floor((y+range-y0)/pitch))
  const e=max(1,ceil((z-range-z0)/pitch)),f=min(Z-2,floor((z+range-z0)/pitch))
  for(let k=e;k<=f;k++)for(let j=c;j<=d;j++){
   const dz=z-z0-k*pitch,dy=y-y0-j*pitch,q=dy*dy+dz*dz,offset=(k*Y+j)*X
   for(let i=a;i<=b;i++){
    if(!mask[offset+i])continue
    const dx=x-x0-i*pitch,d2=q+dx*dx,face=-dx*nx-dy*ny-dz*nz
    if(d2>range*range||face<=0)continue
    // Skip the end cells. The sample may sit just within the
    // footprint of its own structure, as may a grouped source.
    const steps=ceil(max(abs(dx),abs(dy))/4)
    let s=2
    for(;s<steps-1;s++){
     const u=s/steps
     const p=floor((y+2481-u*dy)/2)*512+floor((x-119-u*dx)/2)
     if(roof[p]>z+1-u*dz)break
    }
    if(s<steps-1)continue
    // Circular-disk form factor. flux already includes actual visible
    // area, albedo and the cosine of incidence of the solar rays.
    const gain=SENSOR*flux*face/(d2*(PI*d2+area)),idx=(2*offset+i)*4
    light[idx+(dx<0?4*X:0)]+=gain*abs(dx)
    light[idx+1+(dy<0?4*X:0)]+=gain*abs(dy)
    light[idx+2+(dz<0?4*X:0)]+=gain*abs(dz)
   }
  }
 }
 const packed=new Uint16Array(light.length)
 for(let i=0;i<light.length;i++)if(light[i])packed[i]=T.DataUtils.toHalfFloat(light[i])
 const result=new T.Data3DTexture(packed,X*2,Y,Z)
 result.type=T.HalfFloatType
 result.minFilter=result.magFilter=T.LinearFilter
 result.needsUpdate=true
 return result
}

export function wallVolume(plan,patches,survey){
 const job=bakeWalls(plan,patches,survey)
 let q
 do{q=job.next()}while(!q.done)
 return q.value
}
