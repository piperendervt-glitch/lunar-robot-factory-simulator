import {grainSlopes} from './cinematic-soil-shader.mjs'
import {crater} from './terrain.mjs'

// The same samples control direct light, the colour of the dust, and
// the slope seen in bounced light. The scene's actual mesh stays put.
export const reliefFunctions=`
 uniform highp sampler2DArray uStrata;
 uniform vec4 uSunSoil;
 vec4 tapSoil(vec2 uv,float layer,float lod){
  return textureLod(uStrata,vec3(uv,layer),lod);
 }
 // Approximate the long footprint of a grazing ray by two narrower
 // samples along the ray. Preserve contrast across it, where an
 // isotropic lookup at the same area blurred the sides of each pit.
 vec4 rakeSoil(vec2 uv,float layer,float lod,vec2 along,float rake){
  vec2 d=along*rake;
  float level=max(0.,lod-.5*rake);
  return .5*(tapSoil(uv+d,layer,level)+tapSoil(uv-d,layer,level));
 }
 vec4 readGround(sampler2D img,vec2 p){
  return texture(img,p);
 }
 vec2 momentsAt(vec2 uv,float layer,float lod,float sector){
  vec4 pair=tapSoil(uv,layer+1.+floor(sector*.5),lod);
  return mod(sector,2.)<1.?pair.rg:pair.ba;
 }
 float sunlit(vec2 uv,float layer,float lod,float rise,vec2 light){
  float a=mod(atan(light.y,light.x)*1.273239545,8.);
  vec2 m=mix(momentsAt(uv,layer,lod,floor(a)),
             momentsAt(uv,layer,lod,mod(floor(a)+1.,8.)),fract(a));
  m*=vec2(.125,.015625);
  float v=max(0.,m.y-m.x*m.x);
  float mean=max(.0005,m.x);
  float s2=log(1.+v/(mean*mean));
  float disc=max(.0001,.5*uSunSoil.w)/mean;
  float r=max(.00001,rise)/mean,below=max(0.,1.-r);
  float t=(log(r)+.5*s2+.4*below*below)*inversesqrt(s2+disc*disc);
  return 1./(1.+exp(-1.7*t));
 }
 // Intersect a short segment through the local height range. Advance
 // by at most one texel along the eye ray. In the last interval solve
 // for the crossing, avoiding jumps by one whole step when panning.
 vec2 intercept(vec2 uv,float layer,float lod,vec3 eye,float scale,float amplitude){
  float fade=1.-smoothstep(.05,1.35,lod);
  if(fade<=0.)return uv;
  float h=tapSoil(uv,layer,lod).r;
  vec2 delta=eye.xy*amplitude*scale/max(.11,eye.z);
  delta/=max(1.,length(delta)*1024./10.);
  vec2 offset=uv+delta*(h-.5+.30);
  float prev=.3;
  for(int j=0;j<=6;j++){
   float f=h+.3-float(j)*.1-tapSoil(offset,layer,lod).r;
   if(f<=0.){
    offset+=delta*(.1*(-f)/max(1.e-5,prev-f));
    break;
   }
   prev=f;
   offset-=delta*.1;
  }
  return mix(uv,offset,fade);
 }
`

// Art direction for the desktop landing survey. Use the lookout film's
// two layers of chipped basalt and powder without transferring its road,
// permanent spoil banks or fixed sun. Do not cross the wheel impressions.
const missionGrains=`
  float looseBed=loose*(1.-max(tr,max(fresh,moved)));
  vec2 regions=mat2(.041,.024,-.026,.071)*p;
  const mat2 bedRotation=mat2(.5,.8660254,-.8660254,.5);
  vec2 sunDir=uSunSoil.xy*inversesqrt(max(.00001,dot(uSunSoil.xy,uSunSoil.xy)));
  float bankRise=incidence;
  float lunarPitch=max(.84*width,.29*length(longStep));
  float lunarBand=looseBed*(1.-smoothstep(.048,.24,lunarPitch));
  float patchiness=.5+.25*sin(regions.x*4.1+.72*sin(regions.y))+.25*cos(regions.y*3.8);
  float coarseCover=coarseBed;
  float talusAbrasion=.55*looseBed;
  ${grainSlopes('longStep')}
  // Transition from eroded crater rims to broad folds, retaining the
  // surveyed slope. Blend the two banks through the centre of the site.
  vec2 banks=p+2.38*sin(regions.yx*1.71)+1.56*cos(regions*3.19);
  vec3 phase=mat2x3(.123,.516,-1.063,.211,-.296,.604)*banks;
  vec3 crests=cos(phase+vec3(.74,.46,.38)*sin(phase.zxy*.44));
  vec2 rolling=mat3x2(.021,.036,.031,-.018,-.016,.009)*crests;
  float envelope=looseBed*(1.-smoothstep(.43,1.8,lunarPitch));
  grit.xy+=rolling*(envelope/.34);
  // Keep the lee side dark as the light rotates. Never increase direct
  // light when a rim, a vehicle, or another shadow has covered a point.
  float lee=smoothstep(.004,.067,-dot(rolling,uSunSoil.xy));
  soilSun*=1.-.49*lee*envelope*(1.-smoothstep(.12,.48,bankRise));
  diffuseColor.rgb*=mix(vec3(1.),vec3(1.106,1.078,1.048),envelope*patchiness);
  // The analytic bowls have a continuous, nearly level crest even
  // where both flanks are steep. Locate its neighbourhood on the
  // original survey, then break the crest with the existing height
  // and slope samples. Leave contacts, edited cells and tracks alone.
  if(looseBed>.001 && lunarPitch<.48 && length(p+vec2(2.,0.))<22.){
   float rimDistance=1.;
   ${crater.map(([x,y,r])=>`rimDistance=min(rimDistance,abs(length(p-vec2(${x},${y}))/${r.toFixed(3)}-1.));`).join('\n   ')}
   float slump=clamp(4.*bankSlope.r+2.*b.r+3.*reg.r,-1.,1.);
   float apron=looseBed*(1.-smoothstep(.12,.48,lunarPitch))
              *(1.-smoothstep(.08,.32,rimDistance+.074*slump));
   vec2 fracture=clamp(.58*patchSlope+.71*coarse+.42*small,vec2(-.24),vec2(.24));
   grit.xy+=fracture*(apron/.34);
   float exposed=smoothstep(-.062,.124,dot(fracture,sunDir)+.072*slump);
   soilSun*=1.-apron*mix(.97,.18,exposed)*(1.-smoothstep(.16,.84,uSunSoil.z));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.825,.823,.84)+.07*slump,apron);
  }
`

function relief(mission){
 return `
 float soilSun=1.,soilReturn=1.;
 vec3 grit=vec3(0.);
 float width=sqrt(max(1.e-12,abs(dFdx(vWorld.x)*dFdy(vWorld.y)-dFdy(vWorld.x)*dFdx(vWorld.y))));${mission?`
 vec2 stepX=dFdx(vWorld.xy),stepY=dFdy(vWorld.xy);
 vec2 longStep=dot(stepX,stepX)>dot(stepY,stepY)?stepX:stepY;`:''}
 if(!paved){
  vec2 p=vWorld.xy;
  vec3 plane=inverseTransformDirection(normalize(vNormal),viewMatrix);
  vec3 eye=normalize(cameraPosition-vWorld);
  float incidence=dot(plane,uSunSoil.xyz)/max(.2,plane.z);
  float flatten;
  vec4 printRelief=imprint(p,tr,width,uSunSoil.xyz,incidence,flatten);
  float loose=(1.-.53*tr)*(1.-.22*moved)*(1.-flatten);
  float lod=max(0.,log2(width*80.));
  float micro=max(0.,log2(width*682.667));
  const mat2 turn=mat2(.8,-.6,.6,.8);
  // Continuous shifts with different periods keep the optical relief
  // anchored through camera cuts and through survey grid changes.
  vec2 uv=(p+vec2(1.1,1.37)*sin(mat2(.073,.127,.142,-.053)*p))/12.8;
  vec2 dustUV=(turn*p+.19*sin(mat2(.57,.81,.73,-.54)*p))/1.5;
  #ifdef PHOTO_RELIEF
   uv=intercept(uv,0.,lod,eye,.032/12.8,loose);
   dustUV=intercept(dustUV,5.,micro,vec3(turn*eye.xy,eye.z),.007/1.5,loose);
  #endif
  float rake=1.-smoothstep(.2,.58,eye.z);
  vec2 along=.34*width*eye.xy*inversesqrt(max(.035,abs(dot(eye,plane))));
  vec4 reg=rakeSoil(uv,0.,lod,along/12.8,rake)-.5;
  vec4 dust=tapSoil(dustUV,5.,micro)-.5;
  vec2 coarse=reg.gb*.6,small=dust.gb*turn*.6;
  vec2 slope=coarse+.62*small;
  // At low light angles horizons change more quickly than albedo.
  // Increase the support of their two moments before reconstructing
  // visibility, especially where one pixel covers several clods.
  float shallow=(1.-smoothstep(.026,.062,incidence))*smoothstep(.003,.009,width);
  // At grazing incidence it is the higher, sunward facing subfacets
  // which carry most of the irradiance of the footprint. Use the
  // projected slope variance at this resolution, not a fixed fill.
  float spread=.018*shallow*(1.-smoothstep(.01,.028,incidence));
  float effective=.5*(incidence+sqrt(incidence*incidence+spread*spread));
  float rise=effective/(max(.08,loose)*mix(.88,1.17,smoothstep(.011,.033,incidence)));
  float cover=sunlit(uv,0.,lod+1.23*shallow,rise,uSunSoil.xy);
  float fineCover=sunlit(dustUV,5.,micro+.8*shallow,rise+(.45-.26*shallow)*dot(coarse,uSunSoil.xy),turn*uSunSoil.xy);
  float visible=cover*mix(.28-.15*smoothstep(.011,.033,incidence)+.21*shallow,1.,fineCover);
  soilSun=printRelief.w*mix(1.,visible,loose);
  // Progressively overlap mirrored patches of the same material.
  // Slumps displace material along the local gradient of the bed.
  // Vary the lip on the centimetre scale at fixed world coordinates.
  vec2 q=turn*(p+.24*loose*coarse)/25.6+.21;${mission?`
  // Break the regular spacing of broad scars without sliding the
  // registered micro-relief, pressure map or footprint history.
  vec2 warp=mat2(.779,1.607,-1.453,.569)*q;
  q+=.181*sin(warp)+.082*cos(1.962*warp.yx+.45*warp);`:''}
  vec4 a=tapSoil(vec2(-q.x,q.y),0.,max(0.,lod-1.))-.5;
  vec4 b=tapSoil(turn*q*.5+.47,0.,max(0.,lod-2.))-.5;
  vec4 c=tapSoil(turn*turn*vec2(q.x,-q.y)*.25+.71,0.,max(0.,lod-3.))-.5;
  float farMix=smoothstep(.007,.19,width);
  vec2 patchSlope=(a.gb*vec2(-1.,1.)+b.gb*turn+c.gb*turn*turn*vec2(1.,-1.))*turn;
  slope+=patchSlope*mix(.08,.22,farMix);
  float tone=1.18*reg.a+.96*dust.a+(.40+.85*farMix)*(a.a+b.a+c.a);
  // Resolve the rims above the granular background even in raking views.
  float lowView=1.-smoothstep(.15,.55,eye.z);
  tone+=lowView*(.85*reg.r+1.08*a.a+.85*b.a+.75*c.a);
  // The eroded flanks of broad pits bridge the scale between stones
  // and the survey. Suppress sub-pixel facets on these enlarged copies.
  vec4 bankSlope=tapSoil(vec2(-q.x,q.y),0.,max(1.95,lod-1.))-.5;
  float bankLight=dot(bankSlope.gb*vec2(-1.,1.)*turn,uSunSoil.xy);
  // In a plan view a small crater and its shadow fit in a handful of
  // pixels. Keep their paired slopes, limited to a fifth of the light.
  float aerial=smoothstep(.54,.82,eye.z)*smoothstep(.068,.116,width);
  soilSun*=1.+aerial*clamp(2.3*bankLight,-.20,.20);
  // A raking line of sight exposes the sides of clumps that overlap
  // a long rim. Vary the return with the cross-track slope, retaining
  // its sign symmetry for the opposite viewing direction.
  float sideSlope=abs(dot(patchSlope,vec2(-eye.y,eye.x)));
  float sides=2.4*(.042-min(.28,sideSlope));
  #ifdef WHEEL_TRAIL
   // The underlying height field follows the cumulative D^-2 law.
   // Preserve its measured horizon, but do not count the same pits
   // again as black patches on the enlarged banks. A sun-facing lip
   // catches more light than the mean bed, a sheltered one less.
   float lip=.42*dot(patchSlope,uSunSoil.xy)+.19*sides+2.9*bankLight+.32*b.r+.33*c.r;
   float mask=1.+lowView*(1.-.88*wear)*clamp(lip,-.26,.16);
  #else
   float mask=clamp(1.+lowView*(1.6*dot(patchSlope,uSunSoil.xy)+sides+13.5*bankLight+1.78*b.r+1.65*c.r),.12,1.);
  #endif
  // Where unresolved horizon variation already dominates, only the
  // resolved part of the enlarged banks contributes a further shadow.
  soilSun*=mix(1.,mask,loose*(1.-.68*shallow));
  // Sun-facing banks expose sharp edges otherwise hidden at grazing
  // incidence. Keep this intermediate population in the filtered band.
  float bank=smoothstep(.065,.128,incidence);
  vec4 sand=rakeSoil(turn*dustUV*.36+.57,5.,max(0.,micro-1.47),turn*turn*along*.24,rake)-.5;
  // Partly buried clods at 2.78 times the fine scale bridge the gap
  // to loose geometry. Only the sharp raised edges occlude the fines.
  float crumb=smoothstep(.09,.28,length(sand.gb))*smoothstep(.01,.18,sand.a);
  #ifdef WHEEL_TRAIL
   // A sharp clod is already present in the normal and horizon. Limit
   // albedo changes to variations in the powder and mineral content.
   // Preserve the sampled grain contrast in loose, graded fines.
   // Wheel pressure already reduces the relief at its true footprint.
   tone+=bank*(1.-.43*surveyBlend)*(.60*sand.a+.21*reg.a+.14*dust.a);
   tone=clamp(tone,-.32,.32);
   crumb*=.39*(1.-.84*wear);
  #else
   ${mission?`// Explicit fractures already have their own bright and shaded faces.
   tone+=bank*(.60*sand.a+.21*reg.a+.14*dust.a);
   tone=clamp(tone,-.36,.36);
   crumb*=.45;`:'tone+=bank*(6.25*sand.a+2.57*reg.a+2.52*dust.a);'}
  #endif
  // Rough patches shed distinct crumbs. At grazing angles their
  // silhouettes are clearer than the small surface facets below.
  float coarseBed=smoothstep(-.19,.18,b.a+c.a);
  soilSun*=1.-loose*(1.-bank)*crumb*(.38+.38*coarseBed+.19*lowView);
  // The long footprints on the distant hills have lost the scale of
  // individual grains. Retain outcrops at two longer baselines.
  if(width>.085){
   float distant=smoothstep(.085,.67,width);
   vec4 hill=tapSoil(turn*p/187.+.23,0.,max(0.,lod-3.87))-.5;
   vec4 scarp=tapSoil(turn*turn*p/1271.+.51,0.,max(0.,lod-6.63))-.5;
   vec2 rock=(hill.gb*turn+scarp.gb*turn*turn);
   tone+=distant*(1.87*hill.a+2.11*scarp.a+1.9*scarp.r);
   slope+=distant*rock*.29;
   soilSun*=mix(1.,clamp(1.+3.5*dot(rock,uSunSoil.xy),.42,1.14),distant);
  }
  // Displaced grains partly shade and partly fill the bottom of a rut.
  float chips=smoothstep(-.04,.21,dust.a+.5*reg.a);
  soilSun+=.11*chips*flatten*(1.-soilSun);
  #ifndef BROAD_BANKS
   diffuseColor.rgb*=1.-.24*lowView;
  #endif
  grit.xy=(loose*(1.-.41*shallow)*slope+printRelief.xy)/.34;
  float face=dot(slope+.014*tg,uSunSoil.xy);
  soilReturn=clamp(1.+9.*face+.52*reg.r,.39,1.94);
  diffuseColor.rgb*=max(.2,1.+tone*(.5+.55*loose)*(1.-.26*shallow)+printRelief.z);${mission?missionGrains:''}
 }
`
}
export const reliefSurface=relief(false)
export const missionRelief=relief(true)
