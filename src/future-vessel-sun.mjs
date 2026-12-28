// Solar receivers in runs(), deck() and pressureTube(). The interpolated
// pipe surface is convex. A depth from another point on its sunlit arc
// cannot mask the Sun. Test the actual proud collars in local metres.
export const vesselSun=`
 float collarLight(vec2 radial,vec3 sun,float dx,float r,float phase,float sides){
  if(dx<=0.||dx>1.1)return 1.;
  float t=dx/sun.x;
  vec2 at=radial+t*sun.yz;
  float halfAngle=3.141592653589793/sides;
  float a=atan(at.y,at.x)-phase;
  float angle=phase+halfAngle*(2.*floor(.5*a/halfAngle)+1.);
  vec2 n=vec2(cos(angle),sin(angle));
  float slope=dot(n,sun.yz)/sun.x;
  float radius=max(.00008,.004625*t*sqrt(1.+slope*slope));
  return diskArea(dot(at,n)-r*cos(halfAngle),radius);
 }
 // The cabinet has three 52 mm leads. Their overlapping silhouettes
 // need the depth of the bundle even where the centre ray misses it.
 // Integrate their projected area on the existing near depth map.
 float loomSun(vec3 p,vec3 sun,vec3 N,vec3 receiver){
  vec2 span=vec2(32.,18.);
  vec2 size=vec2(textureSize(directionalShadowMap[0],0));
  vec2 pitch=span/size;
  float radius=(3.90-p.x)*.004625/sun.x;
  // Undo the normal bias. It protects the liner against its own
  // depth sample, but shifts the shadow of a remote wire.
  vec3 axis=normalize(vec3(-sun.y,sun.x,0.));
  vec2 shift=vec2(dot(N,axis),dot(N,cross(sun,axis)));
  vec2 centre=receiver.xy*size-.5-shift*directionalLightShadows[0].shadowNormalBias/pitch;
  ivec2 mid=ivec2(round(centre));
  vec2 offset=vec2(mid)-centre;
  ivec2 reach=ivec2(ceil(radius/pitch+.5));
  float total=0.,shadow=0.;
  for(int j=-reach.y;j<=reach.y;j++)for(int i=-reach.x;i<=reach.x;i++){
   ivec2 tap=ivec2(i,j);
   vec2 delta=pitch*(offset+vec2(tap));
   float d=length(delta);
   if(d>radius+.5*length(pitch))continue;
   float depth=unpackRGBAToDepth(texelFetch(directionalShadowMap[0],mid+tap,0));
   float z=(receiver.z-depth)*sunDisk.y;
   // The stiffener has a much narrower penumbra, tested separately.
   if(z>.35&&z<1.3)continue;
   float diameter=length(pitch*delta/max(d,1.e-6));
   float w=clamp(.5+(radius-d)/max(1.e-6,diameter),0.,1.);
   shadow+=w*step(1.3,z);
   total+=w;
  }
  return 1.-shadow/max(total,1.e-6);
 }
 float vesselSurface(vec3 p,vec3 sun,float fraction,float original,vec3 N){
  if(fraction<=0.||p.y<2.09||p.z<.53||p.z>4.02||abs(p.x)>9.36)return original;
  vec2 slope=sun.yz/sun.x;
  float t=(9.727-p.x)/sun.x;
  vec2 q=p.yz+t*sun.yz-vec2(0.,2.24);
  float edge=(fraction*2.43-abs(q.x)-.066*abs(slope.x))*sun.x;
  vec2 corner=abs(q-.237*slope);
  edge=min(edge,min((2.35-corner.x)*sun.x,min(2.30-corner.y,.57735*(4.31-corner.x-corner.y))));
  if(edge< -.004625*t)return original;
  vec3 receiver=vDirectionalShadowCoord[0].xyz;
  float hit=blockerGap(directionalShadowMap[0],receiver,vec2(0.));
  vec2 radial=p.yz-vec2(0.,2.24);
  if(p.y>3.79&&radial.y>-.58&&radial.y<.088&&abs(length(radial)-3.882)<.005){
   // The projecting inner stiffener begins 61 mm before the bay
   // joint. Its 64 planar sides set the silhouette on the liner.
   float dx=2.*ceil((p.x+.061)*.5)-.061-p.x;
   if(p.x+dx>9.4)return original;
   float rib=dx>1.1?1.:1.-collarLight(radial,sun,dx,3.764,0.,64.);
   float cableY=p.y+(3.90-p.x)*slope.x;
   if(cableY>2.92&&cableY<3.63&&all(lessThan(abs(receiver.xy-.5),vec2(.49)))){
    float light=loomSun(p,sun,N,receiver);
    return min(light,min(rib,diskArea(edge,.004625*t)));
   }
   if(hit>1.1||dx>1.1||edge<.004625*t||radial.y<=-.52)return original;
   return rib;
  }
  if(edge<.004625*t)return original;
  if(p.y>3.02&&p.z>2.41&&p.z<4.){
   int k=int(clamp(round((atan(radial.y,radial.x)-.105)/.084),0.,4.));
   vec3 run=lockRuns[k];
   vec2 a=p.yz-run.xy;
   if(abs(length(a)-run.z)>.0014||dot(a,sun.yz)<0.||hit>.45)return original;
   float phase=.105+.084*float(k);
   float dx=2.*ceil((p.x+.046)*.5)-.046-p.x;
   float clear=collarLight(a,sun,dx,run.z+.021,phase,100.);
   if(k==0){
    float tie=.84*ceil((p.x-.167)/.84)+.167-p.x;
    clear=min(clear,collarLight(a,sun,tie,run.z+.004,phase,100.));
   }
   float joint=p.x< -6.45?-6.45:p.x<.927?.927:5.53;
   clear=min(clear,collarLight(a,sun,joint-.06-p.x,run.z+.043,phase,100.));
   return clear;
  }
  // Straight auxiliary lines and the two longitudinal guard rails.
  // Keep other hardware, the hanging loads and people as blockers.
  if(hit>.19)return original;
  vec2 a=p.yz-vec2(3.402,p.z>1.6455?1.711:1.58);
  if(abs(length(a)-.052)<.0013&&dot(a,sun.yz)>0.)return 1.;
  // The aft rail looks straight through the occupied cab. Even
  // when the centre ray misses, the solar limb meets the roll bar.
  // Use the full shadow aperture until the whole car is behind us.
  if(p.x>2.5&&p.x<8.94&&p.x>lockCar+2.3){
   bool top=p.z>.85;
   vec2 rail=p.yz-vec2(2.14,top?1.093:.592);
   if(abs(length(rail)-(top?.034:.019))<.0019&&dot(rail,sun.yz)>0.)return 1.;
  }
  return original;
 }
`
