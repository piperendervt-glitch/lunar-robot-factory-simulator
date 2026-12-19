// World-locked optical relief. The vertex positions, ground picker and
// collision field remain identical at every density and viewing distance.
export const gravelShader=`
 uniform vec3 uDetail;
 float seedAt(vec2 x){
  vec3 p=fract(x.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 // Invented, world-locked subpixel relief for the polar survey. Shading
 // only: never displace a measured skyline or cast a new terrain shadow.
 vec3 erodedBowl(vec2 p,float fill,float blur){
  vec2 cell=floor(p);
  float seed=seedAt(cell);
  vec2 jitter=vec2(seedAt(cell+11.),seedAt(cell+37.))-.5;
  float radius=.05+.34*seed*seed;
  vec2 q=(fract(p)-.5-jitter*(1.-2.3*radius))/radius;
  q.y*=1.+.22*jitter.x;
  float r=length(q);
  float rim=smoothstep(.67,.94,r);
  float show=step(1.-fill,seedAt(cell-23.))*(1.-smoothstep(.83,1.13,r))*
    (1.-smoothstep(.13,.68,blur/radius));
  return vec3(q*(1.82*rim-1.),.4*rim-.16)*show;
 }
 // One irregular grain or eroded pit per selected cell. Its rim and the
 // occluded soil directly below a pebble both survive in indirect light.
 vec3 grainPatch(vec2 p,float density,float pits){
  vec2 cell=floor(p);
  float h=seedAt(cell);
  vec2 jitter=vec2(seedAt(cell+17.),seedAt(cell-9.))-.5;
  // Small grains can approach a cell boundary more closely than large
  // ones. Use all the available clearance without clipping any rims.
  float radius=.11+.22*h*h;
  vec2 q=(fract(p)-.5-(1.-2.*radius)*jitter)/radius;
  q.y*=1.+.8*abs(jitter.x);
  vec2 a=abs(q);
  float angular=max(max(a.x,a.y),.69*(a.x+a.y));
  float r=mix(angular,length(q),pits);
  float atten=(1.-smoothstep(.82,1.,r))*step(1.-density,seedAt(cell+53.));
  float rim=smoothstep(.45,.8,r);
  vec2 slope=q*mix(1.,1.8*rim-.78,pits);
  float tone=mix(.24-.45*rim+.84*jitter.y+.34*dot(q,jitter),.34*rim-.19,pits);
  return vec3(slope,tone)*atten;
 }
 vec4 readGround(sampler2D img,vec2 p){
  vec2 d=vec2(textureSize(img,0))*fwidth(p);
  float k=max(1.,exp2(uDetail.z)/max(1.e-5,max(d.x,d.y)));
  return textureGrad(img,p,k*dFdx(p),k*dFdy(p));
 }
`
export const surfaceDetail=`
 float footprint=length(fwidth(vWorld.xy));
 float nearby=1.-smoothstep(.55*uDetail.y,uDetail.y,length(vViewPosition));
 vec3 grit=vec3(0.);
 if(nearby>0.&&uDetail.x>0.&&!paved){
  vec2 p=vWorld.xy;
  float density=uDetail.x;
  float cut=4.*moved*(1.-moved);
  float loose=1.-.82*tr;
  grit+=grainPatch(p*2.1,.14*density,1.)*loose;
  grit+=grainPatch(p*13.7,min(1.,(.32+.56*cut)*density),0.)*loose*(1.-smoothstep(.007,.025,footprint));
  grit+=grainPatch(p*59.1,density,0.)*(1.-smoothstep(.001,.009,footprint));
  float speck=seedAt(floor(p*400.))-.5;
  grit.z+=speck*(.28+.38*cut)*(1.-smoothstep(.003,.012,footprint));
  vec3 tread=imprint(p,tr,footprint);
  grit.z+=tread.z;
  tg+=tread.xy*(nearby/.018);
  grit*=nearby;
  diffuseColor.rgb*=max(.24,1.+grit.z);
  roughnessFactor=clamp(1.-abs(grit.z)*.24,.7,1.);
 }
`
export const surveyDetail=`
 if(uDetail.x>0.&&!paved){
  float fade=smoothstep(55.,210.,length(vViewPosition));
  mat2 rotate=mat2(.8,-.6,.6,.8);
  vec2 p=rotate*vWorld.xy;
  vec2 a=readGround(normalMap,p/419.).rg-.5;
  p+=a*12.;
  vec3 relief=erodedBowl(p/186.,.39,footprint/186.);
  p=rotate*p+17.;
  relief+=.84*erodedBowl(p/71.,.47,footprint/71.);
  relief+=.66*erodedBowl((rotate*p)/23.,.65,footprint/23.);
  // Break the repeated fine-ground tile at kilometre scales. The two
  // larger slopes remain mip-filtered during both zoom and camera pans.
  vec2 b=readGround(normalMap,(rotate*p)/133.).rg-.5;
  grit.xy+=fade*(.39*relief.xy+.64*a+.33*b);
  diffuseColor.rgb*=1.+fade*(relief.z-.26*length(a)+.32*b.y);
 }
`
