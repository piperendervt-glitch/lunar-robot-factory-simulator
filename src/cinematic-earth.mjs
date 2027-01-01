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
 vec3 ocean=vec3(.0041,.0098,.024)*clamp(1.+2.6*(rgb.g-.23)+.07*grain,.55,2.8);
 float mu=dot(n,uSun);
 float orbit=orbitalDay(mu);
 if(orbit>0.){
  // Broad fronts in the upper ocean, carried in the rotating frame.
  vec3 flow=p+.009*(vec3(field(49.*p),field(77.*p+3.),field(58.*p+7.))-.5);
  float current=.57*field(74.*flow)+.29*field(163.*flow)+.14*field(331.*flow);
  vec3 tint=mix(vec3(.45,.46,.44),vec3(.84,1.02,.81),smoothstep(.27,.75,current));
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
 // Broad marine fronts and reflected skylight under the night pass.
 vec3 current=p+.012*(vec3(field(39.*p),field(61.*p),field(93.*p))-.5);
 float sea=.46*field(91.*current)+.32*field(214.*current)+.22*field(406.*current);
 float nightArc=smoothstep(6000.,27000.,uAltitude)*(1.-smoothstep(680000.,2400000.,uAltitude));
 dark+=nightArc*water*vec3(.00052,.00181,.00291)*(.16+1.53*sea*sea);
 dark+=vec3(.00027,.00093,.0038)*smoothstep(-.27,-.035,mu);
 vec3 lightColour=mix(vec3(1.,.47,.16),vec3(1.,.81,.58),city.b);
 return c+night*(dark+lightColour*pow(lamps,1.72)*(.14+.64*pow(roads,4.)));
}

// Lighting direction in the range tangent frame. Use the same bearing
// at the ground, in the local cloud volume and in the high-altitude pass.
const vec3 rangeFill=vec3(.2163,.9540,.2079);
vec3 cloudFill(vec3 p){
 vec3 east=normalize(vec3(-p.y,p.x,0.)+vec3(1.e-7,0.,0.));
 return east*rangeFill.x+cross(p,east)*rangeFill.y+p*rangeFill.z;
}
float cloudFine(vec3 v,float footprint){
 return textureLod(uNoise,v/64.,log2(max(1.,footprint))).r;
}
// Three ocean depressions advect independently of the eye. The curl
// tightens towards the core. Broad fronts are broken into cells by
// the weather atlas rather than drawn as lines on the globe.
float weatherFront(vec3 p,float footprint,out vec3 flow){
 vec3 centre=p.y<0.?vec3(.047,-.997,.061):
             (p.x>0.?vec3(.479,.877,.031):vec3(-.378,.923,.066));
 vec3 axis=normalize(centre);
 vec3 offset=p-axis;
 float scale=p.y<0.?1.15:(p.x>0.?.72:1.);
 float r=length(offset)/scale;
 float system=1.-smoothstep(.056,.145,r);
 float twist=4.1*exp(-32.*r)*system;
 float c=cos(twist),s=sin(twist);
 flow=normalize(axis+offset*c+cross(axis,offset)*s);
 float z=cloudFine(flow*106.+7.,106.*footprint)-.5;
 float wisps=cloudFine(flow*329.+21.,329.*footprint)-.5;
 float shift=dot(flow-axis,normalize(vec3(-axis.y,axis.x,.42)))/scale;
 float front=exp(-abs(shift+.008*z+.003*wisps)*111.);
 float curl=exp(-abs(shift-.037+.013*z)*153.);
 float bands=.32*front+.235*curl+.29*z+.209*wisps;
 float map=textureLod(uWeather,globeUV(p),log2(max(1.,footprint*1340.))).r;
 float weather=.093+.64*map+.17*z+.095*wisps;
 float pressure=.193+.32*map+bands+.052*smoothstep(.012,.049,r)-.28*(1.-smoothstep(.0016,.006,r));
 // Keep breaks in the rising columns around the launch corridor.
 float coastal=1.-smoothstep(.006,.021,length(p-launch));
 pressure=mix(pressure,.331+.21*z+.25*wisps+.32*(cloudFine(p*569.,569.*footprint)-.5),coastal);
 return mix(weather,pressure,system);
}
float weatherMass(vec3 p,float footprint){
 vec3 flow;
 return weatherFront(p,footprint,flow);
}
// Fronts are sampled in angular coordinates. Detail belongs to a
// continuous 3D field in kilometres, shared by shadow and view rays.
float cloudCell(vec3 x,float footprint){
 return .49*cloudFine(827.*x,827.*footprint)
       +.29*cloudFine(2054.*x+11.,2054.*footprint)
       +.15*cloudFine(5791.*x,5791.*footprint)
       +.07*cloudFine(18500.*x+1.,18500.*footprint);
}
float cloudBody(vec3 p,float h,float footprint,float bank){
 vec3 x=p+h*(p+vec3(.16,-.22,.08))/6371.;
 float shape=cloudCell(x,footprint)-.5;
 float head=clamp((h-2.8)*.144,-1.,1.);
 float ridges=cloudFine(30200.*x,30200.*footprint)-.5;
 return smoothstep(.406,.587,bank+.74*shape+.113*ridges-.49*head*head)*smoothstep(.85,1.96,h);
}
// Local convective towers. Clip to a slab and march in kilometres
// before the curved planetary volume takes over at long range.
float bankNoise(vec3 v){return textureLod(uNoise,v/64.,0.).r;}
float bankShape(vec3 q){
 return .52*bankNoise(.205*q+3.8)+.29*bankNoise(.57*q+14.)+.19*bankNoise(1.21*q);
}
// Premultiplied foreground and first distance moment for the short
// air path between the camera and nearby rising cloud, in metres.
vec4 nearDeck=vec4(0.);
float deckMoment=0.;
vec3 rangeCumulus(vec3 base,vec3 d,float altitude,inout float overcast){
 if(altitude>8800.)return base;
 vec3 sight=uSpin*d;
 vec3 ray=vec3(dot(sight.xy,vec2(-launch.y,launch.x)),sight.z,dot(sight,launch));
 vec3 eye=vec3(uRangeEye,altitude)*.001;
 float slope=abs(ray.z)<.0001?.0001:ray.z;
 vec2 slab=(vec2(1.12,6.4)-eye.z)/slope;
 float start=max(2.8,min(slab.x,slab.y));
 float stop=min(35.,max(slab.x,slab.y));
 if(stop<=start)return base;
 float stepSize=.52;
 float anchor=ceil(start/stepSize)*stepSize;
 float weight=1.-smoothstep(4700.,8800.,altitude);
 float transmission=1.,localMoment=0.;
 float back=pow(max(0.,dot(ray,rangeFill)),19.);
 vec3 glow=vec3(0.);
 for(int j=0;j<64;j++){
  float distanceAlong=anchor+float(j)*stepSize;
  if(distanceAlong>stop)break;
  vec3 p=eye+ray*distanceAlong;
  float radius=length(p.xy);
  float edge=smoothstep(3.6,7.4,radius)*(1.-smoothstep(23.,35.,radius));
  edge*=smoothstep(2.8,4.1,distanceAlong)*smoothstep(1.12,1.64,p.z)*(1.-smoothstep(5.7,6.4,p.z));
  float z=(p.z-3.43)/2.57;
  vec3 q=p+vec3(.21,-.13,.07)*p.z;
  q+=.76*(vec3(bankNoise(.93*p),bankNoise(.88*p+4.),bankNoise(1.13*p+8.))-.5);
  float cell=bankShape(q);
  float detail=.13*(bankNoise(3.78*q)-.5)+.055*(bankNoise(11.9*q)-.5);
  float mass=cell+.76*detail-.247*z*z+.032*(bankNoise(21.7*q)-.5);
  float density=smoothstep(.554,.691,mass)*edge;
  if(density>.001){
   float nearRay=bankShape(q+.69*rangeFill);
   float farRay=bankShape(q+2.16*rangeFill);
   float shade=smoothstep(.396,.683,.57*nearRay+.43*farRay-.14*z*z);
   float lit=smoothstep(.05,.88,.67+.33*z+1.91*(cell-nearRay)+2.23*detail-.61*shade);
   float fringe=(1.-density)*(.09+.91*lit)*(1.-.9*shade);
   vec3 silver=mix(vec3(.00058,.0011,.0027),vec3(.048,.067,.098),lit*lit);
   silver+=vec3(.86,.94,1.)*(.051+.34*back)*fringe;
   float a=1.-exp(-1.59*density*stepSize*weight);
   localMoment+=distanceAlong*1000.*a*transmission;
   glow+=silver*(a*transmission);
   transmission*=1.-a;
   if(transmission<.015)break;
  }
 }
 nearDeck=nearDeck*transmission+vec4(glow,1.-transmission);
 deckMoment=deckMoment*transmission+localMoment;
 overcast=1.-transmission*(1.-overcast);
 return base*transmission+glow;
}
// Rising columns on the sea side of the island, in kilometres east,
// north and up. Each crest is an aggregate of smaller buoyant lobes.
// The same density is sampled from the viewpoint and towards the light.
float cloudCrown(vec3 p){
 vec3 a=(p-vec3(-6.6,17.8,4.9))/vec3(6.3,4.2,3.1);
 vec3 b=(p-vec3(6.1,12.4,4.2))/vec3(4.1,3.5,2.6);
 vec3 c=(p-vec3(1.4,29.6,5.5))/vec3(7.6,4.5,3.3);
 float radius=min(dot(a,a),min(dot(b,b),dot(c,c)));
 if(radius>2.95)return -1.;
 vec3 q=p+vec3(.51,.27,-.22)*bankNoise(.61*p);
 float billow=1.-abs(2.*bankNoise(.51*q+3.4)-1.);
 float cap=1.-abs(2.*bankNoise(1.35*q+13.)-1.);
 float curl=bankNoise(3.9*q)+.44*bankNoise(9.7*q);
 return .62-radius+.69*(billow-.43)+.36*(cap-.38)+.27*(curl-.54);
}
// Projection through the same shell used for shading the towers.
// Include the blue skylight which reaches the sea under the cloud.
float bankShadow(vec3 p,vec3 source,float height,float footprint){
 float mu=dot(p,source),r=1.+height/6371.;
 vec3 q=normalize(p+(sqrt(mu*mu+r*r-1.)-mu)*source);
 return cloudBody(q,height,footprint,weatherMass(q,footprint));
}
vec3 weatherDeck(vec3 base,vec3 d,float along,float b,float height,bool hit,vec3 n,inout float overcast){
 float pixelStep=length(dFdy(d));
 vec3 ray=uSpin*d,sun=uSpin*uSun;
 float launchPass=1.-smoothstep(480000.,2300000.,height);
 if(hit&&height>4500.){
  vec3 ground=uSpin*n;
  float mu=dot(ground,sun);
  vec3 source=mu>.055?sun:cloudFill(ground);
  float pixel=pixelStep*max(.00015,along-sqrt(max(0.,1.-b*b)));
  float shadow=max(bankShadow(ground,source,2.9,pixel),.84*bankShadow(ground,source,5.8,pixel));
  shadow*=smoothstep(4500.,14000.,height)*mix(launchPass,1.,smoothstep(0.,.19,mu));
  base*=1.-vec3(.93,.87,.71)*shadow;
 }
 // Integrate the curved 1-10 km shell from front to back. The inner
 // interval is empty air. Evaluate the far wall only for rays which
 // clear the solid Earth. Rays near the limb may graze both halves.
 float upper=1.+10000./deckRadius,lower=1.+1000./deckRadius;
 vec3 lightSum=vec3(0.);
 float localTowers=smoothstep(3100.,6800.,height)*(1.-smoothstep(23200.,47900.,height));
 float trans=1.;
 if(b<upper){
  float outer=sqrt((upper-b)*(upper+b));
  float inner=sqrt(max(0.,(lower-b)*(lower+b)));
  // A fractional blend of the rounded starting indices would make
  // all the samples jump whenever one of them wraps. Instead combine
  // the two integrated results only in the transition bands.
  float locked=smoothstep(15000.,18500.,height)*(1.-smoothstep(39000.,58000.,height));
  vec3 sumRadiance=vec3(0.);
  float sumTrans=0.;
  for(int grid=0;grid<2;grid++){
   bool fixedGrid=grid==1;
   float weightGrid=fixedGrid?locked:1.-locked;
   if(weightGrid<=0.)continue;
   trans=1.;
   lightSum=vec3(0.);
   for(int side=0;side<2;side++){
    if(side==1&&hit)break;
    float start=max(0.,along+(side==0?-outer:inner));
    float end=along+(side==0?-inner:outer);
    if(end<=start)continue;
    float minimum=1650./deckRadius;
    float first=max(start,minimum);
    if(end<=first)continue;
    float t,ratio=1.,shift=0.,lateral=0.;
    float width=(end-start)/15.;
    if(fixedGrid){
     // Oblique shells centred above the island, in the rotating
     // Earth frame, cut across clouds at constant world positions.
     vec3 delta=-(uSpin*uEarth)-launch*(1.+20000./deckRadius);
     shift=dot(delta,ray);
     // On a reverse view keep the ray on the outgoing branch.
     float keep=smoothstep(.08,.46,(first+shift)/first);
     delta*=keep;
     shift*=keep;
     lateral=max(0.,dot(delta,delta)-shift*shift);
     float radius=sqrt((first+shift)*(first+shift)+lateral);
     float anchor=minimum*exp(.044*ceil(log(radius/minimum)/.044));
     t=sqrt(max(0.,anchor*anchor-lateral))-shift;
     ratio=exp(.044);
    }else if(height<18500.){
     const float pitch=.043;
     t=minimum*exp(ceil(log(first/minimum)/pitch)*pitch);
     ratio=exp(pitch);
    }else{
     float count=mix(15.,5.,smoothstep(215000.,2400000.,height));
     width=(end-start)/count;
     float strata=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
     t=start+(.5+strata*.68*smoothstep(.00025,.0015,width))*width;
    }
    for(int i=0;i<72;i++){
     if(t>=end||trans<.018)break;
     float stepSize=width;
     if(fixedGrid){
      float r=t+shift;
      stepSize=sqrt(r*r*ratio*ratio+lateral*(ratio*ratio-1.))-r;
     }else if(height<18500.)stepSize=t*(ratio-1.);
     float sampleRange=t;
     t+=stepSize;
     vec3 point=uSpin*(sampleRange*d-uEarth);
     vec3 p=normalize(point);
     float h=(length(point)-1.)*.001*deckRadius;
     float footprint=max(.000001,pixelStep*sampleRange+.115*stepSize*smoothstep(.00045,.0017,stepSize));
     float nearRange=1.-smoothstep(4600.,9000.,height);
     float fade=smoothstep(.00029,.00086,sampleRange)*(1.-nearRange*(1.-smoothstep(.0037,.0056,length(p-launch))));
     fade*=mix(1.,smoothstep(.02,.124,abs(dot(p,ray))),smoothstep(.012,.051,sampleRange));
     fade*=1.-.71*nearRange*smoothstep(.005,.013,sampleRange);
     float towers=0.,crest=-1.;
     vec3 site=vec3(0.);
     if(localTowers>.001&&length(p-launch)<.007&&h>1.4){
      site=vec3(dot(p.xy,vec2(-launch.y,launch.x))*6371.,p.z*6371.,h);
      crest=cloudCrown(site);
      towers=localTowers*smoothstep(-.19,.25,crest)*smoothstep(1.4,2.7,h);
      fade=max(fade,towers);
     }
     if(fade<.005)continue;
     float amount=weatherMass(p,footprint);
     float nearField=(1.-smoothstep(21000.,51500.,height))*(1.-smoothstep(.012,.029,sampleRange));
     float highFrequency=0.,ridges=0.;
     if(nearField>.001){
      highFrequency=cloudFine(104000.*point,104000.*footprint)-.5;
      ridges=cloudFine(36400.*point,36400.*footprint)-.5;
     }
     float density=cloudBody(p,h,footprint,amount+nearField*(.062*highFrequency+.069*ridges));
     density*=1.-.34*localTowers*(1.-smoothstep(.004,.009,length(p-launch)));
     float towerShare=towers/max(.001,max(towers,density));
     density=max(density,towers);
     density*=1.-smoothstep(7.8+localTowers,9.96,h);
     if(density<.009)continue;
     float mu=dot(p,sun);
     float daylight=smoothstep(-.078,.077,mu);
     vec3 fill=cloudFill(p);
     vec3 source=mu>.025?sun:fill;
     float back=max(0.,dot(ray,source));
     vec3 ahead=source-p*dot(p,source);
     vec3 q=normalize(p+ahead*.00029);
     float neighbour=weatherMass(q,footprint);
     float nearRay=cloudBody(q,h+1.85*dot(p,source),footprint,neighbour);
     float cover=smoothstep(.31,.73,neighbour-.033*h);
     float lightPath=.35+.65*(1.-cover);
     float facing=clamp(.56+1.3*(amount-neighbour)+.47*(density-nearRay)+.056*(h-4.),0.,1.);
     float direct=lightPath*facing*(1.-.76*nearRay);
     // Modulate the exposed crown by its unresolved smaller lobes.
     float knolls=cloudFine(point*6320.,6320.*footprint)-.5;
     direct=clamp(direct*(1.+.59*knolls),0.,1.);
     float bright=clamp(.17*h+direct-.35*cover,0.,1.);
     float fringe=(1.-density)*lightPath*(.18+.82*pow(back,8.));
     vec3 blue=vec3(.038,.093,.207);
     vec3 day=(blue+vec3(.97,.99,1.)*(.132*bright+.95*direct+.34*fringe))*(.19+1.18*max(0.,mu));
     day*=mix(vec3(1.,.51,.27),vec3(1.),smoothstep(-.055,.154,mu));
     vec3 night=vec3(.00062,.00112,.0024)+vec3(.022,.028,.036)*(.14*bright+direct+.49*fringe);
     if(nearField>.001){
      // A nearby lobe obscures the silver edge. A separate sample
      // several kilometres away casts broad, softer shadow on the bank.
      vec3 farPoint=normalize(p+.00081*ahead);
      float remote=cloudBody(farPoint,h+1.07,footprint,weatherMass(farPoint,footprint));
      vec3 litPoint=normalize(p+.000108*ahead);
      float slope=cloudCell(point,footprint)-cloudCell(litPoint+(h+.146)*litPoint/6371.,footprint);
      float exposed=smoothstep(-.36,.55,.22+2.8*slope+.51*ridges+.34*highFrequency+.083*(h-4.)-.52*nearRay-.34*remote);
      float silver=exposed*(.22+.78*(1.-density))*(1.-.83*remote);
      vec3 shaded=mix(vec3(.00038,.00093,.0023),vec3(.019,.025,.036),exposed*exposed);
      shaded+=vec3(.018,.021,.025)*silver*(.53+.88*back);
      shaded*=mix(1.3,.61,smoothstep(.003,.016,sampleRange));
      night=mix(night,shaded,nearField);
     }
     if(towers>.003){
      vec3 incident=normalize(rangeFill+vec3(0.,0.,.65));
      float gradient=crest-cloudCrown(site+.54*incident);
      float obstruction=smoothstep(-.25,.49,cloudCrown(site+2.18*incident));
      float crown=smoothstep(3.1,8.1,h);
      float energy=smoothstep(-.11,.71,.73*gradient+.44*crown-.47*obstruction+.09*ridges);
      // Diffuse skylight reaches the shaded face even when the next
      // lobe blocks the key. Keep relief inside the broad penumbra.
      float bounce=smoothstep(-.52,.63,.65*gradient+.43*crown+.28*knolls+.14*ridges-.23*obstruction);
      vec3 ambient=mix(vec3(.0044,.0066,.0102),vec3(.015,.019,.025),bounce);
      vec3 body=mix(ambient,vec3(.042,.051,.065),energy*energy);
      body+=vec3(.011,.012,.014)*crown*(1.-obstruction)*(1.-towers);
      night=mix(night,body,mix(towerShare,smoothstep(.015,.63,towers),crown*crown));
     }
     night*=mix(.19,1.,launchPass);
     vec3 colour=mix(night,day,daylight);
     float a=1.-exp(-density*fade*min(1.05+1.46*towers,stepSize*deckRadius*(.00064+.00256*towers)));
     if(height<15500.){
      float weight=weightGrid*trans*a*(1.-smoothstep(.006,.011,sampleRange));
      nearDeck+=weight*vec4(colour,1.);
      deckMoment+=weight*sampleRange*deckRadius;
     }
     lightSum+=trans*a*colour;
     trans*=1.-a;
    }
   }
   sumRadiance+=lightSum*weightGrid;
   sumTrans+=trans*weightGrid;
  }
  lightSum=sumRadiance;
  trans=sumTrans;
 }
 overcast=1.-trans;
 base=base*trans+lightSum;
 // Cirrus is sheared along its own wind direction in a separate
 // shell with a different parallax from the dense convective volume.
 float ice=1.+12100./deckRadius;
 if(b<ice&&height>12200.){
  float t=along-sqrt((ice-b)*(ice+b));
  if(t>0.){
   vec3 p=uSpin*normalize(t*d-uEarth),flow;
   float pixel=pixelStep*t;
   float mass=weatherFront(p,pixel,flow);
   vec3 axis=normalize(vec3(-.52,.77,.38));
   vec3 stretched=p-.77*axis*dot(axis,p);
   // Stretch a broad ice veil under different shear from its wisps.
   float wake=cloudFine(61.*flow,61.*pixel)-.5;
   vec3 iceField=stretched+.0029*vec3(wake,cloudFine(143.*p+2.,143.*pixel)-.5,cloudFine(184.*stretched,184.*pixel)-.5);
   float plume=.6*cloudFine(185.*iceField,185.*pixel)+.4*cloudFine(427.*iceField,427.*pixel);
   stretched=iceField+.00059*(cloudFine(754.*iceField,754.*pixel)-.5);
   float feather=.54*cloudFine(430.*stretched,430.*pixel)+.31*cloudFine(1230.*stretched,1230.*pixel)+.15*cloudFine(3730.*stretched,3730.*pixel);
   float alpha=.30*smoothstep(.55,.93,.49*mass+.41*plume+.43*feather+.19*wake);
   alpha*=smoothstep(12800.,26000.,height)*smoothstep(.019,.153,abs(dot(ray,p)));
   float day=smoothstep(-.078,.077,dot(p,sun));
   vec3 veil=mix(vec3(.006,.0078,.013)*mix(.18,1.,launchPass),vec3(.285,.39,.48)*max(.14,dot(p,sun)),day);
   nearDeck*=1.-alpha;
   deckMoment*=1.-alpha;
   base=mix(base,veil,alpha);
   overcast+=alpha*(1.-overcast);
  }
 }
 return rangeCumulus(base,d,height,overcast);
}
`
