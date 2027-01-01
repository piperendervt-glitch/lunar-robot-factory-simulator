import {EARTH} from './physics.mjs'

// Slant optical depth in scale heights. Approximate the one-sided
// Chapman integral by matching its value and slope at a tangent and
// its 1/cos limit at the zenith. This stays finite all the way from
// the launch island to lunar distances, without a sky mesh or a LUT.
// RGB depths, scattering colours and aerosol terms are visual assumptions.
export const atmosphere=`
float slantAir(float cosine,float scale){
 float curvature=scale*${(2/(Math.PI*EARTH.radius)).toPrecision(10)};
 return 1./(.63662*cosine+sqrt(.132045*cosine*cosine+curvature));
}

// Integrate each layer separately. A ray at sea level reaches an
// optically thick bank of aerosol long before the Rayleigh horizon.
float airPath(float scale,float h,float along,float b,float tangent,bool hit){
 const float R=${EARTH.radius.toFixed(1)};
 float z=h*R/scale,low=exp(-z);
 float eye=low*slantAir(abs(along)/(1.+h),scale);
 if(!hit)return along>0.?max(0.,2.*slantAir(0.,scale)*exp(-tangent/scale)-eye):eye;
 float delta=h*(2.+h);
 // In a distant telephoto view, subtracting two squared ranges loses
 // the horizon. Near the pad use the high-precision altitude instead.
 float ground=sqrt(max(0.,h<.002?along*along-delta:1.-b*b));
 float nearPath=delta/max(.000001,along+ground)*(R/scale)*max(0.,1.-.5*z);
 return mix(nearPath,max(0.,slantAir(ground,scale)-eye),smoothstep(.008,.08,z));
}

vec3 shotAir(vec3 c,vec3 d,float along,float b,float height,bool hit,vec3 n,float overcast){
 const float R=${EARTH.radius.toFixed(1)},H=${EARTH.scale.toFixed(1)};
 float h=height/R;
 // For skyward rays the closest point in front is the eye itself.
 float tangent=hit?0.:(along>0.?max(0.,b-1.)*R:height);
 // Keep the altitude distributions separate: thin aerosol near the
 // ocean, molecular scattering through the entire air column.
 float column=airPath(H,h,along,b,tangent,hit);
 float marine=airPath(1260.,h,along,b,tangent,hit);
 if(!hit&&along>0.)n=normalize(d*along-uEarth);
 float sunCos=dot(n,uSun);
 float twilight=smoothstep(-.105,.048,sunCos);
 vec3 local=uSpin*n;
 vec3 east=normalize(vec3(-local.y,local.x,0.)+vec3(.000001,0.,0.));
 vec3 fill=.2163*east+.9540*cross(local,east)+.2079*local;
 float silver=clamp(dot(uSpin*d,fill),-1.,1.);
 float angle=clamp(dot(d,uSun),-1.,1.);
 // Rayleigh phase and a forward Henyey-Greenstein lobe (g = .76).
 vec2 cosines=vec2(silver,angle);
 vec2 rayleigh=.75*(1.+cosines*cosines);
 vec2 mie=.4224/pow(1.5776-1.52*cosines,vec2(1.5));
 float low=exp(-height/2600.);
 float grazing=smoothstep(2.4,21.,column);
 float cloud=overcast*(1.-grazing);
 float level=max(0.,tangent);
 vec3 beta=vec3(.041,.096,.207);
 float aerosol=.058;
 float opticalHeight=max(level,hit?0.:min(height,3400.));
 float sourceAir=slantAir(max(0.,sunCos),H)*exp(-opticalHeight/H);
 float sourceMist=slantAir(max(0.,sunCos),1260.)*exp(-opticalHeight/1260.);
 vec3 transmitted=exp(-beta*sourceAir-aerosol*sourceMist);
 // Once the ray reaches a thick cloud, layers behind it contribute
 // little. Keep the horizon optically thick along grazing paths.
 vec3 molecular=mix(beta,vec3(.104,.118,.151),overcast*smoothstep(3.,9.,column))*column*(1.-.63*cloud);
 vec3 particles=vec3(aerosol*marine*(1.-.92*cloud)*(.087+.913*low));
 vec3 depth=molecular+particles;
 vec3 visible=exp(-depth);
 vec3 noonRay=rayleigh.y*transmitted*mix(vec3(.005,.012,.026),vec3(.072,.261,.53),grazing);
 vec3 noonMist=transmitted*(.031+.028*mie.y)*vec3(1.,.94,.86);
 float approach=smoothstep(0.,.45,silver);

 vec3 darkAir=mix(vec3(.00016,.00061,.00164),vec3(.00038,.00172,.0048),grazing);
 darkAir*=rayleigh.x*(1.+.52*low);
 vec3 nightMist=mix(vec3(.00026,.00064,.00154),vec3(.003,.007,.016),grazing);
 nightMist+=vec3(.0017,.0025,.0035)*mie.x*(.18+.47*grazing)*low;
 vec3 scattered=(molecular*mix(darkAir,noonRay,twilight)+particles*mix(nightMist,noonMist,twilight))/max(vec3(.000001),depth);
 vec3 colour=c*visible+scattered*(1.-visible);
 // Warm coastal haze under the blue pre-dawn sky. The bright lobe
 // follows the same direction as the illuminated faces of the clouds.
 float horizon=exp(-abs(dot(d,n))*19.);
 colour+=low*(1.-twilight)*horizon*vec3(.004,.0023,.00072)*(.39+.61*approach);
 float separation=length(uSpin*d-fill);
 float glint=.0026/(.003+separation*separation*11.)+.49*exp(-2710.*separation*separation);
 if(!hit)colour+=low*(1.-twilight)*vec3(.78,.90,1.)*glint*exp(-4.8*overcast);
 // At grazing altitude, tangent paths cross the emitting region twice.
 // Keep a single narrow turquoise fringe in the upper air.
 if(!hit&&along>0.){
  float altitude=level*.001;
  float outer=smoothstep(14000.,89000.,height);
  float edge=exp(-pow(abs(altitude-16.)/10.,2.));
  vec3 band=mix(vec3(.00027,.0019,.0034),vec3(.033,.127,.215),twilight);
  colour+=outer*edge*band;
 }
 // Replace the foreground share of the full-column composite with
 // its own short path. Midpoint density is adequate over a few km
 // vertically, and remains continuous across the distant sea limb.
 float localWeight=smoothstep(2500.,5100.,height)*(1.-smoothstep(10800.,15500.,height));
 if(localWeight>0.&&nearDeck.a>.0001){
  float distanceAir=deckMoment/nearDeck.a;
  float midpoint=max(0.,height-.5*along*distanceAir/(1.+h));
  vec3 shortDepth=distanceAir*(beta*exp(-midpoint/H)/H+aerosol*exp(-midpoint/1260.)/1260.);
  vec3 shortVisible=exp(-shortDepth);
  vec3 skyLight=mix(rayleigh.x*vec3(.00038,.00172,.0048),noonRay,twilight);
  vec3 foreground=nearDeck.rgb*shortVisible+nearDeck.a*skyLight*(1.-shortVisible);
  vec3 behind=(c-nearDeck.rgb)*visible+(colour-c*visible)*(1.-nearDeck.a);
  colour=mix(colour,foreground+behind,localWeight);
 }
 return colour;
}
`
