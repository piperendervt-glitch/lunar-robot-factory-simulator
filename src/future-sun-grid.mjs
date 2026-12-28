// Fixed once for the excursion. Absolute metres in R, diffuse fractions
// of normal solar irradiance in G (sunlit ground) and B (street lighting).
// A is the height of the surveyed terrain horizon along a solar ray.
import {DataTexture,FloatType,NearestFilter,RGBAFormat} from 'three'
import {landingFlood,luxStep} from './future-lighting.mjs'
import {serviceRows,inspection,inspectionRows} from './future-terraces.mjs'
import {ENGINES} from './cargo-lander.mjs'

import {screenedAlbedo} from './future-relief.mjs'
export {screenedAlbedo}
const width=512,height=640,x0=120,y0=-2480,step=2,albedo=screenedAlbedo
const {abs,min,max,floor,ceil,sqrt}=Math

// Diffuse reflectance assumptions for sintered tiles, the vitrified
// core and the directly fused footprints of the three L27 nozzles.
export const firedTile={plain:.124,core:.061,jet:.026}
function pavement(x,y,core){
 const ease=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
 const d=Math.hypot(x,y)
 if(d>=core)return firedTile.plain
 const melt=1-ease((d-3)/(core-3))
 const nearest=min(...ENGINES.map(([a,b])=>Math.hypot(x-a,y-b)))
 const rho=firedTile.plain+(firedTile.core-firedTile.plain)*melt
 return firedTile.jet+(rho-firedTile.jet)*ease((nearest-.55)/1.95)
}

function daylight(data,sun){
 // Sweep from the sunward edge, advancing one row on the dominant
 // axis. At each sample the highest obstruction in the preceding row
 // drops by the rise of a sunlight ray. The signed minor-axis offset
 // interpolates between the two adjoining sunward samples.
 const across=abs(sun.x)>abs(sun.y)
 const major=across?sun.x:sun.y,minor=across?sun.y:sun.x
 const rows=across?width:height,n=across?height:width
 const drop=step*sun.z/abs(major),side=minor/abs(major)
 const direction=Math.sign(side),f=abs(side)
 let last=new Float32Array(n),next=new Float32Array(n)
 for(let j=0;j<rows;j++){
  const a=major>0?rows-1-j:j
  for(let i=0;i<n;i++){
   const x=across?a:i,y=across?i:a,k=4*(x+width*y)
   const z=data[k],u=i+direction
   const shadow=j&&u>=0&&u<n?last[i]+f*(last[u]-last[i])-drop:-Infinity
   data[k+3]=next[i]=max(z,shadow)
   if(z<shadow)continue
   const l=x?4:0,r=x<width-1?4:0
   const b=y?4*width:0,t=y<height-1?4*width:0
   const dx=(data[k+r]-data[k-l])/(l&&r?2*step:step)
   const dy=(data[k+t]-data[k-b])/(b&&t?2*step:step)
   const dot=sun.z-dx*sun.x-dy*sun.y
   data[k+1]=albedo*max(0,dot)/sqrt(1+dx*dx+dy*dy)
  }
  const temp=last
  last=next
  next=temp
 }
}
// The diffuser has no hard-edged central disc. Its cubic taper ends at
// zero slope and is used for both the lit soil and its reflected light.
export function poolWeight(r,walking){
 const t=max(0,1-r/(walking?13.5:20))
 return t*t*(3-2*t)/(1+.00085*r*r)
}
function pools(data,lamps){
 // Match the byte channel of the fired-road shader, then concentrate
 // the pedestrian beam as in the direct-light pass.
 const peak=5000/136000*albedo/160
 for(const p of lamps){
  const x=(p.x+(p.aimX||0)-x0)/step,y=(p.y+(p.aimY||0)-y0)/step
  const reach=p.aimY?13.5:20,radius=reach/step
  for(let j=max(0,ceil(y-radius));j<=min(height-1,floor(y+radius));j++){
   for(let i=max(0,ceil(x-radius));i<=min(width-1,floor(x+radius));i++){
    const d2=((i-x)**2+(j-y)**2)*step**2
    const r=sqrt(d2),u=max(0,1-r/reach)
    const k=4*(i+j*width)+2
    data[k]=min(peak*255,data[k]+peak*Math.round(160*poolWeight(r,p.aimY)*((p.watts??30000)/30000)))
    if(p.aimY)data[k+1]=1.56*u*u*(3-2*u)
   }
  }
 }
 for(let k=2;k<data.length;k+=4){
  data[k]*=1+data[k+1]
  data[k+1]=0
 }
}
// The exterior 400 W of each bay's 2 kW lighting circuit feeds a
// down-facing strip. Integrate the same Lambertian source onto both
// survey grids, in units of the existing street lighting channel.
export function servicePools(plan,x0,y0,width,height,step,add){
 for(const q of plan.terraces||[])if(q.tier===1){
  const front=q.y-q.length/2,y=front-.76,h2=5.43**2
  for(let x=q.x-q.width/2+3.98;x<q.x+q.width/2;x+=6){
   for(let j=max(0,ceil((y-17-y0)/step));j<height&&y0+j*step<=front;j++){
    for(let i=max(0,ceil((x-17-x0)/step));i<width&&x0+i*step<=x+17;i++){
     const d2=h2+(x0+i*step-x)**2+(y0+j*step-y)**2
     const lux=48000*h2/(Math.PI*d2*d2)
     if(lux>=15.625)add(i+j*width,Math.round(lux*160/5000))
    }
   }
  }
 }
 // Downward work lights at the foot of the process bays also reach
 // the soil. Only the lowest head at each valve station has a clear
 // path. The canopy over the next platform screens the upper row.
 for(const row of inspectionRows(plan.terraces)){
  if(!row.foot||row.z-row.ground>9)continue
  const h2=(row.z-.847-row.ground)**2
  const peak=inspection.foot*inspection.efficacy/Math.PI
  for(let k=0;k<row.count;k++){
   const x=row.x+6*k,y=row.y-row.reach
   for(let j=max(0,ceil((y-18-y0)/step));j<height&&y0+j*step<row.y;j++)
    for(let i=max(0,ceil((x-12-x0)/step));i<width&&x0+i*step<=x+12;i++){
     const u=x0+i*step
     if(u<row.x-3||u>row.x+row.count*6-3)continue
     const d=h2+(u-x)**2+(y0+j*step-y)**2+2.24/Math.PI
     const lux=peak*h2/(d*d)
     if(lux>=15.625)add(i+j*width,Math.round(lux*160/5000))
    }
  }
 }
 // Additional hoods and inspection rail lights use the same pool on
 // both grids. The hooded inspection lamp faces the pipes, clear of the soil.
 for(const row of serviceRows(plan)){
  const {n,span,watts,yaw=0}=row,top=span===6?5.66:5.52,h2=top*top
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(let k=0;k<n;k++){
   const x=row.x+span*k*c,y=row.y+span*k*s
   for(let j=max(0,ceil((y-20-y0)/step));j<height&&y0+j*step<y+20;j++)
    for(let i=max(0,ceil((x-20-x0)/step));i<width&&x0+i*step<x+20;i++){
     const dx=x0+i*step-x,dy=y0+j*step-y
     if(dy*c-dx*s>=2.3)continue
     const d2=h2+dx*dx+dy*dy
     const lux=watts*120*h2/(Math.PI*d2*d2)
     if(lux>=15.625)add(i+j*width,Math.round(lux*160/5000))
    }
  }
 }
}
// Aperture sees the approach road past the sill, not the ground under
// the pressure shell. Use the same illuminated survey as the rover.
export function apronFlux(texture,lock){
 const data=texture.image.data
 let sum=0,n=0
 for(let x=2;x<=20;x+=2)for(let y=-2;y<=2;y+=2){
  const i=Math.round((lock.x+lock.length/2+x-x0)/step),j=Math.round((lock.y+y-y0)/step)
  const flux=data[4*(j*width+i)+1]
  if(flux>0){sum+=flux;n++}
 }
 return sum/(n||1)
}
// Occluders along the reflected ray, on the same two-metre grid.
// The rounded ends of each vault occupy only part of its footprint.
export function roofGrid(shape,survey){
 const data=survey.image.data,roof=new Float32Array(width*height)
 for(let i=0;i<roof.length;i++)roof[i]=data[i*4]
 for(const q of shape){
  const l=q.x-q.width/2,r=q.x+q.width/2,b=q.y-q.length/2,t=q.y+q.length/2
  for(let j=ceil((b-y0)/step);j<=(t-y0)/step;j++)
   for(let i=ceil((l-x0)/step);i<=(r-x0)/step;i++){
    let top=q.z+q.height
    if(q.radius){
     const dy=max(0,abs(y0+step*j-q.y)-q.length/2+q.radius)
     const rr=q.radius*q.radius-dy*dy-(x0+step*i-q.x)**2
     if(rr<0)continue
     top=q.z+q.wall+sqrt(rr)
    }
    roof[j*width+i]=max(roof[j*width+i],top)
   }
 }
 return roof
}
export function sunGrid(ground,sun,plan){
 const data=new Float32Array(width*height*4)
 for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k+=4)data[k]=ground(x0+i*step,y0+j*step)
 pools(data,plan.lamps)
 daylight(data,sun)
 // The Sun of a visitor's date may stand behind far hills.
 if(sun.lit!==undefined&&sun.lit<1)for(let k=1;k<data.length;k+=4)data[k]*=sun.lit
 servicePools(plan,x0,y0,width,height,step,(i,power)=>{
  data[4*i+2]+=power*5000/160/136000*albedo
 })
 if(plan.lander){
  const p=plan.pads[plan.lander.pad],bank=landingFlood(p)
  for(let y=-bank.reach;y<=bank.reach;y+=step)for(let x=-bank.reach;x<=bank.reach;x+=step){
   const i=(x+p.x-x0)/step,j=(y+p.y-y0)/step
   if(i<0||i>=width||j<0||j>=height)continue
   const rho=pavement(x,y,p.core)
   if(x*x+y*y<(p.diameter/2)**2)data[4*(i+width*j)+1]*=rho/albedo
   data[4*(i+width*j)+2]+=rho*bank.sample(x,y)*luxStep/136000
  }
 }
 const texture=new DataTexture(data,width,height,RGBAFormat,FloatType)
 texture.minFilter=texture.magFilter=NearestFilter
 texture.generateMipmaps=false
 texture.needsUpdate=true
 return texture
}
