// Static lighting of the two industrial interiors. All positions and
// distances are in the local building frame, illuminance in lux.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {dimensions,hallStart,integrateRooms} from './future-room-grid.mjs'
import {lockShader} from './future-lock-light.mjs'
import {incandescence} from './metal-view.mjs'
import {inspectionReach} from './heavy-light.mjs'
import {SHOP} from './heavy-shop.mjs'
import {EXCAVATOR} from './heavy.mjs'

import {worksLamps,hallLamps,hallSignLamps,jigs,serviceRows,hallEnd,bayRows,eaves,auxiliary,efficiency} from './future-task-lights.mjs'

const {PI}=Math,both=[-1,1]
export {worksLamps,hallLamps,hallSignLamps,jigs,serviceRows,hallEnd,bayRows,eaves,auxiliary}
export const dispatchYaw=.145
// The end ring of the front drum on its open side, in the last jig.
export const weldPoint=[
 jigs[3][0]+3.9*Math.cos(dispatchYaw)-1.7825*Math.sin(dispatchYaw),
 jigs[3][1]+3.9*Math.sin(dispatchYaw)+1.7825*Math.cos(dispatchYaw),1.75]
export const arcOutput=t=>.09+(.74+.17*Math.cos(41*t))*(.5+.5*Math.sin(4*t))
export const shutter=t=>.505+.495*Math.sin(1.596*t-.982)
export const traverseRate=.207,runwayRate=.119
export const trolleyX=t=>4.71*Math.sin(traverseRate*(t-6))
// Leave room for the 2.064 m end trucks before the posts at y = 29.47.
export const bridgeY=t=>jigs[2][1]+EXCAVATOR.reach-1.3+3.6*Math.sin(runwayRate*t)
export const glass=.424
// Polished underside of the protective visor above each inspection port.
// Measured from the port centre, normal to the port and vertically.
export const visor={reach:.57,rise:.42,halfWidth:.65,reflectance:.79}
const bath=[650,550,450].map(w=>glass*SENSOR*incandescence(SHOP.hot,w))
// Integrate Three's cubic falloff over the cone, where p is penumbra.
// Convert the rated electrical power to peak candela in solar units.
export const workBeam=(watts,angle,p=.93)=>watts*150/
 (136000*PI*(2-Math.cos(angle)-Math.cos((1-p)*angle)))
export const workLens=(watts,area)=>watts*150/(PI*area*136000)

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
// Pass the same lamp specifications to the survey worker and to the
// incremental fallback. Only the packed irradiance grid comes back.
const [row,Y,Z]=dimensions
// Quarter-metre solid footprints, decimetres above the apron. The open
// space below the crane rails and the service galleries stays clear.
function worksStock(){
 const stock=new Uint8Array(320*840)
 function box(x,y,w,d,h){
  for(let j=Math.round((100+y-d/2)*4);j<Math.round((100+y+d/2)*4);j++)
   for(let i=Math.round((40+x-w/2)*4);i<Math.round((40+x+w/2)*4);i++){
    const a=320*j+i
    stock[a]=Math.max(stock[a],h)
   }
 }
 for(const s of both){
  for(let k=-3;k<=3;k++){
   const y=k*29.47
   for(const x of [10.68,32.118]){
    box(s*x,y,1.17,1.33,210)
    box(s*(x<20?11.484:31.516),y,2.94,2.82,15)
   }
  }
  for(let k=-3;k<3;k++){
   const y=(k+.5)*28,x=20*s
   box(31.12*s,y,1.73,6.72,33)
   box(x+4.6,y,2.78,2.78,38)
   box(x-.49,y,5.71,2.04,7)
   for(const j of [-1.571,.654])box(x+j,y,.88,2.65,27)
   box(x,y-4.77,12.78,.14,34)
   for(const t of both){
    box(s*30.7,y+6.534*t,2.17,2.17,42)
    for(let i=-2;i<=2;i++)box(x+4.3*i,y+5.61*t,.414,.386,68)
   }
  }
 }
 for(const [x,y] of jigs)box(x,y,4.11,3.81,22)
 return stock
}
export const roomInput=lock=>({lock,worksLamps,hallLamps,jigs,efficiency,stock:worksStock()})
export function* workLightVolume(lock){
 return roomTexture(yield* integrateRooms(roomInput(lock)))
}
export function roomTexture(packed){
 const map=new T.Data3DTexture(packed,row,Y,Z)
 map.type=T.HalfFloatType
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
const roomHead=`
 ${inspectionReach}
 uniform highp sampler3D workshop;
 uniform bool workLights;
 uniform vec4 processLight;
 float cubeLight(vec3 n,vec3 positive,vec3 negative){
  return dot(n*n,mix(negative,positive,step(vec3(0.),n)));
 }
 `
const roomBody=`
 // Vector area of a spherical polygon. Only the portion of the
 // 18 x 13 m aperture below the receiver can show sunlit soil.
 vec3 doorEdge(vec3 a,vec3 b){
  vec3 c=cross(a,b);
  float s=max(.00001,length(c));
  return c*(atan(s,dot(a,b))/s);
 }
 float hallOpening(vec3 p,vec3 n){
  if(p.z<=0.||n.z>=.99999)return 0.;
  vec3 a=vec3(-9.,-53.,0.)-p,b=a+vec3(18.,0.,0.);
  vec3 up=vec3(0.,0.,min(p.z,13.));
  vec3 c=b+up,d=a+up;
  vec3 area=doorEdge(a,b)+doorEdge(b,c)+doorEdge(c,d)+doorEdge(d,a);
  // Projected lower hemisphere is pi*(1-n.z)/2. The common
  // factor 1/2 cancels against the great-circle edge integral.
  return clamp(dot(area,n)/(3.14159265*(1.-n.z)),0.,1.);
 }
 vec4 indoorLight(vec3 p,bool hall,vec3 n,vec3 ray,float rough){
  vec3 at=.5*p+vec3(19.5,hall?${hallStart+27.5}:47.5,.5);
  vec3 uv=at/vec3(${row}.,${Y}.,${Z}.);
  vec4 a=textureLod(workshop,uv,0.);
  vec4 b=textureLod(workshop,uv+vec3(.5,0.,0.),0.);
  vec3 plus=a.rgb,minus=b.rgb;
  if(!hall){
   plus.z=max(0.,plus.z-a.w);
   float pass=1.-min(1.,b.w/max(.0001,a.x+a.y+b.x+b.y));
   plus.xy*=pass;
   minus.xy*=pass;
  }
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
    float flux=${(auxiliary.bridge*150*9*SENSOR/(2*PI*136000)).toFixed(4)}*beam*apron/(d+.36);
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
   // The twelve inspection ports face +Y. Their 2 m pools do not
   // overlap. Project the nearest opening onto the grating and floor
   // with the same band radiance as the melt behind the shutter.
   if(abs(p.x)>9.){
    vec3 port=vec3(sign(p.x)*20.+4.6,clamp(28.*floor(p.y/28.)+14.,-70.,70.)+1.579,2.035);
    vec3 r=port-p;
    float rr=dot(r,r)+.16;
    if(dot(r.xy,r.xy)<4.&&r.y<0.){
     float projected=.329*processLight.y*(-r.y)*max(0.,dot(r,n));
     light+=vec3(${bath})*projected*inspectionReach(-r,.8255)/(rr*rr);
     // Mirror the port in the underside of the visor. Intersect the
     // reflected ray with the finite metal sheet before counting it.
     float h=${visor.rise};
     if(r.z> -h){
      r.z+=2.*h;
      vec2 hit=abs(r.xy)*(h/r.z);
      float coverage=1.-smoothstep(.75,1.25,max(hit.x/${visor.halfWidth},hit.y/${visor.reach}));
      float d=dot(r,r)+.16;
      float mirror=.329*processLight.y*(-r.y)*max(0.,dot(r,n));
      light+=vec3(${bath})*mirror*${visor.reflectance}*coverage*inspectionReach(-r,.8255+2.*h)/(d*d);
     }
    }
   }
  }
  return vec4(light,gloss);
 }
`
export const vesselFunctions=roomHead+lockShader()
export const fixedVessel=roomHead+lockShader(true)
export const roomFunctions=vesselFunctions+roomBody
export const workshopFunctions=roomHead+roomBody
