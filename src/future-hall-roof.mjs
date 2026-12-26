import {box as B,cyl as C,rod as R,group,loft} from './mesh.mjs'

const {cos,sin,PI,sqrt,asin}=Math
const beam='5a5a57',lip='817f78',casework='807e78',iron='353735',duct='97958f'
const spacing=PI/12,halfLip=.221,depth=.427,ladderAxis=.52,serviceRise=12.25

// The far map is coarser than a rib. Between the service deck and
// the crown, intersect the shell ray with the outer flange radius
// and test the next radial web. Keep the map if the blocker is beyond
// that radius or if the ray also crosses the access ladder.
export const ribShadow=`
 if(border>=end&&faceUV.z>4.5){
  // Small vaults have hoops at 5 m centres on the barrel. Radial
  // ends have six webs, terminating beneath the lifting cap. Only
  // replace contact shadows, preserving blockers beyond the flange.
  bool endCap=abs(faceUV.z-6.)>.5;
  vec3 sun=directionalLights[0].direction*mat3(viewMatrix);
  vec3 pt=7.904*normalize(vNormal*mat3(viewMatrix));
  float rise=dot(pt,sun);
  float rr=8.*8.-7.904*7.904;
  float t=rr/max(.001,rise+sqrt(rise*rise+rr*(endCap?1.:dot(sun.xz,sun.xz))));
  float hit=blockerGap(directionalShadowMap[1],vDirectionalShadowCoord[1].xyz,vec2(0.));
  if(rise>0.&&hit<t+.36){
   float u=faceUV.x*sign(sun.y);
   float reach=mod(u,5.)+t*abs(sun.y)-5.;
   float blur=length(vec2(.00465*t,.65*fwidth(u)));
   if(endCap){
    float signY=faceUV.z<6.?-1.:1.;
    float a=faceUV.x/8.;
    float toward=sign(dot(vec2(cos(a),-signY*sin(a)),sun.xy));
    float rib=(floor(a/${PI/6}+.5)+.5*toward)*${PI/6};
    vec2 tangent=toward*vec2(cos(rib),-signY*sin(rib));
    reach=dot(tangent,pt.xy+t*sun.xy);
    if(abs(rib)>1.571||faceUV.y>16.44)reach=-1.;
    blur=length(vec2(.00465*t,.65*length(fwidth(pt))));
   }
   return 1.-smoothstep(-blur,blur,reach+.133);
  }
 }
 if(border>=end&&abs(faceUV.z-2.)<.25&&faceUV.y>${8+23*asin((serviceRise+1.3)/23)}&&faceUV.y<39.75){
  float u=faceUV.x/23.;
  vec3 sun=directionalLights[0].direction*mat3(viewMatrix);
  vec3 pt=23.*normalize(vNormal*mat3(viewMatrix));
  float rise=dot(pt,sun);
  float t=sqrt(rise*rise+${depth*(46+depth)})-rise;
  float hit=blockerGap(directionalShadowMap[1],vDirectionalShadowCoord[1].xyz,vec2(0.));
  float towards=sign(dot(vec2(cos(u),sin(u)),sun.xy));
  float angle=(floor(u/${spacing}+.5)+.5*towards)*${spacing};
  vec2 tangent=towards*vec2(cos(angle),sin(angle));
  vec2 cap=pt.xy+t*sun.xy;
  vec2 stepAxis=vec2(${cos(ladderAxis)},${sin(ladderAxis)});
  float a=dot(stepAxis,pt.xy),b=dot(stepAxis,cap);
  if(rise>0.&&abs(angle)<1.571&&hit<t+.32&&(min(a,b)>.56||max(a,b)<-.56)){
   float reach=dot(tangent,cap)+${halfLip};
   float blur=length(vec2(.00465*t,.67*length(fwidth(pt))));
   return 1.-smoothstep(-blur,blur,reach);
  }
 }`

// A ring on the horizontal spring plane supports the crown plant.
// The southern cap has twelve meridional stiffeners. The four over
// the entrance terminate at the header instead of crossing the gate.
export function hallRoof({length,radius:r,wall:w}){
 const centre=[0,r-length/2,w]
 const point=(a,r,x=0)=>[x,-r*cos(a),r*sin(a)]
 for(let i=0;i<12;i++){
  const u=(i-5.5)*spacing
  group(centre,u,()=>{
   const first=Math.abs(u)<.48?asin(10.1/r):0
   function chord(width,inset,depth,col){
    const section=(a,h=0)=>{
     const edge=(x,d)=>{
      const [s,y,z]=point(a,r+d,x)
      return [s,y,z+h]
     }
     return [edge(-width,depth),edge(width,depth),edge(width,inset),edge(-width,inset)]
    }
    const cuts=Array.from({length:20},(_,k)=>section(first+(1.41-first)*k/19))
    if(!first)cuts.unshift(section(0,-w))
    loft(cuts,col)
   }
   chord(.146,-.104,.339,beam)
   chord(halfLip,.326,depth,lip)
  })
 }
 // Bent access ladder with intermediate brackets and two projecting
 // side rails up to the removable crown panels.
 group(centre,ladderAxis,()=>{
  for(const x of [-.392,.392]){
   const line=a=>point(a,r+.51,x)
   R([x,-r-.51,-w],line(0),.062,iron,6)
   for(let j=0;j<23;j++){
    const angle=j*.064
    R(line(angle),line(angle+.064),.063,iron,6)
    if(j%2===0)R(point(angle,r-.08,x),line(angle),.061,beam,6)
   }
  }
  for(let j=1;j<24;j++)B(0,-r-.51,-w+w*j/24,.842,.081,.073,beam)
  for(let j=0;j<103;j++){
   const a=j*.0142
   R(point(a,r+.518,-.386),point(a,r+.518,.386),.041,j%5?lip:iron,5)
  }
 })
 const floor=sqrt(r*r-serviceRise*serviceRise),step=2.15/(floor+1.1)
 for(let j=-9;j<10;j++)group([0,centre[1],w+serviceRise],(j+.5)*step,()=>{
  B(0,-floor-.71,-.053,2.166,1.54,.134,beam)
  B(0,-floor-1.415,.091,2.215,.092,.245,iron)
  R([0,-floor-1.29,-.124],[0,-floor-.45,-1.619],.072,beam,5)
  C(-1.09,-floor-1.349,.521,.05,1.162,beam,6)
  for(const h of [.543,1.069])B(0,-floor-1.349,h,2.214,.077,.084,lip)
 })
 group(centre,0,()=>{
  C(0,0,r-.106,3.89,.65,beam,32)
  B(0,0,r+.269,8.8,6.65,.27,iron)
  for(const [x,y,width,height] of [[-2.45,-.51,2.86,2.87],[1.09,.916,3.53,1.89],[3.338,-.832,1.181,1.35]]){
   B(x,y,r+.37+height/2,width,3.47,height,casework,.072)
   B(x,y,r+.436+height,width+.237,3.63,.161,beam,.07)
   B(x,y-1.744,r+.404+height/2,width-.432,.131,height*.69,iron)
   for(let k=.188;k<height*.69;k+=.278)B(x,y-1.85,r+.404+.155*height+k,width-.412,.247,.068,lip)
  }
  for(const x of [-1.03,.061,1.126]){
   C(x,-2.494,r+.927,.178,1.136,duct,10)
   R([x,-2.494,r+1.454],[x,-.712,r+1.454],.192,duct,8)
  }
  for(let i=-3;i<=3;i++)C(i*1.42,-3.16,r+.962,.049,1.118,lip,6)
  for(const h of [.944,1.519])B(0,-3.16,r+h,8.606,.095,.082,lip)
 })
}
