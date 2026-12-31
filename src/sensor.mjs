import * as T from 'three'
import {probeAsync} from 'three/src/utils.js'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {nearLight} from './photo-light.mjs'
import {headset} from './graphics.mjs'
import {steady} from './steady.mjs'
import {sashCoverage} from './future-sash.mjs'
import {SUN_RADIUS} from './physics.mjs'
import {exposureMotion,motionShader} from './shutter.mjs'
import {SENSOR,histogram,exposureTarget,printAim,meterSize,response,defaultOptics,indoorTarget} from './exposure.mjs'
import {visitField,visitAim,visitAdapt,visitTau} from './exposure.mjs'
import {tourMeter,meterVertex} from './tour-meter.mjs'
import {visitTargets} from './visit-picture.mjs'
import {xrDiagnostics} from './xr-diagnostics.mjs'
import {roomGlow} from './room-glow.mjs'
import {glintThreshold,solarGlass,highlightGlow,printLatitude} from './cinematic-optics.mjs'
import {helmetOpening} from './helmet-opening.mjs'

const unit=SENSOR.toFixed(1)
// Bound the slope at black. The greatest derivative of the additive
// toe is 0.034 / 0.010 = 3.4 and occurs at the origin.
export const shadowToe={height:.034,knee:.010}
// The toe through unit exposure is the original square-root response.
export const tourWhite=.85
const k=tourWhite+shadowToe.knee,ratio=1+shadowToe.height/k
const join=tourWhite*ratio/2
const tangent=tourWhite*(ratio-2*shadowToe.height*tourWhite/(k*k))/8
// Fit to daylight steps 2,4,8,16,64. The shared linear factor makes
// the first increment tangent at 1. The cubic ratio sets the 241 ceiling.
const bend=.1406,roll=.0285,tailGain=roll*(241/255-join)
export function tourPrint(light){
 if(light>1){
  const t=light-1,q=1-.1*t
  return join+t*(tangent*q+tailGain*t*t)/(q+t*t*(bend+roll*t))
 }
 const x=Math.sqrt(Math.max(0,light)),z=tourWhite*x
 return z*(z+shadowToe.knee+shadowToe.height)/((z+shadowToe.knee)*(1+x))
}
// The integral of a triangular one-pixel reconstruction filter over
// the central pixel and the two neighbours is [1/8, 3/4, 1/8]. The
// separable 2-D filter assigns 9/16 to the centre, 3/32 to each face
// and 1/64 to each corner. Transfer from intense sources is additive
// in linear light, independently of the print's tone curve.
export const photosite={centre:9/16,side:3/32,corner:1/64,white:1/Math.PI,leak:.00078}
// Moffat PSF in output pixels. With four MSAA coverage samples the
// measured high-contrast edges need a wider core than the temporal
// reconstruction. Truncate the faint wing at a radius of two pixels.
export function lensProfile(scale=1.08,beta=3){
 const w=d2=>(1+d2/(scale*scale))**-beta
 const total=1+4*(w(1)+w(2)+w(4))
 return [1,w(1),w(2),w(4)].map(n=>n/total)
}
const [axis,adjacent,diagonal,tail]=lensProfile()
// Angle between the solar ray and its clipped image on this eye's frame.
// Hand off the image samples to the shadow map while the disc still
// overlaps the edge. Both transitions have zero slope at either end.
export const hoodWidth=.18 // radians
export function hoodWeights(x,y,projection,weights){
 const u=(x+projection[8])/projection[0],v=(y+projection[9])/projection[5]
 const dx=(x-T.MathUtils.clamp(x,-1,1))/projection[0]
 const dy=(y-T.MathUtils.clamp(y,-1,1))/projection[5]
 const angle=Math.atan2(Math.hypot(dx,dy,u*dy-v*dx),1+u*(u-dx)+v*(v-dy))
 const pass=1-T.MathUtils.smoothstep(angle,0,hoodWidth)
 const shadow=T.MathUtils.smoothstep(angle,0,.002)
 return weights.set(pass*(1-shadow),pass*shadow)
}
// Integrate once per eye, not once per display pixel. Each annulus
// carries the same solid angle to small-angle accuracy. Project the
// tangent plane before sampling, including the stretch at the frame edge.
export const sightPairs=96
// A dark silhouette crossing the solar field provides a black reference
// for subtracting veiling glare. Leave the unbroken sky response alone.
// Residual scatter follows a Harvey-Shack lobe, slope -2, knee sin(4°).
export const scatterKnee=Math.sin(4*Math.PI/180)
const aperture=xr=>`
 #include <packing>
 uniform sampler2D zMap,solarFrame,visorDepth,lastDisc;
 uniform vec2 pitch,centre,hoodWeights${xr?',eyeSpan':''};
 uniform vec3 sun,visorPoint;
 uniform float depthSpan,memory;
 float gap(vec2 delta){
  return depthSpan*(visorPoint.z-unpackRGBAToDepth(textureLod(visorDepth,visorPoint.xy+delta,0.)));
 }
 float openTap(ivec2 q){
  if(texelFetch(zMap,q,0).r<.999999)return 0.;
  return smoothstep(2.,7.,luminance(texelFetch(solarFrame,q,0).rgb)/${unit});
 }
 float visibleArea(vec3 ray){
  vec2 at=centre+ray.xy/ray.z${xr?'/eyeSpan':'*vec2(pitch.x/pitch.y,1.)/sun.z'};
  vec2 p=at/pitch-.5;
  ivec2 a=ivec2(floor(p)),hi=textureSize(zMap,0)-1;
  ivec2 lo=clamp(a,ivec2(0),hi),up=clamp(a+1,ivec2(0),hi);
  vec2 t=fract(p);
  return mix(mix(openTap(lo),openTap(ivec2(up.x,lo.y)),t.x),
             mix(openTap(ivec2(lo.x,up.y)),openTap(up),t.x),t.y);
 }
 float silhouette(vec3 ray){
  vec2 at=centre+ray.xy/ray.z${xr?'/eyeSpan':'*vec2(pitch.x/pitch.y,1.)/sun.z'};
  // A foreground on the shadow side of the beam. Reject the sky,
  // bright reflections and the emitting surface itself.
  float z=textureLod(zMap,at,0.).r;
  float y=luminance(textureLod(solarFrame,at,0.).rgb)/${unit};
  return (1.-step(.999999,z))*(1.-smoothstep(.002,.012,y));
 }
 void main(){
  vec3 beam=normalize(vec3((sun.xy-centre)*${xr?'eyeSpan':'sun.z*vec2(pitch.y/pitch.x,1.)'},1.));
  vec3 u=normalize(vec3(beam.z,0.,-beam.x)),v=cross(beam,u);
  vec2 t=vec2(1.,0.);
  float area=0.,shadow=0.,dark=0.;
  // The solar centre can already be outside the picture while its
  // scatter reaches the visor. The same disc also crosses the edge of
  // an off-screen strut. Measure its throw in the near solar window.
  vec2 radius=vec2(0.);
  if(hoodWeights.y>0.){
   float reach=0.;
   for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
    vec2 offset=vec2(float(i),float(j))*.028;
    float d=gap(offset/vec2(32.,18.));
    if(d*${Math.tan(SUN_RADIUS)}>=length(offset)*.75)reach=max(reach,d);
   }
   radius=reach*${Math.tan(SUN_RADIUS)}/vec2(32.,18.);
  }
  for(int i=0;i<${sightPairs};i++){
   vec2 samplePoint=t*sqrt((float(i)+.5)/${sightPairs}.);
   if(hoodWeights.x>0.){
    vec3 d=(u*samplePoint.x+v*samplePoint.y)*${Math.tan(SUN_RADIUS)};
    area+=visibleArea(beam+d)+visibleArea(beam-d);
    // Sample a field six solar diameters in radius. Require several
    // neighbours so a thin wire cannot switch the correction on or off.
    dark+=silhouette(beam+12.*d)+silhouette(beam-12.*d);
   }
   if(hoodWeights.y>0.){
    vec2 at=samplePoint*radius;
    shadow+=step(gap(at),0.)+step(gap(-at),0.);
   }
   t=mat2(.36237489,.93203242,-.93203242,.36237489)*t;
  }
  vec2 lit=vec2(area,shadow)/${2*sightPairs}.;
  float cover=dot(lit,hoodWeights);
  // Temporal integration of scattered light only. Use root intensity
  // (the print's small-signal coordinate) so a single bright sample
  // cannot switch on a full-frame veil in a dark view.
  vec4 prior=texelFetch(lastDisc,ivec2(0),0);
  float seen=mix(sqrt(cover),sqrt(max(0.,prior.r)),memory);
  float reference=smoothstep(.03,.17,dark/${2*sightPairs}.);
  gl_FragColor=vec4(seen*seen,lit.y,cover,mix(reference,prior.a,memory));
 }`
// The eye pass never develops a negative or reads the desktop exposure
// survey. The projected Sun and its dark reference are constant over
// each eye. Fetch the same 1x1 texel at the three screen vertices.
const eyeVertex=`
 uniform sampler2D discImage;
 uniform bool projectedDisc;
 flat varying vec4 eyeDisc;
 void main(){
  uvFrame=uv;
  eyeDisc=projectedDisc?texelFetch(discImage,ivec2(0),0):vec4(0.);
  gl_Position=vec4(position.xy,0.,1.);
 }`
const common=xr=>`
uniform sampler2D frame;
uniform sampler2D zMap;
uniform sampler2D visorDepth;
uniform vec3 visorPoint;
uniform vec2 hoodWeights;
${xr?'flat varying vec4 eyeDisc;':'uniform sampler2D discImage;'}
uniform bool projectedDisc;
#include <packing>
${xr?'const bool emulsion=false;':'uniform bool emulsion;'}
vec4 discSample(){return ${xr?'eyeDisc':'texelFetch(discImage,ivec2(0),0)'};}
uniform vec2 pitch;
uniform vec3 sun;
varying vec2 uvFrame;
vec3 sampleAt(vec2 p){return clamp(textureLod(frame,p,0.).rgb,0.,65504.)/${unit};}
vec3 adjacentLight(vec2 p,inout bool diffuser){
 vec4 tap=textureLod(frame,p,0.);
 diffuser=diffuser||tap.a==.625;
 return clamp(tap.rgb,0.,65504.)/${unit};
}
// Sample after depth occlusion, so a hill or vehicle can shade the lens.
float imageDisc(){
 vec2 offset=vec2(.0028*pitch.x/(sun.z*pitch.y),0.);
 float disc=smoothstep(2.,7.,luminance(sampleAt(sun.xy)));
 disc+=smoothstep(2.,7.,luminance(sampleAt(sun.xy+offset)));
 disc+=smoothstep(2.,7.,luminance(sampleAt(sun.xy-offset)));
 // A specular glint on a panel in front of the Sun is not a second Sun.
 if(emulsion&&textureLod(zMap,clamp(sun.xy,0.,1.),0.).r<.999999&&disc>=2.99)return 0.;
 return disc/3.;
}
float visorSight(){
 if(projectedDisc)return discSample().g;
 return step(visorPoint.z,unpackRGBAToDepth(textureLod(visorDepth,visorPoint.xy,0.)));
}
// Use the same visible fraction for the meter, film and headset.
float solarImage(){
 if(sun.z<=0.)return 0.;
 if(projectedDisc)return discSample().r;
 float disc=hoodWeights.x>0.?hoodWeights.x*imageDisc():0.;
 if(hoodWeights.y>0.)disc+=hoodWeights.y*visorSight();
 return disc;
}
float residualVeil(float sin2){
 if(!projectedDisc)return 1.;
 float correction=discSample().a;
 return mix(1.,${scatterKnee**2}/(${scatterKnee**2}+sin2),correction);
}
`
function quad(uniforms,code,vertex='void main(){uvFrame=uv;gl_Position=vec4(position.xy,0.,1.);}'){
 return new FullScreenQuad(new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 uvFrame;'+vertex,
  fragmentShader:common(vertex===eyeVertex)+code
 }))
}

// Meter the actual linear image before the display curve.
const measure=`
uniform int adaptationMode;
uniform float windowAxis;
uniform vec2 centre,planes;
void main(){
 float y=luminance(sampleAt(uvFrame));
 float bin=clamp(round(8.*(log2(max(y,exp2(-30.)))+30.)),0.,255.);
 float attention=0.;
 if(adaptationMode>0){
  // Keep the peak on the face axis even for asymmetric XR frusta.
  vec2 v=2.*(uvFrame-centre);
  if(adaptationMode==1)v.y+=.18;
  float s=1.+4.*dot(v,v);
  float z=textureLod(zMap,uvFrame,0.).r;
  float metres=planes.x/(1.-z*(1.-planes.x/planes.y));
  bool sampleRay=adaptationMode==2?metres>8.25:z<1.;
  // When the pad comes close to the cabin, an exterior ray may
  // terminate before the far bulkhead. Keep the outward meter open
  // down the axis of the seated passenger's unshuttered window.
  attention=(sampleRay?1.:windowAxis)/(s*s);
 }
 gl_FragColor=vec4(bin/255.,solarImage(),attention,1.);
}`

// The meter rounds to the nearest eighth of a stop. A sample in
// bin j therefore represents [j-.5,j+.5]. Interpolate the rank
// within that interval, just as for the two white-card readings.
export function meterRank(bins,rank){
 if(rank<=0)return 0
 for(let j=0;j<bins.length;j++){
  if(rank>bins[j]){rank-=bins[j];continue}
  return j+rank/bins[j]-.5
 }
 return bins.length-1
}

const shade='if(visor>1.5)colour*=vec3(.78,.66,.48);'
const grade='if(filmTone>.5)colour=filmColour(colour);'
// Fade the displayed picture, after resolving any temporal samples. Both
// pupils use the same transmission. Don't multiply undefined pixels by zero.
export function shutterTransmission(closed){
 const t=1-Math.max(0,Math.min(1,closed))
 return t*t*(3-2*t)
}
const shut='if(transmission<=0.){gl_FragColor=vec4(0.,0.,0.,1.);return;}'
const attenuate='if(transmission<1.)gl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,1.)*transmission;'
const display=(xr,cinematic=false)=>`
${xr?'const vec3 liveExposure=vec3(0.);':'varying vec3 liveExposure;'}
uniform float filmTone;
// Split tone of the print in display code values. Grade the neutral
// axis only. Preserve chromatic inks and the luminance of the negative.
vec3 filmColour(vec3 colour){
 float Y=luminance(colour);
 vec3 ink=255.*sRGBTransferOETF(vec4(max(colour,vec3(0.)),1.)).rgb;
 float code=luminance(ink);
 float chroma=max(ink.r,max(ink.g,ink.b))-min(ink.r,min(ink.g,ink.b));
 float neutral=1.-smoothstep(.09,.36,chroma/max(13.,code));
 float dye=6.*smoothstep(0.,30.,code)+5.4*smoothstep(29.,66.,code)
   -4.*smoothstep(74.,104.,code)-10.4*smoothstep(109.,153.,code);
 float balance=neutral*(dye-.82*(ink.b-ink.r))*(1.-smoothstep(203.,250.,code));
 ${cinematic?'ink+=vec3(-.55,.118,.45)*balance*.26;':'ink+=vec3(-.55,.118,.45)*balance;'}
 // The neutral strip on the reference print also has a small
 // green component, most visible on weathered grey surfaces.
 float green=(1.45*smoothstep(0.,33.,code)+4.5*smoothstep(70.,134.,code)
    -1.48*smoothstep(73.,89.,code)*(1.-smoothstep(134.,150.,code)));
 ${cinematic?'ink+=neutral*green*(1.-smoothstep(193.,244.,code))*vec3(-.24,.072,-.24);':
  'ink+=neutral*green*(1.-smoothstep(193.,244.,code))*vec3(-1.,.398,-1.);'}
 vec3 graded=sRGBTransferEOTF(vec4(max(ink,vec3(0.))/255.,1.)).rgb;
 return graded*(Y/max(1.e-10,luminance(graded)));
}
uniform float gain,knee,eye,bloom,visor,comfort;
uniform bool bracketed,film,surfaceView,photo,lensHood,developed;
uniform float glare,outside,filmGain,frameSeed,transmission;
uniform vec4 visorSun;
uniform vec2 centre${xr?',eyeSpan':''};
${xr?'uniform bool wideLens; uniform sampler2D hardware;':''}
uniform float ao,indoor;
uniform sampler2D glow;
uniform vec2 planes;
float rangeAt(vec2 p){
  float z=textureLod(zMap,p,0.).r;
 return planes.x/(1.-z*(1.-planes.x/planes.y));
}
// Pair opposite samples. A flat sloping surface should cancel instead
// of becoming darker just because its neighbours have different depths.
float cavity(vec2 p,float z){
 if(ao==0.||z>30.)return 1.;
 float a=0.;
 vec2 d=vec2(1.,0.);
 for(int i=0;i<6;i++){
  vec2 offset=d*pitch*(2.+2.*float(i));
  float l=z-rangeAt(p-offset),r=z-rangeAt(p+offset);
  vec2 diff=vec2(l,r)*(1.-smoothstep(vec2(.07),vec2(.28),abs(vec2(l,r))));
  a+=smoothstep(.001,.028,diff.x+diff.y);
  d=mat2(.5,.866,-.866,.5)*d;
 }
 return 1.-.48*(a/6.)*(1.-smoothstep(14.,30.,z));
}
uniform float dof,grain,fxaa;
${xr?`// Work in this eye's HDR texels even when the display is larger.
// Count contrasting neighbours on the same side of the centre's
// luminance. Opposite signs cancel on ramps. Limit light exchanged
// at a step to 9.4%, increasing smoothly to 16% per tap at an isolated
// peak or dip. Keep at least 36% of the centre.
uniform vec2 ridgeBand;
uniform bool nativeRidges;
vec3 resolveRidges(vec2 p,vec3 c,float depth){
 if(!lensHood||depth<=ridgeBand.x)return c;
 vec2 dx=vec2(pitch.x,0.),dy=vec2(0.,pitch.y);
 // MSAA can resolve depth to the sky at a partially covered truss.
 // Reconstruct its halo on the sky side too, but only one texel
 // from a closer surface. Leave open sky and isolated stars alone.
 if(depth>.95*planes.y){
  if(!nativeRidges)return c;
  float horizontal=min(textureLod(zMap,p-dx,0.).r,textureLod(zMap,p+dx,0.).r);
  float vertical=min(textureLod(zMap,p-dy,0.).r,textureLod(zMap,p+dy,0.).r);
  if(min(horizontal,vertical)>=textureLod(zMap,p,0.).r)return c;
 }
 vec3 w=sampleAt(p-dx),e=sampleAt(p+dx),s=sampleAt(p-dy),n=sampleAt(p+dy);
 vec4 sides=vec4(luminance(w),luminance(e),luminance(s),luminance(n));
 float y=luminance(c);
 vec4 contrast=abs(sides-y)/max(sides,max(y,1.e-7));
 vec4 edge=smoothstep(.04,.6,contrast);
 float support=abs(dot(edge,sign(sides-y)));
 float share=mix(.094,.16,smoothstep(1.,3.5,support));
 // When depth resolves to space, the colour can still carry part of
 // a sunlit rail. Limit spill onto genuinely black sky. Otherwise
 // toggling a single depth sample lights a whole extra row of pixels.
 if(depth>.95*planes.y)share*=mix(.3,1.,smoothstep(0.,.001,y));
 // Across the long descent a bright sliver crossing the pixel should
 // not excite a second flash on its neighbours. Ease the transfer
 // down with range, leaving the nearer regolith and the sky alone.
 else if(nativeRidges)share=mix(share,mix(.085,.15,smoothstep(1.,3.5,support)),smoothstep(165.,280.,depth));
 vec4 weight=share*edge*smoothstep(ridgeBand.x,ridgeBand.y,depth);
 // Bound the influence of a saturated texel using the daylight
 // response Y/(.78/6+Y) before averaging, then undo it analytically.
 // No change to metering or exposure. Keep all channels together.
 float core=(1.-dot(weight,vec4(1.)))/(.78/6.+y);
 weight/=.78/6.+sides;
 return (core*c+weight.x*w+weight.y*e+weight.z*s+weight.w*n)/(core+dot(weight,vec4(1.)));
}`:''}
vec3 antialias(vec2 p,vec3 centre){
 vec3 a=sampleAt(p-pitch),b=sampleAt(p+pitch);
 vec3 c=sampleAt(p+vec2(-pitch.x,pitch.y)),d=sampleAt(p+vec2(pitch.x,-pitch.y));
 float nw=luminance(a),se=luminance(b),sw=luminance(c),ne=luminance(d);
 float lo=min(min(nw,se),min(sw,ne)),hi=max(max(nw,se),max(sw,ne));
 if(hi-lo<.15*hi+1.e-9)return centre;
 vec2 dir=vec2(sw+se-nw-ne,nw+sw-ne-se);
 dir=pitch*clamp(dir/(min(abs(dir.x),abs(dir.y))+.0625*hi),-6.,6.);
 vec3 inner=.5*(sampleAt(p-dir/6.)+sampleAt(p+dir/6.));
 vec3 outer=.5*inner+.25*(sampleAt(p-dir*.5)+sampleAt(p+dir*.5));
 float y=luminance(outer);
 return y<lo||y>hi?inner:outer;
}
${motionShader}
vec3 photograph(vec2 p,vec3 base,bool roadInk){
 if(fxaa>0.)base=antialias(p,base);
 if(emulsion&&lensHood&&!roadInk)base=integrateMotion(p,base);
 if(dof==0.)return base;
 float z=rangeAt(p),focus=rangeAt(vec2(.5));
 float radius=min(5.,9.*abs(1./z-1./focus));
 if(radius<.45)return base;
 vec2 d=vec2(.87,.5);
 for(int i=0;i<12;i++){
  base+=sampleAt(p+d*pitch*radius*sqrt((float(i)+.5)/12.));
  d=mat2(-.73737,.67549,-.67549,-.73737)*d;
 }
 return base/13.;
}
// A small, symmetric scattering kernel. Only the excess above mid-grey
// contributes. No random term or time-dependent modulation of point images.
vec3 spread(vec2 p){
 vec3 c=sampleAt(p)*gain;
 float y=luminance(c);
 return c*max(0.,y-.4)/((y+.01)*(y+1.));
}
// The response of motion picture film, after AgX (Troy Sobotka). One curve for
// the whole picture, unlike the eye above: shade stays shade, sunlit white
// keeps its texture and strong colours fade towards white.
vec3 develop(vec3 c){
 // Hold back what is brighter than sunlit ground, lift what is far below it.
 float y=luminance(c)+1e-9;
 c*=(y>.22?pow(y/.22,-.3):y<.03?pow(y/.03,-.15):1.);
 const mat3 into=mat3(.842479062,.042328242,.042375655,.0784336,.878468636,.0784336,.079223745,.079166127,.879142974);
 const mat3 back=mat3(1.196879005,-.052896852,-.052971636,-.098020881,1.15190313,-.09804345,-.099029744,-.098961177,1.151073673);
 vec3 v=clamp((log2(max(into*c,vec3(1e-10)))+12.47393)/16.5,0.,1.);
 vec3 q=v*v,w=q*q;
 v=15.5*w*q-40.14*w*v+31.96*w-6.868*q*v+.4298*q+.1191*v-.00232;
 v=pow(max(v,vec3(0.)),vec3(1.1));
 v=mix(vec3(luminance(v)),v,1.15);
 return pow(clamp(back*v,0.,1.),vec3(2.2));
}
// Indoors the eye has settled on the lit room. One curve for the whole
// picture keeps the difference between a pool of light and the corner
// beside it, which local adaptation would even out.
vec3 indoors(vec3 c){
 const mat3 into=mat3(.842479062,.042328242,.042375655,.0784336,.878468636,.0784336,.079223745,.079166127,.879142974);
 const mat3 back=mat3(1.196879005,-.052896852,-.052971636,-.098020881,1.15190313,-.09804345,-.099029744,-.098961177,1.151073673);
 vec3 v=clamp((log2(max(into*c,vec3(1e-10)))+12.47393)/16.5,0.,1.);
 vec3 q=v*v,w=q*q;
 v=15.5*w*q-40.14*w*v+31.96*w-6.868*q*v+.4298*q+.1191*v-.00232;
 v=pow(max(v,vec3(0.)),vec3(1.2));
 v=mix(vec3(luminance(v)),v,1.3);
 return pow(clamp(back*v,0.,1.),vec3(2.2));
}
vec3 printFilm(vec3 light){
 if(lensHood){
  vec3 x=sqrt(max(vec3(0.),light));
  vec3 z=${tourWhite}*x;
  vec3 low=(z/(1.+x))*((z+${shadowToe.knee+shadowToe.height})/(z+${shadowToe.knee}));
  vec3 t=max(vec3(0.),light-1.),q=1.-.1*t;
  vec3 high=${join}+t*(${tangent}*q+${tailGain}*t*t)/(q+t*t*(${bend}+${roll}*t));
  return mix(low,high,greaterThan(light,vec3(1.)));
 }
 vec3 e=pow(max(vec3(0.),light),vec3(1.2));
 vec3 density=175.5*e/(1.+e);
 return pow(clamp((density-2.5)/172.,0.,1.),vec3(.72));
}
// Preserve the hue of the negative. Interpolate between maximum
// channel and luminance preservation, limiting to the print gamut.
vec3 keepInk(vec3 print,vec3 pigment){
 float lo=min(pigment.r,min(pigment.g,pigment.b));
 float hi=max(pigment.r,max(pigment.g,pigment.b));
 float high=max(print.r,max(print.g,print.b));
 vec3 ratios=pigment/max(hi,1.e-8);
 float peak=min(1.,luminance(print)/max(luminance(ratios),1.e-8));
 vec3 ink=ratios*mix(high,peak,.26);
 float sat=(hi-lo)/max(.0001,hi);
 float colourHold=1.-smoothstep(1.,8.,hi);
 return mix(print,ink,colourHold*smoothstep(.15,.97,sat)*smoothstep(.015,.11,hi));
}
// Count the time spent over each ink after development, as for the
// temporal coverage pass. First mixing white into dark green in HDR
// gives a bright leading edge. Adding unswept neighbours then leaves
// a second, sharp copy. Integrate the piecewise linear samples over
// the whole shutter instead. Steps follow the major axis in pixels.
vec3 roadPrint(vec2 track,float width,float scale,vec3 light){
 float cells=min(width,32.),radius=.5*cells;
 vec2 stepUV=track/cells;
 int end=int(ceil(radius));
 float weight=0.;
 vec3 value=vec3(0.);
 // Across the sweep, integrate one pixel of the linear interpolant.
 // Its centre covers 3/4 and each neighbour 1/8. Exclude the frame.
 vec2 across=abs(track.x/pitch.x)>=abs(track.y/pitch.y)?vec2(0.,pitch.y):vec2(pitch.x,0.);
 for(int i=-end;i<=end;i++){
  float u=float(i);
  for(int j=-1;j<=1;j++){
   vec4 tap=textureLod(frame,uvFrame+u*stepUV+float(j)*across,0.);
   if(abs(tap.a-.25)>.001)continue;
   float w=(j==0?.75:.125)*(shutterArea(u+radius)-shutterArea(u-radius));
   vec3 pigment=clamp(tap.rgb,0.,65504.)*(scale/${unit});
   value+=w*keepInk(printFilm(pigment+light),pigment);
   weight+=w;
  }
 }
 return value/max(weight,1.e-6);
}
// Measure angles between camera rays, including an off-axis view.
vec3 flare(vec2 p){
 if(sun.z<=0.||glare<=0.)return vec3(0.);
 vec2 span=sun.z*vec2(pitch.y/pitch.x,1.);
 vec3 ray=normalize(vec3((p-centre)*span,1.));
 vec3 beam=normalize(vec3((sun.xy-centre)*span,1.));
 float angle=degrees(acos(clamp(dot(ray,beam),-1.,1.)));
 float seen=outside<0.?solarImage():outside;
 vec3 veil=vec3(2.9,3.6,4.2)*exp(-angle/8.5)+vec3(.46,.55,.74)*exp(-angle/65.);
 // The six iris edges share three axes. The disc limits the core;
 // beyond it the scattered energy falls as the inverse angle squared.
 if(lensHood){
  vec2 v=(p-sun.xy)*span;
  v*=inversesqrt(max(1.e-12,dot(v,v)));
  float blade=abs(v.y*(3.-4.*v.y*v.y));
  float spike=.065*exp(-blade*angle*4.);
  float cosine=clamp(dot(ray,beam),0.,1.);
  ${cinematic?solarGlass:`return seen*glare*residualVeil(1.-cosine*cosine)*vec3(1.,1.,.982)*(1.+spike)/max(.070225,angle*angle);`}
 }
 // Light from the disc spreads most strongly within the first degree.
 float hood=photo?1.:1.-.77*smoothstep(9.,51.,angle);
 return seen*glare*hood*
  (veil+5.5*exp(-angle/1.9)+27.*exp(-angle/.38));
}
// Scatter in print space. Only nearby bright points contribute at the
// two radii. Keep a large, unlit interior dark.
vec3 scatterAt(vec2 p,vec2 offset,float scale,vec3 core){
 vec2 b=vec2(-offset.y,offset.x);
 vec3 sum=sampleAt(p+pitch*offset)+sampleAt(p-pitch*offset)+sampleAt(p+pitch*b)+sampleAt(p-pitch*b);
 return printFilm(sum*(.25*scale)+core);
}
// Even white diffuse stock facing the sun reaches only E / pi.
// Take only the excess radiance for the weak outer scatter lobe.
vec3 sourceExcess(vec3 v){
 return v*max(0.,1.-${photosite.white.toFixed(8)}/max(.0001,luminance(v)));
}
vec3 scatterWing(vec2 p){
 ${cinematic?'vec2 a=vec2(1.57,.69),b=vec2(-a.y,a.x);':'vec2 a=vec2(2.71,.89),b=vec2(-a.y,a.x);'}
 return ${cinematic?'.018':(.25*photosite.leak).toFixed(8)}*(sourceExcess(sampleAt(p+pitch*a))+sourceExcess(sampleAt(p-pitch*a))
      +sourceExcess(sampleAt(p+pitch*b))+sourceExcess(sampleAt(p-pitch*b)));
}
// Short scratches on curved glass. Keep their centres fixed in viewing
// angle, including asymmetric eye frusta, and integrate subpixel widths.
float grazes(vec2 q){
 vec2 grid=q*26.*inversesqrt(1.+dot(q,q));
 vec3 h=fract(floor(grid).xyx*vec3(.1031,.11369,.13787));
 h+=dot(h,h.yzx+19.19);
 h=fract((h.xxy+h.yzz)*h.zyx);
 vec2 p=fract(grid)-.5+.32*(h.xy-.5);
 vec2 d=normalize(vec2(h.x-.5,h.z-.5)+vec2(.001,0.));
 float x=dot(p,d),y=dot(p,vec2(-d.y,d.x))+.21*x*x;
 float width=max(.009,pitch.y*visorSun.z*26.);
 return h.y*h.y*(1.-smoothstep(.03,.31,abs(x)))*exp(-y*y/(width*width))*.009/width;
}
void main(){
 ${xr?`${shut}
 vec3 c=photograph(uvFrame,sampleAt(uvFrame),false);`:`if(!developed){${shut}}
 vec4 captured=textureLod(frame,uvFrame,0.);
 vec2 travel=vec2(0.);
 if(emulsion&&lensHood&&captured.a==.25&&driveTravel.y!=0.)travel=roadTrack(uvFrame);
 vec2 span=abs(travel/pitch);
 float sweepWidth=max(span.x,span.y);
 bool roadInk=sweepWidth>=.65;
 vec3 c=photograph(uvFrame,clamp(captured.rgb,0.,65504.)/${unit},roadInk);`}
 ${xr?`float eyeDepth=lensHood||ao!=0.?rangeAt(uvFrame):0.;
 c=resolveRidges(uvFrame,c,eyeDepth);
 float clearPane=1.;
 if(wideLens&&visor>0.){
  vec4 edge=textureLod(hardware,uvFrame,0.);
  clearPane=1.-edge.a;
  if(edge.a>0.){
   // Incident radiance through the opening, in the same units and
   // exposure as the scene. Sample the floor, horizon and overhead
   // lights well inside the aperture. The visible disc supplies direct sun.
   // Sample fixed directions in each eye, then interpolate the lobes.
   // Following individual columns would imprint lamps on the lining.
   vec2 d=vec2(.35,1.)/eyeSpan;
   vec3 floorLight=sampleAt(centre-d)+sampleAt(centre+vec2(d.x,-d.y));
   vec3 ceiling=sampleAt(centre+d)+sampleAt(centre+vec2(-d.x,d.y));
   vec2 side=vec2(1.7*d.x,0.);
   vec3 flank=mix(sampleAt(centre-side),sampleAt(centre+side),uvFrame.x);
   vec3 bounce=mix(.075,.135,uvFrame.y)*floorLight
              +mix(.135,.075,uvFrame.y)*ceiling+.24*flank;
   vec3 beam=normalize(vec3((sun.xy-centre)*eyeSpan,1.));
   vec3 light=bounce+vec3(1.,.96,.89)*(.31831*beam.z*solarImage());
   vec3 reflectance=edge.rgb/edge.a;
   c=mix(c,reflectance*reflectance*light,edge.a);
  }
 }`:''}
 ${xr?`vec3 colour;
 if(indoor>0.)colour=indoors((c+.2*textureLod(glow,uvFrame,0.).rgb/${unit})*indoor);
 else if(all(equal(c,vec3(0.))))colour=vec3(0.);
 else{`:'vec3 scatterLight=vec3(0.);'}
 float y=luminance(c);
 vec2 h=vec2(4.5*pitch.x,0.),v=vec2(0.,4.5*pitch.y);
 float local=.25*luminance(sampleAt(uvFrame+h)+sampleAt(uvFrame-h)+sampleAt(uvFrame+v)+sampleAt(uvFrame-v));
 float eyeGain=liveExposure.y>0.?liveExposure.z:gain;
 float x=6.*y+(eyeGain-6.)*y/(1.+eye*(eyeGain-6.)*sqrt(y*local)/.06);
 float r=y/(liveExposure.y>0.?liveExposure.x:knee);
 // The flight already has a long exposure for stellar sources. Applying
 // the eye's limiting-magnitude lift again puts a hard rim on faint air.
 float toe=bracketed?0.:eye*.012*r/(1.+r)*smoothstep(.24,1.24,r)/(1.+100.*x);
 // In the tour the very faint outer edge of a dust sheet can cross
 // the stellar threshold. Preserve the lift for isolated point sources,
 // but let extended grain clouds fade continuously into the black sky.
 if(lensHood){
  float point=smoothstep(.42,.84,(y-local)/max(1.e-12,y+local));
  toe*=point;
 }
 // Compress luminance without bleaching stellar colours until saturation.
 vec3 chroma=c/max(1.e-12,y);
 ${xr?'':'vec3 '}colour=(x/(.78+x)+toe)*mix(chroma,vec3(1.),.8*smoothstep(.45,4.,x));
 ${xr?'}':`if(emulsion){
  // Bound adaptation in Earthlight. The day meter never reaches
  // this limit. Preserve the relative falloff of the lamps.
  float scale=min(liveExposure.y>0.?liveExposure.y:filmGain,65536.);
  vec3 exposed=c*scale;
  float level=max(1.e-9,luminance(exposed));
  vec3 light=flare(uvFrame);
  vec3 pigment=exposed;
  if(!lensHood){
   float dark=smoothstep(112.,300.,scale);
   float lift=pow(max(1.,mix(${cinematic?'.134':'.105'},.18,dark)/level),mix(film?${cinematic?'.64':'.58'}:.68,.80,dark));
   exposed*=mix(1.,lift,smoothstep(1.e-7,1.e-6,y*(1.+19.*dark)));
   float shade=1.-smoothstep(.012,.06,level);
   float relief=(y-local)/max(.0000001,y+local);
   exposed*=1.+shade*clamp(.65*relief,-.31,.48);
   float peak=max(1.,luminance(exposed)/1.35);
   exposed/=pow(peak,.49)*pow(max(1.,peak/2.),.217);
  }
  // In dim light the eye loses chromatic contrast before it loses
  // luminance contrast. Weight by the original scene radiance.
  float twilight=1.-smoothstep(.000002,.000025,y);
  exposed=mix(exposed,vec3(luminance(exposed)),max(.75*twilight,.36*smoothstep(1400.,18000.,scale)));
  vec3 print=printFilm(exposed+light);
  // A few pixels away from the bright disc, neighbouring samples see
  // the same lens glow. Do not blur the exposed disc into a black sky.
  float halo=luminance(light);
  ${cinematic?'vec3 core=light;':'vec3 core=light*(halo*halo/(halo*halo+3.));'}
  if(roadInk){
   print=roadPrint(travel,sweepWidth,scale,light);
   scatterLight=scatterWing(uvFrame);
  }else if(lensHood){
   // Integrate the projected area of the photosite after response.
   // A bright subpixel line against black should contribute only
   // its covered fraction, even if it saturates the photosites it hits.
   vec2 u=vec2(pitch.x,0.),v=vec2(0.,pitch.y);
   bool diffuser=captured.a==.625;
   vec3 e=adjacentLight(uvFrame+u,diffuser),w=adjacentLight(uvFrame-u,diffuser);
   vec3 n=adjacentLight(uvFrame+v,diffuser),s=adjacentLight(uvFrame-v,diffuser);
   vec3 sides=printFilm(e*scale+core)+printFilm(w*scale+core)+printFilm(n*scale+core)+printFilm(s*scale+core);
   vec3 ne=sampleAt(uvFrame+u+v),sw=sampleAt(uvFrame-u-v),se=sampleAt(uvFrame+u-v),nw=sampleAt(uvFrame-u+v);
   vec3 diagonals=printFilm(ne*scale+core)+printFilm(sw*scale+core)
                 +printFilm(se*scale+core)+printFilm(nw*scale+core);
   vec3 area=${photosite.centre}*print+${photosite.side}*sides+${photosite.corner}*diagonals;
   // The two flanks of a ridge sample its background. Retain full
   // broad highlights and avoid a second blur on moving terrain.
   float flank=min(max(luminance(e),luminance(w)),max(luminance(n),luminance(s)));
   float thin=smoothstep(.38,.93,1.-flank/max(y,1.e-9))*smoothstep(.27,.89,level);
   thin*=smoothstep(21.,48.,rangeAt(uvFrame));
   float still=1.-smoothstep(.0,.015,driveTravel.x);
   float rim=filmTone*smoothstep(.13,.45,dot(uvFrame-.5,uvFrame-.5));
   float coverage=.48+.48*still*smoothstep(.01,.35,level);
   if(!film){
    vec3 wings=printFilm(sampleAt(uvFrame+2.*u)*scale+core)+printFilm(sampleAt(uvFrame-2.*u)*scale+core)
              +printFilm(sampleAt(uvFrame+2.*v)*scale+core)+printFilm(sampleAt(uvFrame-2.*v)*scale+core);
    print=${axis}*print+${adjacent}*sides+${diagonal}*diagonals+${tail}*wings;
   }else print=mix(print,area,mix(mix(coverage,1.,.58*rim),1.43,thin));
   // A tiny emitting surface can exceed E/pi. Collect its light over
   // the photosite before compression. The same unit-sum kernel gives
   // the adjacent pixel its share of the flux.
   if(diffuser){
    vec3 integral=${photosite.centre}*c+${photosite.side}*(e+w+n+s)+${photosite.corner}*(ne+nw+se+sw);
    print=printFilm(integral*scale+light);
   }
   scatterLight=scatterWing(uvFrame);
  }else{
   vec3 nearGlow=scatterAt(uvFrame,vec2(.96,.62),scale,core);
   vec3 farGlow=scatterAt(uvFrame,vec2(1.2,3.4),scale,core);
   print+=.218*(nearGlow-print)+.047*max(vec3(0.),farGlow-print);
  }
  if(lensHood&&!roadInk)print=keepInk(print,pigment);
  vec2 r=uvFrame-.5;
  if(!lensHood)print*=1.+(film?.155:.59)*(1.-smoothstep(.045,.23,luminance(print)));
  if(!lensHood||filmTone>.5)print*=1.-(lensHood?.20:.24)*dot(r,r);
  ${cinematic?highlightGlow:''}
  colour=sRGBTransferEOTF(vec4(print,1.)).rgb+toe*.32+scatterLight;
 }else if(film){
  vec3 exposed=1.1*gain*c;
  // Keep the response increasing through the dark ground. Previously
  // a decreasing visual threshold cancelled the film's rising toe.
  float ground=surfaceView?smoothstep(1.e-6,1.e-5,y):0.;
  ${cinematic?'if(bracketed)ground=.5*smoothstep(1.e-5,2.e-4,y);':''}
  float level=max(1.e-8,luminance(exposed));
  float lift=pow(max(1.,.13/level),.56);
  colour=develop(exposed*mix(1.,lift,ground))+toe*(1.-.84*ground);
  // Flight cameras retain bracketed exposure instead of metering the black sky as soil.
  ${cinematic?highlightGlow+'\n  colour+=scatterLight;':''}
 }
 if(indoor>0.)colour=indoors((c+.2*textureLod(glow,uvFrame,0.).rgb/${unit})*indoor);
 `}
 if(bloom>0.${xr?'&&clearPane>0.':'&&!(emulsion&&lensHood)'}){
  vec2 a=pitch*vec2(1.4,0.),b=pitch*vec2(2.3,2.3);
  vec2 d=vec2(b.x,-b.y);
  vec2 v=vec2(0.,1.4*pitch.y);
  colour+=bloom*(.004*(spread(uvFrame+a)+spread(uvFrame-a)+spread(uvFrame+v)+spread(uvFrame-v))
                +.001*(spread(uvFrame+b)+spread(uvFrame-b)+spread(uvFrame+d)+spread(uvFrame-d)));
 }
 // The visible solar image, including depth occlusion, drives veiling glare.
 ${xr?`// XR frusta are asymmetric. Reconstruct both directions in the same
 // eye basis. Angular scatter follows the Sun even when the head rolls.
 float cosSun=0.;
 if(sun.z>0.&&clearPane>0.){
  vec3 ray=normalize(vec3((uvFrame-centre)*eyeSpan,1.));
  vec3 beam=normalize(vec3((sun.xy-centre)*eyeSpan,1.));
  cosSun=clamp(dot(ray,beam),0.,1.);
  float angle=length(ray-beam);
  float veil=(visor>1.5?.19:1.)*solarImage()*(.42*exp(-angle*28.)+.57*exp(-angle*160.));
  colour=mix(colour,vec3(1.,.95,.83),veil*clearPane);
 }
 if(clearPane>0.){${shade}}
 ${grade}`:`if(sun.z>0.){
  float angle=length((uvFrame-sun.xy)*vec2(pitch.y/pitch.x,1.))*sun.z;
  float veil=emulsion?0.:(visor>1.5?.19:1.)*solarImage()*(.42*exp(-angle*28.)+.57*exp(-angle*160.));
  colour=mix(colour,vec3(1.,.95,.83),veil);
  float ghost=length((uvFrame-.5+(sun.xy-.5)*.64)*vec2(pitch.y/pitch.x,1.));
  if(!emulsion||photo)colour+=vec3(.003,.006,.005)*(emulsion?glare:bloom)*solarImage()*(1.-smoothstep(.04,.077,ghost));
 }`}
 if(visor>0.){
  vec2 p=abs(uvFrame*2.-1.);
  float d=length(p*vec2(.91,.94));
  ${xr?'':shade}
  colour*=1.-comfort*.45*smoothstep(.52,.99,d);
  ${xr?'':`float seal=smoothstep(1.036,1.048,d);
  vec3 rim=vec3(.013,.021,.025)+vec3(.15,.17,.17)*exp(-abs(d-1.062)*123.);
  rim+=vec3(.17,.11,.046)*exp(-abs(d-1.11)*66.);
  colour=mix(colour,rim,seal);`}
 }
 ${xr?`gl_FragColor=vec4(colour*(clearPane>0.?cavity(uvFrame,eyeDepth):1.),1.);`:`float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
 ${grade}
 ${cinematic?printLatitude:''}
 gl_FragColor=vec4(colour*cavity(uvFrame,rangeAt(uvFrame))*(1.+.105*grain*noise),1.);
 // Shade spans few steps of the screen. Scatter the rounding.
 if(film&&!lensHood)gl_FragColor.rgb+=noise*.00035*step(1e-7,luminance(c));
 if(emulsion&&lensHood){
  float lightness=max(0.,luminance(gl_FragColor.rgb));
  vec3 h=fract(vec3(gl_FragCoord.xy,frameSeed*1543.)*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yzx+19.19);
  // Film grain fluctuates independently of the display's fixed
  // quantization dither. Reusing it for both correlates the errors.
  float grainSample=fract((h.x+h.y)*h.z)-.5;
  float toeBlack=filmTone>.5?.00056+.00049*grainSample:0.;
  gl_FragColor.rgb+=toeBlack*max(vec3(0.),1.-gl_FragColor.rgb)+.022*grainSample*sqrt(lightness);
 }
 `}
 ${xr?`if(clearPane>0.&&sun.z>0.&&filmTone>0.){
  // Same half-power slope (tan theta = 0.6), no screen-space glints.
  float c2=cosSun*cosSun,s2=1.-c2;
  float veil=filmTone*.0026*c2/(c2+s2/.36)*residualVeil(s2);
  gl_FragColor.rgb+=clearPane*solarImage()*veil*vec3(1.,.96,.89);
 }`:`if(visorSun.z>0.){
  // The solar image supplies visibility inside the frame. Just beyond
  // it test the eye in the same solar depth window as the wheel spray.
  float seen=visorSun.w;
  if(seen<0.)seen=solarImage();
  else seen*=visorSight();
  vec2 scale=visorSun.z*vec2(pitch.y/pitch.x,1.);
  float dist=length((uvFrame-visorSun.xy)*scale);
  // Retain the broad scatter of the cover glass in angular units.
  // Half power at a ray slope of 0.6, independent of field of view.
  float veil=filmTone*.0026/(1.+dist*dist/.36)*residualVeil(dist*dist/(1.+dist*dist));
  float glint=.015*grazes((uvFrame-centre)*scale)*exp(-6.*dist);
  gl_FragColor.rgb+=seen*(veil+glint)*vec3(1.,.96,.89);
 }`}
 #include <colorspace_fragment>
 ${xr?attenuate:`if(developed){
  gl_FragColor=sRGBTransferOETF(gl_FragColor);
  // Retain the opaque material's centre-sampled ink tag in printImage.
  // The final display conversion in present always writes alpha one.
  gl_FragColor.a=captured.a;
 }
 // Uniform rounding dither with 0.4 code values RMS, stable over time.
 if(emulsion&&!developed)gl_FragColor.rgb+=noise*(sqrt(12.)*.4/255.)*smoothstep(0.,.012,luminance(gl_FragColor.rgb));
 if(!developed){${attenuate}}`}
}`

// Just outside the frame there is no depth sample. Test a single ray
// against actual casters. The survey horizon was already tested at the
// camera, so avoid intersecting hundreds of thousands of ground faces.
export function offscreenSun(world,camera,light){
 const sight=world.userData.solarSight??0
 if(!sight)return 0
 const ray=new T.Raycaster(camera.position,light,camera.near,camera.far)
 ray.layers.mask=camera.layers.mask
 const hits=[]
 world.traverseVisible(o=>{
  if(hits.length||!o.castShadow||!o.isMesh||o.material?.userData?.soil||o.material?.visible===false)return
  ray.intersectObject(o,false,hits)
 })
 return hits.length?0:sight
}

// Pixel units in the output buffer, positive Y up. Never move the eye
// or leave a shifted inverse projection for picking or the next render.
export function sampleProjection(camera,width,height,{x=0,y=0}){
 if(!Number.isFinite(x)||!Number.isFinite(y))throw new RangeError('Invalid film sample')
 const p=camera.projectionMatrix,e=p.elements,a=e[8],b=e[9]
 e[8]+=2*x/width;e[9]+=2*y/height
 camera.projectionMatrixInverse.copy(p).invert()
 return ()=>{
  e[8]=a;e[9]=b
  camera.projectionMatrixInverse.copy(p).invert()
 }
}

export function sensor(renderer){
 const indirect=nearLight(renderer),average=steady(renderer)
 let bars,halo,cinematicOutput,cinematicHistory=false
 const makeTarget=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1)})
 const hdr=makeTarget(),screen=hdr,visit=visitTargets(renderer,makeTarget)
 const meter=new T.WebGLRenderTarget(...meterSize,{depthBuffer:false})
 const bytes=new Uint8Array(meter.width*meter.height*4)
 const frame={value:hdr.texture},printImage=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
 const transmission={value:1}
 // render() resolves the projection layer's multisample buffer, which
 // a bare renderer.clear() would leave stale. Use an empty scene to
 // resolve only, without applying XR background alpha or any shader.
 const black=new T.Scene(),savedColor=new T.Color()
 const present=new FullScreenQuad(new T.ShaderMaterial({
  uniforms:{picture:{value:null},transmission},depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  // Stay in half precision from development through the two history
  // buffers. Dither only the final conversion to the display's 8 bits.
  fragmentShader:`uniform sampler2D picture;uniform float transmission;
   void main(){
    ${shut}
    vec3 c=texelFetch(picture,ivec2(gl_FragCoord.xy),0).rgb;
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
    c+=noise*(sqrt(12.)*.4/255.)*smoothstep(0.,.012,dot(c,vec3(.2126,.7152,.0722)));
    gl_FragColor=vec4(c,1.);
    ${attenuate}
   }`
 }))
 const uniforms={frame,developed:{value:false},frameSeed:{value:0},pitch:{value:new T.Vector2()},sun:{value:new T.Vector3()},surfaceView:{value:false},
  visorSun:{value:new T.Vector4()},visorDepth:{value:null},visorPoint:{value:new T.Vector3()},hoodWeights:{value:new T.Vector2()},
  filmTone:{value:0},emulsion:{value:false},photo:{value:false},lensHood:{value:false},glare:{value:0},outside:{value:-1},centre:{value:new T.Vector2()},filmGain:{value:1},
  zMap:{value:hdr.depthTexture},planes:{value:new T.Vector2()},ao:{value:1},indoor:{value:0},glow:{value:null},grain:{value:0},dof:{value:0},fxaa:{value:0},
  visor:{value:0},comfort:{value:0},gain:{value:6},knee:{value:1},eye:{value:1},bloom:{value:1},bracketed:{value:false},film:{value:false}}
 uniforms.eyeSpan={value:new T.Vector2()}
 uniforms.ridgeBand={value:new T.Vector2(21,48)}
 uniforms.nativeRidges={value:false}
 const opening=helmetOpening(renderer)
 uniforms.hardware={value:null}
 uniforms.wideLens={value:false}
 uniforms.transmission=transmission
 const motion=exposureMotion()
 Object.assign(uniforms,motion.uniforms)
 let disc=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
 let prior=disc.clone(),previousWorld,previousRide
 uniforms.discImage={value:disc.texture}
 uniforms.projectedDisc={value:false}
 const makeSight=xr=>new FullScreenQuad(new T.ShaderMaterial({
  uniforms:{zMap:uniforms.zMap,solarFrame:{value:hdr.texture},eyeSpan:uniforms.eyeSpan,sun:uniforms.sun,pitch:uniforms.pitch,centre:uniforms.centre,
   visorPoint:uniforms.visorPoint,visorDepth:uniforms.visorDepth,hoodWeights:uniforms.hoodWeights,
   lastDisc:{value:null},depthSpan:{value:0},memory:{value:0}},
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:aperture(xr),depthTest:false,depthWrite:false,toneMapped:false
 }))
 const sample=quad(uniforms,measure),output=quad(uniforms,display(false),meterVertex),screenSight=makeSight(false)
 const eyeOutput=quad(uniforms,display(true),eyeVertex),eyeSight=makeSight(true)
 const readings={value:null},sinceReading={value:-1},baseKnee={value:1}
 const adaptationMode={value:0},darkTau={value:2.6},windowAxis={value:0}
 Object.assign(uniforms,{readings,sinceReading,baseKnee,adaptationMode,darkTau,windowAxis})
 let survey,cardReady=false,failedFence=false
 // Only an explicit inspection or hand-off to CPU metering needs the
 // current exposure back. Never read it during a normal live frame.
 function inspect(texture,elapsed,mode){
  const values=new Float32Array(4)
  renderer.readRenderTargetPixels(texture.renderTarget,0,0,1,1,values)
  const [day,film,target,aim]=values
  return {ev:visitAdapt(day,target,elapsed,1,mode),printEV:visitAdapt(film,aim,elapsed,1,mode),target,aim}
 }
 const size=new T.Vector2()
 let ev,target=0,pending=false,age=0,printEV,printTarget,meterRun=0,highlightEV,room,roomEV,roomTarget=0
 // Whole-frame white-card quantiles for both the film and the headset.
 // Include sky and unlit pixels, interpolating within the 1/8-stop bins.
 function whiteCard(bins){
  bins.fill(0)
  for(let k=0;k<bytes.length;k+=4)bins[bytes[k]]++
  return p=>Math.PI*136000*2**(meterRank(bins,p*bytes.length/4)/8-30)
 }
 const read=(eyeLimit,mode,limit)=>{
  target=exposureTarget(histogram(bytes),bytes[1]/255)
  const field=mode?visitField(bytes,mode,room):null
  if(room)roomTarget=field?.indoor??indoorTarget(bytes,room.key,room.share)
  if(field&&__QA__)globalThis.visitMeter={...field,cabin:mode===2}
  // The eye's linear gain is 6 * 2^ev. Meter the same white-card
  // quantiles as the print in those units, without enabling the
  // screen's grain, motion integration or film development in XR.
  if(eyeLimit!=null){
   const lux=whiteCard(new Uint16Array(256))
   const base=Math.log2(6)
   const aim=Math.min(Math.log2(eyeLimit),printAim(base+target,lux(.5),lux(.9)))
   target=(field?visitAim(aim,mode,field.field,limit):aim)-base
   return
  }
  if(!uniforms.emulsion.value){
   if(field&&!room)target=visitAim(target+Math.log2(6),mode,field.field,limit)-Math.log2(6)
   return
  }
  // Spot meter the lit foreground, excluding sky, black shadows and
  // specular glints. In darkness fall back to the whole-frame meter.
  const bins=new Uint16Array(256)
  let n=0
  for(let k=0;k<bytes.length*.38;k+=4){
   const i=bytes[k]
   if(i>=169&&i<=210){bins[i]++;n++}
  }
  let i=0,sum=0
  if(uniforms.lensHood.value)i=meterRank(bins,n*.51)
  else while(i<255&&(sum+=bins[i])<n*.51)i++
  const stop=Math.log2(uniforms.lensHood.value?.68:.69)+30-i/8
  const mix=T.MathUtils.smoothstep(n,16,115)
  printTarget=T.MathUtils.lerp(4.4+target,T.MathUtils.clamp(stop,4.3,8),mix)
  printTarget+=.56*mix*T.MathUtils.smoothstep(target,.8,2.8)
  if(uniforms.lensHood.value){
   // Bias exposure towards a broad highlight, ignoring glints and small
   // lamps. Use all quadrants of the linear image for the upper 3%.
   const whiteLux=whiteCard(bins)
   const top=meterRank(bins,bytes.length*.97/4)
   highlightEV=Math.log2(6.4)+30-top/8
   const day=printTarget
   printTarget=printAim(printTarget,whiteLux(.5),whiteLux(.9))
   if(field){
    printTarget=visitAim(Math.min(limit,printTarget,Math.max(printTarget-.5,highlightEV)),mode,field.field,limit)
    target=visitAim(target+Math.log2(6),mode,field.field,limit)-Math.log2(6)
    highlightEV=undefined
   }
   if(__QA__)globalThis.metered={day,aim:printTarget,mid:whiteLux(.5),bright:whiteLux(.9),target,highlightEV,n}
  }
 }
 function draw(world,camera,light,peak,dt,{optics=defaultOptics,lite,graphics,ao,helmet,filmSample,walker,frame:visitFrame},manual=false,viewport,lighting,warm){
  const shot=__QA__&&world.userData.lensHood&&!viewport&&!renderer.xr.isPresenting&&!warm&&filmSample
  const hold=shot?.hold&&ev!=null
  const mode=walker&&visitFrame?(visitFrame.arrival?.chair?2:1):0
  const changed=mode!==adaptationMode.value||room!==world.userData.room
  if(changed){room=world.userData.room;roomEV=null;meterRun++}
  adaptationMode.value=mode
  darkTau.value=visitTau(mode)
  // V still lowers the sun visor. The clear setting on the desktop film
  // uses the unobstructed frame, leaving the suit and its shadow in place.
  const desktopFilm=!!(graphics?.cinematic&&!graphics.tourVR&&!renderer.xr.isPresenting&&!viewport?.headset)
  uniforms.visor.value=helmet&&!helmet.off?(helmet.visor?2:desktopFilm?0:1):0
  uniforms.bracketed.value=!!camera.userData.bracketed
  uniforms.surfaceView.value=world.userData.lunarGround===true
  const exterior=!room&&uniforms.surfaceView.value&&!renderer.xr.isPresenting
  const cinematic=desktopFilm&&!room
  uniforms.film.value=cinematic||graphics?.level==='photoreal'&&!renderer.xr.isPresenting
  const print=uniforms.emulsion.value=exterior&&(cinematic||['high','ultra','photoreal'].includes(graphics?.level))
  uniforms.photo.value=!!optics.photo
  uniforms.lensHood.value=!!world.userData.lensHood
  uniforms.filmTone.value=!room&&(graphics?.filmTone??uniforms.lensHood.value)?1:0
  if(print&&uniforms.lensHood.value)uniforms.frameSeed.value=(uniforms.frameSeed.value+.618034)%1
  uniforms.glare.value=(optics.glare??1)*(helmet?.visor&&!helmet.off?.10:optics.photo?1:.39)
  uniforms.comfort.value=helmet?.stable?1:0
  const scale=viewport?.sceneScale??1
  const {x,y}=viewport?size.set(Math.round(viewport.width*scale),Math.round(viewport.height*scale)):renderer.getDrawingBufferSize(size)
  const aa=shot?0:viewport?.aa??graphics?.aa??(lite?0:4)
  const tourAA=!!camera.userData.moving&&(aa===8||aa===4&&graphics?.level==='high')
  const still=(aa===8||tourAA)&&!viewport&&!renderer.xr.isPresenting
  const samples=tourAA&&still?0:
   aa>1&&aa<8?Math.min(renderer.capabilities.maxSamples,aa):0
  uniforms.fxaa.value=aa===1?1:0
  const xr=renderer.xr.isPresenting&&viewport
  const hdr=xr&&graphics?.tourVR?visit(viewport,scale===1,samples,graphics.exteriorScale):screen,sight=xr?eyeSight:screenSight
  sight.material.uniforms.solarFrame.value=hdr.texture
  uniforms.zMap.value=hdr.depthTexture
  const lens=camera.projectionMatrix.elements
  if(xr){
   uniforms.hardware.value=opening(lens,viewport,uniforms.visor.value)
   uniforms.wideLens.value=!!uniforms.hardware.value
  }
  uniforms.eyeSpan.value.set(xr?2/lens[0]:0,xr?2/lens[5]:0)
  // At 1:1 there is no bilinear enlargement to spread a subpixel
  // glint. Include middle-distance glazed structures in that case.
  uniforms.nativeRidges.value=!!(xr&&graphics?.tourVR&&scale===1)
  if(uniforms.nativeRidges.value)uniforms.ridgeBand.value.set(12,26)
  else uniforms.ridgeBand.value.set(21,48)
  if(hdr.samples!==samples){hdr.dispose();hdr.samples=samples}
  if(xr&&xrDiagnostics&&!warm)xrDiagnostics.get(renderer)?.target(viewport,x,y,samples,aa===1)
  hdr.setSize(x,y)
  renderer.setRenderTarget(hdr)
  const settings=renderer.xr.isPresenting?headset(graphics):graphics
  // Temporal coverage stores developed pixels. Never reproject a print
  // made with the other optical response, even at the same eye position.
  if(!still||cinematicHistory!==cinematic)average.reset()
  cinematicHistory=cinematic
  const back=still&&!warm&&average.aim(camera,x,y)
  const restore=shot&&sampleProjection(camera,x,y,shot)
  try{
   indirect(world,camera,settings,x,y,()=>renderer.render(world,camera),lighting,viewport?.eye,back?average.index:0)
   world.userData.airborne?.(renderer,camera,hdr,!!graphics?.tourVR)
  }
  finally{if(back)back();if(restore)restore()}
  if(warm){
   renderer.setRenderTarget(null)
   return
  }
  const developed=uniforms.developed.value=!!(tourAA&&back)
  frame.value=back&&!developed?average.resolve(hdr,camera,x,y):hdr.texture
  motion.update(camera,world,print&&uniforms.lensHood.value)
  if(__QA__)globalThis.rtPicture={renderer,target:back&&!developed?average.out:hdr}
  uniforms.pitch.value.set(1/x,1/y)
  uniforms.planes.value.set(camera.near,camera.far)
  transmission.value=shutterTransmission(camera.userData.shutterFade||0)
  uniforms.ao.value=graphics?.ao===false||ao===false||settings?.indirectAO?0:1
  const sun=uniforms.sun.value
  const projection=camera.projectionMatrix.elements
  uniforms.centre.value.set(.5-.5*projection[8],.5-.5*projection[9])
  uniforms.outside.value=-1
  const weights=uniforms.hoodWeights.value.set(1,0)
  const visor=uniforms.visorSun.value
  visor.z=0
  uniforms.visorDepth.value=null
  sun.copy(light).transformDirection(camera.matrixWorldInverse)
  if(sun.z<0){
   sun.applyMatrix4(camera.projectionMatrix)
   const inside=Math.abs(sun.x)<1&&Math.abs(sun.y)<1
   const edge=Math.max(Math.abs(sun.x)-1,Math.abs(sun.y)-1)
   const shadow=world.userData.visorShadow
   const tour=uniforms.lensHood.value
   if(tour&&!inside)hoodWeights(sun.x,sun.y,projection,weights)
   if(tour&&(edge<.18||weights.y>0)){
    if(inside)visor.set(.5+.5*sun.x,.5+.5*sun.y,2/projection[5],-1)
    else if(shadow?.map&&world.userData.solarSight){
     const p=uniforms.visorPoint.value.copy(camera.position).applyMatrix4(shadow.matrix)
     p.z+=shadow.bias
     if(p.x>0&&p.x<1&&p.y>0&&p.y<1&&p.z>0&&p.z<1){
      uniforms.visorDepth.value=shadow.map.texture
      if(edge<.18)visor.set(.5+.5*sun.x,.5+.5*sun.y,2/projection[5],1-T.MathUtils.smoothstep(edge,0,.18))
     }
    }
   }
   if(!uniforms.visorDepth.value)weights.y=0
   if(print&&!tour&&!inside&&edge<.22&&uniforms.glare.value>0)
    uniforms.outside.value=offscreenSun(world,camera,light)*(1-T.MathUtils.smoothstep(edge,0,.22))
   const active=tour?weights.x+weights.y>0:inside||print&&edge<.22
   sun.set(.5+.5*sun.x,.5+.5*sun.y,active?2/projection[5]:0)
  }else sun.z=0
  uniforms.projectedDisc.value=uniforms.lensHood.value&&sun.z>0
  if(uniforms.projectedDisc.value){
   const sh=world.userData.visorShadow?.camera,now=camera.userData.rideTime
   const elapsed=now-previousRide
   const a=sight.material.uniforms
   a.depthSpan.value=sh?sh.far-sh.near:0
   a.lastDisc.value=prior.texture
   // A still, a jump in the tour clock and each individual XR eye
   // have no common temporal footprint.
   a.memory.value=previousWorld===world&&!viewport&&elapsed>0&&elapsed<.1?Math.exp(-elapsed/.16):0
   renderer.setRenderTarget(disc)
   sight.render(renderer)
   uniforms.discImage.value=disc.texture
   const tmp=prior;prior=disc;disc=tmp
   previousWorld=world
   previousRide=now
  }else previousWorld=null
  // Visit callers split dt equally between the two eyes. Advance once
  // at the left eye, then lock the setting through the right eye.
  const pair=mode&&viewport&&viewport.eye!=null
  if(pair)dt*=2
  if(!hold&&!(pair&&viewport.eye)){
  age+=dt
  // Reading the meter back waits for the GPU's queue, which a headset feels.
  const every=renderer.xr.isPresenting?(mode===2?.125:mode?.25:.5):.1
  const limit=Math.log2(camera.userData.maxFilmGain??65536)
  const eyeLimit=xr&&graphics?.tourVR&&!room&&uniforms.lensHood.value?camera.userData.maxFilmGain:null
  const entry=(world.userData.meterEntry||mode&&changed)&&!viewport?.eye
  // A fixed-step photograph, entry and unsupported devices retain the
  // CPU reference path. No change to normal play or headset metering.
  const live=print&&uniforms.lensHood.value&&!manual&&!entry&&!viewport&&printEV!=null&&!failedFence&&
   (survey||renderer.extensions?.has('EXT_color_buffer_float')&&renderer.extensions.has('EXT_float_blend'))
  if(!live){
   cardReady=false
   if(readings.value&&!entry&&uniforms.lensHood.value){
    const value=inspect(readings.value,sinceReading.value,mode)
    ev=value.ev;printEV=value.printEV
    target=value.target;printTarget=value.aim;highlightEV=undefined
   }
   sinceReading.value=-1
   readings.value=null
  }else if(cardReady){
   // As before, apply a completed survey on the next displayed frame.
   // Consume its card before a new sample can overwrite it.
   cardReady=false
   survey??=tourMeter(renderer,meter)
   readings.value=survey(ev,printEV,limit,sinceReading.value,sinceReading.value<0,mode)
   sinceReading.value=0
  }
  const settle=manual||entry||ev==null||!!room&&roomEV==null
  if(settle||!pending&&age>=every){
   windowAxis.value=0
   if(mode===2){
    const yaw=visitFrame.arrival.chair.yaw,m=camera.matrixWorld.elements
    windowAxis.value=T.MathUtils.smoothstep(-m[8]*Math.cos(yaw)-m[9]*Math.sin(yaw),.78,.93)
   }
   renderer.setRenderTarget(meter)
   sample.render(renderer)
  }
  if(settle){
   meterRun++
   renderer.readRenderTargetPixels(meter,0,0,...meterSize,bytes)
   read(eyeLimit,mode,limit)
   ev??=target
   if(entry){
    ev=target
    printEV=printTarget
    age=0
   }
  }else if(live&&!pending&&age>=every){
   // Use the same fence and polling interval as Three's async read.
   // An immediate update would advance adaptation by the queue delay.
   const gl=renderer.getContext(),run=meterRun
   const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   if(!sync)failedFence=true
   else{
    gl.flush()
    age=0;pending=true
    probeAsync(gl,sync,4).then(()=>{
     if(run===meterRun)cardReady=true
    },()=>{failedFence=true}).finally(()=>{
     gl.deleteSync(sync)
     pending=false
    })
   }
  }else if(!pending&&age>=every){
   age=0;pending=true
   const run=meterRun
   renderer.readRenderTargetPixelsAsync(meter,0,0,...meterSize,bytes).then(()=>{
    if(run===meterRun)read(eyeLimit,mode,limit)
   }).finally(()=>{pending=false})
   // r180 leaves the pack buffer bound while waiting for its fence, then
   // rebinds it for getBufferSubData. Release this binding immediately so
   // a synchronous catalogue read in the same frame can use a typed array.
   const gl=renderer.getContext()
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  }
  if(sinceReading.value>=0)sinceReading.value+=dt*optics.speed
  else ev=visitAdapt(ev,target,dt,optics.speed,mode)
  if(room)roomEV=entry||roomEV==null?roomTarget:visitAdapt(roomEV,roomTarget,dt,optics.speed,mode)
  if(sinceReading.value<0&&print&&printTarget!=null){
   let aim=printTarget
   if(uniforms.lensHood.value&&highlightEV!=null){
    const cap=Math.log2(camera.userData.maxFilmGain??65536)
    // Meter the visible scene, never a region name or an object.
    // Keep the upper 3% near the shoulder unless a dark field
    // would force the midtones below the printable range.
    aim=Math.min(cap,aim,Math.max(aim-.5,highlightEV))
   }
   printEV=entry?aim:visitAdapt(printEV??aim,aim,dt,optics.speed,mode)
   uniforms.filmGain.value=mode?2**printEV:Math.min(camera.userData.maxFilmGain??Infinity,2**printEV)
  }
  }
  uniforms.indoor.value=room?2**roomEV:0
  // What is well above printed white shines.
  if(room)uniforms.glow.value=(halo??=roomGlow(renderer)).draw(frame.value,x,y,1.5/uniforms.indoor.value*SENSOR)
  else if(cinematic&&graphics.bloom!==false&&optics.bloom>0)
   uniforms.glow.value=(halo??=roomGlow(renderer)).draw(frame.value,x,y,glintThreshold)
  // In the orbital camera, a black sky can occupy almost the whole
  // meter. Bound the exposure of the entire frame by the incident light.
  const measured=cinematic&&camera.userData.bracketed?Math.min(ev,camera.userData.flightLimit??Infinity):ev
  const result=response(measured,optics,peak)
  if(sinceReading.value>=0)baseKnee.value=response(0,optics,peak).knee
  for(const k in result)uniforms[k].value=result[k]
  uniforms.bloom.value=optics.bloom*(graphics?.bloom===false?0:.76)
  uniforms.dof.value=optics.photo&&graphics?.dof?1:0
  uniforms.grain.value=!xr&&optics.photo&&graphics?.grain?1:0
  // Share the meter, colour history and HDR buffer. Only a scene that
  // requests this lens needs its shader. XR keeps its own eye pass.
  const desktop=cinematic?(cinematicOutput??=quad(uniforms,display(false,true),meterVertex)):output
  const finalTarget=viewport?.target||null
  const clear=renderer.autoClear
  if(viewport){
   renderer.autoClear=false
   const {x,y,width,height}=viewport
   if(finalTarget)finalTarget.viewport.set(x,y,width,height)
   else renderer.setViewport(x/renderer.getPixelRatio(),0,width/renderer.getPixelRatio(),height/renderer.getPixelRatio())
  }
  if(developed){
   // Projected coverage is a fraction of the developed image. Resolving
   // a bright rail and a dark gap as one HDR sample overweights the rail.
   printImage.setSize(x,y)
   renderer.setRenderTarget(printImage)
   desktop.render(renderer)
   const result=average.resolve({width:x,height:y,texture:printImage.texture,depthTexture:hdr.depthTexture},camera,x,y)
   present.material.uniforms.picture.value=result
   renderer.setRenderTarget(finalTarget)
   present.render(renderer)
   if(camera.userData.sunbreak){
    bars??=sashCoverage(renderer,camera.userData.sunbreak)
    bars(camera,printImage,hdr.depthTexture,result,average.index)
   }
  }else{
   renderer.setRenderTarget(finalTarget)
   if(xr&&transmission.value===0){
    // One shared target. A clear ignores the viewport and covers the
    // gap between the eyes too. Preserve a left-eye loading notice.
    if(!viewport.eye){
     const alpha=renderer.getClearAlpha()
     renderer.getClearColor(savedColor)
     renderer.setScissorTest(false)
     renderer.setClearColor(0,1)
     try{
      renderer.clear(true,true,false)
      renderer.render(black,camera)
     }finally{renderer.setClearColor(savedColor,alpha)}
    }
   }else if(xr)eyeOutput.render(renderer)
   else desktop.render(renderer)
  }
  if(viewport){
   renderer.autoClear=clear
   if(finalTarget)finalTarget.viewport.set(0,0,finalTarget.width,finalTarget.height)
   else renderer.setViewport(0,0,innerWidth,innerHeight)
  }
  if(__QA__){
   if(mode&&globalThis.visitMeter){
    globalThis.visitMeter.gain=room?2**roomEV:result.gain
    globalThis.visitMeter.aim=room?roomTarget:target
   }
   if(!readings.value)return {ev,target,peak,printEV,roomEV}
   const texture=readings.value,elapsed=sinceReading.value
   let sample
   const values=()=>sample??=inspect(texture,elapsed,mode)
   return {peak,get ev(){return values().ev},get printEV(){return values().printEV},get target(){return values().target}}
  }
 }
 // Use the same linear render target as draw(). Compiling on the
 // screen framebuffer would cache the wrong output colour transform.
 function prime(world,camera,objects){
  const target=renderer.getRenderTarget()
  // compile() traverses even hidden branches, including every ground
  // tool stowed inside the lander. Submit just the current draws.
  const batch=new T.Group()
  if(objects)for(const o of objects)batch.add(o.clone(false))
  else world.traverseVisible(o=>{
   if(o.material?.visible)batch.add(o.clone(false))
  })
  try{
   renderer.setRenderTarget(hdr)
   renderer.compile(batch,camera,world)
  }finally{renderer.setRenderTarget(target)}
 }
 // The passes that follow every scene. The first next() submits them. Over
 // when they are linked.
 function* link(visit=false){
  if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
  const camera=new T.Camera(),shape=new T.BufferGeometry(),old=renderer.getRenderTarget(),programs=[]
  try{
   const passes=[[output,null],[sample,meter],[screenSight,disc]]
   if(visit||renderer.xr.isPresenting)passes.push([eyeOutput,null],[eyeSight,disc])
   for(const [pass,target] of passes){
    renderer.setRenderTarget(target)
    renderer.compile(new T.Mesh(shape,pass.material),camera)
    programs.push(renderer.properties.get(pass.material).currentProgram)
   }
  }finally{renderer.setRenderTarget(old)}
  while(programs.some(p=>p?.program&&!p.isReady()))yield
  for(const p of programs)if(p?.program)p.getUniforms()
 }
 function roomPasses(){
  halo??=roomGlow(renderer)
  return [output.material,...halo.materials]
 }
 return {draw,prime,link,configure:indirect.configure,rays:indirect.rays,hdr,roomPasses}
}
