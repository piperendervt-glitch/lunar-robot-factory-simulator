// World-locked optical relief. The vertex positions, ground picker and
// collision field remain identical at every density and viewing distance.
export const gravelShader=`
 uniform vec3 uDetail;
 float seedAt(vec2 x){
  vec3 p=fract(x.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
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
