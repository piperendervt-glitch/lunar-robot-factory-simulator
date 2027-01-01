import {EARTH} from './physics.mjs'

// Additional optical layers for the PC Earth. All maps and the detail
// below their resolution follow the same rotating planet as the range.
export const cinematicEarth=`
const float deckRadius=${EARTH.radius.toFixed(1)};
float orbitalDay(float mu){
 return smoothstep(46000.,115000.,uAltitude)*smoothstep(.025,.19,mu);
}
vec3 earthTerrain(vec3 p,vec3 n,vec3 ray){
 vec3 rgb=globeTex(uTerra,p);
 float water=smoothstep(.025,.17,rgb.b-rgb.r)*smoothstep(.015,.15,rgb.b-rgb.g);
 float grain=field(p*2300.)-.5;
 vec3 soil=pow(rgb,vec3(2.15))*(1.+.24*grain+.32*(field(354.*p)-.5));
 vec3 ocean=vec3(.0028,.0108,.037)*clamp(1.+2.6*(rgb.g-.23)+.07*grain,.55,2.8);
 float mu=dot(n,uSun);
 float orbit=orbitalDay(mu);
 if(orbit>0.){
  // Broad fronts in the upper ocean, carried in the rotating frame.
  vec3 flow=p+.009*(vec3(field(49.*p),field(77.*p+3.),field(58.*p+7.))-.5);
  float current=.57*field(74.*flow)+.29*field(163.*flow)+.14*field(331.*flow);
  vec3 tint=mix(vec3(.32,.24,.32),vec3(.81,1.02,.78),smoothstep(.27,.75,current));
  ocean*=mix(vec3(1.),tint,orbit);
 }
 vec3 c=mix(soil,ocean,water)*light(n);
 float gloss=max(0.,dot(reflect(ray,n),uSun));
 float fresnel=.045+.56*pow(clamp(1.+dot(ray,n),0.,1.),4.);
 c+=water*fresnel*smoothstep(-.025,.14,mu)*vec3(1.,.89,.71)*
    (.46*pow(gloss,31.)+3.6*pow(gloss,166.))*(1.+.43*grain);
 vec3 city=globeTex(uLights,p);
 float roads=texture(uNoise,58.*p).r;
 float lamps=max(0.,city.r-.049);
 float night=1.-smoothstep(-.085,.075,mu);
 float land=.21+.72*dot(soil,vec3(.27,.59,.14));
 vec3 dark=mix(vec3(.00073,.0013,.00265)*land,vec3(.00013,.00039,.00089),water);
 dark+=vec3(.00027,.00093,.0038)*smoothstep(-.27,-.035,mu);
 vec3 lightColour=mix(vec3(1.,.47,.16),vec3(1.,.81,.58),city.b);
 return c+night*(dark+lightColour*pow(lamps,1.72)*(.14+.64*pow(roads,4.)));
}

// Warp the cloud photograph at the scale of a convective cell. The
// underlying weather remains continuous at the meridian and both poles.
vec3 deckWind(vec3 p){
 return vec3(field(185.*p),field(253.*p+7.),field(340.*p+11.))-.5;
}
float deckCover(vec3 p){
 float weatherMap=globeTex(uWeather,p).r;
 // Broken maritime cumulus near the equatorial launch site.
 float distanceToRange=length(p-launch);
 float local=1.-smoothstep(.007,.032,distanceToRange);
 float bank=.404+.42*(field(p*296.+2.)-.5)+.33*(field(p*871.)-.5);
 return mix(weatherMap,bank,local)-.19*(1.-smoothstep(.00008,.00032,distanceToRange));
}
float deckCell(vec3 q){
 return .56*field(932.*q)+.29*field(2870.*q+2.)+.15*field(7530.*q);
}
// Three-dimensional detail stays isotropic even where a flat noise
// projection would be seen edge-on and stretch into long ribbons.
float deckFibres(vec3 q){
 return .61*field(4120.*q)+.39*field(11720.*q+17.);
}
// Local coordinates are kilometres east, north and up from the range.
// The first few kilometres around the flight corridor remain clear.
float bankNoise(vec3 v){
 return textureLod(uNoise,v/64.,0.).r;
}
float bankShape(vec3 q){
 return .58*bankNoise(.235*q+3.8)+.28*bankNoise(.61*q+14.)+.14*bankNoise(1.62*q);
}
vec3 rangeCumulus(vec3 base,vec3 d,float altitude,inout float overcast){
 vec3 sight=uSpin*d;
 vec2 east=vec2(-launch.y,launch.x);
 vec3 ray=vec3(dot(sight.xy,east),sight.z,dot(sight,launch));
 if(ray.z<.024||altitude>4800.)return base;
 vec3 eye=vec3(uRangeEye,altitude)*.001;
 float start=max(3.,(1.12-eye.z)/ray.z);
 float end=min(27.,(5.3-eye.z)/ray.z);
 if(end<=start)return base;
 float stepSize=(end-start)/12.;
 float weight=smoothstep(.024,.094,ray.z)*(1.-smoothstep(2500.,4800.,altitude));
 float transmission=1.;
 vec3 glow=vec3(0.);
 for(int j=0;j<12;j++){
  vec3 p=eye+ray*(start+(float(j)+.5)*stepSize);
  float radius=length(p.xy);
  float edge=smoothstep(3.6,7.4,radius)*(1.-smoothstep(19.,27.,radius));
  float z=(p.z-2.94)/1.91;
  vec3 q=p+vec3(.39,-.26,.14)*p.z;
  float cell=bankShape(q);
  float mass=cell+.093*(bankNoise(4.4*q)-.5)-.24*z*z;
  float density=smoothstep(.523,.706,mass)*edge;
  if(density>.001){
   // A second sample along the local fill direction darkens the base
   // and leaves a lit rim on the exposed sides of rising columns.
   float other=bankShape(q+vec3(-.88,.45,.76));
   float sunward=clamp(.32+.31*z+2.92*(cell-other),0.,1.);
   vec3 light=mix(vec3(.002,.0041,.009),vec3(.048,.073,.12),sunward*sunward);
   float a=1.-exp(-1.46*density*stepSize*weight);
   glow+=light*(a*transmission);
   transmission*=1.-a;
   if(transmission<.025)break;
  }
 }
 overcast=1.-transmission*(1.-overcast);
 return base*transmission+glow;
}
vec3 deckSample(vec3 base,vec3 n,vec3 d,float layer,float fade,float footprint,inout float overcast){
 vec3 p=uSpin*n;
 vec3 wind=deckWind(p);
 vec3 q=p+.00175*wind;
 float mu=dot(n,uSun);
 float side=dot(d,n);
 float slant=1.-smoothstep(.03,.53,abs(side));
 float daylight=smoothstep(-.085,.077,mu);
 float closeUp=1.-smoothstep(.00013,.0011,footprint);
 float maritime=1.-smoothstep(.022,.057,length(p-launch));
 float density,alpha,relief,lining=0.,shelter=0.;
 if(layer>2.5){
  float feather=deckFibres(p+.00024*wind);
  float bank=globeTex(uWeather,p).r;
  density=clamp(.8*bank+.28*feather,0.,1.);
  alpha=.17*smoothstep(.49,.94,density+.19*(field(670.*p)-.5));
  relief=.38;
 }else{
  float bank=deckCover(q);
  // An open corridor over the range prevents the lowest bank from
  // sweeping across the entire view during the first few kilometres.
  float clearing=1.-smoothstep(.00043,.00132,length(p-launch));
  bank-=.51*clearing;
  float nearby=1.-smoothstep(.0024,.0046,length(p-launch));
  bank-=.26*nearby*(1.-smoothstep(2500.,4800.,uAltitude))*smoothstep(.024,.094,side);
  // The middle of a bank is wider than its top. Each shell has a
  // different cross section of a shared, gently sheared volume.
  vec3 section=q+layer*vec3(.00019,.00008,.00027);
  float cell=deckCell(section);
  float fine=.62*(field(21500.*section)-.5)+.38*(deckFibres(section)-.5);
  float mass=bank+closeUp*(.69*(cell-.5)+.22*fine)+.31*(field(328.*q)-.5);
  float floorLevel=.39+.044*layer*layer-.027*maritime-.12*(1.-closeUp);
  density=smoothstep(floorLevel,floorLevel+.29+.16*(1.-closeUp),mass);
  alpha=1.-exp(-density*(1.62+.39*slant));
  vec3 sun=uSpin*uSun;
  vec3 offset=mix(vec3(.51,-.34,.78),sun,daylight);
  offset-=p*dot(p,offset);
  float facing=cell-deckCell(section+.00072*offset);
  float crown=.35+.20*layer+.18*(density-.5);
  float orbit=orbitalDay(mu);
  if(orbit>0.){
   // Look across the same bank towards the Sun. Upper cells shield
   // lower flanks, while the raised edges still catch direct light.
   vec3 ahead=normalize(q+offset*(.00052/max(.22,mu)));
   float neighbour=deckCover(ahead)+.31*(field(328.*ahead)-.5);
   float obstruction=smoothstep(.48,.79,neighbour-.085*layer-.43*facing);
   shelter=orbit*obstruction*(1.-.31*layer);
   crown+=orbit*clamp(.63*(bank-neighbour),-.14,.16);
  }
  float rim=smoothstep(.09,.36,density)*(1.-smoothstep(.36,.77,density));
  lining=rim*smoothstep(-.06,.18,facing+.32*fine)*closeUp;
  relief=clamp(crown+closeUp*(2.65*facing+.36*fine+.66*(cell-.5)),0.,1.);
 }
 alpha*=fade;
 overcast+=alpha*(1.-overcast);
 float top=1.-smoothstep(-.22,.17,side);
 float lit=clamp(.055+.81*relief+.12*top,0.,1.);
 vec3 white=mix(vec3(.115,.193,.348),vec3(1.37,1.41,1.49),smoothstep(.09,.92,lit));
 white*=mix(vec3(1.),vec3(.26,.39,.60),shelter);
 vec3 twilight=mix(vec3(1.,.48,.19),vec3(1.),smoothstep(-.057,.17,mu));
 vec3 day=(white+.34*lining)*twilight*(.21+1.06*max(0.,mu));
 vec3 night=mix(vec3(.0005,.0011,.0022),vec3(.004,.007,.015),lit);
 float silver=.68*lit*lit+.42*lining;
 vec3 bankLight=mix(vec3(.002,.0048,.011),vec3(.062,.094,.151),silver);
 night+=maritime*(1.-smoothstep(14000.,93000.,uAltitude))*bankLight;
 night+=vec3(.0012,.003,.009)*smoothstep(-.23,-.061,mu);
 vec3 colour=mix(night,day,daylight);
 return mix(base,colour,alpha);
}
vec3 weatherDeck(vec3 base,vec3 d,float along,float b,float height,bool hit,vec3 n,inout float overcast){
 if(hit){
  float mu=dot(n,uSun);
  if(mu>0.){
   float r=1.+3400./deckRadius;
   vec3 p=uSpin*normalize(n+(sqrt(mu*mu+r*r-1.)-mu)*uSun);
   vec3 q=p+.00175*deckWind(p);
   float shade=smoothstep(.39,.68,deckCover(q)+.69*(deckCell(q)-.5)+.31*(field(328.*q)-.5));
   float orbit=orbitalDay(mu);
   vec3 attenuation=vec3(1.-.64*shade*smoothstep(0.,.13,mu));
   if(orbit>0.){
    // Also intersect the upper deck along the solar ray. It casts
    // a second, displaced shadow over the water beyond the cloud base.
    float upper=1.+5430./deckRadius;
    vec3 top=uSpin*normalize(n+(sqrt(mu*mu+upper*upper-1.)-mu)*uSun);
    top+=.00175*deckWind(top);
    float mass=deckCover(top)+.69*(deckCell(top+vec3(.00038,.00016,.00054))-.5)+.31*(field(328.*top)-.5);
    float occulted=max(shade,.87*smoothstep(.50,.78,mass));
    attenuation=mix(attenuation,vec3(1.)-occulted*vec3(.94,.91,.82),orbit);
   }
   base*=attenuation;
  }
 }
 // Composite back to front. When looking out from under a layer its
 // far crossing is visible only if the Earth does not occult it.
 float pixelStep=length(dFdy(d));
 for(int i=0;i<8;i++){
  bool farSide=i<4;
  if(farSide&&hit)continue;
  float layer=float(farSide?3-i:i-4);
  float metres=layer<2.5?2050.+layer*1690.:10600.;
  float r=1.+metres/deckRadius;
  if(b>=r)continue;
  float root=sqrt(max(0.,(r-b)*(r+b)));
  float t=along+(farSide?root:-root);
  if(t<=0.)continue;
  // Rationalise the short root to retain the relative altitude
  // through a crossing and taper the layer over its thickness.
  if((farSide&&along<0.)||(!farSide&&along>0.)){
   float delta=(height-metres)/deckRadius;
   t=delta*(2.*r+delta)/(along+(farSide?-root:root));
  }
  float fade=smoothstep(540.,2450.,t*deckRadius)*smoothstep(0.,.012,root);
  vec3 normal=normalize(t*d-uEarth);
  base=deckSample(base,normal,d,layer,fade,pixelStep*t/sqrt(max(.08,root)),overcast);
 }
 return rangeCumulus(base,d,height,overcast);
}
`
