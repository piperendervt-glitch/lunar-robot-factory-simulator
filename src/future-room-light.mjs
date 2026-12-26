// Static lighting of the two industrial interiors. All positions and
// distances are in the local building frame, illuminance in lux.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {lockVolume,lockRows,lockShader} from './future-lock-light.mjs'
import {incandescence} from './metal-view.mjs'
import {SHOP} from './heavy-shop.mjs'
import {EXCAVATOR} from './heavy.mjs'

const {PI,sqrt,max,min,ceil,floor}=Math
const both=[-1,1]
export const jigs=[[1.7,-10],[2.5,4],[0,20],[.78,75]]
export const dispatchYaw=.145
// The outer flange of the right-hand lift arm, in the last jig.
export const weldPoint=[
 jigs[3][0]+2.764*Math.cos(dispatchYaw)-2.022*Math.sin(dispatchYaw),
 jigs[3][1]+2.764*Math.sin(dispatchYaw)+2.022*Math.cos(dispatchYaw),2.175]
export const arcOutput=t=>.09+(.74+.17*Math.cos(41*t))*(.5+.5*Math.sin(4*t))
export const shutter=t=>.505+.495*Math.sin(1.596*t-.982)
export const traverseRate=.207,runwayRate=.119
export const trolleyX=t=>4.71*Math.sin(traverseRate*(t-6))
export const bridgeY=t=>jigs[2][1]+EXCAVATOR.reach+3.6*Math.sin(runwayRate*t)
export const glass=.424
// Polished underside of the protective visor above each inspection port.
// Measured from the port centre, normal to the port and vertically.
export const visor={reach:.57,rise:.42,halfWidth:.65,reflectance:.79}
const bath=[650,550,450].map(w=>glass*SENSOR*incandescence(SHOP.hot,w))
export const serviceRows=Array.from({length:14},(_,j)=>7*j-46)
// Shared by the bake and the actual brackets and diffusers. Each end
// bracket follows the curved shell, 6.9 m from the next along the arc.
export const hallEnd=Array.from({length:6},(_,j)=>{
 const a=(j-2.5)*.54,u=Math.sin(a),v=Math.cos(a)
 return {x:12.8*u,y:30+12.8*v,u,v}
})
export const bayRows=Array.from({length:25},(_,j)=>7*(j-12))
export const eaves=[3.5,10.5,17.5,24.5,31.5]
const ends=5.37
// x,y,z, axis towards the lit area, electrical kW, cosine exponent.
// The gantries and the two close inspection floods use live spots.
function sources(hall){
 const lights=[]
 if(hall)for(const {x,y,u,v} of hallEnd){
  // Broad forward and upward lobes for the end of the runway. The
  // opposite heads on the same bracket graze down the curved wall.
  lights.push([x,y,16.17,.29*u,.29*v,1,.49,2])
  lights.push([x,y,15.73,.81*u,.81*v,-1,.36,4])
 }
 for(const s of both){
  if(hall){
   for(const y of serviceRows)lights.push([s*6.36,y,10.27,-s*.28,0,-1,3.6,6])
   for(let i=-5;i<=5;i++){
    lights.push([s*14.41,i*ends,14.91,-s*.54,0,-1,2.4,4])
    lights.push([s*15.61,i*ends,5.19,-s*.48,0,-1,.45,3])
    // Light the vault from the fixed runway, clear of the travelling crane.
    if(!(i%2))lights.push([s*15.37,i*ends,16.27,-s*.81,0,1,2.2,2])
   }
   for(const x of [3.462,7.251])lights.push([s*x,-54.97,12.61,0,.18,-1,2.7,5])
   continue
  }
  for(const [i,y] of bayRows.entries()){
   // Aim alternating service bays down the centre of the traffic
   // lane to light the path from the rear jigs to the exit.
   lights.push([s*10.68,y,16.36,-s*.63,i%2?.41:-.22,-1,5.8,9])
   lights.push([s*31.94,y,11.52,-s*.73,0,-1,3.8,5])
   lights.push([s*21,y,20.12,0,0,-1,6,6])
   // A wide reflector mounted beside each pendant picks out the
   // underside of the roof and the next set of transverse stiffeners.
   lights.push([s*20.43,y,20.83,-s*.54,-.55,1,1.8,1])
   // Cross-light the moving hoist and the sunbreak from alternate
   // brackets. Angle the hoist beams along the runway towards the load.
   if(!(i%2)){
    lights.push([s*9.91,y,16.13,-s*9.91,-6,1.1,5.8,7])
    lights.push([s*29.79,y,11.44,s*2.21,-5,8.56,3.4,4])
   }
  }
  // Paired work lights on the jigs, facing the actual frame being built.
  for(const [x,y] of jigs)lights.push([s*4.824,y+s*4.971,6.88,x-s*4.824,-s*4.971,-5.5,3.8,8])
  // Outriggers on the front portals wash the nameplates and the truss.
  for(const x of eaves){
   lights.push([x*s,93.5,18.5,0,-4,4,3.4,4])
   // The lower heads cross-light the arriving loads and the front
   // faces of the two machine shops from beyond the roof line.
   lights.push([x*s,93.5,17.84,-s*4,-14,-9,12,4])
   lights.push([x*s,93.5,16.68,-s*2,-17,-15,7.2,4])
  }
  lights.push([10.5*s,93.5,18.98,-s*9,-5,4.5,6.9,5])
  lights.push([10.68*s,90.8,12.3,-s,-.38,-1.04,9,5])
 }
 return lights
}
export const worksLamps=sources(false),hallLamps=sources(true)
const efficiency=150000 // lm/kW

// Seven projectors on cantilever arms outside the hall. The sign is
// beyond the volume's near plane, so evaluate their lobes on the enamel.
export const hallSignLamps=Array.from({length:7},(_,i)=>[2*(i-3),-4.10,13.20,0,1,1,.64,5])
export function hallSignLight(hall){
 const [,y,z,,,,kw,n]=hallSignLamps[0]
 return `{
  vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 rel=vec3(${hall.x.toFixed(3)},${(hall.y-hall.length/2+y).toFixed(3)},${(hall.z+z).toFixed(3)})-pos;
  if(abs(rel.x)<11.&&abs(rel.z)<4.&&abs(rel.y)<4.){
   vec3 face=geometryNormal*mat3(viewMatrix);
   float energy=0.;
   for(int i=-3;i<=3;i++){
    vec3 ray=rel+vec3(2.*float(i),0.,0.);
    float rr=dot(ray,ray);
    ray*=inversesqrt(max(.00001,rr));
    float lobe=max(0.,-.70710678*(ray.y+ray.z));
    energy+=pow(lobe,${n.toFixed(1)})*max(0.,dot(face,ray))/(rr+.016);
   }
   irradiance+=vec3(.988,1.,1.018)*energy*${(kw*efficiency*(n+1)/(2*PI)*SENSOR/136000).toFixed(6)};
  }
 }`
}
// A 2 metre grid. The positive and negative faces of an irradiance cube
// occupy the two halves of X, the two rooms consecutive rows along Y.
const X=38,Y=158+lockRows,Z=16,row=2*X,plane=row*Y
function* room(data,hall){
 const start=hall?102:0,height=hall?56:102
 const origin=hall?54:94
 const at=(x,y,z)=>4*(19+x/2+row*(start+(y+origin)/2)+plane*z/2)
 // The direct lobe integrates to its luminous flux. A reflecting patch
 // has a cosine lobe and finite projected area, reducing its near peak.
 function cast(x,y,z,a,b,c,flux,power,area=0){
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

export function* workLightVolume(lock){
 const data=new Float32Array(4*plane*Z)
 yield* room(data,false)
 yield* room(data,true)
 if(lock)yield* lockVolume(data,row,Y,158,lock)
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
 uniform vec4 processLight;
 float cubeLight(vec3 n,vec3 positive,vec3 negative){
  return dot(n*n,mix(negative,positive,step(vec3(0.),n)));
 }
 ${lockShader(row,Y,Z,158)}
 vec4 indoorLight(vec3 p,bool hall,vec3 n,vec3 ray,float rough){
  vec3 at=.5*p+vec3(19.5,hall?129.5:47.5,.5);
  vec3 uv=at/vec3(${row}.,${Y}.,${Z}.);
  vec3 plus=textureLod(workshop,uv,0.).rgb;
  vec3 minus=textureLod(workshop,uv+vec3(.5,0.,0.),0.).rgb;
  float E=cubeLight(n,plus,minus);
  float gloss=mix(cubeLight(ray,plus,minus),E,rough*rough);
  // Both inspection heads move with the bridge and track the trolley.
  // Their forward mount lets the crew see the load from the exit.
  if(!hall&&abs(p.x)<10.&&abs(p.y-processLight.w)<15.&&p.z<17.31){
   vec3 target=vec3(processLight.zw,10.);
   float apron=(1.-smoothstep(8.,10.,abs(p.x)))*(1.-smoothstep(11.,15.,abs(p.y-processLight.w)));
   for(int i=0;i<2;i++){
    vec3 source=vec3(i==0?-3.5:3.5,processLight.w+3.27,17.31);
    vec3 l=source-p;
    float d=dot(l,l);
    l*=inversesqrt(max(.001,d));
    float beam=max(0.,dot(l,normalize(source-target)));
    beam*=beam;
    beam*=beam;
    beam*=beam;
    float flux=${(11000*150*9*SENSOR/(2*PI*136000)).toFixed(4)}*beam*apron/(d+.36);
    float diffuse=max(0.,dot(n,l));
    E+=flux*diffuse;
    gloss+=flux*mix(max(0.,dot(ray,l)),diffuse,rough*rough);
   }
  }
  vec3 light=vec3(.988,1.,1.018)*E;
  if(!hall&&p.z<6.){
   // A 5 kW arc at 20 lm/W. Normalize the RGB mixture to unit
   // luminance and distribute the flux over the full solid angle.
   vec3 arc=vec3(${weldPoint})-p;
   float d2=dot(arc,arc)+.012;
   if(d2<16.)light+=vec3(.656,1.039,1.612)*${(100000*SENSOR/(136000*4*PI)).toFixed(5)}
    *processLight.x*max(0.,dot(arc,n)*inversesqrt(d2))*(1.-smoothstep(9.,16.,d2))/d2;
   // The twelve inspection ports face +Y. Their 6 m pools do not
   // overlap. Project the nearest opening onto the grating and floor
   // with the same band radiance as the melt behind the shutter.
   if(abs(p.x)>9.){
    vec3 port=vec3(sign(p.x)*20.+4.6,clamp(28.*floor(p.y/28.)+14.,-70.,70.)+1.579,2.035);
    vec3 r=port-p;
    float rr=dot(r,r)+.16;
    if(rr<36.&&r.y<0.){
     float projected=.329*processLight.y*(-r.y)*max(0.,dot(r,n));
     light+=vec3(${bath})*projected*(1.-smoothstep(16.,36.,rr))/(rr*rr);
     // Mirror the port in the underside of the visor. Intersect the
     // reflected ray with the finite metal sheet before counting it.
     float h=${visor.rise};
     if(r.z> -h){
      r.z+=2.*h;
      vec2 hit=abs(r.xy)*(h/r.z);
      float coverage=1.-smoothstep(.75,1.25,max(hit.x/${visor.halfWidth},hit.y/${visor.reach}));
      float d=dot(r,r)+.16;
      float mirror=.329*processLight.y*(-r.y)*max(0.,dot(r,n));
      light+=vec3(${bath})*mirror*${visor.reflectance}*coverage*(1.-smoothstep(16.,36.,d))/(d*d);
     }
    }
   }
  }
  return vec4(light,gloss);
 }
`
