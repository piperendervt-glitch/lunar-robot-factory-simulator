// Interior irradiance in the cargo lock, stored beside the two large rooms.
// Rows are sampled in metres and in opening fraction. The shadow of the
// moving edge itself is continuous and is evaluated at the receiver.
import {axis,halfDoor,travel,diffusers} from './future-airlock-spec.mjs'
import {SENSOR} from './exposure.mjs'

const {cos,sin,PI,max,min,sqrt,hypot,abs}=Math
const stages=4
export const lockRows=9*(stages+1)
export const reflectance={floor:.30,lining:.45}
export const lockSpots=[-8,0,8].map(x=>({
 at:[x,x?1.68:-1.68,5.33],aim:[x<0?-2.82:x>0?5.78:-.35,x?-.35:.48,x<0?.75:x>0?.15:1.14],
 intensity:2.5*(x?.35:.49)
}))

// Area normal to the flux is conserved when the oblique footprint
// stretches. Trace from the middle plane of the sliding pair back to
// the first intersection with the curved lining or the floor.
export function lockSources({sun,apron},fraction){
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
  if(t>=19.4)continue
  const Y=y+t*a,Z=z+t*b
  const n=t<wall?[0,0,1]:[0,-Y/r,(axis-Z)/r]
  const rho=t<wall?reflectance.floor:reflectance.lining
  const projection=max(.001,n[1]*sun.y+n[2]*sun.z)
  const flux=area*sun.x
  sources.push([9.727-t,Y,Z,...n,flux/projection,rho*flux])
 }
 return sources
}

function roomPatches(){
 const panels=[]
 for(let x=-9;x<=9;x+=2){
  for(let y=-2.4;y<3;y+=1.6)panels.push([x,y,0,0,0,1,3.2,reflectance.floor])
  const span=PI+2* Math.asin(axis/3.8)
  for(let j=0;j<12;j++){
   const a=PI/2+span*((j+.5)/12-.5)
   panels.push([x,3.8*cos(a),axis+3.8*sin(a),0,-cos(a),-sin(a),7.6*span/12,reflectance.lining])
  }
 }
 return panels
}
// Photometric intensity of the three live spots. Only their reflections
// enter the grid. The direct light is still evaluated by the material.
function lamps([x,y,z,nx,ny,nz]){
 let E=0
 for(const {at,aim,intensity} of lockSpots){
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
export function* lockVolume(data,row,height,start,lock){
 const panels=roomPatches()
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
 for(const p of lit)p[7]+=lamps(p)*p[6]*(p[5]===1?reflectance.floor:reflectance.lining)
 const reflected=[...spill,...lit,...reflect(panels,lit)]
 for(let stage=0;stage<=stages;stage++){
  const first=lockSources(lock,stage/stages)
  const lights=[...reflected,...first,...reflect(panels,first)]
  yield
  for(let z=0;z<=7;z++)for(let y=-4;y<=4;y++){
   for(let x=-10;x<=10;x++){
    const i=4*(10+x+row*(start+stage*9+y+4+height*z))
    for(let j=0;j<lights.length;j++){
     const q=lights[j],a=q[0]-x,b=q[1]-y,c=q[2]-z
     const dot=-q[3]*a-q[4]*b-q[5]*c
     if(dot<=0)continue
     const r2=a*a+b*b+c*c
     const beam=q[8]===59?30*(dot*dot/r2)**29:q[8]?2*c*c/r2:1
     const E=136000*q[7]*beam*dot/(r2*(PI*r2+q[6]))
     data[i+(a>0?0:row*2)]+=abs(a)*E
     data[i+(b>0?1:row*2+1)]+=abs(b)*E
     data[i+(c>0?2:row*2+2)]+=abs(c)*E
    }
   }
   yield
  }
 }
}
export const lockShader=(row,height,depth,start)=>`
 vec4 lockLight(vec3 p,vec3 n,vec3 ray,float rough,float fraction){
  float f=${stages}.*fraction,k=min(${stages-1}.,floor(f));
  vec3 size=vec3(${row}.,${height}.,${depth}.);
  vec3 uv=(p+vec3(10.5,${start+4}.5+9.*k,.5))/size;
  vec3 next=uv+vec3(0.,9.,0.)/size;
  vec3 pos=mix(textureLod(workshop,uv,0.).rgb,textureLod(workshop,next,0.).rgb,f-k);
  uv.x+=.5;next.x+=.5;
  vec3 neg=mix(textureLod(workshop,uv,0.).rgb,textureLod(workshop,next,0.).rgb,f-k);
  float E=cubeLight(n,pos,neg);
  return vec4(vec3(E),mix(cubeLight(ray,pos,neg),E,rough*rough));
 }
`

// Centre-ray clearance at both faces of the coaming and at the sliding
// leaves. Project the solar radius perpendicular to the relevant edge.
export const lockSun=`
 float lockDisc(vec3 p,vec3 sun,float fraction,float shadow){
  if(fraction<=0.)return 0.;
  vec2 slope=sun.yz/sun.x;
  float t=(9.727-p.x)/sun.x;
  vec2 q=p.yz+t*sun.yz-vec2(0.,2.24);
  float edge=(fraction*2.43-abs(q.x))*sun.x;
  for(int j=0;j<2;j++){
   vec2 d=abs(q+(j==0?-.237:.195)*slope);
   edge=min(edge,min((2.35-d.x)*sun.x,min(2.30-d.y,.57735*(4.31-d.x-d.y))));
  }
  float radius=max(.0001,t*.004625);
  if(edge< -radius)return 0.;
  if(edge>radius+.21)return shadow;
  // A pipe, handrail or load between the wall and opening still casts
  // its own shadow. Reject only blockers belonging to the door frame.
  float hit=blockerGap(directionalShadowMap[0],vDirectionalShadowCoord[0].xyz,vec2(0.));
  if(hit>.004&&hit<t-1.3)return shadow;
  float u=clamp(edge/radius,-1.,1.);
  return .5+(asin(u)+u*sqrt(max(0.,1.-u*u)))/3.14159265;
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
