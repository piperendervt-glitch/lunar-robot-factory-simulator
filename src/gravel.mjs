import {fineSoil} from './photo-soil.mjs'

// World-locked optical relief. The vertex positions, ground picker and
// collision field remain identical at every density and viewing distance.
// Each lattice uses the same quadratic radius distribution at every
// world position. Filtering changes only what the display can resolve.
export const rubbleBands=[
 {pitch:.24,fill:.2,weight:.55},
 {pitch:.72,fill:.05,weight:.7},
 {pitch:1.9,fill:.015,weight:.8}
]
const minimum=.11,spread=.22
export const rockRadius=(pitch,h)=>pitch*(minimum+spread*h*h)
const field=rubbleBands.map(({pitch,fill,weight},i)=>
 `chips+=${weight}*grainPatch(g/${pitch},${fill},0.,footprint/${pitch});
  g=rotate*g+${i+3}.;`).join('\n')
export const gravelShader=`
 uniform vec3 uDetail;
 float seedAt(vec2 x){
  vec3 p=fract(x.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 ${fineSoil}
 // Invented, world-locked subpixel relief for the polar survey. Shading
 // only: never displace a measured skyline or cast a new terrain shadow.
 vec3 erodedBowl(vec2 p,float fill,float blur){
  vec2 cell=floor(p);
  float seed=seedAt(cell);
  vec2 jitter=vec2(seedAt(cell+11.),seedAt(cell+37.))-.5;
  // Many small, few large.
  float radius=.045+.26*seed*seed*seed;
  vec2 q=(fract(p)-.5-jitter*(1.-3.2*radius))/radius;
  q.y*=1.+.22*jitter.x;
  float r=length(q);
  float show=step(1.-fill,seedAt(cell-23.))*(1.-smoothstep(1.15,1.55,r))*
    (1.-smoothstep(.13,.68,blur/radius));
  // Small impacts wear a crater down for as long as it exists. Most are old:
  // a shallow dish with no rim. Only a few still have a sharp edge.
  float fresh=seedAt(cell+71.);
  fresh*=fresh*fresh*fresh;
  // A bowl up to its crest, then a blanket of thrown-out soil that thins out.
  float rim=smoothstep(.62,1.02,r);
  vec3 sharp=vec3(q*mix(-.95,.6*exp(-3.*max(0.,r-.95)),rim),.2*rim*exp(-3.*max(0.,r-.95))-.1);
  vec3 worn=vec3(-.34*q*exp(-2.4*r*r),-.03*(1.-r));
  return mix(worn,sharp,fresh)*show;
 }
 // Gentle undulation: the slope of a smooth surface through random heights.
 vec2 swell(vec2 p){
  vec2 k=floor(p),s=fract(p),t=s*s*(3.-2.*s);
  vec2 a=vec2(seedAt(k),seedAt(k+vec2(1.,0.)));
  vec2 b=vec2(seedAt(k+vec2(0.,1.)),seedAt(k+1.));
  vec2 row=mix(a,b,t.y);
  return 6.*s*(1.-s)*vec2(row.x-row.y,mix(a.x-b.x,a.y-b.y,t.x));
 }
 // One irregular grain or eroded pit per selected cell. Its rim and the
 // occluded soil directly below a pebble both survive in indirect light.
 vec3 grainPatch(vec2 p,float density,float pits,float blur){
  vec2 cell=floor(p);
  float h=seedAt(cell);
  vec2 jitter=vec2(seedAt(cell+17.),seedAt(cell-9.))-.5;
  // Small grains can approach a cell boundary more closely than large
  // ones. Use all the available clearance without clipping any rims.
  float radius=${minimum}+${spread}*h*h;
  vec2 q=(fract(p)-.5-(1.-2.*radius)*jitter)/radius;
  q.y*=1.+.8*abs(jitter.x);
  vec2 a=abs(q);
  float angular=max(max(a.x,a.y),.69*(a.x+a.y));
  float r=mix(angular,length(q),pits);
  float atten=(1.-smoothstep(.82,1.,r))*step(1.-density,seedAt(cell+53.))
    *(1.-smoothstep(.24,1.,blur/radius));
  float rim=smoothstep(.45,.8,r);
  // A chipped facet with a darker buried edge. No separate object
  // above the tyre surface and no cast shadow without an occluder.
  vec2 facet=floor(q*2.+.5)*.5+.36*jitter;
  vec2 slope=mix(.64*q+.76*facet,q*(1.8*rim-.78),pits);
  float tone=mix(.12-.54*rim+.72*jitter.y+.38*dot(facet,jitter),.34*rim-.19,pits);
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
 float nearby=1.-smoothstep(.04,.14,footprint*14./uDetail.y);
 vec3 grit=vec3(0.);
 if(nearby>0.&&uDetail.x>0.&&!paved){
  vec2 p=vWorld.xy;
  float density=uDetail.x;
  float cut=4.*moved*(1.-moved);
  float loose=1.-.82*tr;
  const mat2 across=mat2(.8,-.6,.6,.8);
  grit+=grainPatch(p*2.1,.14*density,1.,footprint*2.1)*loose;
  // Crumbs and pebbles of several sizes on lattices that never line up.
  grit+=.8*grainPatch(across*p*4.7+.3,min(.4,(.03*step(density,.9)+.1*cut)*density),0.,footprint*4.7)*loose;
  grit+=grainPatch(p*13.7,min(.8,(.05+.2*cut)*density),0.,footprint*13.7)*loose;
  grit+=.8*grainPatch(across*across*p*29.3+.7,min(.8,(.08+.2*cut)*density),0.,footprint*29.3)*loose;
  grit+=.7*grainPatch(across*p*59.1,.17*density,0.,footprint*59.1);
  #ifdef PHOTO_RELIEF
   const mat2 turn=mat2(.8,-.6,.6,.8);
   vec3 sand=finesAt(p,.0025,footprint);
   vec3 crumbs=finesAt(turn*p,.008,footprint);
   // Height range of 1.5 percent of the pitch: packed fines with a low Sun
   // almost along them. Cancel the final grit gain.
   grit.xy+=(.015/.34)*loose*(sand.xy+crumbs.xy*turn);
   grit.z+=sand.z*(.28+.38*cut);
  #else
   float speck=seedAt(floor(p*400.))-.5;
   grit.z+=speck*(.28+.38*cut)*(1.-smoothstep(.003,.012,footprint));
  #endif
  vec3 tread=imprint(p,tr,footprint);
  grit.z+=tread.z;
  tg+=tread.xy*(nearby/.018);
  // Ripples from a hand to a stride across, turned against one another.
  grit.xy+=loose*(.12*swell(p/.09)*(1.-smoothstep(.2,.8,footprint/.09))
    +.13*swell(across*p/.31)*(1.-smoothstep(.2,.8,footprint/.31))
    +.12*(swell(across*across*p/.83)*(1.-smoothstep(.2,.8,footprint/.83))));
  grit*=nearby;
  diffuseColor.rgb*=max(.24,1.+grit.z);
  roughnessFactor=clamp(1.-abs(grit.z)*.24,.7,1.);
 }
`
export const surveyDetail=`
 if(!paved){
  // Rock chips and crater slopes are fixed in world coordinates. Only
  // their screen-space footprint determines the unresolved fraction.
  mat2 rotate=mat2(.8,-.6,.6,.8);
  vec2 g=rotate*vWorld.xy;
  vec3 middle=.78*erodedBowl(g/7.4,.5,footprint/7.4)
    +.54*erodedBowl((g+3.2)/2.6,.5,footprint/2.6);
  middle.xy+=.11*swell(g/1.7)*(1.-smoothstep(.2,.8,footprint/1.7))
    +.1*swell(rotate*g/6.1)*(1.-smoothstep(.2,.8,footprint/6.1))
    +.09*swell(g/23.7+.4)*(1.-smoothstep(.2,.8,footprint/23.7));
  vec3 chips=vec3(0.);
  ${field}
  // Where stones stand on the ground, no pictures of stones beside them.
  middle+=chips*(uDetail.x>.9?smoothstep(32.,46.,distance(vWorld.xy,uOrigin)):1.);
  float substrate=(1.-.82*tr)*(1.-.85*moved);
  // The slopes a 1 degree Sun picks out are gentle: about 3 degrees between
  // neighbouring hollows. Steeper ones turn half of the ground black.
  grit.xy+=.3*middle.xy*substrate;
  diffuseColor.rgb*=max(.24,1.+middle.z*substrate);
  vec2 p=rotate*vWorld.xy;
  vec2 a=readGround(normalMap,p/419.).rg-.5;
  p+=a*12.;
  vec3 relief=erodedBowl(p/186.,.42,footprint/186.);
  p=rotate*p+17.;
  relief+=.84*erodedBowl(p/71.,.45,footprint/71.);
  relief+=.66*erodedBowl((rotate*p)/23.,.5,footprint/23.);
  // Break the repeated fine-ground tile at kilometre scales. The two
  // larger slopes remain mip-filtered during both zoom and camera pans.
  vec2 b=readGround(normalMap,(rotate*p)/133.).rg-.5;
  grit.xy+=substrate*(.22*relief.xy+.29*a+.18*b);
  diffuseColor.rgb*=max(.24,1.+substrate*(relief.z-.26*length(a)+.32*b.y));
 }
`
