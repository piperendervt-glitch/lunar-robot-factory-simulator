// Static lighting of the two industrial interiors. All positions and
// distances are in the local building frame, illuminance in lux.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'

const {PI,sqrt,max,min,ceil,floor}=Math
const both=[-1,1]
export const jigs=[[1.7,-10],[2.5,4],[0,20],[.78,75]]
export const serviceRows=Array.from({length:13},(_,j)=>7*j-46)
const ends=5.37
// x,y,z, axis towards the lit area, electrical kW, cosine exponent.
// The gantries and the two close inspection floods use live spots.
function sources(hall){
 const lights=[]
 for(const s of both){
  if(hall){
   for(const y of serviceRows)lights.push([s*6.36,y,10.27,-s*.28,0,-1,3.6,6])
   // Two shielded wall lights wash down the curved end of the hall.
   // Each beam grazes the lining beneath its own bracket.
   lights.push([s*6.36,46.32,14.98,0,.41,-1,.55,8])
   for(let i=-5;i<=5;i++){
    lights.push([s*14.41,i*ends,14.91,-s*.54,0,-1,2.4,4])
    lights.push([s*15.61,i*ends,5.19,-s*.48,0,-1,.45,3])
    // Light the vault from the fixed runway, clear of the travelling crane.
    if(!(i%2))lights.push([s*15.37,i*ends,16.27,-s*.81,0,1,2.2,2])
   }
   for(const x of [3.462,7.251])lights.push([s*x,-54.97,12.61,0,.18,-1,2.7,5])
   continue
  }
  for(let i=-8;i<=8;i++){
   // Aim alternating service bays down the centre of the traffic
   // lane to light the path from the rear jigs to the exit.
   lights.push([s*10.68,i*10,16.36,-s*.63,i%2?.41:-.22,-1,5.8,9])
   lights.push([s*31.94,i*10,11.52,-s*.73,0,-1,3.8,5])
   lights.push([s*21,i*10,20.12,0,0,-1,6,6])
   // A wide reflector mounted beside each pendant picks out the
   // underside of the roof and the next set of transverse stiffeners.
   lights.push([s*20.43,i*10,20.83,-s*.54,-.55,1,1.8,1])
  }
  // A second reflector on alternate brackets illuminates the hoist
  // and the sunbreak from below, independently of the deck lighting.
  for(let i=-4;i<=4;i++){
   lights.push([s*9.91,i*20,16.13,-s*9.91,-6,2.45,5.8,7])
   lights.push([s*29.79,i*20,11.44,s*2.21,-5,8.56,3.4,4])
  }
  // Paired work lights on the jigs, facing the actual frame being built.
  for(const [x,y] of jigs)lights.push([s*4.824,y+s*4.971,6.88,x-s*4.824,-s*4.971,-5.5,3.8,8])
  // Outriggers on the front portals wash the nameplates and the truss.
  for(const x of [10.68,20,31.94]){
   lights.push([x*s,93.5,18.5,0,-4,4,4.4,4])
   // The lower heads cross-light the arriving loads and the front
   // faces of the two machine shops from beyond the roof line.
   lights.push([x*s,93.5,17.84,-s*4,-14,-9,16,4])
  }
  lights.push([10.68*s,93.5,18.98,-s*9,-5,4.5,6.9,5])
  lights.push([10.68*s,90.8,12.3,-s,-.38,-1.04,9,5])
 }
 return lights
}
export const worksLamps=sources(false),hallLamps=sources(true)
const efficiency=150000 // lm/kW
// A 2 metre grid. The positive and negative faces of an irradiance cube
// occupy the two halves of X, the two rooms consecutive rows along Y.
const X=38,Y=158,Z=16,row=2*X,plane=row*Y
function* room(data,hall){
 const start=hall?102:0,height=hall?56:102
 const origin=hall?54:94
 const at=(x,y,z)=>4*(19+x/2+row*(start+(y+origin)/2)+plane*z/2)
 // The direct lobe integrates to its luminous flux. A reflecting patch
 // has a cosine lobe and finite projected area, reducing its near peak.
 function cast(x,y,z,a,b,c,flux,power,area=0){
  const r=area?22:34,I=flux*(power+1)/(2*PI)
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
     const inv=1/sqrt(d2),cosine=min(1,u*inv)
     const strength=power===1?cosine:cosine**power
     const E=I*strength*inv/(d2+max(1.35,area/PI))
     const index=4*(i+row*j+offset)
     data[index+(dx>0?0:4*X)]+=Math.abs(dx)*E
     data[index+(dy>0?1:4*X+1)]+=Math.abs(dy)*E
     data[index+(dz>0?2:4*X+2)]+=Math.abs(dz)*E
    }
   }
  }
 }
 for(const [x,y,z,a,b,c,power,n] of hall?hallLamps:worksLamps){
  cast(x,y,z,a,b,c,power*efficiency,n)
  yield
 }
 // Evaluate *all* patches before adding their flux, to avoid feedback.
 // Replacing part of a floor cell with a machine top accounts for the
 // light that never reaches the floor under a chassis or a furnace.
 const secondary=[]
 function patch(x,y,z,a,b,c,area,rho){
  const i=at(x,y,z)
  const E=data[i+(a>0?0:4*X)]*a*a+data[i+(b>0?1:4*X+1)]*b*b+data[i+(c>0?2:4*X+2)]*c*c
  if(E>1)secondary.push([x,y,z,a,b,c,E*rho*area,1,area])
 }
 if(hall){
  for(let y=-48;y<=48;y+=4)for(let x=-18;x<=18;x+=4){
   if(x*x+max(0,Math.abs(y)-30)**2>400)continue
   const storage=Math.abs(x)===10&&Math.abs(y)<30
   patch(x,y,storage?2:0,0,0,1,16,storage?.27:.20)
  }
  for(const s of both){
   for(let y=-28;y<=28;y+=4){
    patch(20*s,y,4,-s,0,0,32,.48)
    // Approximate the curved soffit by strips of tangent patches.
    for(const [x,z] of [[20,12],[16,20],[10,26],[4,28]]){
     const r=Math.hypot(x,z-8)
     patch(s*x,y,z,-s*x/r,0,(8-z)/r,30,.48)
    }
   }
   for(const x of [-12,-6,0,6,12])for(const z of [4,12,20]){
    if(s<0&&z<=12&&Math.abs(x)<9)continue
    const y=30+2*Math.round(sqrt(400-x*x-max(0,z-8)**2)/2)
    patch(x,y*s,z,0,-s,0,48,.48)
   }
  }
 }else{
  for(let y=-88;y<=88;y+=4)for(let x=-30;x<=30;x+=4){
   const line=Math.abs(x)>12&&Math.abs(x)<28&&Math.abs(y-28*(floor(y/28)+.5))<10
   const onJig=Math.abs(x)<4&&jigs.some(p=>Math.abs(p[1]-y)<4)
   patch(x,y,line?4:onJig?2:0,0,0,1,16,line||onJig?.29:.20)
   if(Math.abs(x)>8)patch(x,y,24,0,0,-1,16,.45)
   if(x===30)for(const z of [10,16,22])patch(32,y,z,-1,0,0,24,.35)
  }
 }
 for(const q of secondary){
  cast(...q)
  yield
 }
}

export function* workLightVolume(){
 const data=new Float32Array(4*plane*Z)
 yield* room(data,false)
 yield* room(data,true)
 // Scale before half-float conversion. Full sunlight is 136,000 lux.
 const packed=new Uint16Array(data.length)
 for(let i=0;i<data.length;i++){
  packed[i]=T.DataUtils.toHalfFloat(data[i]*SENSOR/136000)
  if(!(i%16384))yield
 }
 const map=new T.Data3DTexture(packed,row,Y,Z)
 map.type=T.HalfFloatType
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
export const roomFunctions=`
 uniform highp sampler3D workshop;
 uniform bool workLights;
 float cubeLight(vec3 n,vec3 positive,vec3 negative){
  return dot(n*n,mix(negative,positive,step(vec3(0.),n)));
 }
 vec4 indoorLight(vec3 p,bool hall,vec3 n,vec3 ray,float rough){
  vec3 at=.5*p+vec3(19.5,hall?129.5:47.5,.5);
  vec3 uv=at/vec3(${row}.,${Y}.,${Z}.);
  vec3 plus=textureLod(workshop,uv,0.).rgb;
  vec3 minus=textureLod(workshop,uv+vec3(.5,0.,0.),0.).rgb;
  float E=cubeLight(n,plus,minus);
  float gloss=mix(cubeLight(ray,plus,minus),E,rough*rough);
  return vec4(vec3(.988,1.,1.018)*E,gloss);
 }
`
