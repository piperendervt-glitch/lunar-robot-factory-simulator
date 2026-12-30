import {Vector3} from 'three'
import {centre,posts,samples,sections,spacing,solarRadius} from './future-sun-survey.mjs'

// Red is the original 10 cm plan view. Green contains a stack of
// vertical light-space sections. Use one binding even on the skinned
// suit, where the bones also count against Three's texture unit limit.
export function sunlight(scene){
 return scene.userData.siteSun??={surveyLight:{value:null},surveyAxis:{value:new Vector3()}}
}
const extent=spacing*sections
// One metre of vertical detail per ten rows around the road. Outside
// that band, double the pitch every five rows. Doubling at each row
// put the 13 m crown between samples 4 m apart, then 8 m apart.
// The datum follows the terrain, so that error bent a straight shadow
// across a wall on a stepped foundation. Keep the same atlas footprint.
// The first two rows encode a signed datum in centimetres. Interpolate
// visibility, never the packed datum, between neighbouring columns.
export const volumeBake=`
 uniform highp sampler2D cuts;
 uniform float cutHeight,slope;
 // At the end of G keep the original 1 m DEM and the limits of
 // the local terrain penumbra. The latter covers both section guards.
 float localBed(){
  if(strip!=0.)return 0.;
  ivec2 ij=ivec2(gl_FragCoord.xy)-ivec2(0,int(cutHeight)*${sections});
  int band=ij.x/${posts};
  if(band>3||ij.y>=${posts})return 0.;
  ij.x-=${posts}*band;
  float bed=texelFetch(surface,ij,0).r;
  if(band<2){
   float code=floor((bed+400.)*100.+.5);
   return (band==0?floor(code/256.):mod(code,256.))/255.;
  }
  float rise=slope+(band==2?1.:-1.)*${solarRadius};
  float top=0.;
  for(int i=1;i<=${2*spacing};i++){
   float z=texelFetch(surface,ivec2(min(ij.x+i,${posts-1}),ij.y),0).r;
   top=max(top,z-bed-float(i)*rise);
  }
  return sqrt(top/16.);
 }
 float sectionAt(vec2 uv){
  #ifndef MANUAL_SURVEY_FILTER
   return textureLod(cuts,uv,0.).r;
  #else
   vec2 q=uv*vec2(textureSize(cuts,0))-vec2(0.,.5);
   ivec2 k=ivec2(q);
   return mix(texelFetch(cuts,k,0).r,texelFetch(cuts,k+ivec2(0,1),0).r,fract(q.y));
  #endif
 }
 float sectionLight(){
  float plane=floor(gl_FragCoord.y/cutHeight);
  if(plane>=${sections}.)return localBed();
  float row=floor(gl_FragCoord.y)-plane*cutHeight;
  float a=(plane+.5-${sections/2}.)*${spacing}.;
  float b=(coord.x-.5)*${extent}.;
  vec2 uv=vec2((plane+.5/${samples+1}.)/${sections}.,.5+b/${posts}.);
  float base=sectionAt(uv);
  float code=floor((base+400.)*100.+.5);
  if(row<2.)return strip==0.?(row==0.?floor(code/256.):mod(code,256.))/255.:0.;
  float t=(row-2.)*79./(cutHeight-3.)-16.;
  float h=.1*t;
  if(t>26.)h=2.6+.78*(exp2((t-26.)*.2)-1.);
  if(t< -10.)h=-1.-.25*(exp2(-t-10.)-1.);
  float z=code*.01-400.+h;
  uv.x+=(${samples}.-strip)/${sections*(samples+1)}.;
  float ridge=sectionAt(uv);
  vec2 xy=axis*a+vec2(-axis.y,axis.x)*b;
  vec3 p=vec3(xy+vec2(${centre[0]}.,${centre[1]}.),z);
  vec3 q=(sunAt*vec4(p,1.)).xyz*.5+.5;
  // In the overlap the moving depth maps supply the nearest section.
  // Bias only depth. Translating x/y here would detach shadows at feet.
  q.z-=(${spacing}.+0.35)*sqrt(1.+slope*slope)/2600.;
  float openRay=all(lessThan(abs(q.xy-.5),vec2(.5)))?texture(sourceDepth,q):1.;
  return openRay*clamp(.5+(z-ridge)/.1,0.,1.)/${samples}.;
 }`

export const volumeRead=`
 uniform highp sampler2D surveyLight;
 uniform vec3 surveyAxis;
 float sectionColumn(ivec2 cell,float z,vec2 dims,float floorH){
  float height=floor((dims.y-${posts}.)/${sections}.);
  cell.y*=int(height);
  float code=256.*texelFetch(surveyLight,cell,0).g+texelFetch(surveyLight,cell+ivec2(0,1),0).g;
  float h=max(z+400.-code*2.55,floorH);
  float t=10.*h;
  if(h>2.6)t=26.+5.*log2(1.+(h-2.6)/.78);
  if(h< -1.)t=-10.-log2(1.+4.*(-1.-h));
  float y=2.+clamp((t+16.)/79.,0.,1.)*(height-3.);
  return textureLod(surveyLight,(vec2(cell)+vec2(.5,.5+y))/dims,0.).g;
 }
 float sectionPair(ivec2 cell,float f,float z,vec2 dims,float floorH){
  return mix(sectionColumn(cell,z,dims,floorH),sectionColumn(cell+ivec2(1,0),z,dims,floorH),f);
 }
 float siteDisc(vec3 point){
  vec2 dims=vec2(textureSize(surveyLight,0));
  vec2 r=point.xy-vec2(${centre[0]}.,${centre[1]}.);
  float a=dot(r,surveyAxis.xy);
  float b=dot(r,vec2(-surveyAxis.y,surveyAxis.x));
  vec2 q=(vec2(b,a)/${extent}.+.5)*vec2(dims.x,${sections}.)-.5;
  if(dims.x<=1.||any(lessThan(q,vec2(0.)))||q.x>=dims.x-1.||q.y>=${sections-1}.)return 1.;
  ivec2 cell=ivec2(q);
  vec2 f=fract(q);
  float rise=surveyAxis.z*${spacing}.;
  // Follow the central ray to both planes. A horizontal roof edge
  // then moves by at most one solar radius times the plane spacing.
  float z=point.z-f.y*rise;
  vec2 siteUV=r/vec2(819.2,1228.8)+.5;
  bool mapped=max(abs(siteUV.x-.5),abs(siteUV.y-.5))<.5;
  // Outside the plan, don't interpolate buried samples from the uphill
  // neighbour into a foot. The local horizon still tests the actual z.
  float floorH=mapped?-17.:0.;
  float light=mix(sectionPair(cell,f.x,z,dims,floorH),sectionPair(cell+ivec2(0,1),f.x,z+rise,dims,floorH),f.y);
  vec2 uv=(vec2(a,b)+vec2(${posts/2}.,dims.y-${posts/2}.))/dims;
  vec2 offset=vec2(${posts}./dims.x,0.);
  float code=256.*textureLod(surveyLight,uv,0.).g+textureLod(surveyLight,uv+offset,0.).g;
  float h=point.z+400.-code*2.55;
  if(dims.x>=${4*posts}.) {
   float low=textureLod(surveyLight,uv+2.*offset,0.).g;
   float high=textureLod(surveyLight,uv+3.*offset,0.).g;
   // Two zero limits mean open sky, not a penumbra at ground level.
   if(mapped||high>0.)light=min(light,smoothstep(16.*low*low-.01,16.*high*high+.01,h));
  }
  // Match the grade at contact, not the shadow cast under a rock on
  // its sun-facing facets. End the blend within half a height sample.
  if(h<.045&&mapped)
   light=mix(textureLod(surveyLight,siteUV,0.).r,light,smoothstep(.008,.045,h));
  return light;
 }`

export function siteReceiver(shader,light){
 Object.assign(shader.uniforms,light)
 const pos='cameraPosition-vViewPosition*mat3(viewMatrix)'
 // The factory ray pass is never active on a visit. Keep a single
 // visibility factor before the BRDF, independent of Earth and lamps.
 let source=shader.fragmentShader.replace(
  'if(rayTile.w>0.&&rayMode.y>0.&&receiveShadow)directLight.color*=texelFetch(rayAtlas,ivec2(gl_FragCoord.xy),0).r;','')
 // The ordinary suit estimates an unobstructed apron from solar
 // elevation. It would overwrite the actual surveyed return even in
 // total shadow. Keep the visit's diffuse and glossy irradiance on
 // the helmet shell and shoulder fittings, including in the cabin.
 if(source.includes('vSuit')){
  source=source.replace('reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,ground,.87*daylight);','')
   .replace(/reflectedLight\.indirectSpecular=mix\(reflectedLight\.indirectSpecular,\s*diffuseColor\.rgb\*beam\*returnFlux,smoothstep\(0\.,1\.,beam\)\*\.73\);/,'')
 }
 // The skinned distant visor needs both reflection probes and a bone
 // texture. Use the full depth filter there instead of its range shortcut.
 if(shader.skinning&&source.includes('suitMirror'))
  source=source.replace('uniformDisc(p,size,span,remote)','-1.')
 const i=source.indexOf('void main()')
 const main=source.slice(i)
 // Take derivatives in the live filter first. Fully occluded fragments
 // and the back of the sheet metal can skip all four section lookups.
 let direct=main.replaceAll('solarVisibility()',`exposedDisc(solarVisibility(),${pos})`)
 if(direct===main)direct=main.replace(/(getDirectionalLightInfo\( directionalLight,[\s\S]*?)(RE_Direct\( directLight,)/,`$1
  #if UNROLLED_LOOP_INDEX == 0
   directLight.color=min(directLight.color,directionalLight.color*siteDisc(${pos}));
  #endif
  $2`)
 shader.fragmentShader=volumeRead+`
 float exposedDisc(float live,vec3 point){
  if(live<=0.)return 0.;
  return min(live,siteDisc(point));
 }
 `+source.slice(0,i)+direct
}
