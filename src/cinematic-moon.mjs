// PC sky only. Positions, heights and ray parameters are in lunar radii.
export const cinematicMoon=`
const float lunarPitch=3.14159265/2880.;
vec2 lunarUV(vec3 p){
 // Even at a pole use the length in the equatorial plane. acos(z)
 // loses whole rows of the elevation map there.
 float r=length(p.xy);
 return vec2(r>1.e-7?atan(p.y,p.x)/6.2831853+.5:.5,atan(r,p.z)/3.14159265);
}
float lunarHeight(vec2 uv,float lod){
 return (textureLod(uLola,uv,lod).r*255.-128.)*(60./1737400.);
}

// Sample the elevation along the view ray. Near the limb a mountain
// can hide a closer valley or project above the reference sphere.
float lunarCrossing(vec3 base,vec3 ray,float b,float along,float pixelWidth,inout float cover){
 float s=sqrt(max(0.,1.-b*b));
 float lod=max(0.,log2(max(.01,pixelWidth*max(.001,along-s)/lunarPitch))-.75);
 if(pixelWidth*along>.022){
  // With less than a hundred pixels across the disc the entire
  // relief range is subpixel. Preserve fractional coverage here too.
  float halfPixel=.5*pixelWidth*along;
  cover=1.-smoothstep(1.-halfPixel,1.+halfPixel,b);
  return s;
 }
 if(b<.94){
  for(int i=0;i<4;i++){
   float r=1.+lunarHeight(lunarUV(base-s*ray),lod);
   s=mix(s,sqrt(max(0.,r*r-b*b)),.85);
  }
  cover=1.;
  return s;
 }
 float aa=max(.000003,.58*pixelWidth*along);
 float outer=sqrt(max(0.,1.0045*1.0045-b*b));
 s=min(outer,along);
 float best=-1.,at=s,prev=s;
 for(int i=0;i<48;i++){
  vec3 q=base-s*ray;
  float delta=1.+lunarHeight(lunarUV(q),lod)-length(q);
  if(delta>best){best=delta;at=s;}
  if(delta>=aa||s<=-outer)break;
  prev=s;
  s=max(-outer,s-max(.0016,(aa-delta)/(.27+abs(s))));
 }
 cover=mix(smoothstep(-aa,aa,best),1.-smoothstep(1.-aa,1.+aa,b),smoothstep(.0009,.0025,aa));
 if(best<aa)return at;
 for(int i=0;i<5;i++){
  float mid=.5*(prev+s);
  vec3 q=base-mid*ray;
  if(length(q)>1.+lunarHeight(lunarUV(q),lod))prev=mid;
  else s=mid;
 }
 return s;
}

// Geometric spacing resolves nearby crater lips first. Curvature then
// limits the distance to hills that can still interrupt the solar ray.
float lunarLight(vec3 p,vec3 sun,float h,float mu,float lod,float footprint){
 if(mu<-.14)return 0.;
 if(mu>.61)return 1.;
 float t=lunarPitch*exp2(lod);
 vec3 origin=(1.+h)*p;
 float visible=1.;
 for(int i=0;i<16;i++){
  vec3 q=origin+t*sun;
  float radius=length(q);
  if(radius>1.0045&&mu+t>0.)break;
  float clearance=radius-1.-lunarHeight(lunarUV(q),lod);
  float halfWidth=.00465*t+min(.00024,.05*footprint)+.00002;
  visible=min(visible,smoothstep(-halfWidth,halfWidth,clearance+.000035));
  if(visible<=0.)break;
  t*=1.44;
 }
 return visible;
}

// Below map resolution, warp two scales of the existing slope atlas
// in lunar coordinates. Filter each octave before it becomes subpixel.
vec4 lunarDust(vec3 p,vec3 weights,float lod){
 vec3 x=textureLod(uCraters,p.yz,lod).rga-.502;
 vec3 y=textureLod(uCraters,p.zx,lod).rga-.502;
 vec3 z=textureLod(uCraters,p.xy,lod).rga-.502;
 return vec4(0.,x.x,x.y,x.z)*weights.x+vec4(y.y,0.,y.x,y.z)*weights.y+vec4(z.x,z.y,0.,z.z)*weights.z;
}
vec3 measuredMoon(vec3 d,float along,float b,float edge,inout float cover){
 vec3 ray=uLunar*d,base=uLunar*(d*along-uMoon);
 float pixelWidth=2.*edge/length(uMoon);
 float s=lunarCrossing(base,ray,b,along,pixelWidth,cover);
 if(cover<=0.)return vec3(0.);
 vec3 p=normalize(base-s*ray),sun=uLunar*uSun;
 vec2 uv=lunarUV(p);
 float latScale=max(.001,length(p.xy));
 // Analytic footprint independent of neighbouring fragments, including
 // across the date line and in divergent branches at the silhouette.
 float footprint=pixelWidth*max(.0001,along-s)/sqrt(max(.105,s));
 float lod=max(0.,log2(max(.01,footprint/(lunarPitch*sqrt(max(.14,latScale)))))-.55);
 float h=lunarHeight(uv,lod);
 float pitch=.76*lunarPitch*exp2(lod);
 vec3 east=normalize(vec3(-p.y,p.x,0.)+vec3(1.e-9,0.,0.));
 vec3 north=cross(p,east);
 float de=lunarHeight(lunarUV(p-east*pitch),lod)-lunarHeight(lunarUV(p+east*pitch),lod);
 float dn=lunarHeight(lunarUV(p-north*pitch),lod)-lunarHeight(lunarUV(p+north*pitch),lod);
 vec3 slope=(east*de+north*dn)*(.56/pitch);
 vec3 colour=textureLod(uLroc,uv,max(0.,lod-.49)).rgb;
 float grey=dot(colour,vec3(.25,.65,.1));
 vec3 soil=mix(vec3(grey),colour,.42);
 soil=.255*pow(max(soil/.6,vec3(.04)),vec3(1.48));
 float detail=1.-smoothstep(.00048,.00165,footprint);
 if(detail>0.){
  vec3 w=pow(abs(p),vec3(6.));
  w/=w.x+w.y+w.z;
  vec3 v=p*112.;
  vec3 warp=vec3(textureLod(uNoise,v/64.,0.).r,textureLod(uNoise,(v+19.)/64.,0.).r,textureLod(uNoise,(v+35.)/64.,0.).r);
  float fineLod=log2(max(.01,footprint*256.));
  vec4 r=lunarDust(p*31.7+.24*warp,w,fineLod+4.99);
  r+=.72*lunarDust(p*137.1+.85*warp,w,fineLod+7.10);
  float rough=detail*mix(.45,1.,smoothstep(.31,.64,grey));
  slope+=rough*.78*(r.xyz-p*dot(r.xyz,p));
  soil*=1.+rough*(.115*(r.w+.65)+.14*(textureLod(uNoise,p*61.,fineLod+3.93).r-.5));
 }
 vec3 n=normalize(p+slope);
 float mu=dot(p,sun),incidence=max(0.,dot(n,sun));
 float view=max(.04,-dot(n,ray));
 float direct=incidence*lunarLight(p,sun,h,mu,lod,footprint);
 // Mixed diffuse and Lommel-Seeliger response. Earth is on the +X
 // axis of this synchronous frame. Keep unilluminated space black.
 float phase=.5-.5*sun.x;
 float earthshine=.0049*phase*max(0.,n.x);
 // A low diffuse exposure floor under starlight reveals the far
 // hemisphere without colouring the sky or filling shadows at noon.
 float ambient=(1.-smoothstep(-.12,.04,mu))*.0028;
 earthshine+=ambient*clamp(1.+1.7*(n.x-p.x),.45,1.55);
 float bounce=.0016*max(0.,mu);
 return soil*(vec3(1.,.975,.94)*(direct*(.58+1.32/(incidence+view+.055))+bounce)
             +vec3(.74,.86,1.)*earthshine);
}
`
