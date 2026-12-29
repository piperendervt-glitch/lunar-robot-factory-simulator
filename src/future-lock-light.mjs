// The coarse reference integrator below is retained for aperture tests.
// Rendering uses the full-geometry light maps and directional probes.
import {axis,halfDoor,travel,diffusers,lockPipes,lockLoads} from './future-airlock-spec.mjs'
import {lockBlockers} from './future-lock-blockers.mjs'
import {fixtureFunctions,fixturePaths} from './future-lock-fixed.mjs'
import {liveOptics,whiteNits} from './future-lock-fixtures.mjs'
import {SENSOR} from './exposure.mjs'

const {cos,sin,PI,max,min,sqrt,hypot,abs}=Math
const stages=4
// The first five bands contain total irradiance, as before. Unused
// upper Z slices store direct strips and sunlit lining separately.
// Two more bands in both halves hold the four open-apron stages.
export const lockRows=9*(stages+1+stages/2)
export const reflectance={floor:.30,lining:.45}
// Reference quadrature for the original fully powered room tests.
const referenceSpots=[-8,0,8].map(x=>({
 at:[x,x?1.68:-1.68,5.33],aim:[x<0?-2.82:x>0?5.78:-.35,x?-.35:.48,x<0?.75:x>0?.15:1.14],
 intensity:2.5*(x?.35:.49)
}))

// Area normal to the flux is conserved when the oblique footprint
// stretches. Trace from the middle plane of the sliding pair back to
// the first intersection with the curved lining or the floor.
// First-hit diffuse reflectance of the dry-end fittings (dryEnd in
// future-airlock). The metal returns specular light separately. The bare
// pressure vessel remains a useful reference for the aperture integral.
export function dryFace(y,z){
 const u=abs(y),r=hypot(u,z-1.433)
 if(hypot(u,z-1.748)<.278)return .012
 if(r<1.167)return reflectance.lining
 if(abs(u-2.089)<.312&&z<3.282){
  if([.518,1.372,2.336].some(h=>abs(z-h)<.259))return reflectance.lining
  return .11
 }
 if(r<1.339)return .025
 return .065
}
const pipes=lockPipes.map(p=>[p.distance*cos(p.angle),axis+p.distance*sin(p.angle),p.radius])
// Follow a ray entering the aperture until it reaches a static obstruction.
// The crate and pipe faces are mainly specular. Discard higher-order paths
// from there rather than emitting the missing flux from the liner behind it.
function screened(y,z,a,b,t){
 for(const [x,s,n] of lockLoads){
  const d=9.727-x
  if(d<t&&abs(y+a*d-s*2.679)<.4&&z+b*d<.085+.664*n)return true
 }
 for(const [u,v,r] of pipes){
  const h=min(t,max(.37,((u-y)*a+(v-z)*b)/(a*a+b*b)))
  if((y+a*h-u)**2+(z+b*h-v)**2<r*r)return true
 }
 return false
}
export function lockSources({sun,apron,fittings},fraction){
 const sources=[],width=min(halfDoor,travel*fraction)
 if(!width||sun.x<=0)return sources
 const a=-sun.y/sun.x,b=-sun.z/sun.x,r=3.78
 for(let j=0;j<12;j++)for(let k=0;k<12;k++){
  const u=(j+.5)/6-1,v=(k+.5)/12
  const y=u*width,z=4.54*v,area=width*4.54/72
  // Only the lower part of the aperture subtends bright ground.
  if(k<6)sources.push([9.727,y,z,-1,0,0,area,apron*area])
  if([-.237,.195].some(h=>abs(y-a*h)>halfDoor||abs(y-a*h)+abs(z-axis-b*h)>4.31))continue
  const B=a*y+b*(z-axis),C=y*y+(z-axis)**2-r*r,A=a*a+b*b
  const wall=(sqrt(B*B-A*C)-B)/A
  const t=min(wall,b<0?-z/b:Infinity)
  if(fittings&&screened(y,z,a,b,min(t,19.4)))continue
  // The near-axial beam can cross the entire cylinder. Project the
  // remaining cells on the opaque end bulkhead instead of losing them.
  if(t>=19.4){
   const Y=y+19.4*a,Z=z+19.4*b,rho=fittings?dryFace(Y,Z):reflectance.lining
   sources.push([9.727-19.4,Y,Z,1,0,0,area,rho*area*sun.x])
   continue
  }
  const Y=y+t*a,Z=z+t*b
  const n=t<wall?[0,0,1]:[0,-Y/r,(axis-Z)/r]
  const rho=t<wall?reflectance.floor:reflectance.lining
  const projection=max(.001,n[1]*sun.y+n[2]*sun.z)
  const flux=area*sun.x
  sources.push([9.727-t,Y,Z,...n,flux/projection,rho*flux])
 }
 return sources
}

// The beam now reaches the rear bulkhead as well as the curved liner.
// Replace those patches by a disc for the blocker tests only. Match the
// flux centroid and the second moment projected towards the deck centre.
// A circular patch of area A has variance A/(4 pi) on each in-plane axis.
export function lockReturns(sun,fittings=false){
 return Array.from({length:stages},(_,i)=>{
  const cells=lockSources({sun,apron:0,fittings},(i+1)/stages).filter(p=>p[7]>0)
  const flux=cells.reduce((a,p)=>a+p[7],0)
  if(!flux)return [0,0,0,0]
  const mean=f=>cells.reduce((a,p)=>a+p[7]*f(p),0)/flux
  const centre=[0,1,2].map(k=>mean(p=>p[k]))
  const [x,y,z]=centre.map(v=>v/hypot(...centre))
  const radius=sqrt(2*mean(([a,b,c,u,v,w,A])=>
   a*a+b*b+c*c-(a*x+b*y+c*z)**2+A*(1+(u*x+v*y+w*z)**2)/(4*PI)))
  return [...centre,radius]
 })
}

// Project each pipe, cable chase and diffuser housing on the lining.
// Integrate the exposed fraction of the panel instead of returning the
// light falling on the back of a tray as though it hit white enamel.
export function clearLiner(x,angle,span){
 let open=0
 for(let i=0;i<32;i++){
  const a=angle+span*((i+.5)/32-.5)
  const t=Math.atan2(sin(a),abs(cos(a)))
  if(lockPipes.some(p=>abs(t-p.angle)<Math.asin(p.radius/p.distance)))continue
  if(abs(t-.704)<.1925/3.664||abs(t-1.34)<.1925/3.664)continue
  if(abs(t+.17)<.035)continue
  const lamp=diffusers.angles.some(v=>abs(v-t)<.177/3.682)
  open+=lamp&&diffusers.stations.some(v=>abs(v-x)===1)?1-1.773/4:1
 }
 return open/32
}
function roomPatches(fittings){
 const panels=[]
 for(let x=-9;x<=9;x+=2){
  for(let y=-2.4;y<3;y+=1.6){
   let area=3.2
   if(fittings&&abs(y)>2){
    for(const [u,side] of lockLoads)if(y*side>0)
     area-=.8*max(0,min(x+1,u+.987)-max(x-1,u-.987))
   }
   panels.push([x,y,0,0,0,1,area,reflectance.floor])
  }
  const span=PI+2* Math.asin(axis/3.8)
  for(let j=0;j<12;j++){
   const a=PI/2+span*((j+.5)/12-.5)
   const coverage=fittings?clearLiner(x,a,span/12):1
   panels.push([x,3.8*cos(a),axis+3.8*sin(a),0,-cos(a),-sin(a),7.6*span/12*coverage,reflectance.lining])
  }
 }
 return panels
}
// Reference spot intensities for the original aperture test. Only reflections
// enter that test grid. The display uses twin Lambertian strips.
export function lockLampFlux([x,y,z,nx,ny,nz]){
 let E=0
 for(const {at,aim,intensity} of referenceSpots){
  const a=at[0]-x,b=at[1]-y,c=at[2]-z,d=hypot(a,b,c)
  const [u,v,w]=at.map((q,i)=>q-aim[i])
  const t=(a*u+b*v+c*w)/(d*hypot(u,v,w))
  const s=max(0,min(1,(t-cos(.59))/(cos(.59*.29)-cos(.59))))
  E+=intensity*s*s*(3-2*s)*max(0,1-(d/12)**4)**2*max(0,a*nx+b*ny+c*nz)/(d**3)
 }
 return E
}
function reflect(panels,lights){
 return panels.map(p=>{
  const [x,y,z,nx,ny,nz,area,rho]=p
  let E=0
  for(const q of lights){
   const a=q[0]-x,b=q[1]-y,c=q[2]-z
   const r2=a*a+b*b+c*c
   if(r2<.001)continue
   const weight=max(0,nx*a+ny*b+nz*c)*max(0,-a*q[3]-b*q[4]-c*q[5])
   const beam=q[8]===59?30*(max(0,-a*q[3]-b*q[4]-c*q[5])**2/r2)**29:q[8]?2*c*c/r2:1
   E+=q[7]*beam*weight/(r2*(PI*r2+q[6]))
  }
  return [x,y,z,nx,ny,nz,area,E*area*rho]
 })
}
// One source over the entire receiver grid at a time. Keep its flux,
// normal and exponent out of the inner loop. The static lamp transport
// is common to all five door positions.
function* paint(data,row,height,start,lights){
 const pitch=4*row,minus=2*row
 for(let j=0;j<lights.length;j++){
  const [X,Y,Z,u,v,w,area,strength,lobe]=lights[j]
  const flux=strength*136000
  for(let z=0;z<8;z++){
   const c=Z-z,offZ=c>0?2:minus+2
   for(let y=-4;y<=4;y++){
    const b=Y-y,offY=b>0?1:minus+1
    const d=-v*b-w*c,r=b*b+c*c
    if(!u&&d<=0)continue
    let i=pitch*(start+y+4+height*z)
    for(let x=-10;x<=10;x++,i+=4){
     const a=X-x,dot=d-u*a
     if(dot<=0)continue
     const r2=a*a+r
     const beam=lobe===59?30*(dot*dot/r2)**29:lobe?2*c*c/r2:1
     const E=flux*beam*dot/(r2*(PI*r2+area))
     data[i+(a>0?0:minus)]+=abs(a)*E
     data[i+offY]+=abs(b)*E
     data[i+offZ]+=abs(c)*E
    }
   }
  }
  if(j%32===31)yield
 }
}
export function* lockVolume(data,row,height,start,lock){
 const panels=roomPatches(lock.fittings)
 // The housings carry a diffuse strip alongside the focused work
 // lights. Restrict the spill to their downward hemisphere.
 const spill=[]
 for(const x of diffusers.stations)for(const s of [-1,1])for(const a of diffusers.angles){
  const r=4-diffusers.inset
  const y=s*r*cos(a),z=axis+r*sin(a)
  spill.push([x,y,z,0,0,-1,.202,14300/136000,true])
  // The four inner optics on the dry end point into the loading bay
  // at standing height. A cos^59 lobe has integral 2 pi / 60.
  if(x===-8){
   const d=hypot(x,y,z-1.65)
   spill.push([x,y,z,-x/d,-y/d,(1.65-z)/d,.054,7500/136000,59])
  }
 }
 const lit=reflect(panels,spill)
 for(const p of lit)p[7]+=lockLampFlux(p)*p[6]*(p[5]===1?reflectance.floor:reflectance.lining)
 const top=8*height
 // A face of the irradiance cube receives only the sources in its
 // hemisphere. Preserve that split when shadowing a source group.
 function add(target,source){
  for(let z=0;z<8;z++)for(let j=0;j<9;j++)for(let side=0;side<2;side++){
   const b=2*side*row+4*row*(start+j+z*height)
   const i=b+4*row*target,k=b+4*row*source
   for(let c=0;c<84;c++)data[i+c]+=data[k+c]
  }
 }
 yield* paint(data,row,height,start+top,spill)
 add(0,top)
 yield* paint(data,row,height,start,[...lit,...reflect(panels,lit)])
 for(let stage=1;stage<=stages;stage++){
  const first=lockSources(lock,stage/stages)
  const band=stage*9,apron=45+9*((stage-1)%2)+(stage>2?top:0)
  add(band,0)
  yield* paint(data,row,height,start+band+top,first.filter(p=>p[3]!==-1))
  add(band,band+top)
  yield* paint(data,row,height,start+apron,first.filter(p=>p[3]===-1))
  add(band,apron)
  yield* paint(data,row,height,start+band,reflect(panels,first))
  yield
 }
}
export const lockShader=(fixed=false)=>`
 ${lockBlockers}
 uniform highp sampler3D lockAtlas;
 uniform sampler2D lockDirect;
 uniform int stripCount;
 vec3 lockSample(vec2 uv,float opening){
  return textureLod(lockAtlas,vec3(uv/vec2(512.,712.),.1+.8*opening),0.).rgb;
 }
 // A pair of consecutive Z slices fits across the bottom of the atlas.
 // X+, X-, Y+, Y-, Z+, Z- are separate RGB integrals per cell.
 vec3 probeSlice(vec2 xy,float z,vec3 n,float opening){
  vec2 base=xy+vec2(240.*mod(z,2.),600.+16.*floor(.5*z));
  vec3 x=base.x+vec3(0.,80.,160.)+40.*step(vec3(0.),-n);
  vec3 weight=n*n;
  return lockSample(vec2(x.x,base.y),opening)*weight.x
        +lockSample(vec2(x.y,base.y),opening)*weight.y
        +lockSample(vec2(x.z,base.y),opening)*weight.z;
 }
 const vec3 stripAt[3]=vec3[3](${liveOptics.map(q=>'vec3('+q.at.map(c=>c.toFixed(6)).join()+')').join()});
 const vec3 stripFront[3]=vec3[3](${liveOptics.map(q=>'vec3('+q.normal.map(c=>c.toFixed(6)).join()+')').join()});
 bool liningMap(vec3 p,vec3 n){
  vec2 r=p.yz-vec2(0.,2.24);
  return abs(length(r)-3.881)<.009&&dot(n.yz,r)<-3.5;
 }
 bool deckMap(vec3 p,vec3 n){return abs(p.z)<.003&&n.z>.9;}
 ${fixed?fixtureFunctions:''}
 void lockPaths(vec3 p,vec3 n,out vec4 v,out vec3 visible){
  vec3 a=p+.006*n;
  ${fixed?fixturePaths:`
  bool mapped=liningMap(p,n)||deckMap(p,n);
  v=vec4(1.);
  for(int i=0;i<stripCount;i++){
   vec3 lamp=stripAt[i];
   // Only the moving silhouette is missing from the static charts.
   // Use the projected length and width of the twin diffuser for it.
   float moving=movingPath(a,lamp,vec2(${diffusers.length/2},.0875));
   visible[i]=moving*fittingPath(a,lamp,.0875);
   v[i+1]=mapped?moving:visible[i];
  }
  `}
 }
 // Integrate both 73 mm strips on moving parts and receivers with
 // no surface chart. Four midpoint samples per strip, in square metres.
 float whiteIrradiance(vec3 p,vec3 n,vec3 visibility){
  const float dA=${diffusers.length*.073/4};
  float E=0.;
  for(int i=0;i<stripCount;i++){
   vec3 f=stripFront[i];
   vec3 u=vec3(0.,f.z,-f.y);
   float sum=0.;
   for(int j=0;j<8;j++){
    vec3 d=stripAt[i]+vec3((float(j/2)-1.5)*${diffusers.length/4},0.,0.)
     +u*(j%2==0?-.051:.051)-p;
    float r2=dot(d,d);
    sum+=max(0.,dot(n,d))*max(0.,-dot(f,d))/max(.000001,r2*(r2+dA/3.14159265));
   }
   E+=sum*visibility[i];
  }
  return E*dA*${(whiteNits*SENSOR/136000).toFixed(9)};
 }
 float stripDirect(vec2 uv,vec3 visible){
  vec3 direct=textureLod(lockDirect,uv/vec2(512.,600.),0.).rgb;
  return dot(direct,visible)*${(255*.75*SENSOR/136000).toFixed(9)};
 }
 vec4 lockLight(vec3 p,vec3 n,vec3 ray,float rough,float fraction,vec4 v){
  vec2 radial=p.yz-vec2(0.,2.24);
  // Only the bounced field is an environment for rough reflection.
  // Direct white strips have a directional specular response.
  vec3 E;
  float direct;
  if(${fixed?'response==2':'liningMap(p,n)'}){
   float h=.5+atan(-radial.x,radial.y)/4.4;
   vec2 uv=vec2((p.x+10.)*25.6,clamp(432.*h,.5,431.5));
   E=lockSample(uv,fraction);
   direct=stripDirect(uv,v.yzw);
  }else if(${fixed?'receiver==3':'deckMap(p,n)'}){
   vec2 uv=vec2((p.x+10.)*25.6,clamp(516.+26.25*p.y,432.5,599.5));
   E=lockSample(uv,fraction);
   direct=stripDirect(uv,v.yzw);
  }else{
   vec3 q=clamp(2.*(p+.14*n+vec3(10.,4.,0.)),vec3(.5),vec3(39.5,15.5,12.5));
   float z=q.z-.5;
   E=mix(probeSlice(q.xy,floor(z),n,fraction),probeSlice(q.xy,ceil(z),n,fraction),fract(z))*v.x;
   direct=${fixed?'receiver!=0?fixtureDirect(p,n,v.yzw):':''}whiteIrradiance(p,n,v.yzw);
  }
  return vec4(E+direct,dot(E,vec3(.2126,.7152,.0722)));
 }
`
// Centre-ray clearance at both faces of the coaming and at the sliding
// leaves. Project the solar radius perpendicular to the relevant edge.
export const lockSun=`
 float diskArea(float distance,float radius){
  float u=clamp(distance/radius,-1.,1.);
  return .5+(asin(u)+u*sqrt(max(0.,1.-u*u)))/3.14159265;
 }
 // For receivers on the lining resolve the cylinders before sampling
 // the coarse map. At a 32 cm standoff the 0.53 degree solar diameter
 // gives just a few mm of penumbra. Add half a pixel in quadrature.
 float tubeDisc(vec3 p,vec3 sun,float frame){
  float pixel=.00054*length(vViewPosition);
  float shadow=frame;
  float inv=1./dot(sun.yz,sun.yz);
  for(int k=0;k<5;k++){
   vec3 run=lockRuns[k];
   vec2 delta=run.xy-p.yz;
   float t=dot(delta,sun.yz)*inv;
   if(t<=0.)continue;
   float x=p.x+t*sun.x;
   float gap=length(delta-t*sun.yz)-run.z;
   float width=length(vec2(pixel,.004625*t));
   // Finite rings extruded round the pipe. Across each end of a
   // collar the apparent height tapers along the cylinder's arc.
   float rib=abs(x-2.*round(.5*x))-.046;
   float sleeve=min(abs(x-5.53),min(abs(x-.927),abs(x+6.45)))-.06;
   float dr=max(0.,rib)*length(sun.yz)/sun.x;
   float ds=max(0.,sleeve)*length(sun.yz)/sun.x;
   float h=gap+run.z;
   gap=min(gap,min(length(vec2(dr,h))-.021-run.z,length(vec2(ds,h))-.043-run.z));
   shadow=min(shadow,diskArea(max(gap,abs(x)-9.36),width));
  }
  // Pressure ring: intersect the front plane of the next stiffener
  // and compare the radial hit with the inner edge of its flange.
  float x=2.*ceil((p.x+.073)*.5)-.073;
  if(x<9.4){
   float t=(x-p.x)/sun.x;
   float h=length(p.yz+t*sun.yz-vec2(0.,2.24));
   shadow=min(shadow,diskArea(3.764-h,length(vec2(pixel,.004625*t))));
  }
  return shadow;
 }
 float lockDisc(vec3 p,vec3 sun,float fraction,float shadow){
  if(fraction<=0.)return 0.;
  vec2 slope=sun.yz/sun.x;
  float t=(9.727-p.x)/sun.x;
  vec2 q=p.yz+t*sun.yz-vec2(0.,2.24);
  // At grazing incidence the two faces of the 132 mm thick leaf
  // project to different limits. The narrower opening controls.
  float edge=(fraction*2.43-abs(q.x)-.066*abs(slope.x))*sun.x;
  for(int j=0;j<2;j++){
   vec2 d=abs(q+(j==0?-.237:.195)*slope);
   edge=min(edge,min((2.35-d.x)*sun.x,min(2.30-d.y,.57735*(4.31-d.x-d.y))));
  }
  float radius=max(.0001,t*.004625);
  if(edge< -radius)return 0.;
  // A wall and its pipe run are both extruded along X. Only lining
  // behind the five runs is covered by this analytic depth pass.
  bool bank=p.y>0.&&p.z>2.32&&p.z<4.02&&length(p.yz-vec2(0.,2.24))>3.79;
  if(!bank&&edge>radius+.21)return shadow;
  // A pipe, handrail or load between the wall and opening still casts
  // its own shadow. Reject only blockers belonging to the door frame.
  float hit=blockerGap(directionalShadowMap[0],vDirectionalShadowCoord[0].xyz,vec2(0.));
  if(hit>(bank?1.1:.004)&&hit<t-1.3)return shadow;
  float visible=diskArea(edge,radius);
  return bank?tubeDisc(p,sun,visible):visible;
 }
`
// Coloured, one-sided Lambertian sign sited in the same local coordinates.
export const panelLight=`
 vec3 panelLight(vec3 p,vec3 n,vec3 centre,vec3 front,float area,vec3 cd){
  vec3 d=centre-p;
  float r2=max(.0001,dot(d,d));
  float weight=max(dot(n,d),0.)*max(-dot(front,d),0.)/r2;
  return cd*(${SENSOR}. /136000.)*weight*area/(r2+area/3.14159);
 }
`
