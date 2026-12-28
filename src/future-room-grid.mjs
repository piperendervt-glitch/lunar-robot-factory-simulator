import {DataUtils} from 'three'
import {roomBeams} from './future-task-lights.mjs'
import {SENSOR} from './exposure.mjs'
import {lockVolume,lockRows} from './future-lock-light.mjs'

const {PI,sqrt,max,min,ceil,floor,abs,round}=Math
const both=[-1,1]
// A 2 metre grid. The positive and negative faces of an irradiance cube
// occupy the two halves of X, the two rooms consecutive rows along Y.
// Retain the unmasked hall for the incident light meters. A second
// cube holds the transmitted component per face, including one return.
export const hallStart=158+lockRows
const X=38,Y=hallStart+56,Z=16,row=2*X,plane=row*Y
const shift=4*row*(hallStart-102)
export const dimensions=[row,Y,Z]

// Cast from a fixed head to a probe. The twin service beams are at
// x = +/-6.36. Intersect their webs, the horizontal gallery deck and
// the crane uprights in the same local frame as hallRails in ports.
export function hallPath(x,y,z,dx,dy,dz){
 const px=x-dx,py=y-dy,pz=z-dz
 // The backs of the diffusers are opaque. The end brackets have
 // separate upper and lower apertures. Project a ray across the
 // thickness of the glass and clip it against the aperture rectangle.
 let pass=1
 if(z===16.17||z===15.73){
  if(z===16.17?dz>=0:dz<=0)return 0
  const u=x/12.8,v=(y-30)/12.8,k=.063/abs(dz)
  pass=max(0,1-k*abs(dx*u+dy*v)/.372)*max(0,1-k*abs(dx*v-dy*u)/1.373)
  if(!pass)return 0
 }else if(z===16.27?dz>=0:dz<=0)return 0
 if(max(z,pz)>10.42&&min(z,pz)<10.76){
  const t=(z-10.59)/dz
  if(t>0&&t<1){
   const a=abs(x-t*dx),b=y-t*dy
   if(abs(a-6.36)<.409&&b>=-48&&b<=46.9)return 0
   if(a>6.36&&a<14.41&&abs(b)<=29.4&&abs(b-round(b/9.763)*9.763)<.112)return 0
  }
 }
 if(z>5.56&&pz<5.56){
  const t=(z-5.56)/dz
  if(abs(abs(x-t*dx)-15.616)<1.07&&abs(y-t*dy)<30)return 0
 }
 if(abs(x)>14.41&&abs(px)<14.41&&pz<16.35){
  const t=(abs(x)-14.41)/abs(dx),b=y-t*dy
  if(abs(b)<30&&(z-t*dz>15.17||abs(b-round(b/9.763)*9.763)<.492))return 0
 }
 // Three stacked courses of beams in each maintenance cradle.
 if(pz<3.5&&abs(px)<8){
  const t=(z-3.5)/dz,b=y-t*dy
  if(abs(x-t*dx)<4.685&&min(abs(b+9.3),abs(b-11.6))<1.61)return 0
 }
 return pass
}
function* room(data,hall,{hallLamps,worksLamps,efficiency,jigs,stock}){
 const start=hall?102:0,height=hall?56:102
 const origin=hall?54:94
 const at=(x,y,z)=>4*(19+x/2+row*(start+(y+origin)/2)+plane*z/2)
 // The direct lobe integrates to its luminous flux. A reflecting patch
 // has a cosine lobe and finite projected area, reducing its near peak.
 function cast(x,y,z,a,b,c,flux,power,area=0,returnPass=1){
  // Even the floor return must reach the 25 m roof. For a Lambertian
  // reflector both direction cosines share 1/r², avoiding a square root.
  const r=34,I=flux*(power+1)/(2*PI),nearField=max(1.35,area/PI)
  const k=1/sqrt(a*a+b*b+c*c)
  a*=k;b*=k;c*=k
  const low=max(0,ceil((x-r)/2)+19),high=min(X-1,floor((x+r)/2)+19)
  const near=max(0,ceil((y+origin-r)/2)),far=min(height-1,floor((y+origin+r)/2))
  const top=min(Z-1,floor((z+r)/2))
  for(let l=max(0,ceil((z-r)/2));l<=top;l++){
   const dz=z-2*l,offset=plane*l+row*start
   for(let j=near;j<=far;j++){
    const dy=y+origin-2*j,d=dz*dz+dy*dy
    if(d>=r*r)continue
    const f=dy*b+dz*c
    for(let i=low;i<=high;i++){
     const dx=x+38-2*i,u=-dx*a-f
     if(u<=0)continue
     const d2=d+dx*dx
     if(d2>=r*r)continue
     const inv=power===1?0:1/sqrt(d2)
     const strength=power===1?u/d2:min(1,u*inv)**power*inv
     const E=I*strength/(d2+nearField)
     const index=4*(i+row*j+offset)
     data[index+(dx>0?0:4*X)]+=Math.abs(dx)*E
     data[index+(dy>0?1:4*X+1)]+=Math.abs(dy)*E
     data[index+(dz>0?2:4*X+2)]+=Math.abs(dz)*E
     if(hall){
      if(abs(i-19)>11)continue
      const vis=area?returnPass:hallPath(x,y,z,dx,dy,dz)
      if(!vis)continue
      const n=index+shift
      data[n+(dx>0?0:4*X)]+=abs(dx)*E*vis
      data[n+(dy>0?1:4*X+1)]+=abs(dy)*E*vis
      data[n+(dz>0?2:4*X+2)]+=abs(dz)*E*vis
      continue
     }
     // Keep the incident lux for photometry and record only the
     // obstructed fraction in the two unused alpha channels. Follow
     // each work light independently, excluding its own bracket.
     if(!hall&&!area&&dz>0&&l<6&&dz*E>.5){
      const n=max(1,ceil(3*max(Math.abs(dx),Math.abs(dy))))
      const u=dx*4/n,v=dy*4/n,h=dz*10/n
      for(let q=2;q<n-1;q++){
       if(stock[floor(8+8*i+u*q)+320*floor(24+8*j+v*q)]<=20*l+h*q)continue
       data[index+3]+=dz*E
       data[index+4*X+3]+=(Math.abs(dx)+Math.abs(dy))*E
       break
      }
     }
    }
   }
  }
 }
 for(const [x,y,z,a,b,c,power,n] of (hall?hallLamps:worksLamps).flatMap(roomBeams)){
  cast(x,y,z,a,b,c,power*efficiency,n)
  yield
 }
 // Evaluate *all* patches before adding their flux, to avoid feedback.
 // Replacing part of a floor cell with a machine top accounts for the
 // light that never reaches the floor under a chassis or a furnace.
 const secondary=[]
 function patch(x,y,z,a,b,c,area,rho){
  const i=at(x,y,z)
  const E=data[i+(a>0?0:4*X)]*a*a+data[i+(b>0?1:4*X+1)]*b*b+
   (c>0?data[i+2]-data[i+3]:data[i+4*X+2])*c*c
  if(E<=1)return
  const j=i+shift
  const lit=hall?data[j+(a>0?0:4*X)]*a*a+data[j+(b>0?1:4*X+1)]*b*b+
   data[j+(c>0?2:4*X+2)]*c*c:E
  secondary.push([x,y,z,a,b,c,E*rho*area,1,area,lit/E])
 }
 if(hall){
  for(let y=-48;y<=48;y+=4)for(let x=-18;x<=18;x+=4){
   if(x*x+max(0,Math.abs(y)-30)**2>400)continue
   const storage=Math.abs(x)===10&&Math.abs(y)<30
   patch(x,y,storage?2:0,0,0,1,16,storage?.27:.47)
  }
  for(const s of both){
   for(let y=-28;y<=28;y+=4){
    patch(20*s,y,4,-s,0,0,32,.66)
    // Approximate the curved soffit by strips of tangent patches.
    for(const [x,z] of [[20,12],[16,20],[10,26],[4,28]]){
     const r=Math.hypot(x,z-8)
     patch(s*x,y,z,-s*x/r,0,(8-z)/r,30,.66)
    }
   }
   for(const x of [-12,-6,0,6,12])for(const z of [4,12,20]){
    if(s<0&&z<=12&&Math.abs(x)<9)continue
    const y=30+2*Math.round(sqrt(400-x*x-max(0,z-8)**2)/2)
    patch(x,y*s,z,0,-s,0,48,.66)
   }
  }
 }else{
  for(let y=-88;y<=88;y+=4)for(let x=-30;x<=30;x+=4){
   const line=Math.abs(x)>12&&Math.abs(x)<28&&Math.abs(y-28*(floor(y/28)+.5))<10
   const onJig=Math.abs(x)<4&&jigs.some(p=>Math.abs(p[1]-y)<4)
   // Grey wearing course, averaged over joints, oil and tyre lanes.
   patch(x,y,line?4:onJig?2:0,0,0,1,16,line||onJig?.29:.34)
   if(Math.abs(x)>8)patch(x,y,24,0,0,-1,16,.45)
   if(x===30)for(const z of [10,16,22])patch(32,y,z,-1,0,0,24,.35)
  }
 }
 for(const q of secondary){
  cast(...q)
  yield
 }
}

export function* integrateRooms(input){
 const {lock}=input
 const data=new Float32Array(4*plane*Z)
 yield* room(data,false,input)
 yield* room(data,true,input)
 if(lock)yield* lockVolume(data,row,Y,158,lock)
 // Scale before half-float conversion. Full sunlight is 136,000 lux.
 const packed=new Uint16Array(data.length)
 for(let i=0;i<data.length;i++){
  packed[i]=DataUtils.toHalfFloat(data[i]*SENSOR/136000)
  if(!(i%16384))yield
 }
 return packed
}
